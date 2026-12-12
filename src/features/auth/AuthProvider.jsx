import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiClient, setApiAuthFailureHandler } from '../../shared/api/client';
import { getCurrentSession, isAuthMockEnabled, logout as logoutFromApi } from './authService';

const AuthContext = createContext({ session: null, loading: false, adminVerified: false, setSession: () => {}, signOut: () => {} });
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

  const clearExpiredSession = useCallback(() => updateSession(null), []);

  useEffect(() => {
    setApiAuthFailureHandler(clearExpiredSession);
    return () => setApiAuthFailureHandler(null);
  }, [clearExpiredSession]);

  useEffect(() => {
    if (isAuthMockEnabled) return undefined;
    let active = true;
    getCurrentSession()
      .then((currentSession) => { if (active) updateSession(currentSession); })
      .catch(() => { if (active) updateSession(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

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
    updateSession(nextSession);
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
    setSession,
    signOut,
  }), [session, loading, adminVerified, setSession, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
