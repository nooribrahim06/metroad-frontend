import { apiClient, ApiError } from '../../shared/api/client';

const map = '/v1/map';
const id = value => typeof value === 'string' && value.trim().length > 0;
const fail = () => { throw new ApiError('The advisor API returned an unexpected response.', { code: 'INVALID_RESPONSE' }); };

export async function getAdvisorIdentity({ signal } = {}) {
  const data = await apiClient('/v1/auth/me', { authenticated: true, signal, cache: 'no-store' });
  if (!['advisor', 'administrator'].includes(data?.user?.role)) fail();
  return data.user;
}

export async function getResourceCatalog({ status = 'pending', stationId, search, submitterUserId, reviewerUserId, page = 1, limit = 20, signal } = {}) {
  const params = new URLSearchParams({ status, page: String(page), limit: String(limit) });
  for (const [key, value] of Object.entries({ stationId, search: search?.trim(), submitterUserId, reviewerUserId })) if (value) params.set(key, value);
  const data = await apiClient(`${map}/resources?${params}`, { authenticated: true, signal });
  if (!Array.isArray(data?.resources) || !data.pagination || data.resources.some(item => !id(item.resourceId) || !id(item.title) || !id(item.station?.stationId))) fail();
  return data;
}

export async function getModerationResource(resourceId, { signal } = {}) {
  const data = await apiClient(`${map}/resources/${encodeURIComponent(resourceId)}`, { authenticated: true, signal });
  if (!data?.resource || data.resource.resourceId !== resourceId) fail();
  return data.resource;
}

export async function correctModerationResource(resourceId, fields) {
  return apiClient(`${map}/resources/${encodeURIComponent(resourceId)}`, { authenticated: true, method: 'PATCH', body: fields });
}

export async function deleteModerationResource(resourceId) {
  return apiClient(`${map}/resources/${encodeURIComponent(resourceId)}`, { authenticated: true, method: 'DELETE' });
}

export async function decideModerationResource(resourceId, decision, reason) {
  const body = decision === 'rejected' ? { decision, reason: reason.trim() } : { decision };
  return apiClient(`${map}/resource-submissions/${encodeURIComponent(resourceId)}/decision`, { authenticated: true, method: 'POST', body });
}

export async function getManagedQuestions(stationId, { signal } = {}) {
  const data = await apiClient(`${map}/stations/${encodeURIComponent(stationId)}/questions`, { authenticated: true, signal });
  if (data?.stationId !== stationId || !Array.isArray(data.questions)) fail();
  return data;
}

export async function createManagedQuestion(stationId, question) {
  return apiClient(`${map}/stations/${encodeURIComponent(stationId)}/questions`, { authenticated: true, method: 'POST', body: question });
}

export async function updateManagedQuestion(questionId, question) {
  return apiClient(`${map}/questions/${encodeURIComponent(questionId)}`, { authenticated: true, method: 'PATCH', body: question });
}

export async function deleteManagedQuestion(questionId) {
  return apiClient(`${map}/questions/${encodeURIComponent(questionId)}`, { authenticated: true, method: 'DELETE' });
}

export async function replaceStationOutcomes(stationId, outcomes) {
  return apiClient(`${map}/stations/${encodeURIComponent(stationId)}/outcomes`, { authenticated: true, method: 'PUT', body: { outcomes } });
}
