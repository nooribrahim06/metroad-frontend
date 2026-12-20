import { beforeEach, expect, it } from 'vitest';
import { server } from '../server';
import { fixtureHandlers } from './handlers';
import { fixtureData as data, resetFixtureMocks, selectFixtureScenario } from './scenarios';
import { apiClient, setApiAccessToken } from '../../shared/api/client';
import { getAuthSession, setAuthSession } from '../../shared/auth/session';
import { login, register, verifyEmail, getCurrentSession, logout, requestPasswordReset, confirmPasswordReset } from '../../features/auth/authService';
import { getMyProfile, getProfileOptions, createMyProfile, updateMyProfile, deleteMyProfile, getAvatarUploadConfig, uploadAvatarDirect } from '../../features/profile/profileApi';
import { getLearningMap, getMapProgress, getStationQuiz, submitStationQuiz, getResourceSubmissions, decideResource, submitStationResource } from '../../features/learning-map/api';
import { getSalaryAnalytics } from '../../features/salaries/analyticsApi';
import { getInsightFilters } from '../../features/salaries/insightFiltersApi';

beforeEach(() => {
  resetFixtureMocks();
  setApiAccessToken(null);
  server.use(...fixtureHandlers);
});
const signIn = actor => login(data.actors[actor].credentials);

it('loads exactly the supplied six-station map without the old seed data', async () => {
  const map = await getLearningMap();
  expect(map.stations).toHaveLength(6);
  expect(map.lines.map(line => line.slug)).toEqual(['frontend']);
  expect(map.stations.map(station => station.stationId)).toEqual(data.routes['GET /api/v1/map?line=frontend'].success.body.stations.map(station => station.stationId));
  expect((await getLearningMap({ line: 'backend' })).stations).toEqual([]);
});

