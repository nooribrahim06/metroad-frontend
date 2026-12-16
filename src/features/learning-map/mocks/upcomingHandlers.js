import { http, HttpResponse } from 'msw';
import { getAuthSession } from '../../../shared/auth/session';
import { quizRules } from './fixtures';
import { activeStation, getMockMapState, persistMockMap, prerequisiteGraph, publicMap } from './mapState';
import { mockAuthorize, mockError, validMockFields, invalidMockRequest as invalid } from './mockSupport';

const root = '*/v1/map';
const stationPath = `${root}/stations/:stationId`;
const json = HttpResponse.json;
const notFound = () => mockError(404, 'STATION_NOT_FOUND', 'Station not found.');
const now = () => new Date().toISOString();
function grade(stationId, answers) {
  const quiz = getMockMapState().quizzes[stationId];
  if (!quiz || quiz.status !== 'published') return null;
  if (!Array.isArray(answers) || answers.length !== 5 || new Set(answers.map(item => item.questionId)).size !== 5) return null;
  if (!answers.every(item => validMockFields(item, ['questionId', 'selectedOptionIndex']) && quiz.questions.some(question => question.questionId === item.questionId && question.options.some(option => option.optionIndex === item.selectedOptionIndex)))) return null;
  const incorrectQuestionIds = quiz.questions.filter(question => answers.find(answer => answer.questionId === question.questionId)?.selectedOptionIndex !== question.correctOptionIndex).map(question => question.questionId);
  const correctCount = quiz.questions.length - incorrectQuestionIds.length;
  return { score: correctCount * 20, passed: correctCount >= quizRules.passRequiredCorrect, correctCount, questionCount: quiz.questions.length, incorrectQuestionIds };
}
function pageOf(rows, url) {
  const limit = Number(url.searchParams.get('limit') ?? 20);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) return invalid();
  const ascending = url.pathname.endsWith('/resource-reviews');
  const scope = `${getAuthSession().userId}:${url.pathname}:${url.searchParams.get('status') ?? ''}:${url.searchParams.get('stationId') ?? ''}`;
  let remaining = rows;
  const cursor = url.searchParams.get('cursor');
  if (cursor) {
    try {
      const key = JSON.parse(atob(cursor));
      if (key.scope !== scope || typeof key.at !== 'string' || typeof key.id !== 'string') return invalid();
      remaining = rows.filter(row => {
        const comparison = row.submittedAt.localeCompare(key.at) || row.resourceId.localeCompare(key.id);
        return ascending ? comparison > 0 : comparison < 0;
      });
    } catch { return invalid(); }
  }
  const submissions = remaining.slice(0, limit);
  const last = submissions.at(-1);
  return json({ submissions, nextCursor: remaining.length > limit ? btoa(JSON.stringify({ at: last.submittedAt, id: last.resourceId, scope })) : null });
}
function canonicalUrl(value) {
  const url = new URL(value); url.hash = ''; url.searchParams.sort();
  return url.toString().replace(/\/$/, '');
}
function stationSummary(id) {
  return { stationId: id, title: getMockMapState().map.stations.find(station => station.stationId === id)?.title ?? id };
}

