const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

export const hasNumber = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
export const formatSalary = (value) => hasNumber(value) ? dollars.format(value) : 'Unavailable';
export const formatNumber = (value) => hasNumber(value) ? numbers.format(value) : 'Unavailable';

export function observationLabel(observation) {
  if (!observation || observation.status === 'UNAVAILABLE') return 'Unavailable';
  if (observation.status === 'INSUFFICIENT_DATA') return 'Insufficient data';
  return 'Available';
}

export function visibleSalary(observation) {
  return observation?.status === 'AVAILABLE' && hasNumber(observation.medianSalaryUsd)
    ? observation.medianSalaryUsd : null;
}

export function safeSourceUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch { return null; }
}
