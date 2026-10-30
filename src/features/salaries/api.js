import { apiClient, ApiError } from '../../shared/api/client';
import { hasNumber } from './format';

function invalidResponse() {
  throw new ApiError('The salary service returned an unexpected response. Please try again.', { code: 'INVALID_RESPONSE' });
}

export async function getSalaryFilters({ signal } = {}) {
  const data = await apiClient('/careers/insights/filters', { signal });
  if (!data || !Array.isArray(data.years) || !Array.isArray(data.geographies)
    || !data.years.every((year) => Number.isInteger(year) && year > 0)
    || !data.geographies.every((entry) => entry && typeof entry.value === 'string' && typeof entry.label === 'string')) invalidResponse();
  return data;
}

export async function getSalaryInsights({ year, geography, signal }) {
  const search = new URLSearchParams({ year: String(year), geography });
  const data = await apiClient(`/careers/insights?${search}`, { signal });
  const validMetric = (value) => value === null || hasNumber(value);
  if (!data || data.surveyYear !== year || data.geography !== geography
    || data.currency !== 'USD' || data.salaryPeriod !== 'ANNUAL'
    || typeof data.isDemo !== 'boolean' || typeof data.geographyLabel !== 'string'
    || typeof data.source?.name !== 'string' || !Array.isArray(data.observations)
    || !data.observations.every((entry) => entry && typeof entry.careerSlug === 'string'
      && ['AVAILABLE', 'INSUFFICIENT_DATA', 'UNAVAILABLE'].includes(entry.status)
      && validMetric(entry.medianSalaryUsd) && validMetric(entry.meanProfessionalYears)
      && validMetric(entry.respondentCount)
      && validMetric(entry.salaryRespondentCount) && validMetric(entry.experienceRespondentCount))
    || new Set(data.observations.map((entry) => entry.careerSlug)).size !== data.observations.length) invalidResponse();
  return data;
}
