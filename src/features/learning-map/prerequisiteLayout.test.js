import { describe, expect, it } from 'vitest';
import { getStationPrerequisites } from './api';
import {
  collectAncestors,
  collectDirectDependents,
  DAG_CIRCLE_CENTER_Y,
  DAG_CIRCLE_RADIUS,
  DAG_NODE_WIDTH,
  layoutPrerequisiteDag,
  layoutSingleNodeDag,
} from './prerequisiteLayout';

describe('prerequisiteLayout', () => {
  it('lays out a root station synchronously without edges', async () => {
    const graph = await getStationPrerequisites('frontend-start');
    const layout = layoutSingleNodeDag(graph);

    expect(layout.nodes).toHaveLength(1);
    expect(layout.edges).toEqual([]);
    expect(layout.width).toBeGreaterThan(DAG_NODE_WIDTH);
    expect(layout.nodes[0]).toMatchObject({
      stationId: 'frontend-start',
      isTarget: true,
    });
  });

  it('positions prerequisite nodes top-to-bottom with target below its prerequisites', async () => {
    const graph = await getStationPrerequisites('api-design');
    const layout = await layoutPrerequisiteDag(graph);

    expect(layout.nodes).toHaveLength(graph.nodes.length);
    expect(layout.edges).toHaveLength(graph.edges.length);

    const byId = new Map(layout.nodes.map((node) => [node.stationId, node]));
    for (const { sourceStationId, targetStationId } of graph.edges) {
      const source = byId.get(sourceStationId);
      const target = byId.get(targetStationId);
      expect(source.y).toBeLessThan(target.y);
    }

    for (const edge of layout.edges) {
      expect(edge.path.startsWith('M ')).toBe(true);
      const target = byId.get(edge.targetStationId);
      const match = edge.path.match(/L ([\d.]+) ([\d.]+)$/);
      expect(match).not.toBeNull();
      const endX = Number(match[1]);
      const endY = Number(match[2]);
      const distanceToCircleCenter = Math.hypot(
        endX - (target.x + DAG_NODE_WIDTH / 2),
        endY - (target.y + DAG_CIRCLE_CENTER_Y),
      );
      expect(distanceToCircleCenter).toBeCloseTo(DAG_CIRCLE_RADIUS + 5, 0);
    }
  });

  it('collects transitive ancestors and direct dependents for hover highlighting', async () => {
    const graph = await getStationPrerequisites('api-design');
    const ancestors = collectAncestors(graph.edges, 'sql');
    expect(ancestors.nodeIds.has('sql')).toBe(true);
    expect(ancestors.nodeIds.has('databases')).toBe(true);
    expect(ancestors.nodeIds.has('git')).toBe(true);
    expect(ancestors.nodeIds.has('api-design')).toBe(false);

    const dependents = collectDirectDependents(graph.edges, 'sql');
    expect(dependents.nodeIds.has('api-design')).toBe(true);
    expect(dependents.edgeKeys.has('sql->api-design')).toBe(true);
  });
});
