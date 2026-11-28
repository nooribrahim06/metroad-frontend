import { http, HttpResponse } from 'msw';
import { gradeQuizFixture, quizFixture } from './assessments';
import { mapFixture, prerequisiteFixture, stationById, stationFixture } from './fixtures';

const mapPath = '*/v1/map';
const stationPath = `${mapPath}/stations/:stationId`;

function apiError(status, code, message) {
  return HttpResponse.json({ error: { code, message, details: null } }, { status });
}

function stationNotFound(stationId) {
  return apiError(404, 'STATION_NOT_FOUND', `No map station was found for ID '${stationId}'.`);
}

function quizNotFound(stationId) {
  return apiError(404, 'QUIZ_NOT_FOUND', `Station '${stationId}' does not have a quiz.`);
}

export const learningMapHandlers = [
  http.get(mapPath, ({ request }) => {
    const { searchParams } = new URL(request.url);
    const filters = searchParams.getAll('line');
    const line = filters[0]?.trim() ?? null;
    if (filters.length > 1 || line === '' || [...searchParams.keys()].some((key) => key !== 'line')) {
      return apiError(400, 'VALIDATION_ERROR', 'Provide at most one non-empty line slug.');
    }
    const map = mapFixture(line);
    return map ? HttpResponse.json(map) : apiError(404, 'LINE_NOT_FOUND', `No map line was found for slug '${line}'.`);
  }),
  http.get(stationPath, ({ params: { stationId } }) => {
    const detail = stationFixture(stationId);
    return detail ? HttpResponse.json(detail) : stationNotFound(stationId);
  }),
  http.get(`${stationPath}/prerequisites-map`, ({ params: { stationId } }) => {
    const graph = prerequisiteFixture(stationId);
    return graph ? HttpResponse.json(graph) : stationNotFound(stationId);
  }),
  http.get(`${stationPath}/quiz`, ({ params: { stationId } }) => {
    if (!stationById.has(stationId)) return stationNotFound(stationId);
    const quiz = quizFixture(stationId);
    return quiz ? HttpResponse.json(quiz) : quizNotFound(stationId);
  }),
  http.post(`${stationPath}/quiz/submit`, async ({ params: { stationId }, request }) => {
    const station = stationById.get(stationId);
    if (!station) return stationNotFound(stationId);
    if (!station.hasQuiz) return quizNotFound(stationId);

    const { answers } = (await request.json().catch(() => null)) ?? {};
    const result = gradeQuizFixture(stationId, answers);
    return result ? HttpResponse.json(result)
      : apiError(400, 'VALIDATION_ERROR', 'Submit one valid answer for each quiz question.');
  }),
];
