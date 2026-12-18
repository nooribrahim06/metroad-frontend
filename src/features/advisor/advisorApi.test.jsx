import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { advisorPortalFixtureHandlers } from '../../mocks/fixture/advisorPortalHandlers';
import { fixtureData, resetFixtureMocks, sessionKey, storeValue } from '../../mocks/fixture/scenarios';
import { apiUrl } from '../../shared/api/config';
import { setAuthSession } from '../../shared/auth/session';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { AdvisorResourceCatalog } from './AdvisorPages';
import {
  correctModerationResource,
  createManagedQuestion,
  decideModerationResource,
  deleteManagedQuestion,
  deleteModerationResource,
  getAdvisorIdentity,
  getManagedQuestions,
  getModerationResource,
  getResourceCatalog,
  replaceStationOutcomes,
  updateManagedQuestion,
} from './advisorApi';

const advisorSession = {
  accessToken: 'mock.jwt.access-token.advisor-test',
  userId: '10000000-0000-4000-8000-000000000006',
  permissions: [],
  user: { userId: '10000000-0000-4000-8000-000000000006', email: 'advisor@example.test', role: 'advisor' },
};
const firstResourceId = '55555555-5555-4555-8555-555555555555';

beforeEach(() => {
  resetFixtureMocks();
  setAuthSession(advisorSession);
  storeValue(sessionKey, advisorSession);
  server.use(...advisorPortalFixtureHandlers);
});

