import { beforeEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { fixtureHandlers } from '../../mocks/fixture/handlers';
import { fixtureData, resetFixtureMocks } from '../../mocks/fixture/scenarios';
import { login } from '../auth/authService';
import { getBackendMapCapabilities } from '../../shared/auth/backendPolicy';
import { getMapRecommendations, getResourceSubmissions, describeStationRecommendation } from './api';

beforeEach(async () => {
  resetFixtureMocks();
  server.use(...fixtureHandlers);
  await login(fixtureData.actors.learner.credentials);
});

it('joins bare recommendation IDs to map data and preserves server ranking and partial readiness', async () => {
  let query;
  server.use(http.get('*/api/v1/map/recommendations', ({ request }) => {
    query = new URL(request.url).search;
    return HttpResponse.json({ recommendations: [
      { stationId: 'http-web', readinessPercent: 67, completedPrerequisites: 2, totalPrerequisites: 3 },
      { stationId: 'css', readinessPercent: 50, completedPrerequisites: 1, totalPrerequisites: 2 },
      { stationId: 'web-fundamentals', readinessPercent: null, completedPrerequisites: 0, totalPrerequisites: 0 },
    ] });
  }));
  const data = await getMapRecommendations({ limit: 2 });
  expect(query).toBe('');
  expect(data.generatedAt).toBeNull();
  expect(data.recommendations.map(item => item.station.stationId)).toEqual(['http-web', 'css']);
  expect(data.recommendations[0].station.title).toBe('HTTP & the Web');
  expect(data.recommendations[0].prerequisiteState.isUnlocked).toBe(false);
  expect(data.recommendations[0].prerequisiteState.missingStationIds).toBeNull();
  expect(describeStationRecommendation(data.recommendations[0])).toBe('2 of 3 quiz prerequisites verified · 67% readiness.');
});

it('handles an empty recommendation response without fetching station metadata', async () => {
  let maps = 0;
  server.use(
    http.get('*/api/v1/map/recommendations', () => HttpResponse.json({ recommendations: [] })),
    http.get('*/api/v1/map', () => { maps++; return HttpResponse.json({}); }),
  );
  expect(await getMapRecommendations()).toEqual({ generatedAt: null, recommendations: [] });
  expect(maps).toBe(0);
});

it.each([
  { stationId: 'css', readinessPercent: 101, completedPrerequisites: 1, totalPrerequisites: 2 },
  { stationId: 'css', readinessPercent: 50, completedPrerequisites: 3, totalPrerequisites: 2 },
  { stationId: 'css', readinessPercent: 0, completedPrerequisites: 0, totalPrerequisites: 0 },
])('rejects inconsistent readiness rather than fabricating a recommendation: %j', async item => {
  server.use(http.get('*/api/v1/map/recommendations', () => HttpResponse.json({ recommendations: [item] })));
  await expect(getMapRecommendations()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
});

it.each(['learner', 'advisor', 'administrator', 'recruiter'])('allows the signed-in %s role to request recommendations, matching current API main', role => {
  expect(getBackendMapCapabilities(role)).toContain('RECOMMENDATION_VIEW_OWN');
});

it('accepts an empty later page with hasPreviousPage false, matching the backend pagination contract', async () => {
  server.use(http.get('*/api/v1/map/resource-reviews', () => HttpResponse.json({ submissions: [], pagination: {
    page: 2, limit: 20, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false,
  } })));
  expect((await getResourceSubmissions({ review: true, page: 2 })).submissions).toEqual([]);
});
