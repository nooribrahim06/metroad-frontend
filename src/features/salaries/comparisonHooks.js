import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { getCareerComparison } from './comparisonApi';

const FILTER_KEYS = ['year', 'country'];

export function useCareerComparison() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = {
    year: searchParams.get('year') ?? '2026',
    country: searchParams.get('country') ?? '',
  };
  const query = useQuery({
    queryKey: ['salary-career-comparison', filters],
    queryFn: ({ signal }) => getCareerComparison(filters, { signal }),
    staleTime: 60_000,
  });

  function applyFilters(values) {
    const next = new URLSearchParams();
    FILTER_KEYS.forEach((key) => {
      if (values[key]) next.set(key, values[key]);
    });
    setSearchParams(next);
  }

  const search = new URLSearchParams();
  FILTER_KEYS.forEach((key) => {
    if (filters[key]) search.set(key, filters[key]);
  });

  return { ...query, filters, applyFilters, search: search.toString() ? `?${search}` : '' };
}
