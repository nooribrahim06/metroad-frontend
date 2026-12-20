import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { getCareerComparison } from './comparisonApi';

export function useCareerComparison() {
  const [params, navigate] = useSearchParams();
  const left = params.get('left') || 'backend';
  const other = params.get('right');
  const right = other && other !== left ? other : left === 'devops' ? 'frontend' : 'devops';
  // Both orientations share a cache entry. Only track labels survive a pair change.
  const query = useQuery({
    queryKey: ['career-comparison', ...[left, right].sort()],
    queryFn: ({ signal }) => getCareerComparison({ left, right }, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: (attempt, error) => error.status !== 400 && attempt < 1,
  });
  const data = query.isPlaceholderData ? null : query.data;
  const sides = [left, right].map(slug => [data?.left, data?.right].find(item => item?.slug === slug));
  return {
    left, right, sides, tracks: query.data?.tracks ?? [], data, query,
    change: (left, right) => navigate({ left, right }),
  };
}
