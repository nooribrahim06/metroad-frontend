import { http, HttpResponse } from 'msw';
import { fixtureData, readStored, sessionKey, storeValue } from './scenarios';

const stateKey = 'devatlas:fixture:advisor-portal';
const mapRoute = 'GET /api/v1/map?line=frontend';
const stationSeeds = fixtureData.routes[mapRoute].success.body.stations.map(({ stationId, slug, title, kind, archived = false }) => ({ stationId, slug, title, kind, archived }));
const stationsById = Object.fromEntries(stationSeeds.map(station => [station.stationId, station]));
const seedResources = [
  { resourceId: '55555555-5555-4555-8555-555555555555', station: stationsById['http-web'], title: 'MDN HTTP Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP', resourceType: 'documentation', description: 'A structured reference for HTTP concepts and headers.', status: 'pending', displayOrder: null, rejectionReason: null, submittedBy: { userId: '10000000-0000-4000-8000-000000000001', displayName: 'Nour Ibrahim' }, reviewedBy: null, submittedAt: '2026-12-10T09:15:00.000Z', reviewedAt: null, provenance: { sourceRoadmap: null, sourceTopicSlug: null, selectionMethod: null } },
  { resourceId: 'advisor-resource-git-2', station: stationsById.git, title: 'Pro Git Book', url: 'https://git-scm.com/book/en/v2', resourceType: 'book', description: 'A free, comprehensive book about Git.', status: 'pending', displayOrder: null, rejectionReason: null, submittedBy: { userId: '10000000-0000-4000-8000-000000000002', displayName: 'Sara Hassan' }, reviewedBy: null, submittedAt: '2026-12-12T10:00:00.000Z', reviewedAt: null, provenance: { sourceRoadmap: null, sourceTopicSlug: null, selectionMethod: null } },
  { resourceId: 'advisor-resource-html-3', station: stationsById.html, title: 'HTML Living Standard', url: 'https://html.spec.whatwg.org/', resourceType: 'documentation', description: null, status: 'approved', displayOrder: 3, rejectionReason: null, submittedBy: { userId: '10000000-0000-4000-8000-000000000001', displayName: 'Nour Ibrahim' }, reviewedBy: { userId: '10000000-0000-4000-8000-000000000006', displayName: 'Mariam Adel' }, submittedAt: '2026-12-02T08:00:00.000Z', reviewedAt: '2026-12-03T08:00:00.000Z', provenance: { sourceRoadmap: null, sourceTopicSlug: null, selectionMethod: null } },
];
const questionSeeds = {
  'http-web': [{ questionId: 'advisor-http-q1', questionNumber: 1, questionText: 'Which protocol is commonly used to transfer web documents?', options: [{ optionIndex: 1, optionText: 'HTTP', isCorrect: true }, { optionIndex: 2, optionText: 'FTP', isCorrect: false }, { optionIndex: 3, optionText: 'SMTP', isCorrect: false }, { optionIndex: 4, optionText: 'SSH', isCorrect: false }] }],
  git: [{ questionId: 'advisor-git-q1', questionNumber: 1, questionText: 'Which command creates a new branch?', options: [{ optionIndex: 1, optionText: 'git branch', isCorrect: true }, { optionIndex: 2, optionText: 'git merge', isCorrect: false }, { optionIndex: 3, optionText: 'git status', isCorrect: false }, { optionIndex: 4, optionText: 'git log', isCorrect: false }] }],
};
const outcomeSeeds = { 'http-web': ['Explain the request and response cycle.', 'Identify common HTTP methods and status codes.'], git: ['Create and switch between branches.', 'Use commits to record project history.'], html: ['Use semantic elements to structure a page.'] };

