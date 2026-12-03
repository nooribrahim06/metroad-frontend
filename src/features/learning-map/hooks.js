import { useQuery } from '@tanstack/react-query';
import { getLearningMap, getStationPrerequisites, getStationQuiz } from './api';

export function useLearningMap(line) {
  return useQuery({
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
