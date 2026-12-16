import { http, HttpResponse } from 'msw';
import { activeStation, getMockMapState, persistMockMap, refreshMemberships } from './mapState';
import { mockAuthorize, mockError, validMockFields, invalidMockRequest as invalid } from './mockSupport';
import { quizRules } from './fixtures';

const root = '*/v1/map';
const stationPath = `${root}/stations/:stationId`;
const missing = () => mockError(404, 'STATION_NOT_FOUND', 'Station not found.');
const conflict = message => mockError(409, 'CONFLICT', message);
const lineFields = ['title', 'slug', 'colorHex', 'displayOrder', 'preferredLane'];
const stationFields = ['title', 'slug', 'description', 'kind', 'difficulty', 'gridColumn', 'gridRow', 'estimatedTimeMinutes'];
function write(method, path, permission, handle) {
  return http[method](path, async ({ request, params }) => {
    const denied = mockAuthorize(request, permission); if (denied) return denied;
    const body = await request.json().catch(() => ({}));
    const response = handle(params, body);
    if (response.status < 400) persistMockMap();
    return response;
  });
}
function validMetadata(body, type, create) {
  if (!validMockFields(body, type === 'line' ? lineFields : stationFields)) return false;
  if (create && !(type === 'line' ? lineFields : stationFields).every(key => Object.hasOwn(body, key))) return false;
  return Object.entries(body).every(([key, value]) => {
    if (['title', 'slug', 'description'].includes(key)) return typeof value === 'string' && Boolean(value.trim());
    if (key === 'colorHex') return /^#[0-9a-f]{6}$/i.test(value);
    if (key === 'kind') return ['station', 'start', 'interchange', 'choice'].includes(value);
    if (key === 'difficulty') return ['beginner', 'intermediate', 'advanced'].includes(value);
    return Number.isInteger(value) && (!['displayOrder', 'estimatedTimeMinutes'].includes(key) || value >= 0);
  });
}
function updateQuizMetadata(stationId) {
  const state = getMockMapState();
  const station = state.map.stations.find(item => item.stationId === stationId);
  const quiz = state.quizzes[stationId];
  station.hasQuiz = quiz.status === 'published';
  station.quiz = station.hasQuiz ? { available: true, ...quizRules } : { available: false, questionCount: 0, passRequiredCorrect: null, passThresholdPercent: null };
}
const questionIsValid = body => validMockFields(body, ['questionText', 'options', 'correctOptionIndex'])
  && typeof body.questionText === 'string' && body.questionText.trim() && Array.isArray(body.options)
  && body.options.length === 4 && body.options.every((option, index) => validMockFields(option, ['optionIndex', 'optionText']) && option.optionIndex === index + 1 && typeof option.optionText === 'string' && option.optionText.trim())
  && [1, 2, 3, 4].includes(body.correctOptionIndex);

