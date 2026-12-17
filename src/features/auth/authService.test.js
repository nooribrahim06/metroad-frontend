import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../mocks/server';
import { apiUrl } from '../../shared/api/config';
import { confirmPasswordReset, getCurrentSession, login, logout, register, requestPasswordReset, resendVerification, verifyEmail } from './authService';
import { apiClient, setApiAccessToken } from '../../shared/api/client';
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

describe('email registration and verification contract', () => {
  const registration = {
    status: 'pending_email_verification',
    email: 'new@example.com',
    emailQueued: true,
    expiresAt: '2026-12-15T15:50:00.000Z',
    resendAfterSeconds: 60,
  };

  it('accepts a pending registration response without requiring a session', async () => {
    let body;
    server.use(http.post(apiUrl('/v1/auth/register'), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ registration }, { status: 201 });
    }));

    setAuthSession(null);
    setApiAccessToken(null);
    await expect(register({ email: registration.email, password: 'StrongPass1' })).resolves.toEqual(registration);
    expect(body).toEqual({ email: registration.email, password: 'StrongPass1' });
    expect(getAuthSession()).toBeNull();
  });

  it('returns the queue-failed registration result and enables an immediate resend', async () => {
    const queuedFailure = { ...registration, emailQueued: false, expiresAt: null, resendAfterSeconds: 0 };
    server.use(http.post(apiUrl('/v1/auth/register'), () => HttpResponse.json({ registration: queuedFailure }, { status: 201 })));

    await expect(register({ email: registration.email, password: 'StrongPass1' })).resolves.toEqual(queuedFailure);
    expect(getAuthSession()).toBeNull();
  });

  it('does not set an access token during registration', async () => {
    const authorizationHeaders = [];
    server.use(
      http.post(apiUrl('/v1/auth/register'), () => HttpResponse.json({ registration }, { status: 201 })),
      http.get(apiUrl('/v1/probe'), ({ request }) => {
        authorizationHeaders.push(request.headers.get('Authorization'));
        return HttpResponse.json({ ok: true });
      }),
    );

    setAuthSession(null);
    setApiAccessToken(null);
    await register({ email: registration.email, password: 'StrongPass1' });
    await apiClient('/v1/probe');
    expect(authorizationHeaders).toEqual([null]);
  });

  it('maps direct backend validation detail arrays to form fields', async () => {
    server.use(http.post(apiUrl('/v1/auth/register'), () => HttpResponse.json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request body.',
        details: [{ path: 'body.email', message: 'Email must be a valid email address.' }],
      },
    }, { status: 400 })));

    await expect(register({ email: 'bad', password: 'StrongPass1' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      fields: { email: 'Email must be a valid email address.' },
    });
  });

  it('confirms an email token with a public request and parses emailVerification', async () => {
    const emailVerification = { emailVerified: true, verifiedAt: '2026-12-14T15:50:00.000Z' };
    let received;
    let authorization;
    server.use(http.post(apiUrl('/v1/auth/email-verification/confirm'), async ({ request }) => {
      received = await request.json();
      authorization = request.headers.get('Authorization');
      return HttpResponse.json({ emailVerification });
    }));

    setAuthSession(null);
    setApiAccessToken('stale-token');
    await expect(verifyEmail('opaque-token')).resolves.toEqual(emailVerification);
    expect(received).toEqual({ token: 'opaque-token' });
    expect(authorization).toBeNull();
    expect(getAuthSession()).toBeNull();
    setApiAccessToken(null);
  });

  it('maps invalid, expired, used, and superseded tokens to one backend error code', async () => {
    server.use(http.post(apiUrl('/v1/auth/email-verification/confirm'), () => HttpResponse.json({
      error: { code: 'INVALID_EMAIL_VERIFICATION_TOKEN', message: 'The verification link is invalid or has expired.' },
    }, { status: 400 })));

    await expect(verifyEmail('opaque-token')).rejects.toMatchObject({
      code: 'INVALID_EMAIL_VERIFICATION_TOKEN',
    });
  });

  it('sends a public resend request and accepts the generic message response', async () => {
    let received;
    let authorization;
    const accepted = { message: 'If the account requires verification, an email will be sent.' };
    server.use(http.post(apiUrl('/v1/auth/email-verification/request'), async ({ request }) => {
      received = await request.json();
      authorization = request.headers.get('Authorization');
      return HttpResponse.json(accepted, { status: 202 });
    }));

    setAuthSession(null);
    setApiAccessToken('stale-token');
    await expect(resendVerification('new@example.com')).resolves.toEqual(accepted);
    expect(received).toEqual({ email: 'new@example.com' });
    expect(authorization).toBeNull();
    setApiAccessToken(null);
  });

  it('establishes a session at login and evaluates hasProfile for onboarding', async () => {
    const user = { userId: 'learner-2', email: 'new@example.com', role: 'learner', emailVerified: true, hasProfile: false };
    server.use(http.post(apiUrl('/v1/auth/login'), () => HttpResponse.json({ accessToken: 'login-token', user })));

    const result = await login({ email: user.email, password: 'StrongPass1' });
    expect(result).toMatchObject({ requiresOnboarding: true });
    expect(getAuthSession()).toMatchObject({ userId: 'learner-2', accessToken: 'login-token', source: 'backend' });
  });

  it('surfaces EMAIL_NOT_VERIFIED from login without creating a session', async () => {
    server.use(http.post(apiUrl('/v1/auth/login'), () => HttpResponse.json({
      error: { code: 'EMAIL_NOT_VERIFIED', message: 'Verify your email address before signing in.' },
    }, { status: 403 })));

    setAuthSession(null);
    await expect(login({ email: 'new@example.com', password: 'StrongPass1' })).rejects.toMatchObject({
      code: 'EMAIL_NOT_VERIFIED',
      status: 403,
    });
    expect(getAuthSession()).toBeNull();
  });
});

