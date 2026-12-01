import { expect, it } from 'vitest';
import { getLearningMap } from './api';
import { buildLearningGraph } from './graph';
import { layoutLearningGraph } from './layout';
import { positionMetroLabels } from './metroLabels';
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

it('leaves clearance outside the station selection ring when placing labels', () => {
  const canvas = document.createElement('div');
  Object.defineProperty(canvas, 'clientWidth', { value: 400 });
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 200, width: 400, height: 200 });

  const station = document.createElement('button');
  station.dataset.labelAbove = 'true';
  station.setAttribute('aria-pressed', 'true');
  const dot = document.createElement('span');
  dot.className = 'learning-map__station-dot';
  dot.getBoundingClientRect = () => ({ left: 192.5, top: 92.5, right: 207.5, bottom: 107.5, width: 15, height: 15 });
  const label = document.createElement('span');
  label.className = 'learning-map__map-label';
  label.textContent = 'Spreadsheets';
  label.style.lineHeight = '11px';
  label.getBoundingClientRect = () => ({ left: 170, top: 100, right: 230, bottom: 111, width: 60, height: 11 });

  station.append(dot, label);
  canvas.append(station);
  positionMetroLabels(canvas);

  const [, ty] = label.style.translate.split(' ').map(parseFloat);
  const labelBottomRelativeToCenter = ty + 11;
  // Dot radius is 7.5px and selection box-shadow extends 5px (12.5px from center).
  expect(labelBottomRelativeToCenter).toBeLessThanOrEqual(-13);
  expect(label).not.toHaveAttribute('data-label-hidden');
  expect(label.style.width).toBe('');
});

it('keeps every full station label visible even in crowded areas', () => {
  const canvas = document.createElement('div');
  Object.defineProperty(canvas, 'clientWidth', { value: 180 });
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 180, bottom: 90, width: 180, height: 90 });

  const labels = ['Authentication & Authorization', 'Retrieval-Augmented Generation', 'Security Foundations'].map((text, index) => {
    const station = document.createElement('button');
    station.dataset.labelAbove = 'false';
    const dot = document.createElement('span');
    dot.className = 'learning-map__station-dot';
    const cx = 45 + index * 32;
    dot.getBoundingClientRect = () => ({ left: cx - 7.5, top: 37.5, right: cx + 7.5, bottom: 52.5, width: 15, height: 15 });
    const label = document.createElement('span');
    label.className = 'learning-map__map-label';
    label.textContent = text;
    label.style.lineHeight = '11px';
    label.getBoundingClientRect = () => ({ left: 0, top: 0, right: 90, bottom: 22, width: 90, height: 22 });
    station.append(dot, label);
    canvas.append(station);
    return label;
  });

  positionMetroLabels(canvas);
  for (const label of labels) {
    expect(label).not.toHaveAttribute('data-label-hidden');
    expect(label.style.width).toBe('');
    expect(label.style.translate).not.toBe('');
  }
});
