import { expect, it } from 'vitest';
import { formatAdminClockTime, formatAdminDateTime } from './adminDateTime';

it.each([
  ['winter', '2026-01-15T12:00:00.000Z', 'GMT+2'],
  ['summer', '2026-07-15T12:00:00.000Z', 'GMT+3'],
])('formats admin timestamps in Cairo during %s, observing daylight saving time', (_season, timestamp, offset) => {
  const full = formatAdminDateTime(timestamp);
  const clock = formatAdminClockTime(timestamp);
  const expectedFull = new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZoneName: 'short', timeZone: 'Africa/Cairo',
  }).format(new Date(timestamp));
  const expectedClock = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo',
  }).format(new Date(timestamp));

  expect(full).toBe(expectedFull);
  expect(clock).toBe(expectedClock);
  expect(new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', timeZoneName: 'shortOffset' }).format(new Date(timestamp))).toContain(offset);
});
