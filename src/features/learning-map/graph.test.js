import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { server } from '../../mocks/server';
import { apiClient } from '../../shared/api/client';
import { getLearningMap, getStationDetails, getStationPrerequisites, getStationQuiz, submitStationQuiz } from './api';
import { buildLearningGraph } from './graph';
import { mapFixture } from './mocks/fixtures';

it('loads a compact map and connects consecutive stops with one copy of each shared station', async () => {
  const map = await getLearningMap();
  const { nodes, edges } = buildLearningGraph(map);

  expect(map.meta).toEqual({ lineCount: 10, stationCount: 92, filteredByLine: null });
  expect(nodes).toHaveLength(92);
  expect(nodes.filter(({ id }) => id === 'git')).toHaveLength(1);
  expect(nodes.find(({ id }) => id === 'git')).not.toHaveProperty('topics');
  expect(map).not.toHaveProperty('edges');
  expect(new Set(edges.filter(({ source, target }) => source === 'git' || target === 'git')
    .map(({ lineId }) => lineId)).size).toBeGreaterThan(1);

  expect(map.lines.flatMap(({ stops }) => stops)).toHaveLength(122);
  for (const line of map.lines) {
    const lineEdges = edges.filter(({ lineId }) => lineId === line.id);
    expect(lineEdges.map(({ source }) => source)).toEqual(line.stationIds.slice(0, -1));
    expect(lineEdges.map(({ target }) => target)).toEqual(line.stationIds.slice(1));
  }
});

it('filters by slug and preserves shared memberships outside the returned line', async () => {
  const filtered = await getLearningMap({ line: 'backend' });
  expect(filtered.meta).toEqual({ lineCount: 1, stationCount: 16, filteredByLine: 'backend' });
  expect(filtered.lines.map(({ slug }) => slug)).toEqual(['backend']);
  expect(filtered.stations.find(({ id }) => id === 'git').lineIds).toContain('devops');
  await expect(getLearningMap({ line: 'missing' })).rejects.toMatchObject({ status: 404, code: 'LINE_NOT_FOUND' });
  await expect(getLearningMap({ line: '' })).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
});

it('replaces a connection when the API inserts a station between two others', async () => {
  const response = structuredClone(mapFixture());
  const frontend = response.lines.find(({ slug }) => slug === 'frontend');
  const afterCss = frontend.stops.findIndex(({ stationId }) => stationId === 'css') + 1;
  const nextStation = frontend.stops[afterCss].stationId;
  const css = response.stations.find(({ stationId }) => stationId === 'css');
  response.stations.push({ ...css, stationId: 'css-grid', slug: 'css-grid', title: 'CSS Grid' });
  response.meta.stationCount++;
  frontend.stops.splice(afterCss, 0, { stationId: 'css-grid', isMandatory: true });
  frontend.stops.forEach((stop, index) => { stop.position = index + 1; });
  server.use(http.get('*/v1/map', () => HttpResponse.json(response)));

  const { nodes, edges } = buildLearningGraph(await getLearningMap());
  const frontendEdges = edges.filter(({ lineId }) => lineId === 'frontend');

  expect(nodes).toHaveLength(response.stations.length);
  expect(frontendEdges).toEqual(expect.arrayContaining([
    expect.objectContaining({ source: 'css', target: 'css-grid' }),
    expect.objectContaining({ source: 'css-grid', target: nextStation }),
  ]));
  expect(frontendEdges).not.toContainEqual(expect.objectContaining({ source: 'css', target: nextStation }));
});

it('rejects a map containing an unknown stop and details with a missing relationship array', async () => {
  const response = structuredClone(mapFixture());
  response.lines[0].stops[0].stationId = 'missing';
  server.use(
    http.get('*/v1/map', () => HttpResponse.json(response)),
    http.get('*/v1/map/stations/git', () => HttpResponse.json({ station: { stationId: 'git', slug: 'git', title: 'Git' } })),
  );

  await expect(getLearningMap()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  await expect(getStationDetails('git')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
});

it('loads detail-only data and serves a cross-line prerequisite graph with consistent levels', async () => {
  const detail = await getStationDetails('git');
  expect(detail.learningOutcomes.map(({ outcomeNumber }) => outcomeNumber)).toEqual([1, 2]);
  expect(detail.topics.some(({ parentTopicId }) => parentTopicId !== null)).toBe(true);
  expect(detail.quiz).toMatchObject({ available: true, questionCount: 5, passRequiredCorrect: 4 });
  expect(detail.station).not.toHaveProperty('prerequisites');
  expect(detail.resources[0]).not.toHaveProperty('status');

  const graph = await getStationPrerequisites('api-design');
  expect(graph.nodes.filter(({ isTarget }) => isTarget)).toEqual([
    expect.objectContaining({ stationId: 'api-design', level: graph.maxLevel }),
  ]);
  const byId = new Map(graph.nodes.map((node) => [node.stationId, node]));
  expect(byId.size).toBe(graph.nodes.length);
  expect(byId.has('nodejs')).toBe(true);
  expect(graph.edges.filter(({ sourceStationId }) => sourceStationId === 'git').length).toBeGreaterThan(1);
  expect(graph.edges.every(({ sourceStationId, targetStationId }) =>
    byId.get(sourceStationId).level < byId.get(targetStationId).level)).toBe(true);

  const root = await getStationPrerequisites('frontend-start');
  expect(root).toMatchObject({ targetStationId: 'frontend-start', maxLevel: 0, edges: [] });
  expect(root.nodes).toHaveLength(1);
});

it('uses 1-based quiz selections and grades only complete, station-specific answers', async () => {
  const quiz = await getStationQuiz('git');
  expect(quiz.questions).toHaveLength(5);
  expect(JSON.stringify(quiz)).not.toMatch(/is_true|isCorrect|correctOptionIndex/);
  expect(quiz.questions[0].options.map(({ optionIndex }) => optionIndex)).toEqual([1, 2, 3, 4]);

  const answersFor = (indices) => quiz.questions.map(({ questionId }, index) => ({
    questionId, selectedOptionIndex: indices[index],
  }));
  await expect(submitStationQuiz('git', answersFor([2, 2, 4, 3, 1]))).resolves.toBe(true);
  await expect(submitStationQuiz('git', answersFor([2, 2, 4, 1, 1]))).resolves.toBe(false);
  await expect(submitStationQuiz('git', answersFor([0, 2, 4, 3, 4])))
    .rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  await expect(submitStationQuiz('css', answersFor([2, 2, 4, 3, 4])))
    .rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  await expect(apiClient('/v1/map/stations/git/quiz/submit', {
    method: 'POST', body: { answers: answersFor([2, 2, 4, 3, 4]) },
  })).resolves.toEqual({ passed: true });
  await expect(getStationQuiz('frontend-start')).rejects.toMatchObject({ status: 404, code: 'QUIZ_NOT_FOUND' });
  await expect(getStationDetails('missing')).rejects.toMatchObject({ status: 404, code: 'STATION_NOT_FOUND' });
});
