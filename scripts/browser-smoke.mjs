import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Use a locally installed Playwright, or point to the bundled runtime module.
const modulePath = process.env.DEVATLAS_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const baseURL = process.env.DEVATLAS_PREVIEW_URL || 'http://127.0.0.1:5175';
const output = resolve('docs/design/previews');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const results = [];

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text() + ' ' + message.location().url); });

  async function visit(path, heading) {
    await page.goto(baseURL + path);
    await page.getByRole('heading', { name: heading, level: 1 }).waitFor();
    if (path.startsWith('/salaries/')) await page.getByLabel('Sample data notice').waitFor();
    await page.evaluate(() => document.fonts.ready);
  }

  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const [name, path, heading] of [
      ['home', '/', /A clear route/],
      ['career-insights', '/salaries/backend', /Backend/],
      ['compare-careers', '/salaries/compare', /Different paths/],
      ['data-sources', '/salaries/sources', /Know the source/],
      ['showcase', '/showcase', /The pieces behind/],
    ]) {
      await visit(path, heading);
      if (path.includes('compare')) await page.locator('.recharts-surface').waitFor();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      assert.equal(overflow, false, name + ' overflows at ' + width);
      if (width !== 320) await page.screenshot({ path: resolve(output, name + '-' + width + '.png'), fullPage: true });
      results.push(name + ' @ ' + width);
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await visit('/salaries/backend', /Backend/);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  assert.equal(await page.getByRole('button', { name: 'Close navigation' }).getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button', { name: 'Open navigation' }).getAttribute('aria-expanded'), 'false');
  await page.getByRole('combobox', { name: 'Career path', exact: true }).click();
  await page.getByRole('option', { name: 'Frontend', exact: true }).click();
  await page.getByRole('heading', { name: /Frontend/, level: 1 }).waitFor();
  await page.getByRole('combobox', { name: 'Survey year', exact: true }).click();
  await page.getByRole('option', { name: '2025', exact: true }).click();
  await page.getByText('$69,000', { exact: true }).waitFor();
  await page.getByRole('combobox', { name: 'Career path', exact: true }).click();
  await page.getByRole('option', { name: 'AI / ML', exact: true }).click();
  await page.getByText('Insufficient data', { exact: true }).first().waitFor();
  assert.equal(await page.getByText('$0', { exact: true }).count(), 0);
  await page.reload();
  await page.getByText('Insufficient data', { exact: true }).first().waitFor();
  await page.goBack();
  await page.getByRole('heading', { name: /Frontend/, level: 1 }).waitFor();

  await visit('/salaries/compare?year=2025', /Different paths/);
  const aiRow = page.getByRole('row').filter({ hasText: 'AI / ML' });
  assert.match(await aiRow.innerText(), /Insufficient data/);
  await visit('/showcase', /The pieces behind/);
  await page.getByRole('tab', { name: 'Overview', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getByRole('tab', { name: 'Details', exact: true }).getAttribute('aria-selected'), 'true');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByText('Example recovered').waitFor();
  await page.getByRole('button', { name: 'Add example' }).click();
  await page.getByText('One example item added.').waitFor();
  await page.goto(baseURL + '/missing-route');
  await page.getByRole('heading', { name: 'Page not found' }).waitFor();
  assert.deepEqual(errors, [], 'Browser console/runtime errors');
  console.log(JSON.stringify({ passed: results, interactions: 'mobile navigation, filter URL state, refresh/back, missing salary, tabs keyboard, retry, empty action, 404', errors }, null, 2));
} finally {
  await browser.close();
}
