import { ApiError, apiClient } from '../../shared/api/client';
import { getAuthSession } from '../../shared/auth/session';

export function jobRecommendationsEnabled() {
  const path = import.meta.env.VITE_JOB_RECOMMENDATIONS_PATH;
  return import.meta.env.VITE_JOB_RECOMMENDATIONS_ENABLED === 'true'
    && typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && !path.includes('\\');
}
const text = value => typeof value === 'string' && value.trim().length > 0;
const optionalText = value => value === null || text(value);
const strings = value => Array.isArray(value) && value.every(text);
export function safeApplicationUrl(value) {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : null; }
  catch { return null; }
}

export async function getJobRecommendations({ signal } = {}) {
  if (!getAuthSession()) throw new ApiError('Sign in to view your recommendations.', { status: 401, code: 'UNAUTHORIZED' });
  if (!jobRecommendationsEnabled()) throw new ApiError('Career recommendations are not available yet.', { code: 'FEATURE_UNAVAILABLE' });
  const payload = await apiClient(import.meta.env.VITE_JOB_RECOMMENDATIONS_PATH, { signal, authenticated: true });
  const data = payload?.data ?? payload;
  const valid = ['ready', 'insufficient_profile', 'no_matches'].includes(data?.status)
    && (data.generatedAt === null || typeof data.generatedAt === 'string' && Number.isFinite(Date.parse(data.generatedAt)))
    && Array.isArray(data.recommendations)
    && (data.status === 'ready' ? data.recommendations.length > 0 : data.recommendations.length === 0)
    && data.recommendations.every(item => text(item?.id) && ['career_role', 'job_vacancy'].includes(item.type)
      && text(item.title) && text(item.description) && optionalText(item.reason)
      && strings(item.matchedSkills) && strings(item.skillsToDevelop) && optionalText(item.learningPathSlug)
      && optionalText(item.company) && optionalText(item.location)
      && (item.applicationUrl === null || text(item.applicationUrl) && safeApplicationUrl(item.applicationUrl))
      && (item.type !== 'career_role' || item.company === null && item.location === null && item.applicationUrl === null))
    && new Set(data.recommendations.map(item => item.id)).size === data.recommendations.length;
  if (!valid) throw new ApiError('The career recommendation service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  return data;
}
