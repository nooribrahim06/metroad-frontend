import { apiClient, setApiAccessToken } from '../../shared/api/client';
import { apiUrl } from '../../shared/api/config';
import { fixtureMocksEnabled } from '../../mocks/config';
import { getAuthSession, registerSessionRefresher, setAuthSession } from '../../shared/auth/session';
import { getBackendMapCapabilities } from '../../shared/auth/backendPolicy';

const MOCK_DELAY_MS = 320;
const MOCK_RESEND_SECONDS = 60;
const MOCK_STATE_KEY = 'devatlas:mock-auth-state';
const AUTH_BASE = '/v1/auth';
export const isAuthMockEnabled = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true' && !fixtureMocksEnabled;
const seedAccounts = [
  ['returning@example.com', { password: 'DevAtlas123!', verified: true, requiresOnboarding: false }],
  ['unverified@example.com', { password: 'DevAtlas123!', verified: false, requiresOnboarding: true }],
  ...(isAuthMockEnabled ? [['admin@example.com', { password: 'DevAtlas123!', verified: true, requiresOnboarding: false, role: 'administrator' }]] : []),
];

function readMockState() {
  if (!isAuthMockEnabled || typeof window === 'undefined') return {};
  try { return JSON.parse(window.sessionStorage.getItem(MOCK_STATE_KEY) || '{}'); }
  catch { return {}; }
}

const savedMockState = readMockState();
const accounts = new Map([...seedAccounts, ...(savedMockState.accounts || [])]);
const verificationTokens = new Map(savedMockState.verificationTokens || []);
const passwordResetTokens = new Map(savedMockState.passwordResetTokens || []);
const resendTimes = new Map(savedMockState.resendTimes || []);
let nextToken = savedMockState.nextToken || 1;
let nextResetToken = savedMockState.nextResetToken || 1;
let pendingOAuthSession = null;
let pendingSessionRequest = null;

function persistMockState() {
  if (!isAuthMockEnabled || typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(MOCK_STATE_KEY, JSON.stringify({
      accounts: [...accounts],
      verificationTokens: [...verificationTokens],
      passwordResetTokens: [...passwordResetTokens],
      resendTimes: [...resendTimes],
      nextToken,
      nextResetToken,
    }));
  } catch { /* The active-tab mock can continue in memory if storage is unavailable. */ }
}

export class AuthError extends Error {
  constructor(code, message, metadata = {}) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    Object.assign(this, metadata);
  }
}

function requireDevelopmentMock() {
  if (!isAuthMockEnabled) {
    throw new AuthError('SERVER_ERROR', 'Authentication is not configured yet.');
  }
}

function wait() {
  return new Promise((resolve) => window.setTimeout(resolve, MOCK_DELAY_MS));
}

function responseData(payload) {
  return payload?.data ?? payload;
}

function mapApiSession(payload) {
  const data = responseData(payload);
  const user = data?.user;
  const id = user?.userId || user?.id;
  if (typeof data?.accessToken !== 'string' || typeof id !== 'string'
    || (user?.email !== null && user?.email !== undefined && typeof user.email !== 'string')) {
    throw new AuthError('INVALID_SESSION', 'The server returned an invalid session.');
  }
  setApiAccessToken(data.accessToken);
  setAuthSession({ accessToken: data.accessToken, userId: id, user, source: 'backend', permissions: getBackendMapCapabilities(user.role) });
  return {
    user: {
      id,
      email: user.email || '',
      emailVerified: Boolean(user.emailVerified),
      ...(typeof user.role === 'string' ? { role: user.role } : {}),
    },
    requiresOnboarding: typeof user.hasProfile === 'boolean' ? !user.hasProfile : Boolean(data.requiresOnboarding),
  };
}

function normalizeAuthError(error) {
  if (error instanceof AuthError) return error;
  const details = error?.details;
  const envelope = Array.isArray(details) ? null : (details?.error ?? details);
  const apiCode = envelope?.code || error?.code || 'SERVER_ERROR';
  const detailsList = Array.isArray(details)
    ? details
    : Array.isArray(envelope?.details) ? envelope.details : null;
  const fields = detailsList
    ? Object.fromEntries(detailsList
      .map((detail) => [detail?.path?.split('.').at(-1), detail?.message])
      .filter(([key, message]) => key && message))
    : envelope?.fields;
  const retryDetails = envelope?.details && !Array.isArray(envelope.details) ? envelope.details : {};
  return new AuthError(apiCode === 'RATE_LIMIT_EXCEEDED' ? 'RATE_LIMITED' : apiCode,
    envelope?.message || error?.message || 'DevAtlas couldn’t complete your request.', {
    retryAfterSeconds: retryDetails.retryAfterSeconds ?? envelope?.retryAfterSeconds ?? error?.retryAfterSeconds,
    fields,
    status: error?.status,
  });
}