describe('password reset contract', () => {
  it('requests a reset with a public email-only request and accepts the generic 202 message', async () => {
    let received;
    let authorization;
    const accepted = { message: 'If the account exists, a password reset email will be sent.' };
    server.use(http.post(apiUrl('/v1/auth/password-reset/request'), async ({ request }) => {
      received = await request.json();
      authorization = request.headers.get('Authorization');
      return HttpResponse.json(accepted, { status: 202 });
    }));

    setAuthSession(null);
    setApiAccessToken('stale-token');
    await expect(requestPasswordReset('unknown@example.com')).resolves.toEqual(accepted);
    expect(received).toEqual({ email: 'unknown@example.com' });
    expect(authorization).toBeNull();
    setApiAccessToken(null);
  });

  it('confirms a reset with only token and newPassword, publicly and without creating a session', async () => {
    const passwordReset = { completed: true, resetAt: '2026-12-16T15:30:00.000Z' };
    let received;
    let authorization;
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), async ({ request }) => {
      received = await request.json();
      authorization = request.headers.get('Authorization');
      return HttpResponse.json({ passwordReset });
    }));

    setAuthSession(null);
    setApiAccessToken('stale-token');
    await expect(confirmPasswordReset({
      token: 'opaque-reset-token',
      newPassword: 'NewStrongPass1',
      confirmPassword: 'NewStrongPass1',
    })).resolves.toEqual(passwordReset);
    expect(received).toEqual({ token: 'opaque-reset-token', newPassword: 'NewStrongPass1' });
    expect(received).not.toHaveProperty('confirmPassword');
    expect(authorization).toBeNull();
    expect(getAuthSession()).toBeNull();
    setApiAccessToken(null);
  });

  it('maps invalid, expired, and already-used reset tokens to the backend token error', async () => {
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      error: { code: 'INVALID_PASSWORD_RESET_TOKEN', message: 'Password reset token is invalid or expired.' },
    }, { status: 400 })));

    await expect(confirmPasswordReset({ token: 'opaque-reset-token', newPassword: 'NewStrongPass1' })).rejects.toMatchObject({
      code: 'INVALID_PASSWORD_RESET_TOKEN',
      status: 400,
    });
  });

  it('maps a disabled account response on reset confirmation', async () => {
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      error: { code: 'ACCOUNT_DISABLED', message: 'This account has been disabled.' },
    }, { status: 403 })));

    await expect(confirmPasswordReset({ token: 'opaque-reset-token', newPassword: 'NewStrongPass1' })).rejects.toMatchObject({
      code: 'ACCOUNT_DISABLED',
      status: 403,
    });
  });

  it('maps rate-limit retry details and validation detail arrays for reset requests', async () => {
    server.use(
      http.post(apiUrl('/v1/auth/password-reset/request'), () => HttpResponse.json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
          details: { retryAfterSeconds: 42 },
        },
      }, { status: 429 })),
      http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request body.',
          details: [{ path: 'body.newPassword', message: 'Password cannot exceed 128 characters.' }],
        },
      }, { status: 400 })),
    );

    await expect(requestPasswordReset('new@example.com')).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      status: 429,
      retryAfterSeconds: 42,
    });
    await expect(confirmPasswordReset({ token: 'opaque-reset-token', newPassword: 'NewStrongPass1' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      status: 400,
      fields: { newPassword: 'Password cannot exceed 128 characters.' },
    });
  });

  it('rejects an invalid password-reset confirmation response', async () => {
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      passwordReset: { completed: false },
    })));

    await expect(confirmPasswordReset({ token: 'opaque-reset-token', newPassword: 'NewStrongPass1' })).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });
});
