import { apiClient, ApiError } from '../../shared/api/client';

const root = '/v1/map';
const stationPath = id => `${root}/stations/${encodeURIComponent(id)}`;
const pick = (value, fields) => Object.fromEntries(fields.filter(field => Object.hasOwn(value, field)).map(field => [field, value[field]]));
const lineFields = ['title', 'slug', 'colorHex', 'displayOrder', 'preferredLane'];
const stationFields = ['title', 'slug', 'description', 'kind', 'difficulty', 'gridColumn', 'gridRow', 'estimatedTimeMinutes'];
async function checkedRequest(path, options, validate) {
  const data = await apiClient(path, { authenticated: true, ...options });
  if (!validate(data)) throw new ApiError('The map editor returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  return data;
}

export function saveMapLine(id, fields) {
  return checkedRequest(id ? `${root}/lines/${encodeURIComponent(id)}` : `${root}/lines`, { method: id ? 'PATCH' : 'POST', body: pick(fields, lineFields) }, data => typeof data?.line?.lineId === 'string' && typeof data.line.title === 'string');
}
export function saveMapStation(id, fields) {
  return checkedRequest(id ? stationPath(id) : `${root}/stations`, { method: id ? 'PATCH' : 'POST', body: pick(fields, stationFields) }, data => typeof data?.station?.stationId === 'string' && typeof data.station.title === 'string');
}
export function archiveMapStation(id) {
  return apiClient(stationPath(id), { authenticated: true, method: 'DELETE' });
}
export function restoreMapStation(id) {
  return checkedRequest(`${stationPath(id)}/restore`, { method: 'POST' }, data => data?.station?.stationId === id);
}
export function replaceLineStops(id, stops) {
  return apiClient(`${root}/lines/${encodeURIComponent(id)}/stops`, { authenticated: true, method: 'PUT', body: { stops: stops.map(({ stationId, isMandatory }, index) => ({ stationId, isMandatory, position: index + 1 })) } });
}
export function replacePrerequisites(id, prerequisiteStationIds) {
  return apiClient(`${stationPath(id)}/prerequisites`, { authenticated: true, method: 'PUT', body: { prerequisiteStationIds } });
}
export function replaceLearningOutcomes(id, learningOutcomes) {
  return apiClient(`${stationPath(id)}/learning-outcomes`, { authenticated: true, method: 'PUT', body: { learningOutcomes: learningOutcomes.map((outcomeText, index) => ({ outcomeNumber: index + 1, outcomeText })) } });
}
export function reorderStationResources(id, resourceIds) {
  return apiClient(`${stationPath(id)}/resources/order`, { authenticated: true, method: 'PUT', body: { resourceIds } });
}
export async function getQuizDraft(id, signal) {
  const data = await apiClient(`${stationPath(id)}/quiz/draft`, { authenticated: true, signal });
  if (data?.stationId !== id || !['draft', 'published'].includes(data.status) || !Array.isArray(data.questions)
    || !data.questions.every(question => typeof question.questionId === 'string' && typeof question.questionText === 'string'
      && Array.isArray(question.options) && question.options.length === 4 && question.options.every(option => typeof option.optionText === 'string' && [1, 2, 3, 4].includes(option.optionIndex))
      && new Set(question.options.map(option => option.optionIndex)).size === 4
      && (question.correctOptionIndex !== undefined ? [1, 2, 3, 4].includes(question.correctOptionIndex) : question.options.filter(option => option.isCorrect).length === 1))
    || new Set(data.questions.map(question => question.questionId)).size !== data.questions.length) {
    throw new ApiError('The quiz editor returned unexpected data.', { code: 'INVALID_RESPONSE' });
  }
  return { ...data, questions: [...data.questions].sort((a, b) => a.questionNumber - b.questionNumber).map(question => ({ ...question, options: [...question.options].sort((a, b) => a.optionIndex - b.optionIndex) })) };
}
export function saveQuizQuestion(stationId, questionId, question) {
  return apiClient(questionId ? `${root}/quiz/questions/${encodeURIComponent(questionId)}` : `${stationPath(stationId)}/quiz/questions`, {
    authenticated: true, method: questionId ? 'PATCH' : 'POST',
    body: pick(question, ['questionText', 'options', 'correctOptionIndex']),
  });
}
export function deleteQuizQuestion(questionId) {
  return apiClient(`${root}/quiz/questions/${encodeURIComponent(questionId)}`, { authenticated: true, method: 'DELETE' });
}
export function publishStationQuiz(id) {
  return checkedRequest(`${stationPath(id)}/quiz/publish`, { method: 'POST' }, data => data?.stationId === id && data.status === 'published' && Number.isFinite(Date.parse(data.publishedAt)));
}
