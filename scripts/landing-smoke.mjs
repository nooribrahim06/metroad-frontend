import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const modulePath = process.env.DEVATLAS_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const base = process.env.DEVATLAS_PREVIEW_URL || 'http://127.0.0.1:5191';
const output = resolve(process.env.DEVATLAS_SMOKE_OUTPUT || '../output/landing-pages');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const results = [];
let page;
let jobRequests = 0;
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (request.url().includes('/api/v1/job-recommendations')) jobRequests++; });
  async function widthCheck(width, name) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const overflowing = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    assert.equal(overflowing, false, `${name} overflows at ${width}px`);
    await page.screenshot({ path: resolve(output, `${name}-${width}.png`), fullPage: true });
  }
  await page.goto(base);
  await page.getByRole('heading', { name: /Find your direction in tech/ }).waitFor();
  await page.locator('#landing-map .map-feature__station-link').first().waitFor();
  await page.getByText('$47,200', { exact: true }).waitFor();
  assert.equal(await page.locator('#landing-map .map-feature__station-link').count(), 6);
  assert.equal(await page.getByRole('heading', { name: 'Recommended job', exact: true }).count(), 0);
  assert.equal(jobRequests, 0);
  await widthCheck(1440, 'guest');
  await widthCheck(390, 'guest');
  await page.getByRole('combobox', { name: 'Choose a career line' }).click();
  await page.getByRole('option', { name: 'Backend', exact: true }).click();
  await page.getByText(/This path’s interactive preview is not available/).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Explore this path' }).count(), 0);
  await page.getByRole('combobox', { name: 'Choose a career line' }).click();
  await page.getByRole('option', { name: 'Frontend', exact: true }).click();
  await page.locator('#landing-map .map-feature__station-link').first().waitFor();
  results.push('guest sections, dataset-bound links, privacy and responsive layout');

  await page.locator('.landing-account .landing-button').click();
  assert.equal(new URL(new URL(page.url()).searchParams.get('returnTo'), base).searchParams.get('line'), 'frontend');
  await page.getByLabel('Email address', { exact: true }).fill('new.learner@devatlas.test');
  await page.getByLabel('Password', { exact: true }).fill('NewLearner123');
  await page.getByLabel('Confirm password', { exact: true }).fill('NewLearner123');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.getByRole('heading', { name: /Set up your profile/ }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('line'), 'frontend');
  await page.getByRole('textbox', { name: /Full name/ }).fill('New Learner');
  await page.getByRole('button', { name: /^Create profile/ }).click();
  await page.getByRole('heading', { name: /Welcome, Nour/ }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('station'), 'css');
  await page.getByRole('button', { name: 'Start at CSS', exact: true }).click();
  await page.waitForURL(url => url.pathname === '/learning-map');
  await page.goto(base);
  await page.getByRole('heading', { name: /Welcome, Nour/ }).waitFor();
  await page.getByText('3 of 76 quiz stations verified', { exact: true }).waitFor();
  await page.getByRole('button', { name: /View recommendation/ }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Start station', exact: true }).getAttribute('href'), '/learning-map?path=frontend&station=css');
  results.push('guest selection survives registration and profile setup');

  await widthCheck(1440, 'signed');
  await page.getByRole('button', { name: /View recommendation/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Frontend Developer' });
  await dialog.getByRole('heading', { name: 'Skills to develop' }).waitFor();
  await page.keyboard.press('Tab');
  assert.equal(await dialog.evaluate(node => node.contains(document.activeElement)), true);
  await page.keyboard.press('Escape');
  assert.equal(await dialog.count(), 0);
  assert.equal(await page.getByRole('button', { name: /View recommendation/ }).evaluate(node => node === document.activeElement), true);
  await widthCheck(390, 'signed');
  results.push('progress, backend station card, signed-only job details and keyboard focus');

  await page.evaluate(async () => {
    const { selectFixtureScenario } = await import('/src/mocks/fixture/scenarios.js');
    selectFixtureScenario('GET /api/v1/map/progress', 'error:serverError');
    selectFixtureScenario('GET /api/v1/map/recommendations', 'empty');
    selectFixtureScenario('GET /api/v1/job-recommendations', 'noMatches');
  });
  await page.reload();
  await page.getByText('Your progress couldn’t load.', { exact: true }).waitFor();
  await page.getByText(/No station is recommended yet/).waitFor();
  await page.getByText(/No recommendation just yet/).waitFor();
  assert.equal(await page.getByText('0 of 76 quiz stations verified').count(), 0);
  results.push('independent error and empty states without fabricated progress');

  await page.locator('.account-menu__trigger').click();
  await page.getByRole('menuitem', { name: 'Log out', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Log out', exact: true }).click();
  await page.getByRole('heading', { name: /Find your direction in tech/ }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Recommended job', exact: true }).count(), 0);
  await page.goto(base + '/home-preview');
  await page.getByRole('heading', { name: 'Your journey.', exact: true }).waitFor();
  assert.equal(await page.getByText(/Recommended jobs?/).count(), 0);
  results.push('sign-out removes personalization and public preview has no job recommendations');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ results, errors, output }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ results, errors, url: page?.url(), body: await page?.locator('body').innerText().catch(() => '') }, null, 2));
  await page?.screenshot({ path: resolve(output, 'failure.png'), fullPage: true }).catch(() => {});
  throw error;
} finally { await browser.close(); }