function initialState() {
  return { resources: structuredClone(seedResources), questions: structuredClone(questionSeeds), outcomes: structuredClone(outcomeSeeds), nextId: 4 };
}
function state() { return readStored(stateKey, initialState()); }
export function pendingResourceReviews() {
  return state().resources.filter(resource => resource.status === 'pending');
}
function save(value) { storeValue(stateKey, value); }
function jsonError(status, code, message, details) { return HttpResponse.json({ error: { code, message, ...(details ? { details } : {}) } }, { status }); }
function authorize(request) {
  const session = readStored(sessionKey);
  if (!session || request.headers.get('Authorization') !== `Bearer ${session.accessToken}`) return { error: jsonError(401, 'UNAUTHORIZED', 'Sign in to continue.') };
  if (!['advisor', 'administrator'].includes(session.user?.role)) return { error: jsonError(403, 'INSUFFICIENT_PERMISSION', 'Advisor or administrator access is required.') };
  return { session };
}
function paginated(items, url) {
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1); const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20));
  const total = items.length; const totalPages = Math.ceil(total / limit);
  return { items: items.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 && total > 0 } };
}
function usersMatch(ref, id) { return !id || ref?.userId === id; }
function mapResponse(url) {
  const response = structuredClone(fixtureData.routes[mapRoute].success.body); const data = state();
  response.stations = response.stations.map(station => ({ ...station,
    learningOutcomes: (data.outcomes[station.stationId] || station.learningOutcomes.map(item => item.outcomeText)).map((outcomeText, index) => ({ outcomeNumber: index + 1, outcomeText })),
    resources: data.resources.filter(resource => resource.station.stationId === station.stationId && resource.status === 'approved')
      .sort((a, b) => a.displayOrder - b.displayOrder).map(({ resourceId, title, url, resourceType, description, displayOrder }) => ({ resourceId, title, url, resourceType, description, displayOrder })),
  }));
  const line = url.searchParams.get('line');
  // Let the shared map fixture handle lines outside the advisor demo.
  if (line && line !== 'frontend') return;
  if (!line) response.meta.filteredByLine = null;
  return HttpResponse.json(response);
}
function isValidQuestion(body) {
  return typeof body?.questionText === 'string' && body.questionText.trim() && Array.isArray(body.options) && body.options.length === 4
    && body.options.every(option => typeof option.optionText === 'string' && option.optionText.trim() && typeof option.isCorrect === 'boolean')
    && body.options.filter(option => option.isCorrect).length === 1
    && new Set(body.options.map(option => option.optionText.trim().toLocaleLowerCase())).size === 4;
}

