import { expect, it } from 'vitest';
import { getLearningMap } from './api';
import { buildLearningGraph } from './graph';
import { layoutLearningGraph } from './layout';
import { layoutMetro } from './metroLayout';
import { layOutPath } from './pathLayout';

it('spaces every stop evenly in each individual path, including interchanges', async () => {
  const layout = await layoutLearningGraph(buildLearningGraph(await getLearningMap()));
  for (const line of layout.lines) {
    const { nodes, edges } = layOutPath(layout, line);
    expect(nodes.map(({ id }) => id)).toEqual(line.stationIds);
    nodes.forEach(({ position }, index) => {
      expect(position).toEqual({ x: index * 186, y: 0 });
    });
    edges.forEach(({ paths }, index) => {
      const source = nodes[index];
      const target = nodes[index + 1];
      expect(paths).toEqual([[
        { x: source.position.x + source.width, y: source.height / 2 },
        { x: target.position.x, y: target.height / 2 },
      ]]);
    });
  }
});

it('positions every station once and routes each edge in the full map', async () => {
  const graph = buildLearningGraph(await getLearningMap());
  const { nodes, edges } = await layoutLearningGraph(graph);

  expect(nodes.map(({ id }) => id)).toEqual(graph.nodes.map(({ id }) => id));
  expect(edges).toHaveLength(graph.edges.length);
  for (const { position } of nodes) {
    expect(Number.isFinite(position.x) && Number.isFinite(position.y)).toBe(true);
  }

  for (const edge of edges) {
    expect(edge.paths).toHaveLength(1);

    const [points] = edge.paths;
    expect(points.length).toBeGreaterThanOrEqual(2);
    for (const [index, point] of points.slice(1).entries()) {
      const previousPoint = points[index];
      const axisDelta = Math.min(Math.abs(point.x - previousPoint.x), Math.abs(point.y - previousPoint.y));
      expect(axisDelta).toBeLessThan(0.000001);
    }
  }
});

it('lays out an inserted station and routes the two new connections', async () => {
  const map = await getLearningMap();
  map.stations.push({ id: 'html-forms', name: 'HTML Forms' });
  const frontend = map.lines.find(({ id }) => id === 'frontend').stationIds;
  frontend.splice(frontend.indexOf('css'), 0, 'html-forms');

  const { nodes, edges } = await layoutLearningGraph(buildLearningGraph(map));
  const columnByStation = new Map(nodes.map(({ id, position }) => [id, position.x]));
  expect(Number.isFinite(columnByStation.get('html-forms'))).toBe(true);
  expect(edges).not.toContainEqual(expect.objectContaining({ source: 'html', target: 'css' }));
  expect(edges).toEqual(expect.arrayContaining([
    expect.objectContaining({ source: 'html', target: 'html-forms', paths: expect.any(Array) }),
    expect.objectContaining({ source: 'html-forms', target: 'css', paths: expect.any(Array) }),
  ]));
});

it('separates distinct stations that have identical logical coordinates', async () => {
  const map = await getLearningMap();
  const first = map.stations.find(({ id }) => id === 'caching');
  const second = map.stations.find(({ id }) => id === 'ci-cd');
  expect([first.gridColumn, first.gridRow]).toEqual([second.gridColumn, second.gridRow]);

  const layout = await layoutMetro(map);
  const caching = layout.points.find(({ id }) => id === first.id);
  const ci = layout.points.find(({ id }) => id === second.id);
  expect(caching.y).not.toBe(ci.y);
});
