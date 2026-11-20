import { apiClient, ApiError } from '../../shared/api/client';
import { apiConfig } from '../../shared/api/config';
import { careerLines } from '../career-lines';
import { hasNumber } from './format';

function invalidResponse() {
  throw new ApiError('The insights service returned an unexpected comparison response.', { code: 'INVALID_RESPONSE' });
}

function isOptionalNumber(value) {
  return value === null || hasNumber(value);
}

function queryString(values) {
  const query = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) query.set(key, String(value));
  });
  return query.toString();
}

async function getInsight(path, filters, signal) {
  const search = queryString(filters);
  try {
    return await apiClient(`/v1/insights/${path}${search ? `?${search}` : ''}`, { signal });
  } catch (error) {
    if (error?.details?.error?.message) error.message = error.details.error.message;
    throw error;
  }
}

export async function getCareerComparison(filters, { signal } = {}) {
  const comparisons = await Promise.all(careerLines.map(async (career) => {
    const roleFilters = { ...filters, role: career.slug };
    const [distribution, experience] = await Promise.all([
      getInsight('salary-distribution', roleFilters, signal),
      apiConfig.useMocks ? Promise.resolve(null) : getInsight('salary-by-experience', roleFilters, signal),
    ]);
    const valid = distribution && Number.isInteger(distribution.sampleSize) && distribution.sampleSize >= 0
      && distribution.currency === 'USD' && distribution.period === 'year'
      && ['p25', 'median', 'p75'].every((key) => isOptionalNumber(distribution[key]))
      && typeof distribution.suppressed === 'boolean';
    if (!valid) invalidResponse();
    if (experience) {
      const validExperience = experience.currency === 'USD' && experience.period === 'year'
        && Array.isArray(experience.groups) && experience.groups.every((group) => group
          && Number.isInteger(group.bracketId) && typeof group.bracketLabel === 'string'
          && Number.isInteger(group.sampleSize) && group.sampleSize >= 0
          && Number.isInteger(group.minYears) && (group.maxYears === null || Number.isInteger(group.maxYears))
          && (group.seniorityLabel === null || typeof group.seniorityLabel === 'string')
          && isOptionalNumber(group.medianSalary) && typeof group.suppressed === 'boolean');
      if (!validExperience) invalidResponse();
    }
    return { career, distribution, experience };
  }));
  return comparisons;
}
