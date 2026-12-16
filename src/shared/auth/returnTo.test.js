import { expect, it } from 'vitest';
import { onboardingPath, safeReturnTo } from './returnTo';

it('preserves the selected path and station through profile setup', () => {
  const returnTo = '/?line=frontend&station=css';
  const path = new URL(onboardingPath(returnTo), 'https://devatlas.local');
  expect(path.pathname).toBe('/profile');
  expect(path.searchParams.get('line')).toBe('frontend');
  expect(path.searchParams.get('station')).toBe('css');
  expect(path.searchParams.get('returnTo')).toBe(returnTo);
});
it.each(['https://evil.test', '//evil.test', '/\\evil.test', '/%2f%2fevil.test', '/ path', null])('rejects an unsafe return destination: %s', value => {
  expect(safeReturnTo(value)).toBeNull();
});
