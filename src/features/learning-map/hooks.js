import { useQuery } from '@tanstack/react-query';
import { getLearningMap, getStationDetails, getStationPrerequisites, getStationQuiz } from './api';

export function useLearningMap(line) {
  return useQuery({
    queryKey: ['map', { line: line ?? null }],
    queryFn: ({ signal }) => getLearningMap({ line, signal }),
  });
}

export function useStationDetails(stationId) {
  return useQuery({
    queryKey: ['map-station', stationId],
    queryFn: ({ signal }) => getStationDetails(stationId, signal),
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
