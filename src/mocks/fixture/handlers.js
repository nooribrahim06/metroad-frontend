import { http, HttpResponse } from 'msw';
import { getBackendMapCapabilities } from '../../shared/auth/backendPolicy';
import { fixtureData as data, fixtureScenario, selectedScenario, readStored, storeValue, sessionKey, profileKey } from './scenarios';

const response = scenario => scenario.status === 204
  ? new HttpResponse(null, { status: 204 })
  : HttpResponse.json(scenario.body, { status: scenario.status });
const error = name => response(data.sharedErrors[name]);
const loginRoute = 'POST /api/v1/auth/login';
const profileRoute = 'GET /api/v1/users/me/profile';

function currentSession(request) {
  const session = readStored(sessionKey);
  return session && request.headers.get('Authorization') === `Bearer ${session.accessToken}` ? session : null;
}

function authenticate(body, actor = 'learner') {
  const value = structuredClone(body);
  if (actor !== 'learner' && data.actors[actor]) {
    value.user = { ...value.user, userId: data.actors[actor].userId, email: data.actors[actor].credentials.email, role: actor };
    value.accessToken = `mock.jwt.access-token.${actor}`;
  }
  storeValue(sessionKey, value);
  return value;
}

function requiredPermission(path, method) {
  if (path.endsWith('/resource-reviews')) return 'RESOURCE_REVIEW_QUEUE_VIEW';
  if (path.endsWith('/decision')) return 'RESOURCE_REVIEW_DECIDE';
  if (path.endsWith('/quiz/submit')) return 'QUIZ_SUBMIT';
  if (path.endsWith('/map/recommendations')) return 'RECOMMENDATION_VIEW_OWN';
  if (path.endsWith('/progress')) return 'PROGRESS_TRACK_OWN';
  if (path.endsWith('/resource-submissions/me')) return 'RESOURCE_SUBMISSION_VIEW_OWN';
  if (method === 'POST' && path.endsWith('/resource-submissions')) return 'RESOURCE_SUBMIT';
  return null;
}

async function resolveRoute(route, request) {
  const { pathname } = new URL(request.url);
  const method = request.method;
  const override = selectedScenario(route);
  const scenario = fixtureScenario(route);
  // Selected errors are deterministic snapshots, including auth and server failures.
  if (override && scenario.status >= 400) return response(scenario);

  if (route === loginRoute) {
    const body = await request.json().catch(() => ({}));
    const actor = Object.keys(data.actors).find(name => {
      const credentials = data.actors[name].credentials;
      return credentials.email === body.email?.trim().toLowerCase() && credentials.password === body.password;
    });
    if (!actor) return response(data.routes[loginRoute].invalidCredentials);
    return HttpResponse.json(authenticate(scenario.body, actor), { status: scenario.status });
  }
  if (route === 'POST /api/v1/auth/register') {
    storeValue(profileKey, null);
    return HttpResponse.json(authenticate(scenario.body), { status: scenario.status });
  }
  if (route === 'POST /api/v1/auth/refresh') {
    const session = readStored(sessionKey);
    if (!session) return error('unauthorized');
    const body = { ...scenario.body, user: session.user };
    storeValue(sessionKey, body);
    return HttpResponse.json(body, { status: scenario.status });
  }

  const permission = requiredPermission(pathname, method);
  const protectedRoute = permission || pathname.includes('/users/me/') || pathname.includes('/uploads/')
    || pathname.includes('/admin/') || pathname.endsWith('/job-recommendations') || pathname.startsWith('/api/v1/auth/');
  const session = currentSession(request);
  if (protectedRoute && !session) return error('unauthorized');
  if (permission && !getBackendMapCapabilities(session.user.role).includes(permission)) return error('forbidden');
  if (pathname.includes('/admin/') && session?.user.role !== 'administrator') return error('forbidden');

  if (pathname.endsWith('/job-recommendations') && !override && !session.user.hasProfile) return response(data.routes[route].insufficientProfile);
  if (route === 'GET /api/v1/auth/me') return HttpResponse.json({ user: session.user });
  if (pathname.endsWith('/auth/logout') || pathname.endsWith('/auth/logout-all')) {
    storeValue(sessionKey, null);
    return response(scenario);
  }
  if (route === profileRoute && !override) {
    const storedProfile = readStored(profileKey, 'unset');
    if (storedProfile !== 'unset') return HttpResponse.json({ profile: storedProfile });
    if (!session.user.hasProfile) return response(data.routes[profileRoute].onboardingRequired);
  }
  if (pathname.endsWith('/users/me/profile') && ['POST', 'PATCH', 'DELETE'].includes(method)) {
    if (method === 'DELETE') {
      const body = await request.json().catch(() => ({}));
      const actor = Object.values(data.actors).find(entry => entry.userId === session.user.userId);
      if (body.password !== (actor?.credentials.password || data.requestExamples.register.password)) {
        return response(data.routes[route].wrongPassword);
      }
    }
    storeValue(profileKey, scenario.body?.profile ?? null);
    storeValue(sessionKey, { ...session, user: { ...session.user, hasProfile: method !== 'DELETE' } });
  }
  if (route === 'GET /api/v1/map?line=frontend') {
    const line = new URL(request.url).searchParams.get('line');
    if (line && line !== 'frontend') return HttpResponse.json({ meta: { lineCount: 0, stationCount: 0, filteredByLine: line }, lines: [], stations: [] });
  }
  return response(scenario);
}

const routes = Object.keys(data.routes).map(route => {
  const [method, path] = route.split(' ');
  return http[method.toLowerCase()](`*${path.split('?')[0]}`, ({ request }) => resolveRoute(route, request));
});

const upload = data.routes['POST /api/v1/uploads/avatar/signature'].success.body;

export const fixtureHandlers = [
  ...routes,
  // The signed upload stays local; fixture credentials never reach Cloudinary.
  http.post(upload.uploadUrl, () => HttpResponse.json({
    public_id: upload.parameters.public_id,
    version: upload.parameters.timestamp,
    signature: upload.parameters.signature,
    secure_url: '/mock-avatar.svg',
  })),
  http.get('https://res.cloudinary.com/devatlas-test/*', () => new HttpResponse(
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#e8590c"/><text x="64" y="82" text-anchor="middle" font-size="64" fill="white">N</text></svg>',
    { headers: { 'Content-Type': 'image/svg+xml' } },
  )),
  // Never fall through to old fixtures or a backend for missing fixture endpoints.
  http.all('*/api/*', () => HttpResponse.json({ error: {
    code: 'MOCK_SCENARIO_NOT_AVAILABLE', message: 'This endpoint is not included in the supplied mock dataset.',
  } }, { status: 501 })),
];
