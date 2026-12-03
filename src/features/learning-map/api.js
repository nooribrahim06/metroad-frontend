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
  const response = await apiClient(`${stationUrl(stationId)}/quiz/submit`, { method: 'POST', body: { answers } });
  const { passed, incorrectQuestionIds } = response ?? {};
  requireResponse(typeof passed === 'boolean');
  if (incorrectQuestionIds === undefined && response.correctCount === undefined && response.questionCount === undefined) {
    return { passed };
  }

  const questionCount = answers.length;
  requireResponse(Array.isArray(incorrectQuestionIds) && incorrectQuestionIds.length <= questionCount
    && new Set(incorrectQuestionIds).size === incorrectQuestionIds.length
    && incorrectQuestionIds.every((id) => answers.some(({ questionId }) => id === questionId)));
  const correctCount = questionCount - incorrectQuestionIds.length;
  requireResponse((response.questionCount === undefined || response.questionCount === questionCount)
    && (response.correctCount === undefined || response.correctCount === correctCount));
  return { passed, correctCount, questionCount, incorrectQuestionIds };
}
