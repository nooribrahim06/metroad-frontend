const ADMIN_TIME_ZONE = 'Africa/Cairo';

export function formatAdminDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZoneName: 'short', timeZone: ADMIN_TIME_ZONE,
  }).format(date);
}

export function formatAdminClockTime(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat(undefined, {
    hour: 'numeric', minute: '2-digit', timeZone: ADMIN_TIME_ZONE,
  }).format(date);
}
