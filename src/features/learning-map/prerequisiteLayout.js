import ELK from 'elkjs/lib/elk.bundled.js';

export const DAG_NODE_WIDTH = 132;
export const DAG_NODE_HEIGHT = 124;
export const DAG_CIRCLE_RADIUS = 28;
export const DAG_CIRCLE_CENTER_Y = 30;

const DAG_PADDING = 28;
const CORNER_RADIUS = 12;

const elk = new ELK();

const dagLayoutOptions = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.edgeRouting': 'POLYLINE',
  'elk.spacing.nodeNode': '36',
  'elk.layered.spacing.nodeNodeBetweenLayers': '64',
  'elk.layered.spacing.edgeNodeBetweenLayers': '28',
  'elk.layered.spacing.edgeEdgeBetweenLayers': '16',
  'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.layered.mergeEdges': 'false',
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function pointAtDistanceBefore(from, to, distance) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length <= distance || length === 0) return { x: to.x, y: to.y - distance };
  const ratio = (length - distance) / length;
  return { x: from.x + dx * ratio, y: from.y + dy * ratio };
}

function buildRoundedPath(points) {
  if (points.length < 2) return '';
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let index = 1; index < points.length - 1; index++) {
    const prev = points[index - 1];
    const curr = points[index];
    const next = points[index + 1];

    const dIn = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const dOut = Math.hypot(next.x - curr.x, next.y - curr.y);
    const radius = Math.min(CORNER_RADIUS, dIn / 2, dOut / 2);
    if (radius < 1) {
      path += ` L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      continue;
    }

    const before = {
      x: curr.x - ((curr.x - prev.x) / dIn) * radius,
      y: curr.y - ((curr.y - prev.y) / dIn) * radius,
    };
    const after = {
      x: curr.x + ((next.x - curr.x) / dOut) * radius,
      y: curr.y + ((next.y - curr.y) / dOut) * radius,
    };
    path += ` L ${before.x.toFixed(1)} ${before.y.toFixed(1)} Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${after.x.toFixed(1)} ${after.y.toFixed(1)}`;
  }

  const last = points.at(-1);
  path += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return path;
}

export function layoutSingleNodeDag(graph) {
  if (!graph?.nodes?.length) {
    return { width: 0, height: 0, nodes: [], edges: [] };
  }

  const width = DAG_NODE_WIDTH + DAG_PADDING * 2;
  const height = DAG_NODE_HEIGHT + DAG_PADDING * 2;
  const nodes = graph.nodes.map((node, index) => ({
    ...node,
    x: DAG_PADDING,
    y: DAG_PADDING + index * (DAG_NODE_HEIGHT + 24),
    cx: DAG_PADDING + DAG_NODE_WIDTH / 2,
    cy: DAG_PADDING + index * (DAG_NODE_HEIGHT + 24) + DAG_CIRCLE_CENTER_Y,
  }));

  return { width, height, nodes, edges: [] };
}

export async function layoutPrerequisiteDag(graph) {
  if (!graph?.nodes?.length) {
    return { width: 0, height: 0, nodes: [], edges: [] };
  }
  if (!graph.edges?.length) {
    return layoutSingleNodeDag(graph);
  }

  const elkGraph = await elk.layout({
    id: `prereq-${graph.targetStationId}`,
    layoutOptions: dagLayoutOptions,
    children: graph.nodes.map(({ stationId }) => ({
      id: stationId,
      width: DAG_NODE_WIDTH,
      height: DAG_NODE_HEIGHT,
    })),
    edges: graph.edges.map(({ sourceStationId, targetStationId }, index) => ({
      id: `e-${index}`,
      sources: [sourceStationId],
      targets: [targetStationId],
    })),
  });

  const laidOutById = new Map((elkGraph.children ?? []).map((child) => [child.id, child]));
  const rawNodes = graph.nodes.map((node) => {
    const pos = laidOutById.get(node.stationId) ?? { x: 0, y: 0 };
    return { ...node, rawX: pos.x, rawY: pos.y };
  });

  const minX = Math.min(...rawNodes.map((n) => n.rawX));
  const minY = Math.min(...rawNodes.map((n) => n.rawY));
  const offsetX = DAG_PADDING - minX;
  const offsetY = DAG_PADDING - minY;

  const nodes = rawNodes.map(({ rawX, rawY, ...node }) => {
    const x = rawX + offsetX;
    const y = rawY + offsetY;
    return {
      ...node,
      x,
      y,
      cx: x + DAG_NODE_WIDTH / 2,
      cy: y + DAG_CIRCLE_CENTER_Y,
    };
  });

  const nodesById = new Map(nodes.map((node) => [node.stationId, node]));
  const maxRight = Math.max(...nodes.map((n) => n.x + DAG_NODE_WIDTH));
  const maxBottom = Math.max(...nodes.map((n) => n.y + DAG_NODE_HEIGHT));

  const sectionsByEdgeIndex = new Map(
    (elkGraph.edges ?? []).map((edge) => {
      const idx = Number(edge.id.slice(2));
      return [idx, edge.sections?.[0] ?? null];
    }),
  );

  const edges = graph.edges.map(({ sourceStationId, targetStationId }, index) => {
    const source = nodesById.get(sourceStationId);
    const target = nodesById.get(targetStationId);
    const section = sectionsByEdgeIndex.get(index);
    const bendPoints = (section?.bendPoints ?? []).map(({ x, y }) => ({
      x: x + offsetX,
      y: y + offsetY,
    }));

    const firstApproach = bendPoints[0] ?? { x: target.cx, y: target.cy };
    const lastApproach = bendPoints.at(-1) ?? {
      x: source.cx + clamp((target.cx - source.cx) * 0.14, -18, 18),
      y: source.y + DAG_NODE_HEIGHT - 2,
    };

    const startPoint = {
      x: source.cx + clamp((firstApproach.x - source.cx) * 0.14, -18, 18),
      y: source.y + DAG_NODE_HEIGHT - 2,
    };
    const targetCenter = { x: target.cx, y: target.cy };
    const endPoint = pointAtDistanceBefore(lastApproach, targetCenter, DAG_CIRCLE_RADIUS + 5);

    const vertices = [startPoint, ...bendPoints, endPoint];
    return {
      key: `${sourceStationId}->${targetStationId}`,
      sourceStationId,
      targetStationId,
      path: buildRoundedPath(vertices),
    };
  });

  return {
    width: Math.ceil(maxRight + DAG_PADDING),
    height: Math.ceil(maxBottom + DAG_PADDING),
    nodes,
    edges,
  };
}

export function collectAncestors(edges, startId) {
  const incomingByTarget = new Map();
  for (const edge of edges) {
    const incoming = incomingByTarget.get(edge.targetStationId) ?? [];
    incoming.push(edge);
    incomingByTarget.set(edge.targetStationId, incoming);
  }

  const nodeIds = new Set([startId]);
  const edgeKeys = new Set();
  const queue = [startId];

  while (queue.length > 0) {
    const current = queue.shift();
    for (const edge of incomingByTarget.get(current) ?? []) {
      edgeKeys.add(`${edge.sourceStationId}->${edge.targetStationId}`);
      if (!nodeIds.has(edge.sourceStationId)) {
        nodeIds.add(edge.sourceStationId);
        queue.push(edge.sourceStationId);
      }
    }
  }

  return { nodeIds, edgeKeys };
}

export function collectDirectDependents(edges, startId) {
  const nodeIds = new Set();
  const edgeKeys = new Set();
  for (const edge of edges) {
    if (edge.sourceStationId === startId) {
      nodeIds.add(edge.targetStationId);
      edgeKeys.add(`${edge.sourceStationId}->${edge.targetStationId}`);
    }
  }
  return { nodeIds, edgeKeys };
}
