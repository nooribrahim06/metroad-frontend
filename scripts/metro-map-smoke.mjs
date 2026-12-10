import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.DEVATLAS_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const baseURL = process.env.DEVATLAS_PREVIEW_URL || 'http://127.0.0.1:5177';
const output = resolve('docs/design/previews');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const learner = ['QUIZ_SUBMIT', 'PROGRESS_TRACK_OWN', 'RECOMMENDATION_VIEW_OWN', 'RESOURCE_SUBMIT', 'RESOURCE_SUBMISSION_VIEW_OWN'];
const reviewer = ['RESOURCE_REVIEW_QUEUE_VIEW', 'RESOURCE_REVIEW_DECIDE'];
const administrator = ['LEARNING_MAP_MANAGE', 'PREREQUISITE_MANAGE', 'LEARNING_OUTCOME_MANAGE', 'QUIZ_QUESTION_CREATE', 'QUIZ_QUESTION_EDIT', 'QUIZ_PUBLISH'];
const results = [];
const errors = [];
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  async function session(userId, permissions) {
    await page.evaluate(async ({ userId, permissions }) => {
      const { setAuthSession } = await import('/src/shared/auth/session.js');
      setAuthSession(userId ? { userId, accessToken: `smoke-${userId}`, permissions } : null);
    }, { userId, permissions });
  }
  async function visit(path, userId, permissions) {
    await page.goto(baseURL + path);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await session(userId, permissions);
    await page.evaluate(() => document.fonts.ready);
  }
  async function checkWidth(name, width) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => { window.scrollTo(0, 0); return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    assert.equal(overflow, false, `${name} overflows at ${width}px`);
    await page.screenshot({ path: resolve(output, `metro-${name}-${width}.png`), fullPage: true });
    results.push(`${name} at ${width}px`);
  }
  async function mapLink() { await page.getByRole('link', { name: 'Learning map', exact: true }).first().click(); }

  await visit('/learning-map?path=frontend&station=git', 'smoke-learner', learner);
  await page.getByRole('region', { name: 'Your map progress' }).waitFor();
  await page.getByRole('button', { name: 'Take quiz', exact: true }).click();
  const quiz = page.getByRole('dialog', { name: 'Station quiz' });
  for (const [index, option] of [1, 2, 4, 1, 4].entries()) {
    await quiz.getByText(`Question ${index + 1} of 5`, { exact: true }).waitFor();
    await quiz.getByRole('radio').nth(option - 1).check();
    if (index < 4) await quiz.getByRole('button', { name: 'Next question' }).click();
  }
  await quiz.getByRole('button', { name: 'Submit answers' }).click();
  await quiz.getByText(/3 \/ 5 correct/).waitFor();
  assert.equal(await quiz.getByRole('listitem').count(), 2);
  await checkWidth('quiz-feedback', 390);
  results.push('server grade displays missed questions without revealing correct options');
  await quiz.getByRole('button', { name: 'Retry quiz' }).click();
  for (const [index, option] of [2, 2, 4, 3, 4].entries()) {
    await quiz.getByText(`Question ${index + 1} of 5`, { exact: true }).waitFor();
    await quiz.getByRole('radio').nth(option - 1).check();
    if (index < 4) await quiz.getByRole('button', { name: 'Next question' }).click();
  }
  await quiz.getByRole('button', { name: 'Submit answers' }).click();
  await quiz.getByText('Passed', { exact: true }).waitFor();
  await quiz.getByText(/5 \/ 5 correct/).waitFor();
  await quiz.getByRole('button', { name: 'Close quiz' }).click();
  await page.getByText('Best quiz score: 100%').waitFor();
  results.push('quiz submission updates server progress');
  const resourceTitle = 'Metro QA resource';
  await page.getByRole('button', { name: 'Suggest a resource', exact: true }).click();
  const submission = page.getByRole('dialog', { name: 'Suggest a resource' });
  await submission.getByLabel('Resource title').fill(resourceTitle);
  await submission.getByLabel('Resource URL', { exact: true }).fill('https://example.org/metro-qa');
  await submission.getByRole('button', { name: 'Submit resource' }).click();
  await submission.getByText('Resource submitted', { exact: true }).waitFor();
  await submission.getByRole('link', { name: 'View my submissions' }).click();
  await page.getByRole('heading', { name: new RegExp(resourceTitle) }).waitFor();
  await checkWidth('submissions', 1440); await checkWidth('submissions', 390);
  results.push('resource submission appears as pending');
  await session('smoke-reviewer', reviewer); await mapLink();
  await page.getByRole('link', { name: 'Review resources', exact: true }).click();
  const reviewed = page.locator('.map-submission').filter({ hasText: resourceTitle });
  await reviewed.getByRole('button', { name: 'Approve', exact: true }).waitFor();
  await checkWidth('reviews', 390);
  await reviewed.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByText('The queue is clear', { exact: true }).waitFor();
  results.push('review approval removes pending resource');
  await visit('/learning-map?path=frontend&station=git', 'smoke-learner', learner);
  await page.getByText('Best quiz score: 100%').waitFor();
  await page.getByRole('link', { name: new RegExp(resourceTitle) }).waitFor();
  for (const width of [1440, 390, 320]) await checkWidth('learner', width);
  results.push('verification survives reload and approved source is public');
  await visit('/learning-map', 'smoke-learner', learner);
  await page.locator('.learning-map__map-station[data-verified=true]').waitFor();
  for (const width of [1440, 390, 320]) await checkWidth('overview', width);
  await page.getByRole('button', { name: 'Open career routes drawer' }).click();
  await page.getByRole('button', { name: 'Close career routes', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Close career routes', exact: true }).evaluate(button => button === document.activeElement), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button', { name: 'Open career routes drawer' }).getAttribute('aria-expanded'), 'false');
  results.push('mobile drawer supports keyboard focus and Escape');
  await page.evaluate(async () => {
    const { submitStationResource } = await import('/src/features/learning-map/api.js');
    for (let index = 0; index < 21; index++) await submitStationResource('git', { title: `Pagination guide ${index}`, url: `https://example.org/metro-page-${index}`, resourceType: 'documentation' });
  });
  await visit('/learning-map/submissions', 'smoke-learner', learner);
  await page.getByText('Showing 20 of 22 submissions', { exact: true }).waitFor();
  assert.equal(await page.locator('.map-submission').count(), 20);
  await page.getByRole('button', { name: 'Load more submissions', exact: true }).click();
  await page.getByText('Showing 22 of 22 submissions', { exact: true }).waitFor();
  assert.equal(await page.locator('.map-submission').count(), 22);
  await page.getByLabel('Status', { exact: true }).selectOption('approved');
  await page.getByText('Showing 1 of 1 submissions', { exact: true }).waitFor();
  await checkWidth('submission-pages', 390);
  results.push('numbered submission pages append and status filtering resets pagination');

  await visit('/learning-map/manage', 'smoke-admin', administrator);
  await page.getByRole('button', { name: 'Create station', exact: true }).waitFor();
  await page.getByLabel('Title', { exact: true }).fill('Smoke topic');
  await page.getByLabel('Slug').fill('smoke-topic');
  await page.getByLabel('Description', { exact: true }).fill('A topic for the Metro Map browser checks.');
  await page.getByRole('button', { name: 'Create station', exact: true }).click();
  await page.getByText(/Station created/).waitFor();
  await page.getByLabel('Outcomes, one per line').fill('Understand the topic\nApply the topic');
  await page.getByRole('button', { name: 'Save outcomes' }).click();
  await page.getByRole('button', { name: 'Quizzes', exact: true }).click();
  for (let index = 0; index < 5; index++) {
    await page.getByRole('button', { name: 'Create question', exact: true }).click();
    await page.getByLabel('Question text').fill(`Smoke question ${index + 1}`);
    for (let option = 1; option <= 4; option++) await page.getByLabel(`Option ${option}`, { exact: true }).fill(`Answer ${option}`);
    await page.getByLabel('Correct option').selectOption('2');
    await page.getByRole('button', { name: 'Add question', exact: true }).click();
    await page.getByText(`${index + 1} / 5 questions. Each question needs four options and exactly one correct answer.`, { exact: true }).waitFor();
  }
  await page.getByRole('button', { name: 'Publish quiz', exact: true }).click();
  await page.locator('.map-status').filter({ hasText: 'published' }).waitFor();
  for (const width of [1440, 390, 320]) await checkWidth('management', width);
  results.push('administrator creates station, outcomes, five questions, and publishes');
  await session(null, []);
  await page.getByText(/Sign in to manage/).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Publish quiz' }).count(), 0);
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'metro-smoke-results.json'), JSON.stringify({ results, errors }, null, 2));
  console.log(JSON.stringify({ results, errors }, null, 2));
} finally { await browser.close(); }
