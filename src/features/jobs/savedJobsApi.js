import { apiClient, ApiError } from '../../shared/api/client';

const JOBS_PATH = '/v1/jobs';
const isJobId = value => typeof value === 'string' && /^\d+$/.test(value);
const invalidResponse = () => { throw new ApiError('The saved jobs service returned an unexpected response.', { code: 'INVALID_RESPONSE' }); };

export async function getSavedJobStatuses(ids, { signal } = {}) {
  const uniqueIds = [...new Set(ids.map(String).filter(isJobId))];
  if (!uniqueIds.length) return { savedIds: [] };
  const batches = [];
  for (let index = 0; index < uniqueIds.length; index += 50) batches.push(uniqueIds.slice(index, index + 50));
  const responses = await Promise.all(batches.map(batch => apiClient(
    `${JOBS_PATH}/saved/status?${new URLSearchParams({ ids: batch.join(',') })}`,
    { authenticated: true, signal },
  )));
  const savedIds = responses.flatMap(data => {
    if (!Array.isArray(data?.savedIds) || data.savedIds.some(id => !isJobId(id))) invalidResponse();
    return data.savedIds;
  });
  const requestedIds = new Set(uniqueIds);
  if (savedIds.some(id => !requestedIds.has(id))) invalidResponse();
  return { savedIds: [...new Set(savedIds)] };
}

export async function setJobSaved(id, saved) {
  const jobId = String(id);
  if (!isJobId(jobId)) throw new ApiError('This job cannot be saved because its ID is invalid.', { code: 'INVALID_JOB_ID' });
  const data = await apiClient(`${JOBS_PATH}/${encodeURIComponent(jobId)}/save`, {
    authenticated: true,
    method: saved ? 'PUT' : 'DELETE',
  });
  if (data?.id !== jobId || data.saved !== saved) invalidResponse();
  return data;
}

export async function getSavedJobs({ before, limit = 20, signal } = {}) {
  if (!Number.isInteger(Number(limit)) || Number(limit) < 1 || Number(limit) > 50) {
    throw new ApiError('Saved jobs page size must be between 1 and 50.', { status: 400, code: 'INVALID_PAGINATION' });
  }
  if (before != null && typeof before !== 'string') {
    throw new ApiError('The saved jobs cursor is invalid.', { status: 400, code: 'INVALID_PAGINATION' });
  }
  const params = new URLSearchParams({ limit: String(limit) });
  if (before != null) params.set('before', before);
  const data = await apiClient(`${JOBS_PATH}/saved?${params}`, { authenticated: true, signal });
  if (!Array.isArray(data?.items) || !(data.nextBefore === null || typeof data.nextBefore === 'string')) invalidResponse();
  if (data.items.some(item => !item || !isJobId(item.id) || typeof item.savedAt !== 'string'
    || !Number.isFinite(Date.parse(item.savedAt)) || typeof item.isAvailable !== 'boolean')) invalidResponse();
  return data;
}
