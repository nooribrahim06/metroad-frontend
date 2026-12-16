import { useMemo } from 'react';

export function useRouteStations(map, slug) {
  return useMemo(() => {
    const line = map?.lines.find(item => item.slug === slug);
    if (!line) return { line, stations: [] };

    const byId = new Map(map.stations.map(station => [station.id, station]));
    const stations = line.stationIds.map(id => byId.get(id)).filter(Boolean);
    return { line, stations };
  }, [map, slug]);
}
