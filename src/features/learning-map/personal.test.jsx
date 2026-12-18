import { act, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { apiClient } from '../../shared/api/client';
import { getAuthSession, setAuthSession } from '../../shared/auth/session';
import { getLearningMap, getMapProgress, getMapRecommendations, getResourceSubmissions, getStationQuiz, submitStationQuiz, submitStationResource, decideResource } from './api';
import { MapRecommendations } from './MapPersonalPanel';
import { ResourceSubmission } from './ResourceSubmission';
import ResourceWorkspace from './ResourceWorkspace';
import { StationQuiz } from './StationQuiz';
import LearningMapPage from '../../pages/LearningMapPage';
import { getMockMapState } from './mocks/mapState';
import { readJourney } from '../landing/journeyProgress';

const learnerPermissions = ['QUIZ_SUBMIT', 'PROGRESS_TRACK_OWN', 'RECOMMENDATION_VIEW_OWN', 'RESOURCE_SUBMIT', 'RESOURCE_SUBMISSION_VIEW_OWN'];
const reviewerPermissions = ['RESOURCE_REVIEW_QUEUE_VIEW', 'RESOURCE_REVIEW_DECIDE'];
function signIn(userId = 'learner-a', permissions = learnerPermissions) {
  setAuthSession({ userId, accessToken: `test-${userId}`, permissions });
}
const content = { title: 'A useful JavaScript guide', url: 'https://example.org/new-guide', resourceType: 'documentation', description: 'A practical guide for learners.' };

it('keeps public browsing anonymous and refuses protected calls before making a request', async () => {
  let protectedCalls = 0;
  server.use(http.get('*/v1/map/progress', () => { protectedCalls++; }));
  expect((await getLearningMap()).stations.length).toBeGreaterThan(0);
  expect((await getStationQuiz('git')).questions).toHaveLength(5);
  await expect(getMapProgress()).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  expect(protectedCalls).toBe(0);
});

it('sends the access token, stores best score, and keeps verification after a later failure', async () => {
  signIn();
  let header;
  server.use(http.post('*/v1/map/stations/git/quiz/submit', ({ request }) => { header = request.headers.get('Authorization'); }));
  const quiz = await getStationQuiz('git');
  const answers = indices => quiz.questions.map((question, i) => ({ questionId: question.questionId, selectedOptionIndex: indices[i] }));
  expect(await submitStationQuiz('git', answers([2, 2, 4, 3, 1]))).toMatchObject({ passed: true, correctCount: 4 });
  const first = (await getMapProgress()).stations[0];
  expect(first).toMatchObject({ verified: true, quizScorePercent: 80 });
  expect(header).toBe('Bearer test-learner-a');
  expect(await submitStationQuiz('git', answers([1, 1, 1, 1, 1]))).toMatchObject({ passed: false });
  expect((await getMapProgress()).stations[0]).toEqual(first);
});

it('keeps earlier pass-only quiz responses usable during the backend rollout', async () => {
  signIn();
  server.use(http.post('*/v1/map/stations/git/quiz/submit', () => HttpResponse.json({ passed: true })));
  expect(await submitStationQuiz('git', [])).toEqual({ passed: true });
});

it('rejects malformed progress and locked recommendations instead of painting false progress', async () => {
  signIn();
  server.use(http.get('*/v1/map/progress', () => HttpResponse.json({ summary: { totalQuizStations: 5, verifiedStations: 6, verificationPercent: 120 }, stations: [] })));
  await expect(getMapProgress()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  const recommendations = await getMapRecommendations();
  expect(recommendations.recommendations.length).toBeGreaterThan(0);
  recommendations.recommendations[0].prerequisiteState.isUnlocked = false;
  server.use(http.get('*/v1/map/recommendations', () => HttpResponse.json(recommendations)));
  await expect(getMapRecommendations()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
});

it('isolates personal data by account and hides pending submissions from public resources', async () => {
  signIn();
  const submission = await submitStationResource('javascript', content);
  expect((await getResourceSubmissions()).submissions).toHaveLength(1);
  expect((await getLearningMap()).stations.find(station => station.id === 'javascript').resources.some(resource => resource.resourceId === submission.resourceId)).toBe(false);
  signIn('learner-b');
  expect((await getResourceSubmissions()).submissions).toEqual([]);
  expect((await getMapProgress()).stations).toEqual([]);
  await expect(apiClient('/v1/map/resource-submissions/me?userId=learner-a', { authenticated: true })).rejects.toMatchObject({ status: 400 });
});

it('sends only resource content fields, normalizes duplicates, and allows resubmission after rejection', async () => {
  signIn();
  let body;
  server.use(http.post('*/v1/map/stations/javascript/resource-submissions', async ({ request }) => { body = await request.clone().json(); }));
  const item = await submitStationResource('javascript', { ...content, title: ` ${content.title} `, userId: 'other-user', status: 'approved', displayOrder: 1 });
  expect(body).toEqual(content);
  await expect(submitStationResource('javascript', { ...content, url: `${content.url}#intro` })).rejects.toMatchObject({ code: 'RESOURCE_ALREADY_SUBMITTED' });
  signIn('reviewer', reviewerPermissions);
  await decideResource(item.resourceId, 'rejected', 'This guide is no longer maintained.');
  signIn();
  expect((await getResourceSubmissions({ status: 'rejected' })).submissions[0].rejectionReason).toBe('This guide is no longer maintained.');
  expect((await submitStationResource('javascript', content)).status).toBe('pending');
});

it('allows one review decision and exposes an approved resource publicly', async () => {
  signIn(); const item = await submitStationResource('javascript', content);
  signIn('reviewer', reviewerPermissions);
  const outcomes = await Promise.allSettled([decideResource(item.resourceId, 'approved'), decideResource(item.resourceId, 'rejected', 'This guide is no longer maintained.')]);
  expect(outcomes.filter(outcome => outcome.status === 'fulfilled')).toHaveLength(1);
  expect(outcomes.find(outcome => outcome.status === 'rejected').reason.code).toBe('RESOURCE_ALREADY_REVIEWED');
  expect((await getResourceSubmissions({ review: true })).submissions).toHaveLength(0);
  expect((await getLearningMap()).stations.find(station => station.id === 'javascript').resources.some(resource => resource.resourceId === item.resourceId)).toBe(true);
});

it('paginates submissions without replacing prior pages and supports status filters', async () => {
  signIn();
  for (let index = 0; index < 3; index++) await submitStationResource('javascript', { ...content, url: `${content.url}/${index}` });
  const first = await getResourceSubmissions({ limit: 2, page: 1 });
  const second = await getResourceSubmissions({ limit: 2, page: 2 });
  expect(first.submissions).toHaveLength(2); expect(second.submissions).toHaveLength(1);
  expect(first.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2, hasNextPage: true, hasPreviousPage: false });
  expect(second.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2, hasNextPage: false, hasPreviousPage: true });
  expect(new Set([...first.submissions, ...second.submissions].map(item => item.resourceId)).size).toBe(3);
  expect((await getResourceSubmissions({ status: 'approved' })).submissions).toHaveLength(0);
});

it('clears an expired session and returns actionable permission failures', async () => {
  signIn('restricted', []);
  await expect(getMapProgress()).rejects.toMatchObject({ status: 403, code: 'INSUFFICIENT_PERMISSION' });
  expect(getAuthSession()?.userId).toBe('restricted');
  signIn();
  server.use(http.get('*/v1/map/progress', () => HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Expired token.' } }, { status: 401 })));
  await expect(getMapProgress()).rejects.toMatchObject({ status: 401 });
  expect(getAuthSession()).toBeNull();
});

it('overlays server progress on the map and opens station-only recommendation links', async () => {
  signIn();
  getMockMapState().progress['learner-a'] = { git: { stationId: 'git', verified: true, quizScorePercent: 100, verifiedAt: '2026-12-04T14:00:00.000Z' } };
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map?station=git'] });
  await screen.findByRole('region', { name: 'Guided path' }, { timeout: 5000 });
  expect(await screen.findByText('1 / 76 stations verified')).toBeInTheDocument();
  expect(await screen.findByText('Best quiz score: 100%')).toBeInTheDocument();
  expect(screen.getByText('Verified by quiz')).toBeInTheDocument();
});

it('filters recommended stations dynamically and picks a spotlight stop on Surprise me', async () => {
  signIn();
  const onSelectStation = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(<MapRecommendations onSelectStation={onSelectStation} />);

  const region = await screen.findByRole('region', { name: 'Recommended stations' });
  const initialCards = await within(region).findAllByRole('listitem');
  expect(initialCards.length).toBeGreaterThan(1);

  await user.click(within(region).getByRole('button', { name: /Data & AI/ }));
  await waitFor(() => {
    const filteredCards = within(region).getAllByRole('listitem');
    expect(filteredCards.length).toBeLessThan(initialCards.length);
    expect(filteredCards.length).toBeGreaterThan(0);
  });

  await user.click(within(region).getByRole('button', { name: /Surprise me/ }));
  expect(within(region).getByText(/Conductor’s pick:/)).toBeInTheDocument();

  await user.click(within(region).getByRole('button', { name: /Board now/ }));
  expect(onSelectStation).toHaveBeenCalledTimes(1);
});

it('lets a learner submit a resource and shows pending feedback', async () => {
  signIn(); const user = userEvent.setup();
  renderWithProviders(<ResourceSubmission stationId="javascript" stationTitle="JavaScript" />);
  await user.click(screen.getByRole('button', { name: 'Suggest a resource' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Suggest a resource' }));
  await user.type(dialog.getByLabelText('Resource title'), content.title);
  await user.type(dialog.getByLabelText('Resource URL'), content.url);
  await user.click(dialog.getByRole('button', { name: 'Submit resource' }));
  expect(await dialog.findByText('Resource submitted')).toBeInTheDocument();
  expect(dialog.getByRole('link', { name: 'View my submissions' })).toHaveAttribute('href', '/learning-map/submissions');
});

it('disables quiz submission for guests while allowing quiz viewing', async () => {
  const user = userEvent.setup();
  renderWithProviders(<StationQuiz stationId="git" stationTitle="Git" quiz={{ available: true, questionCount: 5, passRequiredCorrect: 4 }} />);
  await user.click(screen.getByRole('button', { name: 'Take quiz' }));
  expect(await screen.findByText('Question 1 of 5')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Submit answers' })).toBeDisabled();
  expect(screen.getByText(/Sign in to submit/)).toBeInTheDocument();
});

it('refreshes progress and recommendations after a failed quiz submission', async () => {
  signIn(); const user = userEvent.setup();
  const { queryClient } = renderWithProviders(<StationQuiz stationId="git" stationTitle="Git" quiz={{ available: true, questionCount: 5, passRequiredCorrect: 4 }} />);
  queryClient.setQueryData(['map-personal', 'learner-a', 'progress'], { marker: 'cached' });
  queryClient.setQueryData(['map-personal', 'learner-a', 'recommendations', 5], { marker: 'cached' });
  await user.click(screen.getByRole('button', { name: 'Take quiz' }));
  await screen.findByText('Question 1 of 5');
  for (let i = 0; i < 5; i++) {
    await user.click(screen.getAllByRole('radio')[0]);
    if (i < 4) await user.click(screen.getByRole('button', { name: 'Next question' }));
  }
  await user.click(screen.getByRole('button', { name: 'Submit answers' }));
  expect(await screen.findByText('Try again', { exact: true })).toBeInTheDocument();
  expect(queryClient.getQueryState(['map-personal', 'learner-a', 'progress']).isInvalidated).toBe(true);
  expect(queryClient.getQueryState(['map-personal', 'learner-a', 'recommendations', 5]).isInvalidated).toBe(true);
});

it('requires a rejection reason and removes the reviewed item from the queue', async () => {
  signIn(); await submitStationResource('javascript', content);
  signIn('reviewer', reviewerPermissions); const user = userEvent.setup();
  renderWithProviders(<ResourceWorkspace review />);
  await screen.findByRole('heading', { name: new RegExp(content.title) });
  await user.click(screen.getByRole('button', { name: 'Reject', exact: true }));
  expect(screen.getByRole('button', { name: 'Confirm rejection' })).toBeDisabled();
  await user.type(screen.getByLabelText('Rejection reason'), 'The source is no longer maintained.');
  await user.click(screen.getByRole('button', { name: 'Confirm rejection' }));
  expect(await screen.findByText('The queue is clear')).toBeInTheDocument();
});

it('does not retain another learner’s submission list when switching accounts or signing out', async () => {
  signIn(); await submitStationResource('javascript', content);
  renderWithProviders(<ResourceWorkspace />);
  expect(await screen.findByRole('heading', { name: new RegExp(content.title) })).toBeInTheDocument();
  act(() => signIn('learner-b'));
  expect(await screen.findByText('No submissions yet')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: new RegExp(content.title) })).not.toBeInTheDocument();
  act(() => setAuthSession(null));
  await waitFor(() => expect(screen.getByText(/Sign in to view your submissions/)).toBeInTheDocument());
});

it('ignores legacy local verification flags', () => {
  localStorage.setItem('devatlas:journey:v1:legacy-user', JSON.stringify({ line: 'frontend', passed: ['git'], saved: ['html'] }));
  expect(readJourney({ userId: 'legacy-user' })).toMatchObject({ line: 'frontend', passed: [] });
});

it('returns only active, unlocked, unverified recommendations', async () => {
  signIn();
  const state = getMockMapState();
  const first = (await getMapRecommendations({ limit: 20 })).recommendations[0].station.stationId;
  state.progress['learner-a'] = { [first]: { stationId: first, verified: true, quizScorePercent: 100, verifiedAt: '2026-12-04T14:00:00.000Z' } };
  const archived = (await getMapRecommendations({ limit: 20 })).recommendations[0].station.stationId;
  state.archived.push(archived);
  const recommendations = await getMapRecommendations({ limit: 20 });
  expect(recommendations.recommendations.every(item => item.station.stationId !== first && item.station.stationId !== archived
    && state.prerequisites[item.station.stationId].every(id => state.progress['learner-a'][id]?.verified))).toBe(true);
});

it('keeps review cursors usable after the cursor item has been reviewed', async () => {
  signIn();
  for (let index = 0; index < 3; index++) await submitStationResource('git', { ...content, url: `${content.url}/${index}` });
  signIn('reviewer', reviewerPermissions);
  const first = await getResourceSubmissions({ review: true, limit: 1 });
  await decideResource(first.submissions[0].resourceId, 'approved');
  expect((await getResourceSubmissions({ review: true, cursor: first.nextCursor, limit: 2 })).submissions).toHaveLength(2);
});

it('explains a review conflict and removes the stale item', async () => {
  signIn(); const resource = await submitStationResource('git', content);
  signIn('reviewer', reviewerPermissions); const user = userEvent.setup();
  renderWithProviders(<ResourceWorkspace review />);
  await screen.findByRole('heading', { name: new RegExp(content.title) });
  getMockMapState().submissions.find(item => item.resourceId === resource.resourceId).status = 'approved';
  await user.click(screen.getByRole('button', { name: 'Approve', exact: true }));
  expect(await screen.findByText(/Another reviewer has already reviewed/)).toBeInTheDocument();
  expect(await screen.findByText('The queue is clear')).toBeInTheDocument();
});

it('uses the backend quiz grade and returns only the documented feedback', async () => {
  signIn();
  const quiz = await getStationQuiz('git');
  const answers = quiz.questions.map(question => ({ questionId: question.questionId, selectedOptionIndex: 1 }));
  server.use(http.post('*/v1/map/stations/git/quiz/submit', () => HttpResponse.json({
    passed: true, correctCount: 5, questionCount: 5, incorrectQuestionIds: [], correctOptions: [2, 2, 4, 3, 4],
  })));
  expect(await submitStationQuiz('git', answers)).toEqual({ passed: true, correctCount: 5, questionCount: 5, incorrectQuestionIds: [] });
});

it.each([
  { passed: false, correctCount: 4, questionCount: 5, incorrectQuestionIds: ['another-station-question'] },
  { passed: false, correctCount: 3, questionCount: 5, incorrectQuestionIds: ['git-q01', 'git-q01'] },
  { passed: false, correctCount: 2, questionCount: 5, incorrectQuestionIds: [] },
  { passed: false, incorrectQuestionIds: [] },
])('rejects unusable quiz feedback: %j', async grade => {
  signIn();
  const quiz = await getStationQuiz('git');
  const answers = quiz.questions.map(question => ({ questionId: question.questionId, selectedOptionIndex: 1 }));
  server.use(http.post('*/v1/map/stations/git/quiz/submit', () => HttpResponse.json(grade)));
  await expect(submitStationQuiz('git', answers)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
});

it('uses numbered submission pages and rejects a repeated page response', async () => {
  signIn();
  let params;
  server.use(http.get('*/v1/map/resource-submissions/me', ({ request }) => {
    params = new URL(request.url).searchParams;
    return HttpResponse.json({ submissions: [], pagination: { page: 1, limit: 20, total: 40, totalPages: 2, hasNextPage: true, hasPreviousPage: false } });
  }));
  await expect(getResourceSubmissions({ page: 2, status: 'pending' })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  expect(params.get('page')).toBe('2'); expect(params.get('status')).toBe('pending'); expect(params.has('cursor')).toBe(false);
});

it('appends numbered pages in the UI, recovers from a page error, and resets on status changes', async () => {
  signIn(); const user = userEvent.setup();
  for (let index = 0; index < 21; index++) await submitStationResource('git', { ...content, title: `Submitted guide ${index}`, url: `${content.url}/${index}` });
  let failNextPage = true;
  const pages = [];
  server.use(http.get('*/v1/map/resource-submissions/me', ({ request }) => {
    const params = new URL(request.url).searchParams;
    pages.push({ page: params.get('page'), status: params.get('status') });
    if (params.get('page') === '2' && failNextPage) {
      failNextPage = false;
      return HttpResponse.json({ error: { code: 'INTERNAL_ERROR', message: 'Could not load the next page.' } }, { status: 503 });
    }
  }));
  renderWithProviders(<ResourceWorkspace />);
  expect(await screen.findByText('Showing 20 of 21 submissions')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Load more submissions' }));
  expect(await screen.findByText('Could not load the next page.')).toBeInTheDocument();
  expect(document.querySelectorAll('.map-submissions > li h2')).toHaveLength(20);
  await user.click(screen.getByRole('button', { name: 'Load more submissions' }));
  expect(await screen.findByText('Showing 21 of 21 submissions')).toBeInTheDocument();
  expect(document.querySelectorAll('.map-submissions > li h2')).toHaveLength(21);
  expect(screen.queryByRole('button', { name: 'Load more submissions' })).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Status'), 'approved');
  expect(await screen.findByText('No submissions yet')).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Status'), 'pending');
  expect(await screen.findByText('Showing 20 of 21 submissions')).toBeInTheDocument();
  expect(pages).toEqual([{ page: '1', status: null }, { page: '2', status: null }, { page: '2', status: null }, { page: '1', status: 'approved' }, { page: '1', status: 'pending' }]);
});
