import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiClient, setApiAccessToken, setApiAuthFailureHandler } from '../../shared/api/client';
import { getCurrentSession, isAuthMockEnabled, logout as logoutFromApi } from './authService';
import { getAuthSession, setAuthSession, subscribeAuthSession } from '../../shared/auth/session';
import { getBackendMapCapabilities } from '../../shared/auth/backendPolicy';

const AuthContext = createContext({ session: null, loading: false, adminVerified: false, error: null, retrySession: () => {}, setSession: () => {}, signOut: () => {} });
const MOCK_SESSION_KEY = 'devatlas:mock-session';

function readMockSession() {
  if (!isAuthMockEnabled || typeof window === 'undefined') return null;
  try { return JSON.parse(window.sessionStorage.getItem(MOCK_SESSION_KEY) || 'null'); }
  catch { return null; }
}

export function AuthProvider({ children }) {
  const [session, updateSession] = useState(readMockSession);
  const [loading, setLoading] = useState(!isAuthMockEnabled);
  const [adminVerified, setAdminVerified] = useState(false);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const retrySession = useCallback(() => setAttempt(value => value + 1), []);

  const clearExpiredSession = useCallback(() => {
    updateSession(null);
    setApiAccessToken(null);
    setAuthSession(null);
  }, []);

  useEffect(() => {
    setApiAuthFailureHandler(clearExpiredSession);
    return () => setApiAuthFailureHandler(null);
  }, [clearExpiredSession]);

  useEffect(() => subscribeAuthSession(() => {
    const current = getAuthSession();
    setApiAccessToken(current?.source === 'backend' ? current.accessToken : null);
    if (!current) updateSession(null);
    else if (current.source === 'backend') updateSession({
      user: { ...current.user, id: current.userId },
      requiresOnboarding: current.user?.hasProfile === false,
    });
  }), []);

  useEffect(() => {
    if (isAuthMockEnabled) {
      const saved = readMockSession();
      if (saved && !getAuthSession()) setAuthSession({
        userId: saved.user.id, user: saved.user, accessToken: `mock-${saved.user.id}`,
        permissions: getBackendMapCapabilities('learner'), source: 'mock',
      });
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError(null);
    getCurrentSession()
      .then((currentSession) => { if (active) updateSession(currentSession); })
      .catch(error => {
        if (!active) return;
        updateSession(null);
        if (error?.status !== 401) setError(error);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!session || session.user?.role !== 'administrator') {
      setAdminVerified(false);
      return undefined;
    }
    let active = true;
    apiClient('/v1/auth/me', { cache: 'no-store' })
      .then((result) => { if (active) setAdminVerified(result?.user?.role === 'administrator'); })
      .catch((error) => {
        if (!active) return;
        setAdminVerified(false);
        if (error?.status === 401) clearExpiredSession();
      });
    return () => { active = false; };
  }, [session, clearExpiredSession]);

  const setSession = useCallback((nextSession) => {
    setError(null);
    updateSession(nextSession);
    if (isAuthMockEnabled) setAuthSession(nextSession ? {
      userId: nextSession.user.id, user: nextSession.user, accessToken: `mock-${nextSession.user.id}`,
      permissions: getBackendMapCapabilities('learner'), source: 'mock',
    } : null);
    if (!isAuthMockEnabled || typeof window === 'undefined') return;
    try {
      if (nextSession) window.sessionStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(nextSession));
      else window.sessionStorage.removeItem(MOCK_SESSION_KEY);
    } catch { /* A mock session can remain in memory if storage is unavailable. */ }
  }, []);
  const signOut = useCallback(async () => {
    if (!isAuthMockEnabled) await logoutFromApi();
    setSession(null);
  }, [setSession]);
  const value = useMemo(() => ({
    session,
    loading,
    adminVerified,
    error,
    retrySession,
    setSession,
    signOut,
  }), [session, loading, adminVerified, error, retrySession, setSession, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