export const advisorPortalFixtureHandlers = [
  http.get('*/api/v1/map/resources', ({ request }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const url = new URL(request.url); const params = url.searchParams; const current = state();
    const validStatus = ['pending', 'approved', 'rejected', 'all'].includes(params.get('status') || 'pending');
    if (!validStatus || Number(params.get('page') || 1) < 1 || Number(params.get('limit') || 20) > 50) return jsonError(400, 'VALIDATION_ERROR', 'Invalid resource filters.');
    const status = params.get('status') || 'pending'; const search = (params.get('search') || '').trim().toLocaleLowerCase();
    let filtered = current.resources.filter(item => (status === 'all' || item.status === status)
      && (!params.get('stationId') || item.station.stationId === params.get('stationId'))
      && usersMatch(item.submittedBy, params.get('submitterUserId')) && usersMatch(item.reviewedBy, params.get('reviewerUserId'))
      && (!search || `${item.title} ${item.url} ${item.description || ''}`.toLocaleLowerCase().includes(search)));
    filtered.sort((a, b) => {
      if (status === 'all' && (a.status === 'pending') !== (b.status === 'pending')) return a.status === 'pending' ? -1 : 1;
      if (a.status === 'pending' && b.status === 'pending') return a.submittedAt.localeCompare(b.submittedAt) || a.resourceId.localeCompare(b.resourceId);
      return (b.reviewedAt || '').localeCompare(a.reviewedAt || '') || b.resourceId.localeCompare(a.resourceId);
    });
    const result = paginated(filtered, url);
    return HttpResponse.json({ resources: result.items.map(({ provenance: _provenance, ...item }) => item), pagination: result.pagination });
  }),
  http.get('*/api/v1/map/resources/:resourceId', ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const item = state().resources.find(row => row.resourceId === params.resourceId);
    return item ? HttpResponse.json({ resource: structuredClone(item) }) : jsonError(404, 'RESOURCE_SUBMISSION_NOT_FOUND', 'The resource does not exist.');
  }),
  http.patch('*/api/v1/map/resources/:resourceId', async ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const body = await request.json().catch(() => null); const current = state(); const item = current.resources.find(row => row.resourceId === params.resourceId);
    if (!item) return jsonError(404, 'RESOURCE_SUBMISSION_NOT_FOUND', 'The resource does not exist.');
    if (item.status === 'rejected') return jsonError(409, 'RESOURCE_NOT_EDITABLE', 'Rejected resources cannot be edited.');
    const fields = ['title', 'url', 'resourceType', 'description'];
    if (!body || !Object.keys(body).length || Object.keys(body).some(key => !fields.includes(key))) return jsonError(400, 'VALIDATION_ERROR', 'Submit editable resource fields only.');
    if (body.title !== undefined && (typeof body.title !== 'string' || body.title.trim().length < 3 || body.title.trim().length > 200)) return jsonError(400, 'VALIDATION_ERROR', 'Title must contain 3–200 characters.');
    if (body.url !== undefined && (typeof body.url !== 'string' || !/^https:\/\//i.test(body.url))) return jsonError(400, 'VALIDATION_ERROR', 'URL must use HTTPS.');
    if (body.resourceType !== undefined && !['article', 'course', 'documentation', 'book', 'video', 'exercise', 'tool', 'other'].includes(body.resourceType)) return jsonError(400, 'VALIDATION_ERROR', 'Choose a supported resource type.');
    if (body.description !== undefined && body.description !== null && (typeof body.description !== 'string' || !body.description.trim() || body.description.length > 1000)) return jsonError(400, 'VALIDATION_ERROR', 'Description must contain up to 1000 characters.');
    const url = body.url?.trim() ?? item.url;
    if (current.resources.some(row => row.resourceId !== item.resourceId && row.station.stationId === item.station.stationId && row.status !== 'rejected' && row.url === url)) return jsonError(409, 'RESOURCE_ALREADY_SUBMITTED', 'This URL already exists for the station.');
    const next = { ...item, ...body, ...(body.title !== undefined ? { title: body.title.trim() } : {}), url, ...(typeof body.description === 'string' ? { description: body.description.trim() } : {}) };
    current.resources = current.resources.map(row => row.resourceId === item.resourceId ? next : row); save(current);
    return HttpResponse.json({ resource: { resourceId: next.resourceId, stationId: next.station.stationId, title: next.title, url: next.url, resourceType: next.resourceType, description: next.description, status: next.status }, changed: true });
  }),
  http.delete('*/api/v1/map/resources/:resourceId', ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const current = state(); const before = current.resources.length; current.resources = current.resources.filter(item => item.resourceId !== params.resourceId);
    if (current.resources.length === before) return jsonError(404, 'RESOURCE_SUBMISSION_NOT_FOUND', 'The resource does not exist.');
    save(current); return HttpResponse.json({ deleted: true });
  }),
  http.post('*/api/v1/map/resource-submissions/:resourceId/decision', async ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const body = await request.json().catch(() => null); const current = state(); const item = current.resources.find(row => row.resourceId === params.resourceId);
    if (!item) return jsonError(404, 'RESOURCE_SUBMISSION_NOT_FOUND', 'The resource does not exist.');
    if (item.status !== 'pending') return jsonError(409, 'RESOURCE_ALREADY_REVIEWED', 'This resource has already been reviewed.');
    if (body?.decision === 'rejected' && (typeof body.reason !== 'string' || body.reason.trim().length < 10 || body.reason.trim().length > 500)) return jsonError(400, 'VALIDATION_ERROR', 'Rejection reason must contain 10–500 characters.');
    if (!['approved', 'rejected'].includes(body?.decision) || (body.decision === 'approved' && Object.hasOwn(body, 'reason'))) return jsonError(400, 'VALIDATION_ERROR', 'Invalid review decision.');
    const displayOrder = body.decision === 'approved' ? Math.max(0, ...current.resources.filter(row => row.station.stationId === item.station.stationId && row.status === 'approved').map(row => row.displayOrder || 0)) + 1 : null;
    const reviewer = { userId: auth.session.user.userId, displayName: null }; const reviewedAt = new Date().toISOString();
    const next = { ...item, status: body.decision, displayOrder, rejectionReason: body.decision === 'rejected' ? body.reason.trim() : null, reviewedBy: reviewer, reviewedAt };
    current.resources = current.resources.map(row => row.resourceId === item.resourceId ? next : row); save(current);
    return HttpResponse.json({ submission: { resourceId: item.resourceId, stationId: item.station.stationId, status: next.status, displayOrder, rejectionReason: next.rejectionReason, reviewedBy: reviewer.userId, reviewedAt } });
  }),
  http.get('*/api/v1/map/stations/:stationId/questions', ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const current = state(); if (!stationSeeds.some(item => item.stationId === params.stationId)) return jsonError(404, 'STATION_NOT_FOUND', 'The station does not exist.');
    return HttpResponse.json({ stationId: params.stationId, questions: structuredClone(current.questions[params.stationId] || []) });
  }),
  http.post('*/api/v1/map/stations/:stationId/questions', async ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const body = await request.json().catch(() => null); const current = state(); const station = stationSeeds.find(item => item.stationId === params.stationId); const list = current.questions[params.stationId] || [];
    if (!station) return jsonError(404, 'STATION_NOT_FOUND', 'The station does not exist.');
    if (station.archived) return jsonError(409, 'STATION_ARCHIVED', 'Archived stations cannot be changed.');
    if (station.kind === 'start') return jsonError(409, 'QUIZ_NOT_ALLOWED', 'Starting stations cannot have quizzes.');
    if (!isValidQuestion(body)) return jsonError(400, 'VALIDATION_ERROR', 'A question needs text, four distinct options, and exactly one correct answer.');
    if (list.length >= 5) return jsonError(409, 'QUIZ_CAPACITY_REACHED', 'This station already has five questions.');
    const usedNumbers = new Set(list.map(item => item.questionNumber)); let questionNumber = 1; while (usedNumbers.has(questionNumber)) questionNumber += 1;
    const question = { questionId: `advisor-question-${current.nextId++}`, questionNumber, questionText: body.questionText.trim(), options: body.options.map((option, index) => ({ optionIndex: index + 1, optionText: option.optionText.trim(), isCorrect: option.isCorrect })) };
    current.questions[params.stationId] = [...list, question]; save(current); return HttpResponse.json({ question }, { status: 201 });
  }),
  http.patch('*/api/v1/map/questions/:questionId', async ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const body = await request.json().catch(() => null); const current = state(); const found = Object.entries(current.questions).flatMap(([stationId, questions]) => questions.map(question => ({ stationId, question }))).find(entry => entry.question.questionId === params.questionId);
    if (!found) return jsonError(404, 'STATION_QUESTION_NOT_FOUND', 'The question does not exist.');
    if (stationSeeds.find(item => item.stationId === found.stationId)?.archived) return jsonError(409, 'STATION_ARCHIVED', 'Archived stations cannot be changed.');
    if (!body || (!Object.hasOwn(body, 'questionText') && !Object.hasOwn(body, 'options')) || (body.options && !isValidQuestion({ questionText: body.questionText ?? found.question.questionText, options: body.options }))) return jsonError(400, 'VALIDATION_ERROR', 'Invalid question update.');
    const question = { ...found.question, ...(body.questionText !== undefined ? { questionText: body.questionText.trim() } : {}), ...(body.options ? { options: body.options.map((option, index) => ({ optionIndex: index + 1, optionText: option.optionText.trim(), isCorrect: option.isCorrect })) } : {}) };
    current.questions[found.stationId] = current.questions[found.stationId].map(item => item.questionId === question.questionId ? question : item); save(current); return HttpResponse.json(question);
  }),
  http.delete('*/api/v1/map/questions/:questionId', ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const current = state(); let found = false; let stationId;
    current.questions = Object.fromEntries(Object.entries(current.questions).map(([key, questions]) => [key, questions.filter(question => { if (question.questionId === params.questionId) { found = true; stationId = key; } return question.questionId !== params.questionId; })]));
    if (!found) return jsonError(404, 'STATION_QUESTION_NOT_FOUND', 'The question does not exist.');
    if (stationSeeds.find(item => item.stationId === stationId)?.archived) return jsonError(409, 'STATION_ARCHIVED', 'Archived stations cannot be changed.');
    save(current); return new HttpResponse(null, { status: 204 });
  }),
  http.put('*/api/v1/map/stations/:stationId/outcomes', async ({ request, params }) => {
    const auth = authorize(request); if (auth.error) return auth.error;
    const body = await request.json().catch(() => null); const current = state();
    const station = stationSeeds.find(item => item.stationId === params.stationId);
    if (!station) return jsonError(404, 'STATION_NOT_FOUND', 'The station does not exist.');
    if (station.archived) return jsonError(409, 'STATION_ARCHIVED', 'Archived stations cannot be changed.');
    if (!Array.isArray(body?.outcomes) || !body.outcomes.length || body.outcomes.some(value => typeof value !== 'string' || !value.trim() || value.trim().length > 500) || new Set(body.outcomes.map(value => value.trim())).size !== body.outcomes.length) return jsonError(400, 'VALIDATION_ERROR', 'Provide at least one unique outcome of up to 500 characters.');
    current.outcomes[params.stationId] = body.outcomes.map(value => value.trim()); save(current);
    return HttpResponse.json({ stationId: params.stationId, outcomes: current.outcomes[params.stationId].map((outcomeText, index) => ({ outcomeNumber: index + 1, outcomeText })), changed: true });
  }),
  http.get('*/api/v1/map', ({ request }) => mapResponse(new URL(request.url))),
];
