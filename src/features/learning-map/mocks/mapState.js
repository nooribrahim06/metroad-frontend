import { mapFixture, prerequisiteFixture } from './fixtures';
import { quizDraftFixture } from './assessments';

const storageKey = 'devatlas:mock-map:v3';
let state;
export function getMockMapState() {
  if (state) return state;
  try { state = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
  if (!state?.map) {
    const map = structuredClone(mapFixture());
    state = { map, archived: [], submissions: [], progress: {}, quizzes: {}, prerequisites: {} };
    map.stations.forEach(station => {
      state.prerequisites[station.stationId] = prerequisiteFixture(station.stationId).edges.filter(edge => edge.target === station.stationId).map(edge => edge.source);
      state.quizzes[station.stationId] = quizDraftFixture(station.stationId);
    });
  }
  return state;
}
export function persistMockMap() {
  try { localStorage.setItem(storageKey, JSON.stringify(getMockMapState())); } catch { /* Storage is optional. */ }
}
export function resetMockMap() {
  state = undefined;
  try { localStorage.removeItem(storageKey); } catch { /* Storage is optional. */ }
}
export function activeStation(id) {
  const data = getMockMapState();
  return !data.archived.includes(id) && data.map.stations.find(station => station.stationId === id);
}
export function publicMap(lineSlug = null) {
  const data = getMockMapState();
  const chosenLine = data.map.lines.find(line => line.slug === lineSlug);
  if (lineSlug !== null && !chosenLine) return null;
  const lines = (chosenLine ? [chosenLine] : data.map.lines).map(line => ({ ...line, stops: line.stops.filter(stop => activeStation(stop.stationId)) }));
  const stations = data.map.stations.filter(station => activeStation(station.stationId) && (!chosenLine || chosenLine.stops.some(stop => stop.stationId === station.stationId)));
  return { meta: { lineCount: lines.length, stationCount: stations.length, filteredByLine: lineSlug }, lines, stations };
}
export function refreshMemberships() {
  const data = getMockMapState();
  data.map.stations.forEach(station => {
    station.lineIds = data.map.lines.filter(line => line.stops.some(stop => stop.stationId === station.stationId)).map(line => line.lineId);
    station.isTransferStation = station.lineIds.length > 1;
  });
}
export function prerequisiteGraph(id) {
  if (!activeStation(id)) return null;
  const data = getMockMapState();
  const levels = new Map(); const edges = [];
  function visit(current) {
    if (levels.has(current)) return levels.get(current);
    let level = 0;
    (data.prerequisites[current] ?? []).filter(source => activeStation(source)).forEach(source => {
      level = Math.max(level, visit(source) + 1); edges.push({ source, target: current });
    });
    levels.set(current, level); return level;
  }
  const maxLevel = visit(id);
  return { targetStationId: id, maxLevel, nodes: [...levels].map(([stationId, level]) => {
    const station = activeStation(stationId);
    return { ...station, level, isTarget: id === stationId, lines: station.lineIds.map(lineId => data.map.lines.find(line => line.lineId === lineId)) };
  }).sort((a, b) => a.level - b.level), edges };
}
