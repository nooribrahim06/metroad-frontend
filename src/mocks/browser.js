import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { fixtureMocksEnabled } from './config';

const activeHandlers = fixtureMocksEnabled
  ? (await import('./fixture/handlers')).fixtureHandlers
  : handlers;

export const worker = setupWorker(...activeHandlers);
