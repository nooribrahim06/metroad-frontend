import { apiClient, ApiError } from '../api/client';
import { getAuthSession, registerSessionRefresher, setAuthSession } from './session';
import { getBackendMapCapabilities } from './backendPolicy';

let refreshPromise;
let sessionGeneration = 0;

function acceptSession(data) {
  if (typeof data?.accessToken !== 'string' || !data.accessToken || typeof data.user?.userId !== 'string'
    || !['learner', 'advisor', 'administrator', 'recruiter'].includes(data.user.role)) {
    throw new ApiError('The sign-in service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  }
  setAuthSession({ accessToken: data.accessToken, userId: data.user.userId, user: data.user, source: 'backend', permissions: getBackendMapCapabilities(data.user.role) });
  return data.user;
}

export async function signInWithEmail(email, password, register = false) {
  const generation = ++sessionGeneration;
  const data = await apiClient(`/v1/auth/${register ? 'register' : 'login'}`, { method: 'POST', credentials: 'include', body: { email: email.trim(), password } });
  if (generation !== sessionGeneration) throw new ApiError('The sign-in request was cancelled.', { code: 'ABORTED' });
  return acceptSession(data);
}

export function restoreBackendSession() {
  if (refreshPromise) return refreshPromise;
  const previous = getAuthSession();
  const generation = sessionGeneration;
  refreshPromise = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const data = await apiClient('/v1/auth/refresh', { method: 'POST', credentials: 'include', signal: controller.signal });
      if (generation !== sessionGeneration || getAuthSession() !== previous) return getAuthSession();
      acceptSession(data);
      return getAuthSession();
    } catch {
      if (generation === sessionGeneration && getAuthSession() === previous) setAuthSession(null);
      return null;
    } finally { clearTimeout(timeout); refreshPromise = undefined; }
  })();
  return refreshPromise;
}

registerSessionRefresher(restoreBackendSession);

export async function signOut() {
  ++sessionGeneration;
  const session = getAuthSession();
  await apiClient('/v1/auth/logout', { method: 'POST', credentials: 'include', headers: session ? { Authorization: `Bearer ${session.accessToken}` } : {} });
  setAuthSession(null);
}
