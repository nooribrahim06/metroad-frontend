import { apiClient } from '../../shared/api/client';

export function getJobs(params, { signal } = {}) {
  const query = params.toString();
  return apiClient(`v1/jobs${query ? `?${query}` : ''}`, { signal });
}

export function getJobFilters(params, { signal } = {}) {
  const query = new URLSearchParams(params);
  query.delete('sort');
  query.delete('limit');
  query.delete('cursor');
  return apiClient(`v1/jobs/filters${query.size ? `?${query}` : ''}`, { signal });
}

export function getJobDetails(id, { signal } = {}) {
  return apiClient(`v1/jobs/${encodeURIComponent(id)}`, { signal });
}
