import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.DEVATLAS_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const baseURL = process.env.DEVATLAS_PREVIEW_URL || 'http://127.0.0.1:5179';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(baseURL + '/learning-map');
  const controls = page.getByRole('complementary', { name: 'Local preview controls' });
  await controls.getByLabel('Try as').waitFor();
  assert.equal(await controls.getByLabel('Try as').inputValue(), 'learner');
  await page.getByRole('region', { name: 'Your map progress' }).waitFor();
  await controls.getByRole('link', { name: 'My submissions', exact: true }).click();
  await page.getByRole('heading', { name: 'My submissions', level: 1 }).waitFor();
  await controls.getByLabel('Try as').selectOption('advisor');
  await controls.getByRole('link', { name: 'Review resources', exact: true }).click();
  await page.getByText('The queue is clear').waitFor();
  assert.equal(await controls.getByLabel('Try as').inputValue(), 'advisor');
  await controls.getByLabel('Try as').selectOption('administrator');
  await controls.getByRole('link', { name: 'Manage map', exact: true }).click();
  await page.getByRole('button', { name: 'Create station', exact: true }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Create station', exact: true }).waitFor();
  assert.equal(await controls.getByLabel('Try as').inputValue(), 'administrator');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  await controls.getByLabel('Try as').selectOption('guest');
  await page.getByText('Sign in to manage the learning map.').waitFor();
  assert.equal(await controls.getByRole('link', { name: 'Manage map', exact: true }).count(), 0);
  await controls.getByLabel('Try as').selectOption('learner');
  await controls.getByRole('link', { name: 'Metro map', exact: true }).click();
  await page.getByRole('region', { name: 'Your map progress' }).waitFor();
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ url: baseURL + '/learning-map', roles: ['learner', 'advisor', 'administrator', 'guest'], reload: 'passed', mobile: 'passed', errors }, null, 2));
} finally { await browser.close(); }
