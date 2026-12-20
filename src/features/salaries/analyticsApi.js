import { apiClient, ApiError } from '../../shared/api/client';
import { hasNumber } from './format';

const BASE = '/v1/insights';
const validValue = (value) => value === null || hasNumber(value);

function invalidResponse() {
  throw new ApiError('The insights service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
}

function queryString(params) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) query.set(key, String(value));
  });
  return query.toString();
}

async function get(path, params, signal) {
  const search = queryString(params);
  try {
    return await apiClient(`${BASE}/${path}${search ? `?${search}` : ''}`, { signal });
  } catch (error) {
    if (error?.details?.error?.message) error.message = error.details.error.message;
    throw error;
  }
}

export async function getDistribution(params, signal) {
  const distribution = await get('salary-distribution', params, signal);
  const valid = distribution && Number.isInteger(distribution.sampleSize)
    && distribution.currency === 'USD' && distribution.period === 'year'
    && ['p25', 'median', 'p75'].every((key) => validValue(distribution[key]))
    && typeof distribution.suppressed === 'boolean';
  if (!valid) invalidResponse();
  return distribution;
}

export async function getExperience(params, signal) {
  const experience = await get('salary-by-experience', params, signal);
  const valid = experience && experience.currency === 'USD' && experience.period === 'year'
    && Array.isArray(experience.groups) && experience.groups.every((group) => group
      && Number.isInteger(group.bracketId) && typeof group.bracketLabel === 'string'
      && Number.isInteger(group.sampleSize) && validValue(group.medianSalary)
      && typeof group.suppressed === 'boolean');
  if (!valid) invalidResponse();
  return experience;
}

export async function getTrend(params, signal) {
  const trend = await get('salary-trend', params, signal);
  const valid = trend && trend.currency === 'USD' && trend.period === 'year'
    && Array.isArray(trend.years) && trend.years.every((point) => point
      && Number.isInteger(point.year) && Number.isInteger(point.sampleSize)
      && validValue(point.medianSalary) && typeof point.suppressed === 'boolean');
  if (!valid) invalidResponse();
  return trend;
}

export async function getTechnologies(params, signal) {
  const technologies = await get('top-technologies', params, signal);
  const valid = technologies && Number.isInteger(technologies.cohortSize)
    && Array.isArray(technologies.technologies) && technologies.technologies.every((item) => item
      && Number.isInteger(item.techId) && typeof item.techName === 'string' && typeof item.slug === 'string'
      && Number.isInteger(item.respondents) && Number.isInteger(item.denominator)
      && hasNumber(item.percentage));
  if (!valid) invalidResponse();
  return technologies;
}

export async function getSalaryAnalytics(filters, { signal } = {}) {
  const { year, country, role, technology, orgSize } = filters;
  const cohort = { year, country, role, technology, orgSize };
  const [distribution, experience, trend, technologies] = await Promise.all([
    getDistribution(cohort, signal),
    getExperience(cohort, signal),
    getTrend({ country, role, technology, orgSize }, signal),
    getTechnologies({ ...cohort, limit: 10 }, signal),
  ]);
  return { distribution, experience, trend, technologies };
}
