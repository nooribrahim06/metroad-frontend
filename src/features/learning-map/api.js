import { apiClient, ApiError } from '../../shared/api/client';

const mapUrl = '/v1/map';

const isId = (value) => typeof value === 'string' && value.trim().length > 0;
const isNatural = (value) => Number.isInteger(value) && value >= 0;
const hasUnique = (items, key) => new Set(items.map((item) => item[key])).size === items.length;

function requireResponse(valid) {
  if (!valid) {
    throw new ApiError('The learning map service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  }
}

function hasStationTitle(station) {
  return isId(station?.stationId) && isId(station.slug) && isId(station.title);
}

function hasLineTitle(line) {
  return isId(line?.lineId) && isId(line.slug) && isId(line.title);
}

function coordinatesAreValid(station) {
  return Number.isInteger(station.gridColumn) && Number.isInteger(station.gridRow);
}

function isMapStation(station) {
  return hasStationTitle(station) && coordinatesAreValid(station)
    && ['start', 'station', 'interchange', 'choice'].includes(station.kind)
    && typeof station.description === 'string' && isNatural(station.estimatedTimeMinutes)
    && ['beginner', 'intermediate', 'advanced'].includes(station.difficulty)
    && (station.topologicalRank === null || isNatural(station.topologicalRank))
    && Array.isArray(station.lineIds) && station.lineIds.every(isId)
    && typeof station.isTransferStation === 'boolean' && isNatural(station.prerequisiteCount)
    && Array.isArray(station.learningOutcomes) && station.learningOutcomes.every((outcome) =>
      isNatural(outcome?.outcomeNumber) && outcome.outcomeNumber > 0 && isId(outcome.outcomeText))
    && Array.isArray(station.resources) && station.resources.every(isResource)
    && hasValidQuizMetadata(station.quiz) && station.hasQuiz === station.quiz.available;
}

function stationUrl(stationId) {
  return `${mapUrl}/stations/${encodeURIComponent(stationId)}`;
}

export async function getLearningMap({ line, signal } = {}) {
  const path = line == null ? mapUrl : `${mapUrl}?${new URLSearchParams({ line })}`;
  const map = await apiClient(path, { signal });

  requireResponse(isNatural(map?.meta?.lineCount) && isNatural(map.meta.stationCount)
    && (map.meta.filteredByLine === null || isId(map.meta.filteredByLine))
    && Array.isArray(map.stations) && map.stations.every(isMapStation)
    && Array.isArray(map.lines) && map.lines.every(hasLineTitle)
    && hasUnique(map.stations, 'stationId') && hasUnique(map.lines, 'lineId') && hasUnique(map.lines, 'slug'));

  const stationIds = new Set(map.stations.map(({ stationId }) => stationId));
  requireResponse(map.lines.every((entry) => isNatural(entry.displayOrder)
    && Array.isArray(entry.careerRoles) && Array.isArray(entry.stops)
    && entry.stops.every((stop) => stationIds.has(stop?.stationId)
      && isNatural(stop.position) && typeof stop.isMandatory === 'boolean')
    && hasUnique(entry.stops, 'position') && hasUnique(entry.stops, 'stationId')));

  return {
    meta: map.meta,
    stations: map.stations.map((station) => ({ ...station, id: station.stationId, name: station.title })),
    lines: [...map.lines].sort((a, b) => a.displayOrder - b.displayOrder).map((entry) => {
      const stops = [...entry.stops].sort((a, b) => a.position - b.position);
      return { ...entry, id: entry.lineId, name: entry.title, stops, stationIds: stops.map(({ stationId }) => stationId) };
    }),
  };
}

function isResource(resource) {
  return isId(resource?.resourceId) && isId(resource.title) && isId(resource.resourceType)
    && isNatural(resource.displayOrder) && resource.displayOrder > 0
    && (resource.description === null || typeof resource.description === 'string')
    && typeof resource.url === 'string' && /^https?:\/\/[^\s]+$/i.test(resource.url);
}

function hasValidQuizMetadata(quiz) {
  if (quiz?.available === false) {
    return quiz.questionCount === 0 && quiz.passRequiredCorrect === null && quiz.passThresholdPercent === null;
  }
  return quiz?.available === true && isNatural(quiz.questionCount) && quiz.questionCount > 0
    && isNatural(quiz.passRequiredCorrect) && quiz.passRequiredCorrect <= quiz.questionCount
    && isNatural(quiz.passThresholdPercent) && quiz.passThresholdPercent <= 100;
}

export async function getStationPrerequisites(stationId, signal) {
  const graph = await apiClient(`${stationUrl(stationId)}/prerequisites-map`, { signal });
  requireResponse(graph?.targetStationId === stationId && isNatural(graph.maxLevel)
    && Array.isArray(graph.nodes) && graph.nodes.every((node) =>
      hasStationTitle(node) && isNatural(node.level) && node.level <= graph.maxLevel
      && node.isTarget === (node.stationId === stationId) && Array.isArray(node.lines) && node.lines.every(hasLineTitle))
    && hasUnique(graph.nodes, 'stationId') && Array.isArray(graph.edges));

  const levels = new Map(graph.nodes.map((node) => [node.stationId, node.level]));
  requireResponse(levels.get(stationId) === graph.maxLevel && graph.edges.every((edge) =>
    levels.get(edge?.source) < levels.get(edge?.target)));
  requireResponse(new Set(graph.edges.map(({ source, target }) =>
    JSON.stringify([source, target]))).size === graph.edges.length);

  const edges = graph.edges.map(({ source, target }) => ({ sourceStationId: source, targetStationId: target }));
  return { ...graph, edges };
}

export async function getStationQuiz(stationId, signal) {
  const quiz = await apiClient(`${stationUrl(stationId)}/quiz`, { signal });
  requireResponse(quiz?.stationId === stationId && quiz.questionCount === 5
    && quiz.passRequiredCorrect === 4 && quiz.passThresholdPercent === 80
    && Array.isArray(quiz.questions) && quiz.questions.length === quiz.questionCount
    && quiz.questions.every((question) => isId(question?.questionId) && isNatural(question.questionNumber)
      && isId(question.questionText) && Array.isArray(question.options) && question.options.length === 4
      && question.options.every((option) => Number.isInteger(option?.optionIndex)
        && option.optionIndex >= 1 && option.optionIndex <= 4 && isId(option.optionText))
      && hasUnique(question.options, 'optionIndex'))
    && hasUnique(quiz.questions, 'questionId') && hasUnique(quiz.questions, 'questionNumber'));

  return quiz;
}

export async function submitStationQuiz(stationId, answers) {
  const response = await apiClient(`${stationUrl(stationId)}/quiz/submit`, {
    method: 'POST', authenticated: true,
    body: { answers: answers.map(({ questionId, selectedOptionIndex }) => ({ questionId, selectedOptionIndex })) },
  });
  requireResponse(typeof response?.passed === 'boolean');
  const { passed, correctCount, questionCount, incorrectQuestionIds } = response;
  // Keep the earlier pass-only response usable during the backend rollout.
  if (correctCount === undefined && questionCount === undefined && incorrectQuestionIds === undefined) return { passed };
  requireResponse(questionCount === 5 && answers.length === questionCount
    && isNatural(correctCount) && correctCount <= questionCount
    && Array.isArray(incorrectQuestionIds) && new Set(incorrectQuestionIds).size === incorrectQuestionIds.length
    && incorrectQuestionIds.every(id => isId(id) && answers.some(answer => answer.questionId === id))
    && correctCount + incorrectQuestionIds.length === questionCount);
  return { passed, correctCount, questionCount, incorrectQuestionIds };
}

const isTimestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const isScore = value => Number.isInteger(value) && value >= 0 && value <= 100;
const statuses = ['pending', 'approved', 'rejected'];

export async function getMapProgress(signal) {
  const data = await apiClient(`${mapUrl}/progress`, { signal, authenticated: true });
  requireResponse(isNatural(data?.summary?.totalQuizStations) && isNatural(data.summary.verifiedStations)
    && data.summary.verifiedStations <= data.summary.totalQuizStations
    && Number.isFinite(data.summary.verificationPercent) && data.summary.verificationPercent >= 0
    && data.summary.verificationPercent <= 100 && Array.isArray(data.stations)
    && data.stations.every(row => isId(row?.stationId) && typeof row.verified === 'boolean'
      && isScore(row.quizScorePercent)
      && (row.verifiedAt === null || isTimestamp(row.verifiedAt))
      && row.verified === (row.verifiedAt !== null)) && hasUnique(data.stations, 'stationId'));
  return data;
}

export async function getMapRecommendations({ limit = 10, signal, map: suppliedMap } = {}) {
  const data = await apiClient(`${mapUrl}/recommendations`, { signal, authenticated: true });
  requireResponse(Array.isArray(data?.recommendations));
  // Older isolated UI fixtures still use the enriched view model. Live main
  // returns IDs and prerequisite readiness; its order is already ranked.
  if (Object.hasOwn(data, 'generatedAt')) {
    requireResponse(isTimestamp(data.generatedAt) && data.recommendations.every(item =>
      isNatural(item?.rank) && item.rank > 0 && hasStationTitle(item.station)
      && Array.isArray(item.station.lineIds) && item.station.lineIds.every(isId)
      && Array.isArray(item.reasonCodes) && item.reasonCodes.every(isId)
      && item.prerequisiteState?.isUnlocked === true && Array.isArray(item.prerequisiteState.missingStationIds)
      && item.prerequisiteState.missingStationIds.length === 0
      && Array.isArray(item.recommendedResources) && item.recommendedResources.every(resource =>
        isId(resource?.resourceId) && isId(resource.title) && /^https?:\/\/[^\s]+$/i.test(resource.url))));
    return data;
  }
  requireResponse(data.recommendations.length <= 3 && hasUnique(data.recommendations, 'stationId')
    && data.recommendations.every(item => isId(item?.stationId)
      && isNatural(item.completedPrerequisites) && isNatural(item.totalPrerequisites)
      && item.completedPrerequisites <= item.totalPrerequisites
      && (item.totalPrerequisites === 0
        ? item.readinessPercent === null
        : item.readinessPercent === Math.round(item.completedPrerequisites / item.totalPrerequisites * 100))));
  if (!data.recommendations.length) return { generatedAt: null, recommendations: [] };
  const map = suppliedMap || await getLearningMap({ signal });
  const byId = new Map(map.stations.map(station => [station.stationId, station]));
  requireResponse(data.recommendations.every(item => byId.has(item.stationId)));
  return {
    generatedAt: null,
    recommendations: data.recommendations.slice(0, limit).map((item, index) => ({
      ...item, rank: index + 1, station: byId.get(item.stationId),
      reasonCodes: [], recommendedResources: [],
      prerequisiteState: { isUnlocked: item.totalPrerequisites === item.completedPrerequisites, missingStationIds: null },
    })),
  };
}

export function describeStationRecommendation(item) {
  if (isNatural(item?.totalPrerequisites) && isNatural(item.completedPrerequisites)) {
    return item.totalPrerequisites === 0 ? 'A starting point with no quiz prerequisites.'
      : `${item.completedPrerequisites} of ${item.totalPrerequisites} quiz prerequisites verified · ${item.readinessPercent}% readiness.`;
  }
  const reasons = { MATCHES_CAREER_INTEREST: 'Matches your career interests.', PREREQUISITES_VERIFIED: 'You’ve verified the prerequisite skills.', NEXT_ON_LINE: 'A next step on your current path.', FOUNDATIONAL_STATION: 'Build a foundation for the skills ahead.', CONTINUE_CURRENT_LINE: 'Continue exploring your current line.' };
  return item?.reasonCodes?.map(code => reasons[code]).find(Boolean) || 'Suggested from your quiz progress and prerequisites.';
}

function validSubmission(item) {
  return isId(item?.resourceId) && isId(item.title) && isId(item.resourceType)
    && /^https:\/\/[^\s]+$/i.test(item.url) && statuses.includes(item.status)
    && (item.rejectionReason === null || typeof item.rejectionReason === 'string')
    && isTimestamp(item.submittedAt) && (item.reviewedAt === null || isTimestamp(item.reviewedAt));
}

export async function submitStationResource(stationId, { title, url, resourceType, description }) {
  const content = { title: title.trim(), url: url.trim(), resourceType };
  if (description?.trim()) content.description = description.trim();
  const data = await apiClient(`${stationUrl(stationId)}/resource-submissions`, { method: 'POST', authenticated: true, body: content });
  requireResponse(validSubmission(data?.submission) && data.submission.stationId === stationId && data.submission.status === 'pending');
  return data.submission;
}

export async function getResourceSubmissions({ review = false, status, stationId, page = 1, cursor, limit = 20, signal } = {}) {
  const query = new URLSearchParams({ limit });
  if (review && cursor) query.set('cursor', cursor);
  if (review && !cursor && page > 1) query.set('page', page);
  if (!review) query.set('page', page);
  if (!review && status) query.set('status', status);
  if (review && stationId) query.set('stationId', stationId);
  const data = await apiClient(`${mapUrl}/${review ? 'resource-reviews' : 'resource-submissions/me'}?${query}`, { signal, authenticated: true });
  requireResponse(Array.isArray(data?.submissions)
    && (review && Object.hasOwn(data, 'nextCursor')
      ? data.nextCursor === null || isId(data.nextCursor)
      : validSubmissionPagination(data.pagination, page, limit, data.submissions.length))
    && data.submissions.every(item => isId(item?.resourceId) && isId(item.title) && isId(item.resourceType)
      && /^https:\/\/[^\s]+$/i.test(item.url) && isTimestamp(item.submittedAt)
      && isId(item.station?.stationId) && isId(item.station.title)
      && (review ? (item.submittedBy === null || (isId(item.submittedBy?.userId)
        && (item.submittedBy.displayName === null || typeof item.submittedBy.displayName === 'string'))) : validSubmission(item))));
  return data;
}

function validSubmissionPagination(pagination, requestedPage, requestedLimit, itemCount) {
  return pagination?.page === requestedPage && pagination.limit === requestedLimit
    && isNatural(pagination.total) && isNatural(pagination.totalPages)
    && pagination.totalPages === Math.ceil(pagination.total / pagination.limit)
    && typeof pagination.hasNextPage === 'boolean' && typeof pagination.hasPreviousPage === 'boolean'
    && pagination.hasNextPage === (pagination.page < pagination.totalPages)
    && pagination.hasPreviousPage === (pagination.page > 1 && pagination.total > 0)
    && itemCount <= pagination.limit && itemCount <= pagination.total;
}

export async function decideResource(resourceId, decision, reason) {
  const body = decision === 'rejected' ? { decision, reason: reason.trim() } : { decision };
  const data = await apiClient(`${mapUrl}/resource-submissions/${encodeURIComponent(resourceId)}/decision`, { method: 'POST', authenticated: true, body });
  requireResponse(data?.submission?.resourceId === resourceId && data.submission.status === decision);
  return data.submission;
}
