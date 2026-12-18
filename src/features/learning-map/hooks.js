import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { supportsMapCapability } from '../../shared/auth/backendPolicy';
import { getLearningMap, getStationPrerequisites, getStationQuiz, getMapProgress, getMapRecommendations, getResourceSubmissions } from './api';

export function useLearningMap(line, { enabled = true } = {}) {
  return useQuery({
    enabled,
    queryKey: ['career-map', 'contract-v2', line ?? null],
    queryFn: ({ signal }) => getLearningMap({ line, signal }),
  });
}

export function useStationPrerequisites(stationId) {
  return useQuery({
    queryKey: ['map-station-prerequisites', stationId],
    queryFn: ({ signal }) => getStationPrerequisites(stationId, signal),
  });
}

export function useStationQuiz(stationId) {
  return useQuery({
    queryKey: ['map-station-quiz', stationId],
    queryFn: ({ signal }) => getStationQuiz(stationId, signal),
  });
}

export function useMapProgress() {
  const session = useAuthSession();
  return useQuery({
    queryKey: ['map-personal', session?.userId ?? null, 'progress'],
    queryFn: ({ signal }) => getMapProgress(signal),
    enabled: hasPermission(session, 'PROGRESS_TRACK_OWN'),
    staleTime: 30_000,
    retry: false,
  });
}

export function useMapRecommendations(limit = 10) {
  const session = useAuthSession();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['map-personal', session?.userId ?? null, 'recommendations', limit],
    queryFn: async ({ signal }) => {
      const map = await queryClient.ensureQueryData({ queryKey: ['career-map', 'contract-v2', null], queryFn: ({ signal }) => getLearningMap({ signal }) });
      return getMapRecommendations({ limit, signal, map });
    },
    enabled: hasPermission(session, 'RECOMMENDATION_VIEW_OWN') && supportsMapCapability('recommendations', session),
    staleTime: 30_000,
    retry: false,
  });
}

export function useResourceSubmissions({ review = false, status, stationId } = {}) {
  const session = useAuthSession();
  const backendReviewQueue = review && session?.source === 'backend';
  return useInfiniteQuery({
    queryKey: ['map-personal', session?.userId ?? null, review ? 'reviews' : 'submissions', backendReviewQueue ? 'page-v1' : review ? 'cursor-v1' : 'page-v1', status ?? null, stationId ?? null],
    queryFn: ({ pageParam, signal }) => getResourceSubmissions({ review, status, stationId, ...(review && !backendReviewQueue && typeof pageParam !== 'number' ? { cursor: pageParam } : { page: pageParam }), signal }),
    initialPageParam: review && !backendReviewQueue ? null : 1,
    getNextPageParam: page => review && Object.hasOwn(page, 'nextCursor')
      ? page.nextCursor ?? undefined
      : page.pagination.hasNextPage ? page.pagination.page + 1 : undefined,
    enabled: hasPermission(session, review ? 'RESOURCE_REVIEW_QUEUE_VIEW' : 'RESOURCE_SUBMISSION_VIEW_OWN') && (!review || supportsMapCapability('reviewQueue', session)),
    retry: false,
  });
}