it.each(['learner', 'advisor', 'administrator'])('signs in and restores the fixture %s identity', async actor => {
  await signIn(actor);
  expect(getAuthSession()).toMatchObject({ userId: data.actors[actor].userId, user: { role: actor } });
  const me = await apiClient('/v1/auth/me');
  expect(me.user.role).toBe(actor);
  setAuthSession(null);
  setApiAccessToken(null);
  await getCurrentSession();
  expect(getAuthSession().userId).toBe(data.actors[actor].userId);
  await logout();
  await expect(getCurrentSession()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
});

it('rejects other credentials instead of falling back to the old demo accounts', async () => {
  await expect(login({ email: 'returning@example.com', password: 'DevAtlas123!' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  expect(getAuthSession()).toBeNull();
});

it('uses the supplied profile, IDs and local signed-upload mock', async () => {
  await signIn('learner');
  expect(await getMyProfile()).toEqual(data.routes['GET /api/v1/users/me/profile'].profilePresent.body.profile);
  const options = await getProfileOptions();
  expect(options.careerRoles).toContainEqual({ value: 28, label: 'Frontend' });
  expect(options.careerRoles).toContainEqual({ value: 5, label: 'Backend' });
  const upload = await getAvatarUploadConfig();
  expect(upload.uploadUrl).toBe(data.routes['POST /api/v1/uploads/avatar/signature'].success.body.uploadUrl);
  const result = await uploadAvatarDirect(new File(['demo'], 'avatar.png', { type: 'image/png' }), upload);
  expect(result.previewUrl).toBe('/mock-avatar.svg');
});

it('advances onboarding through supplied profile snapshots and handles the empty 204 deletion', async () => {
  const registration = await register(data.requestExamples.register);
  expect(registration).toMatchObject({
    status: 'pending_email_verification',
    email: data.requestExamples.register.email,
    emailQueued: true,
  });
  expect(getAuthSession()).toBeNull();
  await expect(login(data.requestExamples.register)).rejects.toMatchObject({ code: 'EMAIL_NOT_VERIFIED' });
  const token = `mock-preview.${btoa(encodeURIComponent(registration.email))}.${Date.now()}`;
  const verified = await verifyEmail(token);
  expect(verified.emailVerified).toBe(true);
  expect(getAuthSession()).toBeNull();
  await login(data.requestExamples.register);
  expect(await getMyProfile()).toBeNull();
  const created = await createMyProfile(data.requestExamples.createProfile);
  expect(await getMyProfile()).toEqual(created);
  const updated = await updateMyProfile(data.requestExamples.updateProfile);
  expect(updated.bio).toBeNull();
  expect(await getMyProfile()).toEqual(updated);
  await deleteMyProfile(data.requestExamples.register.password);
  expect(await getMyProfile()).toBeNull();
});

it('runs the password reset lifecycle for a fixture account without creating a session', async () => {
  const email = data.actors.learner.credentials.email;
  const originalPassword = data.actors.learner.credentials.password;
  const accepted = { message: 'If the account exists, a password reset email will be sent.' };
  await expect(requestPasswordReset(email)).resolves.toEqual(accepted);
  await expect(requestPasswordReset('missing@example.com')).resolves.toEqual(accepted);
  await expect(requestPasswordReset('bad')).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
    status: 400,
    fields: { email: 'Email must be a valid email address.' },
  });

  const token = `mock-preview-reset.${btoa(encodeURIComponent(email))}.${Date.now()}`;
  await expect(confirmPasswordReset({ token, newPassword: 'weak' })).rejects.toMatchObject({
    code: 'VALIDATION_ERROR',
    status: 400,
    fields: { newPassword: expect.any(String) },
  });
  const reset = await confirmPasswordReset({ token, newPassword: 'NewStrongPass1' });
  expect(reset).toMatchObject({ completed: true });
  expect(typeof reset.resetAt).toBe('string');
  expect(getAuthSession()).toBeNull();

  await expect(confirmPasswordReset({ token, newPassword: 'AnotherStrong1' })).rejects.toMatchObject({
    code: 'INVALID_PASSWORD_RESET_TOKEN',
    status: 400,
  });
  const unknownToken = `mock-preview-reset.${btoa(encodeURIComponent('missing@example.com'))}.1700000000000`;
  await expect(confirmPasswordReset({ token: unknownToken, newPassword: 'NewStrongPass1' })).rejects.toMatchObject({
    code: 'INVALID_PASSWORD_RESET_TOKEN',
    status: 400,
  });
  await expect(login({ email, password: originalPassword })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
  await login({ email, password: 'NewStrongPass1' });
  expect(getAuthSession()).toMatchObject({ userId: data.actors.learner.userId });
});

it('uses named progress, passing and failing quiz scenarios without grading different data', async () => {
  await signIn('learner');
  expect(await getMapProgress()).toEqual(data.routes['GET /api/v1/map/progress'].mixedProgress.body);
  selectFixtureScenario('GET /api/v1/map/progress', 'noProgress');
  expect((await getMapProgress()).stations).toEqual([]);
  expect((await getStationQuiz('web-fundamentals')).questions).toHaveLength(5);
  expect((await submitStationQuiz('web-fundamentals', data.requestExamples.submitQuizPassed.answers)).passed).toBe(true);
  selectFixtureScenario('POST /api/v1/map/stations/web-fundamentals/quiz/submit', 'failed');
  expect((await submitStationQuiz('web-fundamentals', data.requestExamples.submitQuizFailed.answers)).correctCount).toBe(2);
});

it('supports learner submissions and the supplied paginated advisor review contract', async () => {
  await signIn('learner');
  expect((await getResourceSubmissions()).submissions).toHaveLength(3);
  expect((await submitStationResource('http-web', data.requestExamples.submitResource)).status).toBe('pending');
  await expect(getResourceSubmissions({ review: true })).rejects.toMatchObject({ code: 'INSUFFICIENT_PERMISSION' });
  await signIn('advisor');
  const reviews = await getResourceSubmissions({ review: true });
  expect(reviews.pagination.total).toBe(1);
  expect((await decideResource(reviews.submissions[0].resourceId, 'approved')).status).toBe('approved');
  expect((await getResourceSubmissions({ review: true })).pagination.total).toBe(0);
});

it('renders analytics data, suppressed values and empty technologies from the supplied scenarios', async () => {
  expect((await getInsightFilters()).roles).toContainEqual({ slug: 'ai-engineer', name: 'AI Engineer' });
  const filters = { year: '', country: '', role: '', technology: '', orgSize: '' };
  expect((await getSalaryAnalytics(filters)).distribution.median).toBe(47200);
  selectFixtureScenario('GET /api/v1/insights/salary-distribution', 'suppressed');
  selectFixtureScenario('GET /api/v1/insights/top-technologies', 'empty');
  const result = await getSalaryAnalytics(filters);
  expect(result.distribution).toMatchObject({ suppressed: true, median: null });
  expect(result.technologies.technologies).toEqual([]);
});

it('returns selected shared errors and refuses endpoints missing from this dataset', async () => {
  selectFixtureScenario('GET /api/v1/insights/filters', 'error:rateLimited');
  await expect(getInsightFilters()).rejects.toMatchObject({ status: 429, code: 'RATE_LIMIT_EXCEEDED' });
  await expect(apiClient('/v1/map/not-in-dataset')).rejects.toMatchObject({ status: 501, code: 'MOCK_SCENARIO_NOT_AVAILABLE' });
  expect(() => selectFixtureScenario('GET /api/v1/insights/filters', 'unknown')).toThrow();
});
