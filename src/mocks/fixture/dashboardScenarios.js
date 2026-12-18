// Frontend-only additions. The supplied JSON remains unchanged.
const station = { stationId: 'css', readinessPercent: 100, completedPrerequisites: 1, totalPrerequisites: 1 };

const recommendedItems = [
  {
    id: '182',
    title: 'Frontend Engineer',
    companyName: 'Example Labs',
    source: 'himalayas',
    sourceName: 'Himalayas',
    workMode: 'REMOTE',
    location: 'Worldwide',
    skills: ['HTML', 'CSS', 'TypeScript', 'React', 'Accessibility'],
    roles: ['Frontend'],
    matchedSkills: ['React', 'TypeScript', 'HTML'],
    matchedRoles: ['Frontend'],
  },
  {
    id: '204',
    title: 'Backend Engineer',
    companyName: 'Northstar Systems',
    source: 'remotive',
    sourceName: 'Remotive',
    workMode: 'REMOTE',
    location: 'EMEA',
    skills: ['Docker', 'Node.js', 'PostgreSQL'],
    roles: ['Backend'],
    matchedSkills: ['Node.js', 'PostgreSQL'],
    matchedRoles: ['Backend'],
  },
  {
    id: '219',
    title: 'Full-Stack Developer',
    companyName: 'Nile Craft',
    source: 'greenhouse',
    sourceName: 'Greenhouse',
    workMode: 'HYBRID',
    location: 'Cairo, Egypt',
    skills: ['TypeScript', 'Node.js', 'SQL'],
    roles: ['Full-Stack'],
    matchedSkills: ['TypeScript', 'Node.js'],
    matchedRoles: [],
  },
];

// Details intentionally omit logos so the dialog retains the list image.
const logoFiles = { 182: 'example-labs', 204: 'northstar', 219: 'nile-craft' };
export const listingsWithLogos = recommendedItems.map(item => ({
  ...item,
  companyLogoUrl: `/job-logos/${logoFiles[item.id]}.svg`,
}));

export const mockJobDetailsById = {
  182: {
    ...recommendedItems[0],
    eligibility: 'Worldwide remote · Full-time',
    publishedAt: '2026-12-10T09:30:00.000Z',
    description: 'Build accessible interfaces, design system components, and fast frontend workflows across our web platform.',
    applicationUrl: 'https://example.com/jobs/182',
  },
  204: {
    ...recommendedItems[1],
    eligibility: 'EMEA timezones · Full-time',
    publishedAt: '2026-12-09T14:00:00.000Z',
    description: 'Design resilient APIs, PostgreSQL schemas, and containerized backend services.',
    applicationUrl: 'https://example.com/jobs/204',
  },
  219: {
    ...recommendedItems[2],
    eligibility: 'Cairo hybrid (2 days on-site)',
    publishedAt: '2026-12-08T11:15:00.000Z',
    description: 'Ship end-to-end product features in TypeScript across React UIs and Node.js APIs.',
    applicationUrl: 'https://example.com/jobs/219',
  },
};

export const dashboardScenarioRoutes = {
  'GET /api/v1/map/recommendations': {
    recommended: { status: 200, body: { recommendations: [station] } },
    empty: { status: 200, body: { recommendations: [] } },
    partiallyReady: { status: 200, body: { recommendations: [{ stationId: 'http-web', readinessPercent: 50, completedPrerequisites: 1, totalPrerequisites: 2 }] } },
    unavailable: { status: 503, body: { error: { code: 'SERVICE_UNAVAILABLE', message: 'Station recommendations are temporarily unavailable.' } } },
  },
  'GET /api/v1/jobs/recommendations': {
    ok: { status: 200, body: { status: 'OK', items: listingsWithLogos } },
    needsProfile: { status: 200, body: { status: 'NEEDS_PROFILE', items: [] } },
    noMatches: { status: 200, body: { status: 'NO_MATCHES', items: [] } },
    rateLimited: { status: 429, body: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait before trying again.', details: { retryAfterSeconds: 30 } } } },
    serverError: { status: 500, body: { error: { code: 'INTERNAL_SERVER_ERROR', message: 'Job recommendations could not load.' } } },
  },
};
