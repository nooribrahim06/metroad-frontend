import '@testing-library/jest-dom/vitest';
import { transferableAbortController } from 'node:util';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { server } from '../mocks/server';

// MSW intercepts Node's fetch, which requires Node's AbortSignal rather than
// jsdom's DOM implementation. Keep cancellation enabled in integration tests.
const NativeAbortController = transferableAbortController().constructor;
globalThis.AbortController = NativeAbortController;
globalThis.AbortSignal = new NativeAbortController().signal.constructor;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

afterAll(() => server.close());