function scenarioError(email, action) {
  const value = email.trim().toLowerCase();
  if (value === 'network-error@example.com') return new AuthError('NETWORK_ERROR', 'Check your internet connection and try again.');
  if (value === 'server-error@example.com') return new AuthError('SERVER_ERROR', 'DevAtlas couldn’t complete your request. Try again in a moment.');
  if (value === 'rate-limited@example.com') return new AuthError('RATE_LIMITED', 'Please wait before trying again.', { retryAfterSeconds: 60 });
  if (action === 'register' && value === 'rejected@example.com') return new AuthError('REGISTRATION_REJECTED', 'We couldn’t create your account. Please check your details and try again.');
  return null;
}

function createToken(email) {
  for (const [existingToken, tokenEmail] of verificationTokens) {
    if (tokenEmail === email) verificationTokens.delete(existingToken);
  }
  const token = `mock-verification-${nextToken++}`;
  verificationTokens.set(token, email);
  persistMockState();
  return token;
}

function issueMockPasswordResetToken(email) {
  for (const [existingToken, tokenEmail] of passwordResetTokens) {
    if (tokenEmail === email) passwordResetTokens.delete(existingToken);
  }
  const token = `mock-password-reset-${nextResetToken++}`;
  passwordResetTokens.set(token, email);
  persistMockState();
  return token;
}

function makeSession(email, requiresOnboarding, role = 'learner') {
  return {
    user: { id: `mock-${email}`, email, emailVerified: true, role },
    requiresOnboarding,
  };
}