export const mapAdminHandlers = [
  write('post', `${root}/lines`, 'LEARNING_MAP_MANAGE', (_, body) => {
    if (!validMetadata(body, 'line', true)) return invalid();
    const state = getMockMapState();
    if (state.map.lines.some(line => line.slug === body.slug || line.displayOrder === body.displayOrder)) return conflict('Line slug and display order must be unique.');
    const line = { ...body, lineId: body.slug, stops: [], careerRoles: [] }; state.map.lines.push(line);
    return HttpResponse.json({ line }, { status: 201 });
  }),
  write('patch', `${root}/lines/:lineId`, 'LEARNING_MAP_MANAGE', ({ lineId }, body) => {
    if (!validMetadata(body, 'line', false)) return invalid();
    const state = getMockMapState(); const line = state.map.lines.find(item => item.lineId === lineId);
    if (!line) return mockError(404, 'LINE_NOT_FOUND', 'Line not found.');
    if (state.map.lines.some(item => item !== line && (item.slug === body.slug || item.displayOrder === body.displayOrder))) return conflict('Line slug and display order must be unique.');
    Object.assign(line, body); return HttpResponse.json({ line });
  }),
  write('post', `${root}/stations`, 'LEARNING_MAP_MANAGE', (_, body) => {
    if (!validMetadata(body, 'station', true)) return invalid();
    const state = getMockMapState();
    if (state.map.stations.some(station => station.slug === body.slug || station.stationId === body.slug)) return conflict('A station with this slug already exists.');
    const station = { ...body, stationId: body.slug, topologicalRank: null, lineIds: [], isTransferStation: false, prerequisiteCount: 0, learningOutcomes: [], resources: [], hasQuiz: false, quiz: { available: false, questionCount: 0, passRequiredCorrect: null, passThresholdPercent: null } };
    state.map.stations.push(station); state.quizzes[station.stationId] = { stationId: station.stationId, status: 'draft', questions: [] }; state.prerequisites[station.stationId] = [];
    return HttpResponse.json({ station }, { status: 201 });
  }),
  write('patch', stationPath, 'LEARNING_MAP_MANAGE', ({ stationId }, body) => {
    if (!validMetadata(body, 'station', false)) return invalid();
    const station = activeStation(stationId); if (!station) return missing();
    if (getMockMapState().map.stations.some(item => item !== station && item.slug === body.slug)) return conflict('A station with this slug already exists.');
    Object.assign(station, body); return HttpResponse.json({ station });
  }),
  write('delete', stationPath, 'LEARNING_MAP_MANAGE', ({ stationId }) => {
    if (!activeStation(stationId)) return missing();
    getMockMapState().archived.push(stationId); return new HttpResponse(null, { status: 204 });
  }),
  write('post', `${stationPath}/restore`, 'LEARNING_MAP_MANAGE', ({ stationId }) => {
    const state = getMockMapState(); const station = state.map.stations.find(item => item.stationId === stationId);
    if (!station) return missing();
    state.archived = state.archived.filter(id => id !== stationId); return HttpResponse.json({ station });
  }),
  write('put', `${root}/lines/:lineId/stops`, 'LEARNING_MAP_MANAGE', ({ lineId }, body) => {
    const line = getMockMapState().map.lines.find(item => item.lineId === lineId);
    if (!line) return mockError(404, 'LINE_NOT_FOUND', 'Line not found.');
    if (!validMockFields(body, ['stops']) || !Array.isArray(body.stops) || !body.stops.every(stop => validMockFields(stop, ['stationId', 'position', 'isMandatory']) && activeStation(stop.stationId) && Number.isInteger(stop.position) && stop.position > 0 && typeof stop.isMandatory === 'boolean') || new Set(body.stops.map(stop => stop.stationId)).size !== body.stops.length || new Set(body.stops.map(stop => stop.position)).size !== body.stops.length) return invalid();
    line.stops = body.stops; refreshMemberships(); return HttpResponse.json({ lineId, stops: line.stops });
  }),
  write('put', `${stationPath}/prerequisites`, 'PREREQUISITE_MANAGE', ({ stationId }, body) => {
    const station = activeStation(stationId); if (!station) return missing();
    const ids = body.prerequisiteStationIds;
    if (!validMockFields(body, ['prerequisiteStationIds']) || !Array.isArray(ids) || new Set(ids).size !== ids.length || ids.some(id => id === stationId || !activeStation(id))) return invalid();
    const state = getMockMapState();
    function reachesTarget(id, seen = new Set()) {
      if (id === stationId) return true;
      if (seen.has(id)) return false;
      seen.add(id); return (state.prerequisites[id] ?? []).some(parent => reachesTarget(parent, seen));
    }
    if (ids.some(id => reachesTarget(id))) return mockError(400, 'PREREQUISITE_CYCLE', 'Prerequisites cannot form a cycle.');
    state.prerequisites[stationId] = ids; station.prerequisiteCount = ids.length;
    return HttpResponse.json({ stationId, prerequisites: ids });
  }),
  write('put', `${stationPath}/learning-outcomes`, 'LEARNING_OUTCOME_MANAGE', ({ stationId }, body) => {
    const station = activeStation(stationId); if (!station) return missing();
    if (!validMockFields(body, ['learningOutcomes']) || !Array.isArray(body.learningOutcomes) || !body.learningOutcomes.every((item, index) => item.outcomeNumber === index + 1 && typeof item.outcomeText === 'string' && item.outcomeText.trim())) return invalid();
    station.learningOutcomes = body.learningOutcomes; return HttpResponse.json({ stationId, learningOutcomes: station.learningOutcomes });
  }),
  write('put', `${stationPath}/resources/order`, 'LEARNING_MAP_MANAGE', ({ stationId }, body) => {
    const station = activeStation(stationId); if (!station) return missing();
    if (!validMockFields(body, ['resourceIds']) || !Array.isArray(body.resourceIds) || body.resourceIds.length !== station.resources.length || new Set(body.resourceIds).size !== body.resourceIds.length || body.resourceIds.some(id => !station.resources.some(resource => resource.resourceId === id))) return invalid();
    station.resources = body.resourceIds.map((id, index) => ({ ...station.resources.find(resource => resource.resourceId === id), displayOrder: index + 1 }));
    return HttpResponse.json({ stationId, resources: station.resources });
  }),
  http.get(`${stationPath}/quiz/draft`, ({ params: { stationId }, request }) => {
    const denied = mockAuthorize(request, 'QUIZ_QUESTION_EDIT'); if (denied) return denied;
    return activeStation(stationId) ? HttpResponse.json(getMockMapState().quizzes[stationId]) : missing();
  }),
  write('post', `${stationPath}/quiz/questions`, 'QUIZ_QUESTION_CREATE', ({ stationId }, body) => {
    if (!activeStation(stationId)) return missing(); if (!questionIsValid(body)) return invalid();
    const quiz = getMockMapState().quizzes[stationId];
    if (quiz.questions.length >= 5) return conflict('A quiz has at most five questions.');
    const question = { ...body, questionId: crypto.randomUUID(), questionNumber: quiz.questions.length + 1 };
    quiz.questions.push(question); return HttpResponse.json({ question }, { status: 201 });
  }),
  write('patch', `${root}/quiz/questions/:questionId`, 'QUIZ_QUESTION_EDIT', ({ questionId }, body) => {
    if (!questionIsValid(body)) return invalid();
    const question = Object.values(getMockMapState().quizzes).flatMap(quiz => quiz.questions).find(question => question.questionId === questionId);
    if (!question) return mockError(404, 'QUESTION_NOT_FOUND', 'Question not found.');
    Object.assign(question, body); return HttpResponse.json({ question });
  }),
  write('delete', `${root}/quiz/questions/:questionId`, 'QUIZ_QUESTION_EDIT', ({ questionId }) => {
    const quiz = Object.values(getMockMapState().quizzes).find(quiz => quiz.questions.some(question => question.questionId === questionId));
    if (!quiz) return mockError(404, 'QUESTION_NOT_FOUND', 'Question not found.');
    if (quiz.status !== 'draft') return conflict('Only draft questions can be deleted.');
    quiz.questions = quiz.questions.filter(question => question.questionId !== questionId).map((question, index) => ({ ...question, questionNumber: index + 1 }));
    return new HttpResponse(null, { status: 204 });
  }),
  write('post', `${stationPath}/quiz/publish`, 'QUIZ_PUBLISH', ({ stationId }) => {
    if (!activeStation(stationId)) return missing();
    const quiz = getMockMapState().quizzes[stationId];
    if (quiz.questions.length !== 5) return invalid();
    quiz.status = 'published'; quiz.publishedAt = new Date().toISOString(); updateQuizMetadata(stationId);
    return HttpResponse.json({ stationId, status: quiz.status, publishedAt: quiz.publishedAt });
  }),
];
