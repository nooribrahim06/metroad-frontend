export function safeReturnTo(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    && !/[\\\s]/.test(value) && !/%(?:2f|5c)/i.test(value.split('?')[0]) ? value : null;
}

export function onboardingPath(destination = '/') {
  const returnTo = safeReturnTo(destination) || '/';
  const source = new URL(returnTo, 'https://devatlas.local');
  const query = new URLSearchParams({ returnTo });
  for (const key of ['line', 'station']) {
    if (source.searchParams.get(key)) query.set(key, source.searchParams.get(key));
  }
  return `/profile?${query}`;
}
