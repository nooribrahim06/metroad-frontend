import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../mocks/server';
import { apiUrl } from '../../shared/api/config';
import { getCurrentSession } from './authService';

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
