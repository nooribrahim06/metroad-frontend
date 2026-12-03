import { buildLearningGraph } from './graph';

function segmentPath(from, to) {
  if (from.y === to.y) {
    return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  }
  if (from.x === to.x) {
    return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  }
  const middle = (from.x + to.x) / 2;
  return `M ${from.x} ${from.y} C ${middle} ${from.y} ${middle} ${to.y} ${to.x} ${to.y}`;
}

function schematicLayout({ stations, lines }) {
  const width = 1840;
  const height = 980;
  const padX = 80;
  const padY = 72;
  const usableWidth = width - padX * 2;
  const usableHeight = height - padY * 2;
  const minColumn = Math.min(0, ...stations.map(({ gridColumn }) => gridColumn));
  const maxColumn = Math.max(200, ...stations.map(({ gridColumn }) => gridColumn));
  const minRow = Math.min(0, ...stations.map(({ gridRow }) => gridRow));
  const maxRow = Math.max(90, ...stations.map(({ gridRow }) => gridRow));

  const points = stations.map((station) => {
    const xFraction = (station.gridColumn - minColumn) / (maxColumn - minColumn);
    const yFraction = (station.gridRow - minRow) / (maxRow - minRow);
    const columnStep = Math.round((station.gridColumn - minColumn) / 10);
    return {
      id: station.id,
      x: Math.round(padX + xFraction * usableWidth),
      y: Math.round(padY + yFraction * usableHeight),
      labelAbove: columnStep % 2 === 1,
      kind: station.kind,
    };
  });

  const pointsAtCoordinate = new Map();
  for (const point of points) {
    const key = `${point.x},${point.y}`;
    const group = pointsAtCoordinate.get(key) ?? [];
    group.push(point);
    pointsAtCoordinate.set(key, group);
  }
  for (const group of pointsAtCoordinate.values()) {
    if (group.length < 2) continue;
    group.forEach((point, index) => {
      const offset = index - (group.length - 1) / 2;
      point.y += offset * 48;
      point.labelAbove = offset < 0;
    });
  }

  const byId = new Map(points.map((point) => [point.id, point]));
  const routes = lines.map((line) => ({
    lineId: line.id,
    stops: line.stationIds.filter((id) => byId.has(id)),
    total: line.stationIds.length,
  }));

  if (!routes.some(({ stops }) => stops.length) || routes.some(({ stops, total }) => stops.length < Math.min(2, total))) {
    return null;
  }

  const segments = new Map();
  for (const { lineId, stops } of routes) {
    for (const [index, target] of stops.slice(1).entries()) {
      const source = stops[index];
      const from = byId.get(source);
      const to = byId.get(target);
      if (!from || !to) continue;

      const key = JSON.stringify([source, target].sort());
      const segment = segments.get(key) ?? { path: segmentPath(from, to), lineIds: [] };
      segment.lineIds.push(lineId);
      segments.set(key, segment);
    }
  }

  return { width, height, points, segments: [...segments.values()] };
}

async function automaticLayout(map) {
  const { layoutLearningGraph } = await import('./layout');
  const { nodes, edges } = await layoutLearningGraph(buildLearningGraph(map));
  const margin = 30;
  const points = nodes.map(({ id, position, width, height }) => ({
    id, x: position.x + width / 2 + margin, y: position.y + height / 2 + margin,
  }));
  const byId = new Map(points.map((point) => [point.id, point]));
  const width = Math.max(480, ...nodes.map((node) => node.position.x + node.width + margin * 2));
  const height = Math.max(260, ...nodes.map((node) => node.position.y + node.height + margin * 2));
  const segments = edges.map(({ source, target, lineId, paths }) => {
    const segmentPoints = paths.flatMap((path) => path.map(({ x, y }) => ({ x: x + margin, y: y + margin })));
    const vertices = [byId.get(source), ...segmentPoints, byId.get(target)].filter(Boolean);
    return { path: vertices.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'} ${x} ${y}`).join(' '), lineIds: [lineId], vertices };
  });
  return { width, height, points, segments, automatic: true };
}

export function layoutMetro(map, allStations = false) {
  return (allStations ? null : schematicLayout(map)) ?? automaticLayout(map);
}

export function getMetroLineBounds(layout, line) {
  const stationIds = new Set(line.stationIds);
  const stops = layout.points.filter(({ id }) => stationIds.has(id));
  if (!stops.length) return null;

  // The schematic curves stay within their endpoints. Automatic routes can bend beyond them.
  const bends = layout.segments.flatMap(({ lineIds, vertices }) => lineIds.includes(line.id) ? vertices ?? [] : []);
  const points = [...stops, ...bends];
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);

  return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}