describe('Advisor API contract wiring', () => {
  it('loads the advisor identity from the authenticated profile endpoint', async () => {
    let authorization;
    server.use(http.get(apiUrl('v1/auth/me'), ({ request }) => {
      authorization = request.headers.get('Authorization');
      return HttpResponse.json({ user: advisorSession.user });
    }));
    await expect(getAdvisorIdentity()).resolves.toMatchObject({ role: 'advisor', userId: advisorSession.userId });
    expect(authorization).toBe(`Bearer ${advisorSession.accessToken}`);
  });

  it('sends catalog filters to GET /map/resources and omits empty optional values', async () => {
    let received;
    let authorization;
    server.use(http.get(apiUrl('v1/map/resources'), ({ request }) => {
      received = new URL(request.url);
      authorization = request.headers.get('Authorization');
      return HttpResponse.json({ resources: [], pagination: { page: 2, limit: 15, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false } });
    }));

    await getResourceCatalog({ status: 'all', stationId: 'station/opaque id', search: '  css guide  ', submitterUserId: '10000000-0000-4000-8000-000000000001', reviewerUserId: '', page: 2, limit: 15 });

    expect(received.pathname).toBe('/api/v1/map/resources');
    expect(received.searchParams.get('status')).toBe('all');
    expect(received.searchParams.get('stationId')).toBe('station/opaque id');
    expect(received.searchParams.get('search')).toBe('css guide');
    expect(received.searchParams.get('submitterUserId')).toBe('10000000-0000-4000-8000-000000000001');
    expect(received.searchParams.has('reviewerUserId')).toBe(false);
    expect(received.searchParams.get('page')).toBe('2');
    expect(received.searchParams.get('limit')).toBe('15');
    expect(authorization).toBe(`Bearer ${advisorSession.accessToken}`);
  });

  it('returns All statuses with pending resources first and pending oldest first', async () => {
    const result = await getResourceCatalog({ status: 'all' });
    expect(result.resources.map(item => item.resourceId)).toEqual([
      firstResourceId,
      'advisor-resource-git-2',
      'advisor-resource-html-3',
    ]);
    expect(result.resources.every(item => !Object.hasOwn(item, 'provenance'))).toBe(true);
    expect(result.pagination).toMatchObject({ page: 1, limit: 20, total: 3, totalPages: 1, hasNextPage: false, hasPreviousPage: false });
  });

  it('supports resource detail, correction, review decisions, and delete endpoint responses', async () => {
    await expect(getModerationResource(firstResourceId)).resolves.toMatchObject({
      resourceId: firstResourceId,
      provenance: { sourceRoadmap: null, sourceTopicSlug: null, selectionMethod: null },
    });

    await expect(correctModerationResource(firstResourceId, { title: 'MDN HTTP Reference', description: null })).resolves.toMatchObject({
      resource: { resourceId: firstResourceId, title: 'MDN HTTP Reference', description: null, status: 'pending' },
      changed: true,
    });
    await expect(decideModerationResource(firstResourceId, 'approved')).resolves.toMatchObject({
      submission: { resourceId: firstResourceId, status: 'approved', rejectionReason: null, reviewedBy: advisorSession.userId },
    });
    await expect(decideModerationResource('advisor-resource-git-2', 'rejected', 'This resource is outside the station topic.')).resolves.toMatchObject({
      submission: { status: 'rejected', rejectionReason: 'This resource is outside the station topic.' },
    });
    await expect(getModerationResource('advisor-resource-git-2')).resolves.toMatchObject({ status: 'rejected' });
    await expect(deleteModerationResource('advisor-resource-html-3')).resolves.toEqual({ deleted: true });
  });

  it('uses the question collection, item, and delete endpoints with contract response shapes', async () => {
    await expect(getManagedQuestions('html')).resolves.toEqual({ stationId: 'html', questions: [] });
    const created = await createManagedQuestion('html', {
      questionText: 'Which element marks a page navigation area?',
      options: [
        { optionText: 'nav', isCorrect: true },
        { optionText: 'main', isCorrect: false },
        { optionText: 'footer', isCorrect: false },
        { optionText: 'aside', isCorrect: false },
      ],
    });
    expect(created.question).toMatchObject({ questionNumber: 1 });
    expect(created.question.options[0]).toMatchObject({ optionIndex: 1, optionText: 'nav', isCorrect: true });

    const updated = await updateManagedQuestion(created.question.questionId, { questionText: 'Which element identifies navigation?' });
    expect(updated).toMatchObject({ questionId: created.question.questionId, questionNumber: 1, questionText: 'Which element identifies navigation?' });
    expect(updated).not.toHaveProperty('question');
    await expect(deleteManagedQuestion(created.question.questionId)).resolves.toBeNull();
    await expect(getManagedQuestions('html')).resolves.toEqual({ stationId: 'html', questions: [] });
  });

  it('replaces ordered outcomes through PUT and rejects an empty outcome list', async () => {
    const result = await replaceStationOutcomes('html', ['  Explain semantic markup.  ', 'Build a valid page structure.']);
    expect(result).toMatchObject({ stationId: 'html', changed: true, outcomes: [
      { outcomeNumber: 1, outcomeText: 'Explain semantic markup.' },
      { outcomeNumber: 2, outcomeText: 'Build a valid page structure.' },
    ] });
    await expect(replaceStationOutcomes('html', [])).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  });

  it('rejects quiz creation for a starting station', async () => {
    const startStationId = fixtureData.routes['GET /api/v1/map?line=frontend'].success.body.stations.find(item => item.kind === 'start').stationId;
    await expect(createManagedQuestion(startStationId, {
      questionText: 'A valid question?',
      options: [
        { optionText: 'One', isCorrect: true },
        { optionText: 'Two', isCorrect: false },
        { optionText: 'Three', isCorrect: false },
        { optionText: 'Four', isCorrect: false },
      ],
    })).rejects.toMatchObject({ status: 409, code: 'QUIZ_NOT_ALLOWED' });
  });

  it('reuses the lowest free question number after a deletion', async () => {
    const initial = await getManagedQuestions('git');
    const firstQuestion = initial.questions[0];
    const question = await createManagedQuestion('git', {
      questionText: 'What does a commit record?',
      options: [
        { optionText: 'A snapshot of project changes', isCorrect: true },
        { optionText: 'A remote repository URL', isCorrect: false },
        { optionText: 'A branch name', isCorrect: false },
        { optionText: 'A user password', isCorrect: false },
      ],
    });
    expect(question.question.questionNumber).toBe(2);
    await deleteManagedQuestion(firstQuestion.questionId);
    const reused = await createManagedQuestion('git', {
      questionText: 'What does a branch identify?',
      options: [
        { optionText: 'A line of development', isCorrect: true },
        { optionText: 'A commit message', isCorrect: false },
        { optionText: 'A user account', isCorrect: false },
        { optionText: 'A file extension', isCorrect: false },
      ],
    });
    expect(reused.question.questionNumber).toBe(1);
  });
});

describe('Advisor resource catalog UI', () => {
  it('selects All statuses by default and renders pending resources before reviewed resources', async () => {
    renderWithProviders(<AdvisorResourceCatalog />);
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('All statuses');

    await screen.findByText('MDN HTTP Guide');
    await screen.findByText('Pro Git Book');
    await screen.findByText('HTML Living Standard');
    const titles = [...document.querySelectorAll('.advisor-resource-row strong')].map(node => node.textContent);
    expect(titles).toEqual(['MDN HTTP Guide', 'Pro Git Book', 'HTML Living Standard']);
  });

  it('changes status filters and limits the resource rows to that status', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdvisorResourceCatalog />);
    await screen.findByText('MDN HTTP Guide');
    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(screen.getByRole('option', { name: 'Approved' }));

    expect(await screen.findByText('HTML Living Standard')).toBeInTheDocument();
    await waitFor(() => expect(document.querySelectorAll('.advisor-resource-row')).toHaveLength(1));
    expect(within(document.querySelector('.advisor-resource-list')).getByText('approved')).toBeInTheDocument();
    expect(screen.queryByText('Pro Git Book')).not.toBeInTheDocument();
  });
});