export async function register({ email, password }) {
  if (!isAuthMockEnabled) {
    try {
      const response = await apiClient(`${AUTH_BASE}/register`, {
        method: 'POST',
        body: { email, password },
        credentials: 'include',
      });
      if (response?.registration?.status !== 'pending_email_verification'
        || typeof response.registration.email !== 'string') {
        throw new AuthError('INVALID_RESPONSE', 'The server returned an invalid registration result.');
      }
      return response.registration;
    } catch (error) { throw normalizeAuthError(error); }
  }
  requireDevelopmentMock();
  await wait();
  const error = scenarioError(email, 'register');
  if (error) throw error;

  const normalizedEmail = email.trim().toLowerCase();
  if (accounts.has(normalizedEmail)) throw new AuthError('EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
  accounts.set(normalizedEmail, { password, verified: false, requiresOnboarding: true });
  createToken(normalizedEmail);
  const emailQueued = normalizedEmail !== 'queue-failed@example.com';
  persistMockState();
  return {
    status: 'pending_email_verification',
    email: normalizedEmail,
    emailQueued,
    expiresAt: emailQueued ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : null,
    resendAfterSeconds: emailQueued ? MOCK_RESEND_SECONDS : 0,
  };
}

export async function login({ email, password }) {
  if (!isAuthMockEnabled) {
    try {
      const data = await apiClient(`${AUTH_BASE}/login`, {
        method: 'POST',
        body: { email, password },
        credentials: 'include',
      });
      return mapApiSession(data);
    } catch (error) { throw normalizeAuthError(error); }
  }
  requireDevelopmentMock();
  await wait();
  const error = scenarioError(email, 'login');
  if (error) throw error;

  const normalizedEmail = email.trim().toLowerCase();
  const account = accounts.get(normalizedEmail);
  if (!account || account.password !== password) {
    throw new AuthError('INVALID_CREDENTIALS', 'Incorrect email or password.');
  }
  if (!account.verified) {
    throw new AuthError('EMAIL_NOT_VERIFIED', 'Verify your email address before signing in.', { status: 403 });
  }
  return makeSession(normalizedEmail, account.requiresOnboarding, account.role || 'learner');
}

export async function verifyEmail(token) {
  if (!isAuthMockEnabled) {
    try {
      const response = await apiClient(`${AUTH_BASE}/email-verification/confirm`, {
        method: 'POST',
        body: { token },
        omitAccessToken: true,
      });
      if (response?.emailVerification?.emailVerified !== true) {
        throw new AuthError('INVALID_RESPONSE', 'The server returned an invalid verification result.');
      }
      return response.emailVerification;
    } catch (error) { throw normalizeAuthError(error); }
  }
  requireDevelopmentMock();
  await wait();

  const invalidToken = () => new AuthError('INVALID_EMAIL_VERIFICATION_TOKEN', 'This verification link is invalid or has expired.');
  const scenarios = {
    'demo-success': null,
    'demo-already-verified': null,
    'demo-expired': ['INVALID_EMAIL_VERIFICATION_TOKEN', 'This verification link is invalid or has expired.'],
    'demo-invalid': ['INVALID_EMAIL_VERIFICATION_TOKEN', 'This verification link is invalid or has expired.'],
    'demo-used': ['INVALID_EMAIL_VERIFICATION_TOKEN', 'This verification link is invalid or has expired.'],
    'demo-rate-limited': ['RATE_LIMITED', 'Please wait before trying to verify your email again.'],
    'demo-server-error': ['SERVER_ERROR', 'Something went wrong while verifying your email.'],
    'demo-network-error': ['NETWORK_ERROR', 'Check your internet connection and try again.'],
  };
  if (Object.hasOwn(scenarios, token) && scenarios[token]) throw new AuthError(...scenarios[token]);
  const verifiedAt = () => new Date().toISOString();
  if (token === 'demo-success') {
    const email = 'verified@example.com';
    accounts.set(email, { password: 'DevAtlas123!', verified: true, requiresOnboarding: true });
    persistMockState();
    return { emailVerified: true, verifiedAt: verifiedAt() };
  }
  if (token === 'demo-already-verified') {
    const email = 'already-verified@example.com';
    accounts.set(email, { password: 'DevAtlas123!', verified: true, requiresOnboarding: false });
    persistMockState();
    return { emailVerified: true, verifiedAt: verifiedAt() };
  }

  if (token.startsWith('mock-preview.')) {
    const email = getMockVerificationEmail(token);
    const account = email && accounts.get(email);
    if (!account) throw invalidToken();
    account.verified = true;
    for (const [existingToken, tokenEmail] of verificationTokens) {
      if (tokenEmail === email) verificationTokens.delete(existingToken);
    }
    persistMockState();
    return { emailVerified: true, verifiedAt: verifiedAt() };
  }

  const email = verificationTokens.get(token);
  const account = email && accounts.get(email);
  if (!account || account.verified) throw invalidToken();

  account.verified = true;
  verificationTokens.delete(token);
  persistMockState();
  return { emailVerified: true, verifiedAt: verifiedAt() };
}

export async function resendVerification(email) {
  if (!isAuthMockEnabled) {
    try {
      const response = await apiClient(`${AUTH_BASE}/email-verification/request`, {
        method: 'POST',
        body: { email },
        omitAccessToken: true,
      });
      if (typeof response?.message !== 'string') {
        throw new AuthError('INVALID_RESPONSE', 'The server returned an invalid resend result.');
      }
      return response;
    } catch (error) { throw normalizeAuthError(error); }
  }
  requireDevelopmentMock();
  await wait();
  const error = scenarioError(email, 'resend');
  if (error) throw error;

  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();
  const account = accounts.get(normalizedEmail);
  if (account && !account.verified && (resendTimes.get(normalizedEmail) ?? 0) <= now) {
    createToken(normalizedEmail);
  }
  resendTimes.set(normalizedEmail, now + MOCK_RESEND_SECONDS * 1000);
  persistMockState();
  return { message: 'If the account requires verification, an email will be sent.' };
}

export async function requestPasswordReset(email) {
  if (!isAuthMockEnabled) {
    try {
      const response = await apiClient(`${AUTH_BASE}/password-reset/request`, {
        method: 'POST',
        body: { email },
        omitAccessToken: true,
      });
      return {
        message: typeof response?.message === 'string'
          ? response.message
          : 'If the account exists, a password reset email will be sent.',
      };
    } catch (error) { throw normalizeAuthError(error); }
  }
  requireDevelopmentMock();
  await wait();
  const error = scenarioError(email, 'password-reset-request');
  if (error) throw error;

  const normalizedEmail = email.trim().toLowerCase();
  const account = accounts.get(normalizedEmail);
  if (account?.password) issueMockPasswordResetToken(normalizedEmail);
  return { message: 'If the account exists, a password reset email will be sent.' };
}

export async function confirmPasswordReset({ token, newPassword }) {
  if (!isAuthMockEnabled) {
    try {
      const response = await apiClient(`${AUTH_BASE}/password-reset/confirm`, {
        method: 'POST',
        body: { token, newPassword },
        omitAccessToken: true,
      });
      const passwordReset = response?.passwordReset;
      if (passwordReset?.completed !== true || typeof passwordReset.resetAt !== 'string') {
        throw new AuthError('INVALID_RESPONSE', 'The server returned an invalid password reset result.');
      }
      return passwordReset;
    } catch (error) { throw normalizeAuthError(error); }
  }
  requireDevelopmentMock();
  await wait();

  const invalidToken = () => new AuthError('INVALID_PASSWORD_RESET_TOKEN', 'Password reset token is invalid or expired.');
  let email = passwordResetTokens.get(token);
  if (!email && token?.startsWith('mock-preview-reset.')) {
    try { email = decodeURIComponent(atob(token.split('.')[1])); }
    catch { email = null; }
  }
  if (!email) throw invalidToken();
  const account = accounts.get(email);
  if (!account) throw invalidToken();

  account.password = newPassword;
  for (const [existingToken, tokenEmail] of passwordResetTokens) {
    if (tokenEmail === email) passwordResetTokens.delete(existingToken);
  }
  persistMockState();
  return { completed: true, resetAt: new Date().toISOString() };
}

export async function logout() {
  if (isAuthMockEnabled) return { loggedOut: true };
  try {
    const data = responseData(await apiClient(`${AUTH_BASE}/logout`, {
      method: 'POST',
      credentials: 'include',
    }));
    if (data?.loggedOut !== true) throw new AuthError('INVALID_RESPONSE', 'The server did not confirm that you were logged out.');
    setApiAccessToken(null);
    setAuthSession(null);
    return data;
  } catch (error) { throw normalizeAuthError(error); }
}

export function getMockVerificationToken(email) {
  const normalizedEmail = email?.trim().toLowerCase();
  for (const [token, tokenEmail] of verificationTokens) {
    if (tokenEmail === normalizedEmail) return token;
  }
  return null;
}

export function createMockVerificationToken(email) {
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail) return null;
  const account = accounts.get(normalizedEmail);
  if (account) account.verified = false;
  else accounts.set(normalizedEmail, { password: '', verified: false, requiresOnboarding: true });
  persistMockState();
  return `mock-preview.${btoa(encodeURIComponent(normalizedEmail))}.${Date.now()}`;
}

