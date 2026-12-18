import { apiUrl } from './config';
import { getAuthSession, refreshAuthSession, setAuthSession } from '../auth/session';

let apiAccessToken = null;
let apiAuthFailureHandler = null;

export function setApiAccessToken(token) {
  apiAccessToken = typeof token === 'string' && token ? token : null;
}

export function setApiAuthFailureHandler(handler) {
  apiAuthFailureHandler = typeof handler === 'function' ? handler : null;
}

export function handleApiAuthFailure() {
  setApiAccessToken(null);
  apiAuthFailureHandler?.();
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'HTTP_ERROR', details = null, retryAfterSeconds = null, retryAfter = null, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
    if (retryAfter) this.retryAfter = retryAfter;
  }
}

function parseRetryAfterSeconds(response) {
  if (response.status !== 429) return null;
  const raw = response.headers.get('retry-after');
  if (!raw) return null;
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric > 0) return Math.ceil(numeric);
  const parsedDate = Date.parse(raw);
  if (Number.isFinite(parsedDate)) return Math.max(1, Math.ceil((parsedDate - Date.now()) / 1000));
  return null;
}

export async function apiClient(path, options = {}) {
  const { body, headers: suppliedHeaders, authenticated = false, omitAccessToken = false, retriedAfterRefresh = false, ...requestOptions } = options;
  const headers = new Headers(suppliedHeaders);
  const session = getAuthSession();
  if (authenticated) {
    if (!session?.accessToken) throw new ApiError('Sign in to continue.', { status: 401, code: 'UNAUTHORIZED' });
    headers.set('Authorization', `Bearer ${session.accessToken}`);
  }
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (apiAccessToken && !omitAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${apiAccessToken}`);
  }

  let requestBody = body;
  const isPlainObject = body !== null && typeof body === 'object'
    && (Object.getPrototypeOf(body) === Object.prototype || Array.isArray(body));

  if (isPlainObject) {
    try {
      requestBody = JSON.stringify(body);
      if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    } catch (cause) {
      throw new ApiError('The request data could not be encoded.', { code: 'INVALID_REQUEST', cause });
    }
  }

  let response;
  let responseText;
  try {
    response = await fetch(apiUrl(path), { ...requestOptions, headers, body: requestBody });
    // Read within the try block so failures/cancellation while streaming normalize too.
    responseText = response.status === 204 || response.status === 205 ? '' : await response.text();
  } catch (cause) {
    if (cause?.name === 'AbortError' || requestOptions.signal?.aborted) {
      throw new ApiError('The request was cancelled.', { code: 'ABORTED', cause });
    }
    throw new ApiError('Unable to connect. Check your connection and try again.', {
      code: 'NETWORK_ERROR', cause,
    });
  }

  let payload = responseText || null;
  const contentType = response.headers.get('content-type') || '';
  const isJson = /\bapplication\/(?:[\w.-]+\+)?json\b/i.test(contentType);
  if (responseText && isJson) {
    try {
      payload = JSON.parse(responseText);
    } catch (cause) {
      if (response.ok) {
        throw new ApiError('The server returned an unreadable response. Please try again.', {
          status: response.status, code: 'INVALID_RESPONSE', cause,
        });
      }
      // Preserve the HTTP status even if an error response contains broken JSON.
      payload = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && authenticated && !retriedAfterRefresh && session?.source === 'backend') {
      const current = getAuthSession();
      if (current?.userId === session.userId) {
        const refreshed = current.accessToken !== session.accessToken ? current : await refreshAuthSession();
        if (refreshed?.userId === session.userId) return apiClient(path, { ...options, retriedAfterRefresh: true });
      }
    }
    if (response.status === 401 && authenticated && getAuthSession() === session) setAuthSession(null);
    const retryAfterSeconds = parseRetryAfterSeconds(response);
    const error = payload?.error;
    if (typeof error?.code === 'string' && typeof error.message === 'string') {
      throw new ApiError(error.message, { status: response.status, code: error.code, details: error.details ?? null, retryAfterSeconds, retryAfter: response.headers.get('Retry-After') });
    }
    const message = typeof payload?.message === 'string'
      ? payload.message
      : `The request could not be completed (HTTP ${response.status}).`;
    throw new ApiError(message, { status: response.status, code: 'HTTP_ERROR', details: payload, retryAfterSeconds, retryAfter: response.headers.get('Retry-After') });
  }

  return payload;
}
