import { createElement } from 'react';
import { apiClient, ApiError } from '../../shared/api/client';
import { CountryFlag } from './components/CountryFlag';
import { TechnologyIcon } from './components/TechnologyIcon';

function invalidResponse() {
  throw new ApiError('The insights service returned unexpected filter options.', { code: 'INVALID_RESPONSE' });
}

export async function getInsightFilters({ signal } = {}) {
  const data = await apiClient('/v1/insights/filters', { signal });
  const validOptions = (items, key, valueType) => Array.isArray(items) && items.every((item) => item
    && (valueType === 'number' ? Number.isInteger(item[key]) : typeof item[key] === 'string' && item[key].length > 0)
    && typeof item.name === 'string' && item.name.length > 0);

  if (!data || !Array.isArray(data.years) || !data.years.every((year) => Number.isInteger(year) && year > 0)
    || !validOptions(data.countries, 'code', 'string')
    || !validOptions(data.roles, 'slug', 'string')
    || !validOptions(data.technologies, 'id', 'number')
    || !Array.isArray(data.orgSizes) || !data.orgSizes.every((item) => item
      && Number.isInteger(item.id) && typeof item.label === 'string' && item.label.length > 0)) invalidResponse();

  return data;
}

const asOptions = (items, valueKey, labelKey = 'name', allLabel, prefixForItem) => [
  { value: '', label: allLabel },
  ...items.map((item) => ({ value: String(item[valueKey]), label: item[labelKey], prefix: prefixForItem?.(item) })),
];

export function makeInsightFilterOptions(filters) {
  const years = [...filters.years].sort((a, b) => a - b);
  const yearOptions = [
    { value: '', label: 'All years' },
    ...years.map((year) => ({ value: String(year), label: String(year) })),
  ];
  return {
    year: yearOptions,
    country: asOptions(filters.countries, 'code', 'name', 'All countries', (item) => createElement(CountryFlag, { code: item.code })),
    role: asOptions(filters.roles, 'slug', 'name', 'All career roles'),
    technology: asOptions(filters.technologies, 'id', 'name', 'All technologies', (item) => createElement(TechnologyIcon, {
      slug: item.slug,
      name: item.name,
      category: item.category,
    })),
    orgSize: asOptions(filters.orgSizes, 'id', 'label', 'All organization sizes'),
  };
}
