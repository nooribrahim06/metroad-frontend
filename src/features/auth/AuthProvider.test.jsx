import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { server } from '../../mocks/server';
import { apiUrl } from '../../shared/api/config';
import { setAuthSession } from '../../shared/auth/session';
import { AuthProvider, useAuth } from './AuthProvider';

function SessionStatus() {
  const { session, loading } = useAuth();
  return <div role="status">{loading ? 'loading' : session?.user?.id || 'guest'}</div>;
}

it('restores once in StrictMode and follows map account changes and expiration', async () => {
  let refreshCalls = 0;
  server.use(http.post(apiUrl('/v1/auth/refresh'), () => {
    refreshCalls += 1;
    return HttpResponse.json({ accessToken: 'restored-token', user: { userId: 'learner-1', role: 'learner' } });
  }));
  render(<StrictMode><AuthProvider><SessionStatus /></AuthProvider></StrictMode>);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('learner-1'));
  expect(refreshCalls).toBe(1);
  act(() => setAuthSession({ userId: 'advisor-2', accessToken: 'advisor-token', user: { role: 'advisor' }, source: 'backend', permissions: ['RESOURCE_REVIEW_DECIDE'] }));
  expect(screen.getByRole('status')).toHaveTextContent('advisor-2');
  act(() => setAuthSession(null));
  expect(screen.getByRole('status')).toHaveTextContent('guest');
});


function SessionRecovery() {
  const { error, loading, session, retrySession } = useAuth();
  return <><div role="status">{loading ? 'loading' : error ? 'connection error' : session?.user?.id || 'guest'}</div><button onClick={retrySession}>Retry session</button></>;
}

it('preserves a recoverable session-check failure and lets the user retry', async () => {
  let calls = 0;
  server.use(http.post(apiUrl('/v1/auth/refresh'), () => {
    calls++;
    return calls === 1 ? HttpResponse.json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Try again later.' } }, { status: 503 })
      : HttpResponse.json({ accessToken: 'restored-token', user: { userId: 'learner-1', role: 'learner' } });
  }));
  render(<AuthProvider><SessionRecovery /></AuthProvider>);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('connection error'));
  fireEvent.click(screen.getByRole('button', { name: 'Retry session' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('learner-1'));
  expect(calls).toBe(2);
});
