import { ApiError, apiClient } from '../../shared/api/client';
import { getAuthSession } from '../../shared/auth/session';

const DEFAULT_RECOMMENDATIONS_PATH = '/v1/jobs/recommendations';

export function jobRecommendationsPath() {
  const configured = import.meta.env.VITE_JOB_RECOMMENDATIONS_PATH;
  const path = typeof configured === 'string' && configured.trim()
    ? configured.trim()
    : DEFAULT_RECOMMENDATIONS_PATH;
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\') ? path : null;
}

export function jobRecommendationsEnabled() {
  if (import.meta.env.VITE_JOB_RECOMMENDATIONS_ENABLED === 'false') return false;
  return Boolean(jobRecommendationsPath());
}

const text = (value) => typeof value === 'string' && value.trim().length > 0;
const optionalString = (value) => value === undefined || value === null || typeof value === 'string';
const strings = (value) => Array.isArray(value) && value.every(text);
const optionalStrings = (value) => value === undefined || value === null || strings(value);

export function safeApplicationUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function formatMatchExplanation(item) {
  const role = Array.isArray(item?.matchedRoles) ? item.matchedRoles.find(text)?.trim() : null;
  const skills = Array.isArray(item?.matchedSkills)
    ? item.matchedSkills.filter(text).map((skill) => skill.trim()).slice(0, 2)
    : [];
  const parts = [role, ...skills].filter(Boolean);
  return parts.length > 0 ? `Matches ${parts.join(' · ')}` : null;
}

export function formatWorkMode(workMode) {
  if (!text(workMode)) return null;
  const normalized = workMode.trim().toUpperCase();
  if (normalized === 'REMOTE') return 'Remote';
  if (normalized === 'HYBRID') return 'Hybrid';
  if (normalized === 'ONSITE' || normalized === 'ON_SITE') return 'On-site';
  return workMode.trim();
}

function jobsBasePath() {
  const recPath = jobRecommendationsPath();
  if (!recPath) return '/v1/jobs';
  return recPath.endsWith('/recommendations')
    ? recPath.slice(0, -'/recommendations'.length) || '/v1/jobs'
    : '/v1/jobs';
}

export async function getJobRecommendations({ limit = 3, signal } = {}) {
  if (!getAuthSession()) {
    throw new ApiError('Sign in to view your recommendations.', { status: 401, code: 'UNAUTHORIZED' });
  }
  if (!jobRecommendationsEnabled()) {
    throw new ApiError('Job recommendations are not available yet.', { code: 'FEATURE_UNAVAILABLE' });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
    throw new ApiError('Invalid recommendation limit.', { status: 400, code: 'INVALID_REQUEST' });
  }

  const basePath = jobRecommendationsPath();
  const payload = await apiClient(`${basePath}?limit=${limit}`, { signal, authenticated: true });
  const data = payload?.data ?? payload;
  const valid = ['OK', 'NEEDS_PROFILE', 'NO_MATCHES'].includes(data?.status)
    && Array.isArray(data?.items)
    && (data.status === 'OK' ? data.items.length > 0 : data.items.length === 0)
    && data.items.every((item) => text(item?.id)
      && text(item?.title)
      && strings(item?.matchedSkills)
      && strings(item?.matchedRoles)
      && optionalStrings(item?.skills)
      && optionalStrings(item?.roles)
      && optionalString(item?.companyName)
      && optionalString(item?.source)
      && optionalString(item?.sourceName)
      && optionalString(item?.workMode))
    && new Set(data.items.map((item) => item.id)).size === data.items.length;

  if (!valid) {
    throw new ApiError('The job recommendation service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  }

  return data;
}

export async function getJobDetail(jobId, { signal } = {}) {
  if (!text(jobId)) {
    throw new ApiError('Invalid job identifier.', { status: 400, code: 'INVALID_REQUEST' });
  }
  const payload = await apiClient(`${jobsBasePath()}/${encodeURIComponent(jobId.trim())}`, { signal });
  const detail = payload?.data ?? payload?.job ?? payload;
  if (!detail || typeof detail !== 'object' || !text(detail.id) || !text(detail.title)) {
    throw new ApiError('The job service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  }

  return {
    ...detail,
    id: detail.id,
    title: detail.title,
    companyName: detail.companyName ?? null,
    source: detail.source ?? null,
    sourceName: detail.sourceName ?? null,
    workMode: detail.workMode ?? null,
    location: detail.location ?? detail.countryName ?? null,
    eligibility: detail.eligibility ?? null,
    description: detail.description ?? null,
    skills: Array.isArray(detail.skills) ? detail.skills.filter(text) : [],
    roles: Array.isArray(detail.roles) ? detail.roles.filter(text) : [],
    publishedAt: detail.publishedAt ?? null,
    applicationUrl: detail.applicationUrl ?? detail.applyUrl ?? detail.url ?? null,
  };
}
