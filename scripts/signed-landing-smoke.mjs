import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const base = new URL(process.env.DEVATLAS_PREVIEW_URL || 'http://127.0.0.1:5191');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname), 'Use a local API-mode Vite server.');
const { DEVATLAS_TEST_EMAIL: email, DEVATLAS_TEST_PASSWORD: password, DEVATLAS_PLAYWRIGHT_MODULE: modulePath } = process.env;
assert.ok(email && password, 'Provide DEVATLAS_TEST_EMAIL and DEVATLAS_TEST_PASSWORD for a learner with a completed profile.');
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  page.setDefaultTimeout(15000);
  const errors = [];
  const calls = new Map();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    const url = new URL(response.url());
    if (!url.pathname.startsWith('/api/v1/')) return;
    const key = url.pathname.slice('/api/v1/'.length) + (url.pathname.endsWith('/map') ? url.search : '');
    calls.set(key, response);
    console.log(response.status(), key);
  });
  async function body(key) {
    const response = calls.get(key);
    assert.equal(response?.status(), 200, key);
    return response.json();
  }
  await page.goto(new URL('/sign-in', base).href);
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.locator('.member-home').waitFor();
  await page.getByRole('button', { name: 'Start the Frontend line', exact: true }).click();
  await page.locator('.member-route').waitFor();
  await page.getByRole('progressbar', { name: 'Overall map verification' }).waitFor();
  await page.locator('.dashboard-station .landing-text-link').waitFor();
  await page.locator('.journey-contributions :is(ul,.landing-caption)').waitFor();
  assert.equal(calls.get('auth/login')?.status(), 200);
  const { profile } = await body('users/me/profile');
  assert.ok((await page.locator('.member-home h1').innerText()).includes(profile.fullName.trim().split(/\s+/)[0]));
  const { summary } = await body('map/progress');
  assert.equal(Number(await page.locator('.dashboard-progress progress').getAttribute('value')), summary.verificationPercent);
  const map = await body('map');
  const route = await body('map?line=frontend');
  assert.ok(route.lines.some(line => line.slug === 'frontend'));
  const { recommendations } = await body('map/recommendations');
  if (recommendations.length) {
    const id = recommendations[0].stationId;
    const link = new URL(await page.getByRole('link', { name: 'Start station' }).getAttribute('href'), base);
    assert.equal(link.searchParams.get('station'), id);
    assert.ok(map.lines.some(line => line.slug === link.searchParams.get('path') && line.stops.some(stop => stop.stationId === id)));
  }
  const { submissions } = await body('map/resource-submissions/me');
  assert.equal(await page.locator('.journey-contribution-list li').count(), Math.min(3, submissions.length));
  assert.equal(calls.has('job-recommendations'), false);
  await page.reload();
  await page.locator('.member-route').waitFor();
  assert.equal(calls.get('auth/refresh')?.status(), 200);
  assert.deepEqual(errors, []);
  console.log('Signed landing and session restore passed.');
} finally {
  await browser.close();
}
