import assert from 'node:assert/strict';

const base = new URL(process.env.DEVATLAS_PREVIEW_URL || 'http://127.0.0.1:5173');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use the local Vite dev:api URL.');
const token = process.env.DEVATLAS_TEST_ACCESS_TOKEN;
const domain = 'domain=TECHNICAL,UNKNOWN,NON_TECHNICAL';

async function request(path, status, signed = false) {
  const response = await fetch(new URL('/api/v1/jobs' + path, base), {
    headers: signed ? { Authorization: 'Bearer ' + token } : {},
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  console.log(response.status, 'GET /api/v1/jobs' + path, signed ? '(member)' : '(guest)');
  assert.equal(response.status, status);
  assert.match(response.headers.get('content-type') || '', /application\/json/);
  return response.json();
}

const stats = await request('/filters?' + domain, 200);
assert.ok(Number.isSafeInteger(stats.total) && stats.total >= 0);
for (const key of ['source', 'workMode', 'skills']) assert.ok(Array.isArray(stats.options[key]), key);
const { items } = await request('?' + domain + '&limit=3&sort=newest', 200);
assert.ok(Array.isArray(items) && items.length <= 3);
console.log('Active jobs', stats.total, 'Sources', stats.options.source.length, 'Skills', stats.options.skills.length);
for (const job of items) {
  assert.match(job.id, /^[1-9]\d{0,18}$/);
  assert.ok(job.title);
  for (const field of ['applyUrl', 'applicationUrl', 'applicationLink', 'descriptionText']) {
    assert.ok(!(field in job), 'Public card exposes ' + field);
  }
}
await request('/recommendations?limit=3', 401);
await request('/' + (items[0]?.id || '1'), 401);
if (!items.length) console.warn('No active jobs. Import listings to verify a real detail response.');
if (token) {
  const recommendations = await request('/recommendations?limit=3', 200, true);
  assert.ok(['OK', 'NEEDS_PROFILE', 'NO_MATCHES'].includes(recommendations.status));
  if (items.length) {
    const detail = await request('/' + items[0].id, 200, true);
    assert.equal(detail.id, items[0].id);
    assert.match(detail.applyUrl, /^https?:\/\//i);
  }
} else {
  console.warn('Member checks skipped. Set DEVATLAS_TEST_ACCESS_TOKEN to a current test account access token.');
}
