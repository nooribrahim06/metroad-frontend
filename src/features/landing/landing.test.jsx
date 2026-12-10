import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { fixtureHandlers } from '../../mocks/fixture/handlers';
import { fixtureData as data, resetFixtureMocks, selectFixtureScenario } from '../../mocks/fixture/scenarios';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { login } from '../auth/authService';
import { setAuthSession } from '../../shared/auth/session';
import { setApiAccessToken } from '../../shared/api/client';
import { HomePage, MemberHomePreview } from '../../pages/HomePage';
import { JobRecommendations } from './JobRecommendations';
import { getJobRecommendations } from './jobRecommendationsApi';
import { readJourney, updateJourney } from './journeyProgress';

const profile = data.routes['GET /api/v1/users/me/profile'].profilePresent.body.profile;
const signIn = () => login(data.actors.learner.credentials);
function home(context = {}, initialEntries = ['/']) {
  return renderWithProviders(<Routes><Route element={<Outlet context={{ profile, profileStatus: 'success', ...context }} />}><Route path="/" element={<HomePage />} /><Route path="/learning-map" element={<p>Learning map destination</p>} /></Route></Routes>, { initialEntries });
}
beforeEach(() => {
  resetFixtureMocks();
  localStorage.clear();
  setApiAccessToken(null);
  vi.stubEnv('VITE_JOB_RECOMMENDATIONS_ENABLED', 'true');
  vi.stubEnv('VITE_JOB_RECOMMENDATIONS_PATH', '/v1/job-recommendations');
  vi.stubEnv('VITE_MAP_RECOMMENDATIONS_ENABLED', 'true');
  server.use(...fixtureHandlers);
});

it('lets guests explore real station links without requesting personal recommendations', async () => {
  let requests = 0;
  server.use(http.get('*/api/v1/job-recommendations', () => { requests++; return HttpResponse.json({}); }));
  const user = userEvent.setup();
  home();
  expect(await screen.findByRole('heading', { name: /Find your direction in tech/ })).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: 'Web Foundations' })).toHaveAttribute('href', '/learning-map?path=frontend&station=web-fundamentals');
  expect(screen.queryByRole('heading', { name: 'Recommended job' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Backend/ }));
  expect(await screen.findByText(/This path’s interactive preview is not available/)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Explore this path' })).not.toBeInTheDocument();
  const href = screen.getByRole('link', { name: /^Create account/ }).getAttribute('href');
  expect(new URLSearchParams(href.split('?')[1]).get('returnTo')).toBe('/?line=backend');
  expect(requests).toBe(0);
});

it('shows signed-user onboarding instead of guest marketing when the profile is absent', async () => {
  await signIn();
  home({ profile: null });
  expect(screen.getByRole('link', { name: /Complete your profile/ })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /Find your direction/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Recommended job' })).not.toBeInTheDocument();
});

it('shows a recoverable profile error rather than treating a signed user as a guest', async () => {
  await signIn();
  const retry = vi.fn();
  home({ profile: undefined, profileError: new Error('Connection unavailable'), retryProfile: retry });
  expect(within(screen.getByRole('alert')).getByText('We couldn’t load your profile')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /Find your direction/ })).not.toBeInTheDocument();
});

it('separates API recommendations from resume history and keeps the global progress summary', async () => {
  await signIn();
  localStorage.setItem(`devatlas:journey:v1:${data.actors.learner.userId}`, JSON.stringify({ line: 'frontend', lastOpened: { frontend: 'html' } }));
  const user = userEvent.setup();
  home();
  expect(await screen.findByText('3 of 76 quiz stations verified')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Overall map verification' })).toHaveAttribute('value', '3.95');
  expect(await screen.findByRole('link', { name: 'Start station' })).toHaveAttribute('href', '/learning-map?path=frontend&station=css');
  expect(screen.getByRole('link', { name: 'Continue learning' })).toHaveAttribute('href', '/learning-map?path=frontend&station=html');
  await user.click(await screen.findByRole('button', { name: /View recommendation/ }));
  const dialog = screen.getByRole('dialog', { name: 'Frontend Developer' });
  expect(within(dialog).getByText('Accessibility')).toBeInTheDocument();
  expect(within(dialog).queryByRole('link', { name: /View job listing/ })).not.toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Close recommendation' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => setAuthSession(null));
  expect(await screen.findByRole('heading', { name: /Find your direction in tech/ })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Recommended job' })).not.toBeInTheDocument();
});

it('does not replace failed progress with a zero score or block independent recommendations', async () => {
  await signIn();
  selectFixtureScenario('GET /api/v1/map/progress', 'error:serverError');
  home();
  expect(await screen.findByText('Your progress couldn’t load.')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: /View recommendation/ })).toBeInTheDocument();
  expect(screen.queryByText('0 of 76 quiz stations verified')).not.toBeInTheDocument();
});

