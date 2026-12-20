import { apiClient, handleApiAuthFailure } from '../../shared/api/client';
import { getCurrentSession } from '../auth/authService';

const ADMIN = '/v1/admin';
const MAP = '/v1/map';

async function protectedRequest(path, options = {}, authRetried = false) {
  try {
    return await apiClient(path, options);
  } catch (error) {
    const method = (options.method || 'GET').toUpperCase();
    if (error?.status !== 401 || method === 'POST' || authRetried) throw error;
    try {
      await getCurrentSession();
    } catch {
      handleApiAuthFailure();
      throw error;
    }
    try {
      return await protectedRequest(path, options, true);
    } catch (retryError) {
      if (retryError?.status === 401) handleApiAuthFailure();
      throw retryError;
    }
  }
}

function queryString(values) {
  const query = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') query.set(key, String(value));
  });
  const encoded = query.toString();
  return encoded ? `?${encoded}` : '';
}

export const getAdminMe = (options = {}) => protectedRequest('/v1/auth/me', options);
export const getUsers = (params, options = {}) => protectedRequest(`${ADMIN}/users${queryString(params)}`, options);
export const getUser = (id, options = {}) => protectedRequest(`${ADMIN}/users/${encodeURIComponent(id)}`, options);
export const assignUserRole = (id, body) => protectedRequest(`${ADMIN}/users/${encodeURIComponent(id)}/role`, { method: 'PATCH', body });
export const setUserStatus = (id, body) => protectedRequest(`${ADMIN}/users/${encodeURIComponent(id)}/status`, { method: 'PATCH', body });
export const assignRecruiterCompany = (id, body) => protectedRequest(`${ADMIN}/users/${encodeURIComponent(id)}/company`, { method: 'PATCH', body });

export const getCompanies = (params, options = {}) => protectedRequest(`${ADMIN}/companies${queryString(params)}`, options);
export const getCompany = (slug, options = {}) => protectedRequest(`${ADMIN}/companies/${encodeURIComponent(slug)}`, options);
export const createCompany = (body) => protectedRequest(`${ADMIN}/companies`, { method: 'POST', body });
export const updateCompany = (slug, body) => protectedRequest(`${ADMIN}/companies/${encodeURIComponent(slug)}`, { method: 'PATCH', body });
export const deleteCompany = (slug) => protectedRequest(`${ADMIN}/companies/${encodeURIComponent(slug)}`, { method: 'DELETE' });

export const getTechnologies = (params, options = {}) => protectedRequest(`${ADMIN}/technologies${queryString(params)}`, options);
export const createTechnology = (body) => protectedRequest(`${ADMIN}/technologies`, { method: 'POST', body });
export const updateTechnology = (id, body) => protectedRequest(`${ADMIN}/technologies/${encodeURIComponent(id)}`, { method: 'PATCH', body });
export const deleteTechnology = (id) => protectedRequest(`${ADMIN}/technologies/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const getCareerRoles = (params, options = {}) => protectedRequest(`${ADMIN}/career-roles${queryString(params)}`, options);
export const createCareerRole = (body) => protectedRequest(`${ADMIN}/career-roles`, { method: 'POST', body });
export const updateCareerRole = (id, body) => protectedRequest(`${ADMIN}/career-roles/${encodeURIComponent(id)}`, { method: 'PATCH', body });
export const deleteCareerRole = (id) => protectedRequest(`${ADMIN}/career-roles/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const getResourceReviews = (params, options = {}) => protectedRequest(`${MAP}/resource-reviews${queryString(params)}`, options);
export const decideResourceReview = (id, body) => protectedRequest(`${MAP}/resource-submissions/${encodeURIComponent(id)}/decision`, { method: 'POST', body });

export const getAuditLogs = (params, options = {}) => protectedRequest(`${ADMIN}/audit-logs${queryString(params)}`, options);
export const getAuditLogOptions = (options = {}) => protectedRequest(`${ADMIN}/audit-logs/options`, options);
export const getAuditLog = (id, options = {}) => protectedRequest(`${ADMIN}/audit-logs/${encodeURIComponent(id)}`, options);

const JOBS = `${ADMIN}/jobs`;
export const getAdminJobsOverview = (options = {}) => protectedRequest(`${JOBS}/overview`, options);
export const getAdminJobSources = (options = {}) => protectedRequest(`${JOBS}/sources`, options);
export const getAdminJobRuns = (params = {}, options = {}) => protectedRequest(`${JOBS}/runs${queryString(params)}`, options);
export const setAdminJobSourceEnabled = (slug, isEnabled) => protectedRequest(`${JOBS}/sources/${encodeURIComponent(slug)}`, { method: 'PATCH', body: { isEnabled } });
export const requestAdminJobSourceSync = (slug) => protectedRequest(`${JOBS}/sources/${encodeURIComponent(slug)}/sync`, { method: 'POST' });
