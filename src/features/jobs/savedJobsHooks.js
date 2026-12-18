import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { getSavedJobStatuses, getSavedJobs } from './savedJobsApi';

const isJobId = value => typeof value === 'string' && /^\d+$/.test(value);

export function useSavedJobStatuses(jobs) {
  const session = useAuthSession();
  const ids = [...new Set(jobs.map(job => String(job?.id ?? '')).filter(isJobId))].sort();
  const query = useQuery({
    queryKey: ['saved-job-status', session?.userId ?? null, ids],
    queryFn: ({ signal }) => getSavedJobStatuses(ids, { signal }),
    enabled: Boolean(session && ids.length),
    staleTime: 30_000,
    retry: false,
  });
  return { ...query, savedIds: query.data?.savedIds ?? [] };
}

export function useSavedJobs() {
  const session = useAuthSession();
  return useInfiniteQuery({
    queryKey: ['saved-jobs', session?.userId ?? null],
    queryFn: ({ pageParam, signal }) => getSavedJobs({ before: pageParam, limit: 20, signal }),
    initialPageParam: undefined,
    getNextPageParam: lastPage => lastPage.nextBefore ?? undefined,
    enabled: Boolean(session),
    retry: false,
  });
}
