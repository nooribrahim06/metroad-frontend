import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../mocks/server';
import { apiUrl } from '../../shared/api/config';
import { getCurrentSession, login, logout } from './authService';
import { apiClient } from '../../shared/api/client';
import { getAuthSession, setAuthSession } from '../../shared/auth/session';

describe('getCurrentSession', () => {
  it('shares one in-flight refresh request across concurrent calls', async () => {
    let refreshCalls = 0;
    const sessionPayload = {
      accessToken: 'access-token-1',
      user: { userId: 'user-1', email: 'returning@example.com', emailVerified: true, hasProfile: true, role: 'learner' },
    };

    server.use(http.post(apiUrl('/v1/auth/refresh'), async () => {
      refreshCalls += 1;
      await delay(25);
      return HttpResponse.json(sessionPayload);
    }));

    const [firstSession, secondSession] = await Promise.all([
      getCurrentSession(),
      getCurrentSession(),
    ]);

    expect(refreshCalls).toBe(1);
    expect(firstSession).toBe(secondSession);
    expect(firstSession).toEqual({
      user: { id: 'user-1', email: 'returning@example.com', emailVerified: true, role: 'learner' },
      requiresOnboarding: false,
    });
  });
});


describe('authentication and learning map integration', () => {
  const user = { userId: 'learner-1', email: 'learner@example.com', role: 'learner', hasProfile: true };

  it('makes a new sign-in available to protected map calls and refreshes its token', async () => {
    let refreshCalls = 0;
    const headers = [];
    server.use(
      http.post(apiUrl('/v1/auth/login'), () => HttpResponse.json({ accessToken: 'first-token', user })),
      http.post(apiUrl('/v1/auth/refresh'), () => {
        refreshCalls += 1;
        return HttpResponse.json({ accessToken: 'refreshed-token', user });
      }),
      http.get(apiUrl('/v1/map/progress'), ({ request }) => {
        const header = request.headers.get('Authorization');
        headers.push(header);
        return header === 'Bearer refreshed-token'
          ? HttpResponse.json({ verified: true })
          : new HttpResponse(null, { status: 401 });
      }),
    );

    await login({ email: user.email, password: 'DevAtlas123!' });
    expect(getAuthSession()).toMatchObject({ userId: user.userId, source: 'backend' });
    expect(getAuthSession().permissions).toContain('QUIZ_SUBMIT');
    expect(getAuthSession().permissions).not.toContain('LEARNING_MAP_MANAGE');
    await expect(apiClient('/v1/map/progress', { authenticated: true })).resolves.toEqual({ verified: true });
    expect(headers).toEqual(['Bearer first-token', 'Bearer refreshed-token']);
    expect(refreshCalls).toBe(1);
  });

  it('clears map credentials after sign-out and refuses later protected calls', async () => {
    server.use(
      http.post(apiUrl('/v1/auth/login'), () => HttpResponse.json({ accessToken: 'first-token', user })),
      http.post(apiUrl('/v1/auth/logout'), () => HttpResponse.json({ loggedOut: true })),
    );
    await login({ email: user.email, password: 'DevAtlas123!' });
    await logout();
    expect(getAuthSession()).toBeNull();
    await expect(apiClient('/v1/map/progress', { authenticated: true })).rejects.toMatchObject({ status: 401 });
  });
});


it('does not restore a signed-out map account when an earlier refresh finishes late', async () => {
  let finishRefresh;
  let refreshStarted;
  const started = new Promise(resolve => { refreshStarted = resolve; });
  server.use(
    http.post(apiUrl('/v1/auth/refresh'), async () => {
      refreshStarted();
      await new Promise(resolve => { finishRefresh = resolve; });
      return HttpResponse.json({ accessToken: 'late-token', user: { userId: 'learner-1', role: 'learner' } });
    }),
    http.post(apiUrl('/v1/auth/logout'), () => HttpResponse.json({ loggedOut: true })),
  );
  setAuthSession({ userId: 'learner-1', accessToken: 'old-token', source: 'backend', permissions: [] });
  const refreshing = getCurrentSession();
  await started;
  await logout();
  finishRefresh();
  await expect(refreshing).resolves.toBeNull();
  expect(getAuthSession()).toBeNull();
});
