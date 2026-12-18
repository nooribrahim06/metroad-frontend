import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../mocks/server';
import { apiClient } from './client';
import { apiUrl } from './config';

const endpoint = '/infrastructure-test';

describe('apiClient', () => {
  it('serializes JSON requests and parses JSON responses while preserving headers', async () => {
    server.use(http.post(apiUrl(endpoint), async ({ request }) => {
      expect(request.headers.get('content-type')).toBe('application/json');
      expect(request.headers.get('accept')).toBe('application/json');
      expect(request.headers.get('x-request-context')).toBe('test');
      return HttpResponse.json({ saved: await request.json() }, { status: 201 });
    }));

    await expect(apiClient(endpoint, {
      method: 'POST',
      body: { name: 'Example' },
      headers: new Headers({ 'X-Request-Context': 'test' }),
    })).resolves.toEqual({ saved: { name: 'Example' } });
  });

  it('returns null for a successful response without content', async () => {
    server.use(http.delete(apiUrl(endpoint), () => new HttpResponse(null, { status: 204 })));
    await expect(apiClient(endpoint, { method: 'DELETE' })).resolves.toBeNull();
  });

  it('returns successful non-JSON content as text', async () => {
    server.use(http.get(apiUrl(endpoint), () => HttpResponse.text('Ready')));
    await expect(apiClient(endpoint)).resolves.toBe('Ready');
  });

  it('parses application/problem+json and keeps HTTP error details', async () => {
    server.use(http.get(apiUrl(endpoint), () => new HttpResponse(
      JSON.stringify({ message: 'Unsupported geography', field: 'country' }),
      { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
    )));
    await expect(apiClient(endpoint)).rejects.toMatchObject({
      name: 'ApiError', code: 'HTTP_ERROR', status: 422,
      message: 'Unsupported geography', details: { field: 'country' },
    });
  });

  it('normalizes malformed successful JSON', async () => {
    server.use(http.get(apiUrl(endpoint), () => new HttpResponse('{broken', {
      headers: { 'Content-Type': 'application/json' },
    })));
    await expect(apiClient(endpoint)).rejects.toMatchObject({
      name: 'ApiError', code: 'INVALID_RESPONSE', status: 200,
    });
  });

  it('keeps failed HTTP status when error JSON is malformed', async () => {
    server.use(http.get(apiUrl(endpoint), () => new HttpResponse('{broken', {
      status: 503, headers: { 'Content-Type': 'application/json' },
    })));
    await expect(apiClient(endpoint)).rejects.toMatchObject({ code: 'HTTP_ERROR', status: 503 });
  });

  it('does not expose server HTML as a user-facing message', async () => {
    server.use(http.get(apiUrl(endpoint), () => HttpResponse.html('<h1>Proxy failure</h1>', { status: 502 })));
    await expect(apiClient(endpoint)).rejects.toMatchObject({
      message: 'The request could not be completed (HTTP 502).', code: 'HTTP_ERROR', status: 502,
    });
  });

  it('normalizes network failures', async () => {
    server.use(http.get(apiUrl(endpoint), () => HttpResponse.error()));
    await expect(apiClient(endpoint)).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
  });

  it('normalizes request cancellation so callers can avoid treating it as a retryable outage', async () => {
    server.use(http.get(apiUrl(endpoint), async () => {
      await delay(100);
      return HttpResponse.json({ ok: true });
    }));
    const controller = new AbortController();
    const pending = apiClient(endpoint, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'ABORTED', status: 0 });
  });

  it('rejects circular JSON before issuing a network request', async () => {
    const payload = {};
    payload.self = payload;
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await expect(apiClient(endpoint, { method: 'POST', body: payload })).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('parses Retry-After seconds on 429 responses', async () => {
    server.use(http.get(apiUrl(endpoint), () => HttpResponse.json(
      { error: { code: 'RATE_LIMITED', message: 'Slow down' } },
      { status: 429, headers: { 'Retry-After': '45' } },
    )));
    await expect(apiClient(endpoint)).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      retryAfterSeconds: 45,
    });
  });
});
