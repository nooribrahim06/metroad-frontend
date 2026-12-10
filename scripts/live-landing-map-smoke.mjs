import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const modulePath = process.env.DEVATLAS_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const base = process.env.DEVATLAS_PREVIEW_URL || 'http://127.0.0.1:5191';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('This smoke test creates test accounts and must target a local integration API.');
const output = resolve('../output/api-integration');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
const errors = [];
const responses = [];
let page;
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    const url = new URL(response.url());
    if (url.pathname.startsWith('/api/v1/')) responses.push({ path: url.pathname, status: response.status(), serviceWorker: response.fromServiceWorker() });
  });
  async function screenshot(name, width = 1440) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${name} horizontal overflow`);
    await page.screenshot({ path: resolve(output, `${name}-${width}.png`), fullPage: true });
  }
  await page.goto(base);
  await page.getByRole('heading', { name: /Find your direction in tech/ }).waitFor();
  await page.locator('.landing-route-stops a').first().waitFor();
  await page.evaluate(async () => { await navigator.serviceWorker.register('/mockServiceWorker.js'); await navigator.serviceWorker.ready; });
  await page.reload();
  await page.getByRole('heading', { name: /Find your direction in tech/ }).waitFor();
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).filter(registration => registration.active?.scriptURL.includes('mockServiceWorker.js')).length), 0);
  await page.locator('.landing-route-stops a').first().waitFor();
  assert.equal(await page.getByRole('button', { name: 'Mock scenarios' }).count(), 0);
  assert.equal(await page.getByRole('heading', { name: 'Recommended job', exact: true }).count(), 0);
  await screenshot('live-guest');
  await screenshot('live-guest', 390);
  await page.getByRole('button', { name: /BE Backend/ }).click();
  await page.getByText(/This path’s interactive preview is not available/).waitFor();
  await page.getByRole('button', { name: /FE Frontend/ }).click();
  await page.locator('.landing-route-stops a').first().waitFor();
  results.push('Guest landing uses the real map endpoint and handles an unseeded line');

  await page.locator('.landing-account .landing-button').click();
  const email = `browser-metro-${Date.now()}@devatlas.test`;
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('DevAtlas123!');
  await page.getByLabel('Confirm password', { exact: true }).fill('DevAtlas123!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.getByRole('heading', { name: /Set up your profile/ }).waitFor();
  await page.getByRole('textbox', { name: /Full name/ }).fill('Metro Live Learner');
  await page.getByRole('button', { name: /^Create profile/ }).click();
  await page.getByRole('heading', { name: /Welcome, Metro/ }).waitFor();
  await page.getByText('0 of 5 quiz stations verified', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Start station', exact: true }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Start station', exact: true }).getAttribute('href'), '/learning-map?path=frontend&station=web-fundamentals');
  await page.getByText(/Career recommendations will be available soon/).waitFor();
  results.push('Real registration/profile dependency and recommendation IDs resolve into My journey station cards');

  await page.getByRole('button', { name: 'Start at CSS', exact: true }).click();
  await page.getByRole('button', { name: 'Take quiz', exact: true }).waitFor();
  await page.goto(base);
  await page.getByRole('link', { name: 'Continue learning', exact: true }).waitFor();
  assert.ok((await page.getByRole('link', { name: 'Continue learning', exact: true }).getAttribute('href')).includes('station=css'));
  await page.getByRole('link', { name: 'Start station', exact: true }).click();
  await page.getByRole('button', { name: 'Take quiz', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Station quiz' });
  const options = JSON.parse(await readFile('src/features/learning-map/mocks/seed/09_question_options.json', 'utf8'));
  for (let index = 0; index < 5; index++) {
    await dialog.getByText(`Question ${index + 1} of 5`, { exact: true }).waitFor();
    const questionId = `web-fundamentals-q${String(index + 1).padStart(2, '0')}`;
    const correct = options.find(option => option.question_id === questionId && option.is_true).option_index;
    await dialog.getByRole('radio').nth(correct - 1).check();
    if (index < 4) await dialog.getByRole('button', { name: 'Next question' }).click();
  }
  await dialog.getByRole('button', { name: 'Submit answers' }).click();
  await dialog.getByText(/5 \/ 5 correct/).waitFor();
  await page.goto(base);
  await page.getByText('1 of 5 quiz stations verified', { exact: true }).waitFor();
  await page.locator('.dashboard-station').getByText(/quiz prerequisites verified/).waitFor();
  assert.equal(await page.getByText(/We couldn’t load your recommended station/).count(), 0);
  await screenshot('live-journey');
  await screenshot('live-journey', 390);
  await page.reload();
  await page.getByText('1 of 5 quiz stations verified', { exact: true }).waitFor();
  results.push('Metro quiz submits to the backend; progress and readiness update and survive cookie-backed reload');

  await page.locator('.account-menu__trigger').click();
  await page.getByRole('menuitem', { name: 'Log out', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Log out', exact: true }).click();
  await page.getByRole('heading', { name: /Find your direction in tech/ }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Recommended job', exact: true }).count(), 0);
  assert.equal(await page.getByRole('heading', { name: 'Your progress', exact: true }).count(), 0);
  assert.ok(responses.some(response => response.path.endsWith('/map/recommendations') && response.status === 200));
  assert.ok(responses.some(response => response.path.endsWith('/quiz/submit') && response.status === 200));
  assert.ok(responses.every(response => !response.serviceWorker), 'Live API requests must not be answered by MSW');
  assert.equal(responses.filter(response => response.path.includes('job-recommendations')).length, 0);
  assert.deepEqual(errors, []);
  results.push('Logout clears personal UI; all API responses came from HTTP, with no MSW or guessed job endpoint');
  const report = { backendCommit: '4b34ccd', dataset: 'Six-station integration subset; full v3 map seed is still required.', results, responses, errors };
  await writeFile(resolve(output, 'browser-results.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ results, apiResponseCount: responses.length, errors, output }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ results, errors, url: page?.url(), body: await page?.locator('body').innerText().catch(() => '') }, null, 2));
  await page?.screenshot({ path: resolve(output, 'live-failure.png'), fullPage: true }).catch(() => {});
  throw error;
} finally { await browser.close(); }