export function createMockPasswordResetToken(email) {
  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail) return null;
  if (isAuthMockEnabled) {
    if (!accounts.has(normalizedEmail)) return null;
    return issueMockPasswordResetToken(normalizedEmail);
  }
  return `mock-preview-reset.${btoa(encodeURIComponent(normalizedEmail))}.${Date.now()}`;
}

export function getMockVerificationEmail(token) {
  if (token?.startsWith('mock-preview.')) {
    try { return decodeURIComponent(atob(token.split('.')[1])); }
    catch { return ''; }
  }
  return verificationTokens.get(token) || '';
}

export async function startOAuth(provider, outcome = 'success') {
  if (!['google', 'github'].includes(provider)) throw new AuthError('OAUTH_FAILED', 'This sign-in provider is not available.');
  if (fixtureMocksEnabled) throw new AuthError('OAUTH_FAILED', 'OAuth redirects are not included in this mock dataset. Use one of the test accounts.');
  if (!isAuthMockEnabled) {
    window.location.assign(apiUrl(`${AUTH_BASE.slice(1)}/${provider}`));
    return { redirecting: true };
  }
  requireDevelopmentMock();
  await wait();
  if (outcome === 'cancelled') throw new AuthError('OAUTH_CANCELLED', 'You cancelled the sign-in process.');
  if (outcome === 'failed') throw new AuthError('OAUTH_FAILED', 'We couldn’t complete the sign-in. Try again or choose another sign-in method.');
  const email = `${provider}.user@example.com`;
  accounts.set(email, { password: '', verified: true, requiresOnboarding: true });
  persistMockState();
  pendingOAuthSession = makeSession(email, true);
  return getCurrentSession(outcome);
}

export async function getCurrentSession(outcome = 'success') {
  if (!isAuthMockEnabled) {
    if (!pendingSessionRequest) {
      const previous = getAuthSession();
      const currentAccount = () => {
        const current = getAuthSession();
        return current ? {
          user: { ...current.user, id: current.userId },
          requiresOnboarding: current.user?.hasProfile === false,
        } : null;
      };
      pendingSessionRequest = apiClient(`${AUTH_BASE}/refresh`, { method: 'POST', credentials: 'include' })
        .then((session) => getAuthSession() === previous ? mapApiSession(session) : currentAccount())
        .catch((error) => {
          if (getAuthSession() !== previous) return currentAccount();
          setApiAccessToken(null);
          setAuthSession(null);
          throw normalizeAuthError(error);
        })
        .finally(() => {
          pendingSessionRequest = null;
        });
    }
    return pendingSessionRequest;
  }
  requireDevelopmentMock();
  await wait();
  if (outcome === 'session-error') throw new AuthError('SESSION_ERROR', 'We couldn’t confirm your session after authentication.');
  return pendingOAuthSession;
}

registerSessionRefresher(async () => {
  try { await getCurrentSession(); return getAuthSession(); }
  catch { return null; }
});
