import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { getSalaryAnalytics } from './analyticsApi';

const FILTER_KEYS = ['year', 'country', 'role', 'technology', 'orgSize', 'fromYear', 'toYear'];

export function useSalaryAnalytics() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? '']));
  const query = useQuery({
    queryKey: ['salary-analytics', filters],
    queryFn: ({ signal }) => getSalaryAnalytics(filters, { signal }),
    staleTime: 60_000,
  });

  function applyFilters(values) {
    const next = new URLSearchParams();
    FILTER_KEYS.forEach((key) => {
      const value = values[key]?.trim();
      if (value) next.set(key, value);
    });
    setSearchParams(next);
  }

  return { ...query, filters, applyFilters, search: searchParams.toString() ? `?${searchParams}` : '' };
}
