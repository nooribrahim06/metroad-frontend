import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const modulePath = process.env.DEVATLAS_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const base = process.env.DEVATLAS_PREVIEW_URL || 'http://127.0.0.1:5191';
const output = resolve(process.env.DEVATLAS_SMOKE_OUTPUT || '../output/frontend-fixture-smoke');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const results = [];
let page;
try {
  page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/sign-in');
  await page.getByRole('button', { name: 'Mock scenarios', exact: true }).waitFor();
  await page.getByLabel('Email address', { exact: true }).fill('nour.learner@devatlas.test');
  await page.getByLabel('Password', { exact: true }).fill('DevAtlas123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL(base + '/');
  await page.goto(base + '/profile');
  await page.getByRole('heading', { name: 'My profile', exact: true }).waitFor();
  await page.getByText('Nour Ibrahim', { exact: true }).last().waitFor();
  results.push('fixture login, reload restoration and profile');

  await page.goto(base + '/learning-map?path=frontend&station=web-fundamentals');
  await page.getByRole('region', { name: 'Your map progress' }).waitFor();
  await page.getByRole('button', { name: 'Take quiz', exact: true }).click();
  const quiz = page.getByRole('dialog', { name: 'Station quiz' });
  for (const [index, option] of [4, 2, 4, 1, 3].entries()) {
    await quiz.getByText(`Question ${index + 1} of 5`, { exact: true }).waitFor();
    await quiz.getByRole('radio').nth(option - 1).check();
    if (index < 4) await quiz.getByRole('button', { name: 'Next question' }).click();
  }
  await quiz.getByRole('button', { name: 'Submit answers' }).click();
  await quiz.getByText(/5 \/ 5 correct/).waitFor();
  results.push('supplied Web Foundations quiz');

  await page.goto(base + '/learning-map/submissions');
  await page.getByRole('heading', { name: 'My submissions', exact: true }).waitFor();
  await page.getByRole('link', { name: /^MDN HTTP Guide/ }).waitFor();
  results.push('supplied resource submissions');

  await page.goto(base + '/salaries/analytics');
  await page.getByText(/47,200/).first().waitFor();
  await page.getByRole('button', { name: 'Mock scenarios', exact: true }).click();
  const panel = page.getByRole('complementary', { name: 'Mock dataset controls' });
  await panel.getByLabel('Endpoint', { exact: true }).selectOption('GET /api/v1/insights/top-technologies');
  await panel.getByLabel('Scenario', { exact: true }).selectOption('empty');
  await panel.getByRole('button', { name: 'Apply and reload' }).click();
  await page.waitForLoadState('domcontentloaded');
  await page.getByRole('button', { name: 'Mock scenarios', exact: true }).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('devatlas:fixture:scenarios'))['GET /api/v1/insights/top-technologies']), 'empty');
  results.push('fixture analytics and scenario selection');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Mock scenarios', exact: true }).click();
  await panel.getByLabel('Endpoint', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  await page.screenshot({ path: resolve(output, 'fixture-controls-mobile.png'), fullPage: true });
  results.push('mobile scenario controls');

  await panel.getByRole('button', { name: 'Reset mocks and sign out' }).click();
  await page.goto(base + '/sign-in');
  await page.getByLabel('Email address', { exact: true }).fill('advisor@devatlas.test');
  await page.getByLabel('Password', { exact: true }).fill('AdvisorAtlas123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL(base + '/');
  await page.goto(base + '/learning-map/reviews');
  await page.getByRole('heading', { name: 'Review resources', exact: true }).waitFor();
  await page.getByRole('link', { name: /^MDN HTTP Guide/ }).waitFor();
  results.push('advisor login and paginated review queue');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ results, errors, output }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ results, errors, url: page?.url(), body: await page?.locator('body').innerText().catch(() => '') }, null, 2));
  await page?.screenshot({ path: resolve(output, 'failure.png'), fullPage: true }).catch(() => {});
  throw error;
} finally { await browser.close(); }