export const upcomingMapHandlers = [
  http.get(root, ({ request }) => {
    const params = new URL(request.url).searchParams;
    if (params.getAll('line').length > 1 || (params.has('line') && !params.get('line').trim()) || [...params.keys()].some(key => key !== 'line')) return invalid();
    const map = publicMap(params.get('line')?.trim() ?? null);
    return map ? json(map) : mockError(404, 'LINE_NOT_FOUND', 'Line not found.');
  }),
  http.get(stationPath, ({ params: { stationId } }) => {
    const station = activeStation(stationId);
    return station ? json({ station: { ...station, lines: getMockMapState().map.lines.filter(line => station.lineIds.includes(line.lineId)) }, learningOutcomes: station.learningOutcomes, resources: station.resources, quiz: station.quiz }) : notFound();
  }),
  http.get(`${stationPath}/prerequisites-map`, ({ params: { stationId } }) => {
    const graph = prerequisiteGraph(stationId);
    return graph ? json(graph) : notFound();
  }),
  http.get(`${stationPath}/quiz`, ({ params: { stationId } }) => {
    const station = activeStation(stationId); if (!station) return notFound();
    const quiz = getMockMapState().quizzes[stationId];
    if (quiz?.status !== 'published') return mockError(404, 'QUIZ_NOT_FOUND', 'This station has no published quiz.');
    return json({ stationId, stationTitle: station.title, ...quizRules, questions: quiz.questions.map(({ questionId, questionNumber, questionText, options }) => ({ questionId, questionNumber, questionText, options })) });
  }),
  http.post(`${stationPath}/quiz/submit`, async ({ params: { stationId }, request }) => {
    const denied = mockAuthorize(request, 'QUIZ_SUBMIT'); if (denied) return denied;
    if (!activeStation(stationId)) return notFound();
    if (getMockMapState().quizzes[stationId]?.status !== 'published') return mockError(404, 'QUIZ_NOT_FOUND', 'No published quiz.');
    const body = await request.json(); if (!validMockFields(body, ['answers'])) return invalid();
    const result = grade(stationId, body.answers); if (!result) return invalid();
    const state = getMockMapState(); const userId = getAuthSession().userId;
    const rows = state.progress[userId] ??= {}; const old = rows[stationId];
    rows[stationId] = { stationId, quizScorePercent: Math.max(old?.quizScorePercent ?? 0, result.score), verified: Boolean(old?.verified || result.passed), verifiedAt: old?.verifiedAt ?? (result.passed ? now() : null) };
    persistMockMap();
    const { score: _score, ...gradeResponse } = result;
    return json(gradeResponse);
  }),
  http.get(`${root}/progress`, ({ request }) => {
    const denied = mockAuthorize(request, 'PROGRESS_TRACK_OWN'); if (denied) return denied;
    if (new URL(request.url).search) return invalid();
    const state = getMockMapState();
    const eligible = state.map.stations.filter(station => activeStation(station.stationId) && station.hasQuiz);
    const stations = Object.values(state.progress[getAuthSession().userId] ?? {}).filter(row => eligible.some(station => station.stationId === row.stationId));
    const verifiedStations = stations.filter(row => row.verified).length;
    return json({ summary: { totalQuizStations: eligible.length, verifiedStations, verificationPercent: eligible.length ? Number((verifiedStations / eligible.length * 100).toFixed(2)) : 0 }, stations });
  }),
  http.get(`${root}/recommendations`, ({ request }) => {
    const denied = mockAuthorize(request, 'RECOMMENDATION_VIEW_OWN'); if (denied) return denied;
    if ([...new URL(request.url).searchParams.keys()].some(key => key !== 'limit')) return invalid();
    const limit = Number(new URL(request.url).searchParams.get('limit') ?? 10);
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) return invalid();
    const state = getMockMapState();
    const verified = new Set(Object.values(state.progress[getAuthSession().userId] ?? {}).filter(row => row.verified).map(row => row.stationId));
    const candidates = state.map.stations.filter(station => activeStation(station.stationId) && !verified.has(station.stationId) && (state.prerequisites[station.stationId] ?? []).every(id => verified.has(id)));
    candidates.sort((a, b) => (a.topologicalRank ?? 0) - (b.topologicalRank ?? 0) || a.stationId.localeCompare(b.stationId));
    return json({ generatedAt: now(), recommendations: candidates.slice(0, limit).map((station, index) => ({ rank: index + 1, station, reasonCodes: [(state.prerequisites[station.stationId]?.length ? 'PREREQUISITES_VERIFIED' : 'FOUNDATIONAL_STATION'), 'NEXT_ON_LINE'], prerequisiteState: { isUnlocked: true, missingStationIds: [] }, recommendedResources: station.resources.slice(0, 2) })) });
  }),
  http.post(`${stationPath}/resource-submissions`, async ({ params: { stationId }, request }) => {
    const denied = mockAuthorize(request, 'RESOURCE_SUBMIT'); if (denied) return denied;
    const station = activeStation(stationId); if (!station) return notFound();
    const body = await request.json();
    if (!validMockFields(body, ['title', 'url', 'resourceType', 'description']) || typeof body.title !== 'string' || body.title.trim().length < 3 || body.title.trim().length > 200 || typeof body.url !== 'string' || body.url.length > 2048 || !['article', 'course', 'documentation', 'book', 'video', 'exercise', 'tool', 'other'].includes(body.resourceType) || (body.description !== undefined && (typeof body.description !== 'string' || !body.description.trim() || body.description.trim().length > 1000))) return invalid();
    try { if (new URL(body.url).protocol !== 'https:') return invalid(); } catch { return invalid(); }
    const state = getMockMapState();
    const duplicate = [...station.resources, ...state.submissions.filter(item => item.stationId === stationId && item.status !== 'rejected')].some(item => canonicalUrl(item.url) === canonicalUrl(body.url));
    if (duplicate) return mockError(409, 'RESOURCE_ALREADY_SUBMITTED', 'This resource is already pending review or approved for this station.');
    const submission = { resourceId: crypto.randomUUID(), stationId, title: body.title.trim(), url: body.url.trim(), resourceType: body.resourceType, description: body.description?.trim() ?? null, status: 'pending', rejectionReason: null, submittedAt: now(), reviewedAt: null, displayOrder: null, submittedBy: getAuthSession().userId, reviewedBy: null };
    state.submissions.push(submission); persistMockMap();
    const { submittedBy: _owner, reviewedBy: _reviewer, ...response } = submission;
    return json({ submission: response }, { status: 201 });
  }),
  http.get(`${root}/resource-submissions/me`, ({ request }) => {
    const denied = mockAuthorize(request, 'RESOURCE_SUBMISSION_VIEW_OWN'); if (denied) return denied;
    const url = new URL(request.url); const status = url.searchParams.get('status');
    if ([...url.searchParams.keys()].some(key => !['limit', 'status', 'page'].includes(key)) || status && !['pending', 'approved', 'rejected'].includes(status)) return invalid();
    const page = Number(url.searchParams.get('page') ?? 1);
    const limit = Number(url.searchParams.get('limit') ?? 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) return invalid();
    const rows = getMockMapState().submissions.filter(item => item.submittedBy === getAuthSession().userId && (!status || item.status === status)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt) || b.resourceId.localeCompare(a.resourceId)).map(({ submittedBy: _owner, ...item }) => ({ ...item, station: stationSummary(item.stationId) }));
    const totalPages = Math.ceil(rows.length / limit);
    return json({ submissions: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: rows.length, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 } });
  }),
  http.get(`${root}/resource-reviews`, ({ request }) => {
    const denied = mockAuthorize(request, 'RESOURCE_REVIEW_QUEUE_VIEW'); if (denied) return denied;
    const url = new URL(request.url); const stationId = url.searchParams.get('stationId');
    if ([...url.searchParams.keys()].some(key => !['limit', 'stationId', 'cursor'].includes(key))) return invalid();
    const rows = getMockMapState().submissions.filter(item => item.status === 'pending' && (!stationId || item.stationId === stationId && activeStation(stationId))).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt) || a.resourceId.localeCompare(b.resourceId)).map(item => ({ ...item, station: stationSummary(item.stationId), submittedBy: { userId: item.submittedBy, displayName: null } }));
    return pageOf(rows, url);
  }),
  http.post(`${root}/resource-submissions/:resourceId/decision`, async ({ params: { resourceId }, request }) => {
    const denied = mockAuthorize(request, 'RESOURCE_REVIEW_DECIDE'); if (denied) return denied;
    const body = await request.json();
    if (!validMockFields(body, ['decision', 'reason']) || !['approved', 'rejected'].includes(body.decision) || (body.decision === 'approved' ? Object.hasOwn(body, 'reason') : typeof body.reason !== 'string' || body.reason.trim().length < 10 || body.reason.trim().length > 500)) return invalid();
    const item = getMockMapState().submissions.find(item => item.resourceId === resourceId);
    if (!item) return mockError(404, 'RESOURCE_SUBMISSION_NOT_FOUND', 'Submission not found.');
    if (item.status !== 'pending') return mockError(409, 'RESOURCE_ALREADY_REVIEWED', 'Another reviewer has already reviewed this resource.');
    item.status = body.decision; item.reviewedBy = getAuthSession().userId; item.reviewedAt = now(); item.rejectionReason = body.decision === 'rejected' ? body.reason.trim() : null;
    if (body.decision === 'approved') {
      const station = getMockMapState().map.stations.find(station => station.stationId === item.stationId);
      item.displayOrder = Math.max(0, ...station.resources.map(resource => resource.displayOrder)) + 1;
      const { resourceId, title, url, resourceType, description, displayOrder } = item;
      station.resources.push({ resourceId, title, url, resourceType, description, displayOrder });
    }
    persistMockMap(); return json({ submission: item });
  }),
];
