import { configure, act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { fixtureHandlers } from '../../mocks/fixture/handlers';
import { fixtureData as data, resetFixtureMocks, selectFixtureScenario } from '../../mocks/fixture/scenarios';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { login } from '../auth/authService';
import { setAuthSession } from '../../shared/auth/session';
import { setApiAccessToken } from '../../shared/api/client';
import { SalariesFeatureSection } from './SalariesFeatureSection';
import { HomePage, MemberHomePreview } from '../../pages/HomePage';
import { JobRecommendations } from './JobRecommendations';
import { getJobRecommendations } from './jobRecommendationsApi';
import { readJourney, updateJourney } from './journeyProgress';

// Dynamic route imports and the mocked network can take several seconds on cold runs.
configure({ asyncUtilTimeout: 8000 });
vi.setConfig({ testTimeout: 30000 });

const profile = data.routes['GET /api/v1/users/me/profile'].profilePresent.body.profile;
const signIn = () => login(data.actors.learner.credentials);

async function chooseOption(user, scope, label, option) {
  await user.click(scope.getByRole('combobox', { name: label }));
  await user.click(scope.getByRole('option', { name: option, exact: true }));
}

function home(context = {}, initialEntries = ['/']) {
  return renderWithProviders(
    <Routes>
      <Route element={<Outlet context={{ profile, profileStatus: 'success', ...context }} />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/learning-map" element={<p>Learning map destination</p>} />
      </Route>
    </Routes>,
    { initialEntries },
  );
}

// Resolve the guest route before timing user interactions on slower test machines.
beforeAll(async () => {
  await import('./GuestLanding');
}, 60000);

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

  const mapRegion = within(await screen.findByRole('region', { name: /Follow a line/i }));
  await chooseOption(user, mapRegion, 'Choose a career line', 'Backend');
  expect(await screen.findByText(/This path’s interactive preview is not available/)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Explore this path' })).not.toBeInTheDocument();
  const href = screen.getByRole('link', { name: /^Create account/ }).getAttribute('href');
  expect(new URLSearchParams(href.split('?')[1]).get('returnTo')).toBe('/?line=backend');
  expect(requests).toBe(0);
});

it('lets guests interact with the hero train and inspect stations', async () => {
  const user = userEvent.setup();
  home();
  await screen.findByRole('heading', { name: /Find your direction in tech/ });

  const trainButton = screen.getByRole('button', { name: /Interactive metro train showing Frontend line/i });
  await user.click(trainButton);
  expect(screen.getByRole('button', { name: /Interactive metro train showing Backend line/i })).toBeInTheDocument();

  // Switch back to Frontend via the line selector and inspect a station node
  const mapSection = within(await screen.findByRole('region', { name: /Follow a line/i }));
  await chooseOption(user, mapSection, 'Choose a career line', 'Frontend');
  const webFoundationsBtn = await mapSection.findByRole('button', { name: 'Inspect station Web Foundations' });
  await user.click(webFoundationsBtn);
  expect(mapSection.getByRole('link', { name: /Open station/i })).toHaveAttribute('href', '/learning-map?path=frontend&station=web-fundamentals');
  const signInHref = screen.getByRole('link', { name: /Already have an account\? Sign in/i }).getAttribute('href');
  expect(new URLSearchParams(signInHref.split('?')[1]).get('returnTo')).toBe('/?line=frontend&station=web-fundamentals');
});

it('lets guests switch between all four career sandboxes and resets their state', async () => {
  const user = userEvent.setup();
  home();
  const mapSection = within(await screen.findByRole('region', { name: /Follow a line/i }));
  expect(mapSection.queryByRole('complementary')).not.toBeInTheDocument();
  await user.click(mapSection.getByRole('button', { name: 'Try Frontend live' }));

  // Frontend sandbox: layout toggle & columns slider
  const sandbox = within(mapSection.getByRole('complementary', { name: /Frontend interactive sandbox/i }));
  const colsSlider = await sandbox.findByRole('slider', { name: /Columns/i });
  fireEvent.change(colsSlider, { target: { value: '2' } });
  expect(sandbox.getByText('grid-template-columns: repeat(2, 1fr);')).toBeInTheDocument();
  await user.click(sandbox.getByRole('button', { name: 'List layout' }));
  expect(sandbox.getByText('Same content. A completely different layout.')).toBeInTheDocument();

  // Backend sandbox: API request + SQL status filter
  await chooseOption(user, mapSection, 'Choose a career line', 'Backend');
  const backendSandbox = within(mapSection.getByRole('complementary', { name: /Backend interactive sandbox/i }));
  await chooseOption(user, backendSandbox, 'Destination', 'Botanic');
  await chooseOption(user, backendSandbox, 'Filter status', 'Delayed');
  await user.click(backendSandbox.getByRole('button', { name: 'Send request' }));
  expect(backendSandbox.getByText('200 OK')).toBeInTheDocument();
  expect(backendSandbox.getByText('Platform 3 · Next train in 3 min')).toBeInTheDocument();
  expect(backendSandbox.getByText(/WHERE status = 'Delayed'; · 1 rows/)).toBeInTheDocument();

  // DevOps sandbox: release pipeline + failing test block
  await chooseOption(user, mapSection, 'Choose a career line', 'DevOps');
  const devopsSandbox = within(mapSection.getByRole('complementary', { name: /DevOps interactive sandbox/i }));
  await user.click(devopsSandbox.getByRole('button', { name: 'Run checks' }));
  await user.click(devopsSandbox.getByRole('button', { name: 'Build release' }));
  await user.click(devopsSandbox.getByRole('button', { name: 'Deploy release' }));
  expect(devopsSandbox.getByText('You shipped it. Your release is live.')).toBeInTheDocument();
  await user.click(devopsSandbox.getByLabelText('Simulate failing test check'));
  await user.click(devopsSandbox.getByRole('button', { name: 'Run checks' }));
  expect(devopsSandbox.getByText('Checks failed. Deployment blocked until tests pass.')).toBeInTheDocument();

  // AI / ML sandbox: confidence slider
  await chooseOption(user, mapSection, 'Choose a career line', 'AI / ML');
  const aiSandbox = within(mapSection.getByRole('complementary', { name: /AI \/ ML interactive sandbox/i }));
  const threshold = aiSandbox.getByRole('slider', { name: /Minimum confidence/i });
  fireEvent.change(threshold, { target: { value: '100' } });
  expect(aiSandbox.getByText('0 of 5 signals selected.')).toBeInTheDocument();

  // Switching back resets sandbox state
  await chooseOption(user, mapSection, 'Choose a career line', 'Frontend');
  expect(mapSection.getByRole('button', { name: 'Grid layout' })).toHaveAttribute('aria-pressed', 'true');
});

it('lets guests filter salary insights by role and experience level', async () => {
  const seenRoles = [];
  server.use(
    http.get('*/api/v1/insights/salary-distribution', ({ request }) => {
      const role = new URL(request.url).searchParams.get('role') || 'all';
      seenRoles.push(role);
      const medianByRole = { all: 47200, backend: 54000, frontend: 45000, devops: 62000, ai: 71000 };
      return HttpResponse.json({
        sampleSize: 420,
        currency: 'USD',
        period: 'year',
        p25: 30000,
        median: medianByRole[role] ?? 47200,
        p75: 76000,
        suppressed: false,
      });
    }),
  );

  const user = userEvent.setup();
  home();
  const salaries = within(await screen.findByRole('region', { name: /Understand the work/i }));
  expect(await salaries.findByText('$47,200')).toBeInTheDocument();
  expect(salaries.getByText('JavaScript')).toBeInTheDocument();

  // Switch role filter
  await user.click(salaries.getByRole('button', { name: 'Backend' }));
  expect(await salaries.findByText('$54,000')).toBeInTheDocument();
  expect(seenRoles).toContain('backend');

  // Switch experience bracket
  await user.click(salaries.getByRole('button', { name: 'Senior' }));
  expect(salaries.getByText('$78,200')).toBeInTheDocument();
  expect(salaries.getByText(/Senior \(6-10 years\)/)).toBeInTheDocument();

  // Suppressed bracket messaging
  await user.click(salaries.getByRole('button', { name: 'Experienced' }));
  expect(salaries.getByText('Not available')).toBeInTheDocument();
});

it('uses role identifiers supplied by the public filters API', async () => {
  server.use(http.get('*/api/v1/insights/filters', () => HttpResponse.json({
    years: [], countries: [], technologies: [], orgSizes: [],
    roles: [{ slug: 'platform-engineer', name: 'Platform Engineer' }],
  })));
  const seenRoles = [];
  server.use(http.get('*/api/v1/insights/salary-distribution', ({ request }) => {
    seenRoles.push(new URL(request.url).searchParams.get('role'));
    return HttpResponse.json({ sampleSize: 0, currency: 'USD', period: 'year', p25: null, median: null, p75: null, suppressed: true });
  }));
  const user = userEvent.setup();
  home();
  const salaries = within(await screen.findByRole('region', { name: /Understand the work/i }));
  await user.click(await salaries.findByRole('button', { name: 'Platform Engineer' }));
  expect(await salaries.findByText('No salary responses are available yet.')).toBeInTheDocument();
  expect(seenRoles).toContain('platform-engineer');
  expect(salaries.queryByRole('button', { name: 'Backend' })).not.toBeInTheDocument();
});

it('keeps salary analytics usable when the API has no role filters', async () => {
  server.use(http.get('*/api/v1/insights/filters', () => HttpResponse.json({
    years: [], countries: [], roles: [], technologies: [], orgSizes: [],
  })));
  home();
  const salaries = within(await screen.findByRole('region', { name: /Understand the work/i }));
  expect(await salaries.findByText('No role filters are available yet.')).toBeInTheDocument();
  expect(salaries.getByRole('button', { name: 'All roles' })).toBeInTheDocument();
  expect(await salaries.findByText('$47,200')).toBeInTheDocument();
});

it('lets guests preview interactive job skill matching and directs them to sign in', async () => {
  vi.stubEnv('VITE_ENABLE_MOCKS', 'true');
  let requests = 0;
  server.use(http.get('*/api/v1/job-recommendations', () => { requests++; return HttpResponse.json({}); }));

  const user = userEvent.setup();
  home();
  const jobs = within(await screen.findByRole('region', { name: /See where your skills lead/i }));

  // Default preview starts with Frontend Engineer top match
  expect(jobs.getByRole('heading', { name: 'Frontend Engineer' })).toBeInTheDocument();
  expect(jobs.getByText('67% match')).toBeInTheDocument();

  // Toggle skills to shift match to AI / ML Engineer
  await user.click(jobs.getByRole('button', { name: 'HTML & CSS' }));
  await user.click(jobs.getByRole('button', { name: 'JavaScript' }));
  await user.click(jobs.getByRole('button', { name: 'Python & ML' }));
  await user.click(jobs.getByRole('button', { name: 'SQL Queries' }));
  await user.click(jobs.getByRole('button', { name: 'Linux & Docker' }));

  expect(jobs.getByRole('heading', { name: 'AI / ML Engineer' })).toBeInTheDocument();
  expect(jobs.getByText('100% match')).toBeInTheDocument();

  const signInLink = jobs.getByRole('link', { name: /Sign in for job matches/i });
  expect(signInLink.getAttribute('href')).toMatch(/^\/sign-in\?returnTo=/);
  expect(requests).toBe(0);
});

it('does not present sample stations or personal job matches as live API data', async () => {
  vi.stubEnv('VITE_ENABLE_MOCKS', 'false');
  vi.stubEnv('VITE_JOB_RECOMMENDATIONS_ENABLED', 'false');
  let requests = 0;
  server.use(http.get('*/api/v1/job-recommendations', () => { requests++; return HttpResponse.json({}); }));
  home({}, ['/?line=backend']);
  expect(await screen.findByText('No published stations are available on this line yet.')).toBeInTheDocument();
  expect(screen.queryByText('Example stop')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Inspect station HTTP' })).not.toBeInTheDocument();
  const jobs = within(await screen.findByRole('region', { name: /See where your skills lead/ }));
  expect(jobs.getByText(/Personal career matching isn’t available yet/)).toBeInTheDocument();
  expect(jobs.queryByText(/% match/)).not.toBeInTheDocument();
  expect(jobs.queryByRole('link', { name: /Sign in for job matches/ })).not.toBeInTheDocument();
  expect(jobs.getByRole('link', { name: /Explore career insights/ })).toHaveAttribute('href', '/salaries/analytics');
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
  expect(await screen.findByText('3 of 76 quiz stations verified', {}, { timeout: 15000 })).toBeInTheDocument();
  const filters = within(await screen.findByRole('group', { name: 'Filter stations' }));
  expect(filters.getAllByRole('button').map(button => button.textContent)).toEqual(['All', 'To do', 'Passed']);
  expect(screen.queryByRole('button', { name: /save station/i })).not.toBeInTheDocument();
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

it('shows published stations on the first-line ticket and disables an unpublished line', async () => {
  await signIn();
  const user = userEvent.setup();
  home();
  const list = await screen.findByRole('list', { name: 'First stations on this line' });
  expect(within(list).getByText('Web Foundations')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Backend', exact: true }));
  expect(await screen.findByText(/This path is not available/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Start the Backend line' })).toBeDisabled();
  expect(screen.queryByRole('list', { name: 'First stations on this line' })).not.toBeInTheDocument();
});

it('lets guests switch tracks from hero pills and tap Pico co-pilot for playful quips', async () => {
  const user = userEvent.setup();
  home();
  await screen.findByRole('heading', { name: /Find your direction in tech/ });

  const copilot = screen.getByRole('button', { name: /Pico co-pilot note for Frontend/i });
  await user.click(copilot);
  expect(screen.getByText('1 tap!')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Switch hero line to DevOps' }));
  expect(screen.getByRole('button', { name: /Interactive metro train showing DevOps line/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Pico co-pilot note for DevOps/i })).toBeInTheDocument();
});

it('limits landing salary choices to five and fills missing career lines from the API', async () => {
  server.use(http.get('*/api/v1/insights/filters', () => HttpResponse.json({
    years: [], countries: [], technologies: [], orgSizes: [],
    roles: ['mobile', 'qa', 'design', 'backend', 'frontend', 'ml-engineer']
      .map((slug) => ({ slug, name: slug })),
  })));
  renderWithProviders(<SalariesFeatureSection />);
  const roles = within(screen.getByRole('group', { name: 'Filter salary insights by role' }));
  await roles.findByRole('button', { name: 'Backend' });
  expect(roles.getAllByRole('button').map((button) => button.textContent))
    .toEqual(['All roles', 'Backend', 'Frontend', 'AI / ML', 'mobile']);
});

it('waits until the salary section is near the viewport before requesting insights', async () => {
  let reveal;
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback) { this.callback = callback; }
    observe(target) {
      if (target.id === 'landing-salaries') reveal = () => this.callback([{ target, isIntersecting: true }]);
    }
    disconnect() {}
    unobserve() {}
  });
  const requests = [];
  server.use(http.get('*/api/v1/insights/*', ({ request }) => {
    requests.push(new URL(request.url).pathname);
    // Fall through to the real fixture handlers.
  }));
  renderWithProviders(<SalariesFeatureSection />);
  expect(requests).toEqual([]);
  act(() => reveal());
  expect(await screen.findByText('$47,200')).toBeInTheDocument();
  expect(requests).toContain('/api/v1/insights/filters');
  expect(requests).toContain('/api/v1/insights/salary-distribution');
});

it('skips the unfiltered map when recommendations are disabled', async () => {
  await signIn();
  vi.stubEnv('VITE_MAP_RECOMMENDATIONS_ENABLED', 'false');
  const lines = [];
  server.use(http.get('*/api/v1/map', ({ request }) => {
    lines.push(new URL(request.url).searchParams.get('line'));
  }));
  home();
  await screen.findByRole('list', { name: 'First stations on this line' });
  expect(screen.getByText(/Personal station recommendations aren’t available/)).toBeInTheDocument();
  expect(lines).toEqual(['frontend']);
});
