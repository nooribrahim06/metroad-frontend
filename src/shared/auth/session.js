// Authentication owns this in-memory session. Tokens are never persisted by map UI.
let session = null;
const listeners = new Set();
let sessionRefresher;

export function getAuthSession() { return session; }

export function setAuthSession(value) {
  if (value !== null && (!value?.accessToken || !value?.userId || !Array.isArray(value.permissions))) {
    throw new TypeError('A session requires accessToken, userId, and permissions.');
  }
  session = value === null ? null : Object.freeze({
    accessToken: value.accessToken,
    userId: value.userId,
    permissions: Object.freeze([...new Set(value.permissions)]),
    ...(value.user ? { user: Object.freeze({ ...value.user }) } : {}),
    ...(value.source ? { source: value.source } : {}),
  });
  listeners.forEach(listener => listener());
}

export function subscribeAuthSession(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function hasPermission(session, permission) {
  return Boolean(session?.permissions.includes(permission));
}

export function registerSessionRefresher(refresh) { sessionRefresher = refresh; }
export function refreshAuthSession() { return sessionRefresher?.() ?? Promise.resolve(null); }
