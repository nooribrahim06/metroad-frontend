import '@testing-library/jest-dom/vitest';
import { transferableAbortController } from 'node:util';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { server } from '../mocks/server';
import { setAuthSession } from '../shared/auth/session';
import { resetMockMap } from '../features/learning-map/mocks/mapState';

// Some Node versions expose an incomplete global Storage in the jsdom environment.
for (const name of ['localStorage', 'sessionStorage']) {
  if (typeof window[name]?.setItem !== 'function') {
    const values = new Map();
    Object.defineProperty(window, name, { configurable: true, value: {
      get length() { return values.size; }, key: index => [...values.keys()][index] ?? null,
      getItem: key => values.get(String(key)) ?? null,
      setItem: (key, value) => values.set(String(key), String(value)),
      removeItem: key => values.delete(String(key)), clear: () => values.clear(),
    } });
  }
}

// MSW intercepts Node's fetch, which requires Node's AbortSignal rather than
// jsdom's DOM implementation. Keep cancellation enabled in integration tests.
const NativeAbortController = transferableAbortController().constructor;
globalThis.AbortController = NativeAbortController;
globalThis.AbortSignal = new NativeAbortController().signal.constructor;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => { setAuthSession(null); resetMockMap(); });

afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

afterAll(() => server.close());
