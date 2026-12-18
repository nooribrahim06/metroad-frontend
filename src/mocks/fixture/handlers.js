import { http, HttpResponse } from 'msw';
import { createCvExtractionHandlers } from '../../features/cv-extraction/mocks/handlers';
import { getBackendMapCapabilities } from '../../shared/auth/backendPolicy';
import { fixtureData as data, fixtureScenario, selectedScenario, readStored, storeValue, sessionKey, profileKey } from './scenarios';
import { listingsWithLogos, mockJobDetailsById } from './dashboardScenarios';
import { reportsFixtureHandlers } from './reportHandlers';
import { adminPortalFixtureHandlers } from './adminPortalHandlers';
import { advisorPortalFixtureHandlers } from './advisorPortalHandlers';
import { jobsFixtureHandlers } from '../../features/jobs/mocks/handlers';

const response = scenario => scenario.status === 204
  ? new HttpResponse(null, { status: 204 })
  : HttpResponse.json(scenario.body, { status: scenario.status });
const error = name => response(data.sharedErrors[name]);
const loginRoute = 'POST /api/v1/auth/login';
const profileRoute = 'GET /api/v1/users/me/profile';
const accountsKey = 'devatlas:fixture:accounts';
const passwordOverridesKey = 'devatlas:fixture:password-overrides';
const usedPasswordResetTokensKey = 'devatlas:fixture:used-password-reset-tokens';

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
    const email = body.email?.trim().toLowerCase();
    const passwordOverrides = readStored(passwordOverridesKey, {});
    const actor = Object.keys(data.actors).find(name => {
      const credentials = data.actors[name].credentials;
      const password = passwordOverrides[credentials.email] ?? credentials.password;
      return credentials.email === email && password === body.password;
    });
    if (actor) return HttpResponse.json(authenticate(scenario.body, actor), { status: scenario.status });
    const account = readStored(accountsKey, {})[email];
    if (!account || account.password !== body.password) return response(data.routes[loginRoute].invalidCredentials);
    if (!account.verified) {
      return HttpResponse.json({ error: {
        code: 'EMAIL_NOT_VERIFIED', message: 'Verify your email address before signing in.',
      } }, { status: 403 });
    }
    const user = {
      ...data.routes[loginRoute].success.body.user,
      userId: account.userId,
      email: account.email,
      role: 'learner',
      emailVerified: true,
      hasProfile: false,
    };
    return HttpResponse.json(authenticate({ accessToken: `mock.jwt.access-token.${account.userId}`, user }), { status: scenario.status });
  }
  if (route === 'POST /api/v1/auth/register') {
    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : data.requestExamples.register.email;
    const accounts = readStored(accountsKey, {});
    if (accounts[email] || Object.values(data.actors).some(entry => entry.credentials.email === email)) {
      return HttpResponse.json({ error: {
        code: 'EMAIL_ALREADY_EXISTS', message: 'An account with this email already exists.',
      } }, { status: 409 });
    }
    storeValue(accountsKey, {
      ...accounts,
      [email]: { email, password: body.password, verified: false, userId: '44444444-4444-4444-8444-444444444444' },
    });
    storeValue(profileKey, null);
    return HttpResponse.json({
      registration: {
        status: 'pending_email_verification',
        email,
        emailQueued: true,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        resendAfterSeconds: 60,
      },
    }, { status: scenario.status });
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
    || pathname.includes('/admin/') || pathname.endsWith('/jobs/recommendations') || pathname.startsWith('/api/v1/auth/');
  const session = currentSession(request);
  if (protectedRoute && !session) return error('unauthorized');
  if (permission && !getBackendMapCapabilities(session.user.role).includes(permission)) return error('forbidden');
  if (pathname.includes('/admin/') && session?.user.role !== 'administrator') return error('forbidden');

  if (pathname.endsWith('/jobs/recommendations')) {
    const rawLimit = new URL(request.url).searchParams.get('limit');
    let limit = 6;
    if (rawLimit !== null) {
      if (!/^\d+$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 20) {
        return HttpResponse.json({
          error: { code: 'VALIDATION_ERROR', message: 'limit must be an integer between 1 and 20.' },
        }, { status: 400 });
      }
      limit = Number(rawLimit);
    }
    if (!override && !session.user.hasProfile) {
      return HttpResponse.json(data.routes[route].needsProfile.body, {
        status: data.routes[route].needsProfile.status,
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (scenario.status === 200) {
      const body = scenario.body.status === 'OK'
        ? { ...scenario.body, items: scenario.body.items.slice(0, limit) }
        : scenario.body;
      return HttpResponse.json(body, {
        status: 200,
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
  }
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
const fixtureProfileOptions = data.routes['GET /api/v1/profile/options'].success.body;
const fixtureCvHandlers = createCvExtractionHandlers({
  readProfile: () => {
    const stored = readStored(profileKey, 'unset');
    if (stored !== 'unset') return stored;
    const session = readStored(sessionKey);
    if (!session?.user?.hasProfile) return null;
    return data.routes[profileRoute].profilePresent.body.profile;
  },
  saveProfile: (nextProfile) => {
    storeValue(profileKey, nextProfile);
    const session = readStored(sessionKey);
    if (session?.user) {
      storeValue(sessionKey, { ...session, user: { ...session.user, hasProfile: Boolean(nextProfile) } });
    }
  },
  catalog: fixtureProfileOptions,
  sampleSuggestion: {
    fullName: 'Nour Ibrahim',
    countryCode: 'EGY',
    major: 'Biomedical Engineering',
    headline: 'Backend Developer',
    bio: null,
    yearsOfExperience: 2,
    githubUrl: 'https://github.com/example',
    linkedinUrl: null,
    portfolioUrl: null,
    careerRoleIds: [5, 23],
    technologyIds: [1, 8, 9],
    unmatchedSkills: ['GraphQL', 'Redis'],
    unmatchedRoleTerms: ['Platform Engineer'],
  },
});

export const fixtureHandlers = [
  ...jobsFixtureHandlers,
  ...advisorPortalFixtureHandlers,
  ...adminPortalFixtureHandlers,
  ...routes,
  http.get('*/api/v1/jobs', () => HttpResponse.json({ items: listingsWithLogos, nextCursor: null })),
  http.get('*/api/v1/jobs/filters', () => {
    const options = {};
    for (const key of ['workMode', 'source', 'skills']) {
      const counts = new Map();
      for (const job of listingsWithLogos) {
        for (const label of key === 'skills' ? job.skills : [job[key]]) {
          counts.set(label, (counts.get(label) ?? 0) + 1);
        }
      }
      options[key] = [...counts].map(([value, count]) => ({ value, count, label: value }));
    }
    return HttpResponse.json({ total: listingsWithLogos.length, options });
  }),
  http.get('*/api/v1/jobs/:id', ({ params, request }) => {
    if (!request.headers.get('authorization')) return HttpResponse.json({ error: { code: 'UNAUTHORIZED' } }, { status: 401 });
    const detail = mockJobDetailsById[String(params.id)];
    if (!detail) {
      return HttpResponse.json({
        error: { code: 'JOB_NOT_FOUND', message: 'Job listing not found.' },
      }, { status: 404 });
    }
    return HttpResponse.json(detail);
  }),
  http.post('*/api/v1/auth/email-verification/request', async ({ request }) => {
    const body = await request.json().catch(() => ({}));
    if (typeof body.email !== 'string' || !body.email.includes('@')) {
      return HttpResponse.json({ error: {
        code: 'VALIDATION_ERROR', message: 'Invalid request body.',
        details: [{ path: 'body.email', message: 'Email must be a valid email address.' }],
      } }, { status: 400 });
    }
    return HttpResponse.json({ message: 'If the account requires verification, an email will be sent.' }, { status: 202 });
  }),
  http.post('*/api/v1/auth/email-verification/confirm', async ({ request }) => {
    const body = await request.json().catch(() => ({}));
    if (typeof body.token !== 'string' || !body.token) {
      return HttpResponse.json({ error: {
        code: 'VALIDATION_ERROR', message: 'Invalid request body.',
        details: [{ path: 'body.token', message: 'Token is required.' }],
      } }, { status: 400 });
    }
    const invalid = () => HttpResponse.json({ error: {
      code: 'INVALID_EMAIL_VERIFICATION_TOKEN', message: 'The verification link is invalid or has expired.',
    } }, { status: 400 });
    if (!body.token.startsWith('mock-preview.')) return invalid();
    let email;
    try { email = decodeURIComponent(atob(body.token.split('.')[1])).trim().toLowerCase(); }
    catch { return invalid(); }
    const accounts = readStored(accountsKey, {});
    const account = accounts[email];
    if (!account) return invalid();
    storeValue(accountsKey, { ...accounts, [email]: { ...account, verified: true } });
    return HttpResponse.json({ emailVerification: { emailVerified: true, verifiedAt: new Date().toISOString() } });
  }),
  http.post('*/api/v1/auth/password-reset/request', async ({ request }) => {
    const body = await request.json().catch(() => ({}));
    const rawEmail = body?.email;
    const details = [];
    if (typeof rawEmail !== 'string' || !rawEmail.trim()) {
      details.push({ path: 'body.email', message: 'Email is required.' });
    } else {
      const email = rawEmail.trim();
      if (email.length > 320) details.push({ path: 'body.email', message: 'Email cannot exceed 320 characters.' });
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) details.push({ path: 'body.email', message: 'Email must be a valid email address.' });
    }
    if (details.length) {
      return HttpResponse.json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request body.', details },
      }, { status: 400 });
    }
    return HttpResponse.json({
      message: 'If the account exists, a password reset email will be sent.',
    }, { status: 202 });
  }),
  http.post('*/api/v1/auth/password-reset/confirm', async ({ request }) => {
    const body = await request.json().catch(() => ({}));
    const details = [];
    const rawToken = body?.token;
    const token = typeof rawToken === 'string' ? rawToken.trim() : '';
    if (typeof rawToken !== 'string' || !token) {
      details.push({ path: 'body.token', message: 'Password reset token is required.' });
    } else if (token.length < 32 || token.length > 256) {
      details.push({ path: 'body.token', message: 'Password reset token is invalid.' });
    }
    const newPassword = body?.newPassword;
    if (typeof newPassword !== 'string') {
      details.push({ path: 'body.newPassword', message: 'Password is required.' });
    } else {
      if (newPassword.length < 8) details.push({ path: 'body.newPassword', message: 'Password must be at least 8 characters long.' });
      if (newPassword.length > 128) details.push({ path: 'body.newPassword', message: 'Password cannot exceed 128 characters.' });
      if (!/[a-z]/.test(newPassword)) details.push({ path: 'body.newPassword', message: 'Password must contain at least one lowercase letter.' });
      if (!/[A-Z]/.test(newPassword)) details.push({ path: 'body.newPassword', message: 'Password must contain at least one uppercase letter.' });
      if (!/[0-9]/.test(newPassword)) details.push({ path: 'body.newPassword', message: 'Password must contain at least one number.' });
    }
    if (details.length) {
      return HttpResponse.json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid request body.', details },
      }, { status: 400 });
    }
    const invalidToken = () => HttpResponse.json({
      error: { code: 'INVALID_PASSWORD_RESET_TOKEN', message: 'Password reset token is invalid or expired.' },
    }, { status: 400 });
    const usedTokens = readStored(usedPasswordResetTokensKey, {});
    if (!token.startsWith('mock-preview-reset.') || usedTokens[token]) return invalidToken();
    let email;
    try { email = decodeURIComponent(atob(token.split('.')[1])).trim().toLowerCase(); }
    catch { return invalidToken(); }
    const storedAccounts = readStored(accountsKey, {});
    const actor = Object.values(data.actors).find(entry => entry.credentials.email === email);
    const account = storedAccounts[email];
    if (!account && !actor) return invalidToken();
    if (account) {
      storeValue(accountsKey, { ...storedAccounts, [email]: { ...account, password: newPassword } });
    }
    if (actor) {
      const overrides = readStored(passwordOverridesKey, {});
      storeValue(passwordOverridesKey, { ...overrides, [email]: newPassword });
    }
    storeValue(usedPasswordResetTokensKey, { ...usedTokens, [token]: true });
    return HttpResponse.json({
      passwordReset: { completed: true, resetAt: new Date().toISOString() },
    });
  }),
  ...reportsFixtureHandlers,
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
  ...fixtureCvHandlers,
  // Never fall through to old fixtures or a backend for missing fixture endpoints.
  http.all('*/api/*', () => HttpResponse.json({ error: {
    code: 'MOCK_SCENARIO_NOT_AVAILABLE', message: 'This endpoint is not included in the supplied mock dataset.',
  } }, { status: 501 })),
];