it.each([
  ['noMatches', 'No recommendation just yet. Keep learning and exploring your interests.'],
  ['insufficientProfile', 'Add your career interests to help find a direction that fits.'],
  ['serverError', 'We couldn’t load your career recommendation.'],
])('handles the job recommendation %s scenario', async (scenario, message) => {
  await signIn();
  selectFixtureScenario('GET /api/v1/job-recommendations', scenario);
  renderWithProviders(<JobRecommendations />);
  expect(await screen.findByText(message)).toBeInTheDocument();
});

it('never shows job recommendations in the anonymous personal-home preview', async () => {
  let requests = 0;
  server.use(http.get('*/api/v1/job-recommendations', () => { requests++; return HttpResponse.json({}); }));
  renderWithProviders(<MemberHomePreview />);
  expect(await screen.findByRole('heading', { level: 1, name: /Your journey/ })).toBeInTheDocument();
  expect(screen.queryByText(/Recommended jobs?/)).not.toBeInTheDocument();
  expect(requests).toBe(0);
});

it('refuses anonymous job requests and rejects malformed recommendation contracts', async () => {
  await expect(getJobRecommendations()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  await signIn();
  server.use(http.get('*/api/v1/job-recommendations', () => HttpResponse.json({ generatedAt: null, status: 'ready', recommendations: [] })));
  await expect(getJobRecommendations()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
});


it('isolates browsing preferences even when mock accounts reuse the same profile snapshot', async () => {
  await signIn();
  updateJourney(profile, { line: 'frontend', opened: { line: 'frontend', id: 'html' } });
  await login(data.actors.advisor.credentials);
  expect(readJourney(profile).lastOpened).toEqual({});
  await signIn();
  expect(readJourney(profile).lastOpened.frontend).toBe('html');
});


it('keeps disabled live job integration from making requests', async () => {
  await signIn();
  vi.stubEnv('VITE_JOB_RECOMMENDATIONS_ENABLED', 'false');
  let requests = 0;
  server.use(http.get('*/api/v1/job-recommendations', () => { requests++; return HttpResponse.json({}); }));
  renderWithProviders(<JobRecommendations />);
  expect(screen.getByText(/Career recommendations will be available soon/)).toBeInTheDocument();
  expect(requests).toBe(0);
});

it('supports a vacancy supplied by the service and labels its external listing', async () => {
  await signIn();
  const role = data.routes['GET /api/v1/job-recommendations'].ready.body.recommendations[0];
  server.use(http.get('*/api/v1/job-recommendations', () => HttpResponse.json({
    generatedAt: null, status: 'ready', recommendations: [{ ...role, type: 'job_vacancy', company: 'Example company', location: 'Remote', applicationUrl: 'https://example.com/jobs/frontend' }],
  })));
  const user = userEvent.setup();
  renderWithProviders(<JobRecommendations />);
  await user.click(await screen.findByRole('button', { name: /View recommendation/ }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('Example company · Remote')).toBeInTheDocument();
  expect(within(dialog).getByRole('link', { name: /View job listing/ })).toHaveAttribute('href', 'https://example.com/jobs/frontend');
});


it('starts at any valid preserved station, including stations outside the introductory demo', async () => {
  await signIn();
  const user = userEvent.setup();
  home({}, ['/?line=frontend&station=web-fundamentals']);
  await user.click(await screen.findByRole('button', { name: 'Start at Web Foundations', exact: true }));
  expect(await screen.findByText('Learning map destination')).toBeInTheDocument();
  expect(readJourney(profile)).toMatchObject({ line: 'frontend', lastOpened: { frontend: 'web-fundamentals' } });
});
