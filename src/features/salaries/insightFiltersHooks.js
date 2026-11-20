import { useQuery } from '@tanstack/react-query';
import { getInsightFilters } from './insightFiltersApi';

export function useInsightFilters() {
  return useQuery({
    queryKey: ['salary-insight-filters'],
    queryFn: ({ signal }) => getInsightFilters({ signal }),
    staleTime: 300_000,
  });
}
