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

export async function getSalaryAnalytics(filters, { signal } = {}) {
  const { year, fromYear, toYear, country, role, technology, orgSize } = filters;
  const cohort = { year, country, role, technology, orgSize };
  const [distribution, experience, trend, technologies] = await Promise.all([
    get('salary-distribution', cohort, signal),
    get('salary-by-experience', cohort, signal),
    get('salary-trend', { fromYear, toYear, country, role, technology, orgSize }, signal),
    get('top-technologies', { ...cohort, limit: 10 }, signal),
  ]);

  const validDistribution = distribution && Number.isInteger(distribution.sampleSize)
    && distribution.currency === 'USD' && distribution.period === 'year'
    && ['p25', 'median', 'p75'].every((key) => validValue(distribution[key]))
    && typeof distribution.suppressed === 'boolean';
  const validExperience = experience && experience.currency === 'USD' && experience.period === 'year'
    && Array.isArray(experience.groups) && experience.groups.every((group) => group
      && Number.isInteger(group.bracketId) && typeof group.bracketLabel === 'string'
      && Number.isInteger(group.sampleSize) && validValue(group.medianSalary)
      && typeof group.suppressed === 'boolean');
  const validTrend = trend && trend.currency === 'USD' && trend.period === 'year'
    && Array.isArray(trend.years) && trend.years.every((point) => point
      && Number.isInteger(point.year) && Number.isInteger(point.sampleSize)
      && validValue(point.medianSalary) && typeof point.suppressed === 'boolean');
  const validTechnologies = technologies && Number.isInteger(technologies.cohortSize)
    && Array.isArray(technologies.technologies) && technologies.technologies.every((item) => item
      && Number.isInteger(item.techId) && typeof item.techName === 'string'
      && Number.isInteger(item.respondents) && Number.isInteger(item.denominator)
      && hasNumber(item.percentage));

  if (!validDistribution || !validExperience || !validTrend || !validTechnologies) invalidResponse();
  return { distribution, experience, trend, technologies };
}
