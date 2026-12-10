// Frontend-only additions. The supplied JSON remains unchanged.
const generatedAt = '2026-12-10T09:30:00.000Z';
const station = { stationId: 'css', readinessPercent: 100, completedPrerequisites: 1, totalPrerequisites: 1 };
const role = {
  id: 'sample-frontend-role', type: 'career_role', title: 'Frontend Developer',
  description: 'Build accessible interfaces and bring thoughtful web experiences to life.',
  reason: 'This sample direction connects your Frontend interest to the skills on your learning path.',
  matchedSkills: ['HTML', 'Git'], skillsToDevelop: ['CSS', 'JavaScript', 'Accessibility'],
  learningPathSlug: 'frontend', company: null, location: null, applicationUrl: null,
};
export const dashboardScenarioRoutes = {
  'GET /api/v1/map/recommendations': {
    recommended: { status: 200, body: { recommendations: [station] } },
    empty: { status: 200, body: { recommendations: [] } },
    partiallyReady: { status: 200, body: { recommendations: [{ stationId: 'http-web', readinessPercent: 50, completedPrerequisites: 1, totalPrerequisites: 2 }] } },
    unavailable: { status: 503, body: { error: { code: 'SERVICE_UNAVAILABLE', message: 'Station recommendations are temporarily unavailable.' } } },
  },
  // This URL is a development mock route, not an agreed backend endpoint.
  'GET /api/v1/job-recommendations': {
    ready: { status: 200, body: { generatedAt, status: 'ready', recommendations: [role] } },
    insufficientProfile: { status: 200, body: { generatedAt: null, status: 'insufficient_profile', recommendations: [] } },
    noMatches: { status: 200, body: { generatedAt, status: 'no_matches', recommendations: [] } },
    serverError: { status: 500, body: { error: { code: 'INTERNAL_SERVER_ERROR', message: 'Career recommendations could not load.' } } },
  },
};
