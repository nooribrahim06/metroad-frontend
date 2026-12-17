import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import LearningMapPage from '../../pages/LearningMapPage';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { setAuthSession } from '../../shared/auth/session';

const getMap = () => screen.findByRole('group', { name: 'Station map' }, { timeout: 5000 });
const getGuide = () => screen.findByRole('region', { name: 'Guided path' });
const getRoadmap = () => screen.findByRole('dialog', { name: 'Prerequisite map' });

it('opens and switches guided stops using only the initial map request', async () => {
  const calls = [];
  const endpoints = ['*/v1/map', '*/v1/map/stations/:stationId', '*/v1/map/stations/:stationId/quiz', '*/v1/map/stations/:stationId/prerequisites-map'];
  server.use(...endpoints.map((endpoint) => http.get(endpoint, () => { calls.push(endpoint); })));
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  const map = await getMap();
  expect(within(map).getAllByRole('button')).toHaveLength(92);
  expect(within(map).getByRole('button', { name: /^Git\b/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(calls).toEqual(['*/v1/map']);

  const filters = screen.getByRole('group', { name: 'Filter metro lines' });
  await user.click(within(filters).getByRole('button', { name: 'Backend Developer' }));
  expect(screen.getByRole('button', { name: 'Backend Developer guided path' })).toBeInTheDocument();
  expect(within(map).getByRole('button', { name: 'Mobile Foundations' })).toHaveAttribute('data-muted', 'true');

  await user.click(within(map).getByRole('button', { name: /^Git\b/ }));
  const details = within(await getGuide());
  expect(screen.getByRole('heading', { name: 'Backend Developer', level: 1 })).toBeInTheDocument();
  expect(screen.queryByRole('dialog', { name: 'Station details' })).not.toBeInTheDocument();
  const stop = details.getByRole('button', { name: /^Git\b/ });
  expect(stop).toHaveAttribute('aria-expanded', 'true');
  expect(stop).toHaveFocus();
  expect(await details.findByRole('button', { name: 'View DevOps Engineer path' })).toBeInTheDocument();
  expect(details.getByRole('link', { name: /Git by Example/ })).toHaveAttribute('href', 'https://antonz.org/git-by-example/');
  expect(details.getByRole('heading', { name: 'Learning outcomes' })).toBeInTheDocument();
  expect(details.queryByRole('region', { name: 'Station topics' })).not.toBeInTheDocument();
  const next = details.getByRole('button', { name: /Programming Foundations/ });
  await user.click(next);
  expect(next).toHaveAttribute('aria-expanded', 'true');
  expect(stop).toHaveAttribute('aria-expanded', 'false');
  expect(calls).toEqual(['*/v1/map']);
}, 15000);

it('opens a guided path from its slug and keeps mandatory and optional stops in order', async () => {
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map?path=backend'] });

  const guide = await getGuide();
  const steps = within(guide).getAllByRole('listitem').filter((item) => item.parentElement.classList.contains('learning-map__steps'));
  expect(steps).toHaveLength(16);
  expect(within(steps[0]).getByRole('button', { name: /Backend Career Start/ })).toHaveAttribute('aria-expanded', 'true');
  expect(within(steps[1]).getByRole('button', { name: /Programming Foundations/ })).toHaveAttribute('aria-expanded', 'false');
  expect(within(guide).getByRole('button', { name: /Node\.js.*Optional/ })).toBeInTheDocument();
  expect(within(steps.at(-1)).getByRole('button', { name: /Distributed Systems/ })).toBeInTheDocument();
});

it('shows no quiz or prerequisite-map action for a starting station', async () => {
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map?path=frontend'] });

  const guide = within(await getGuide());
  expect(await guide.findByText('Assessment unavailable')).toBeInTheDocument();
  expect(guide.queryByRole('button', { name: 'View prerequisite map' })).not.toBeInTheDocument();
  expect(guide.queryByRole('button', { name: 'Take quiz' })).not.toBeInTheDocument();
});

it('opens the prerequisite map and jumps to a shared prerequisite in the current guided path', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });
  await user.click(within(await getMap()).getByRole('button', { name: /Kubernetes/ }));
  const details = within(await getGuide());
  const trigger = await details.findByRole('button', { name: 'View prerequisite map' });
  await user.click(trigger);
  const roadmap = within(await getRoadmap());
  const close = roadmap.getByRole('button', { name: 'Close prerequisite map' });
  expect(close).toHaveFocus();
  expect(details.queryByRole('region', { name: 'Prerequisite roadmap' })).not.toBeInTheDocument();
  await user.click(close);
  expect(trigger).toHaveFocus();
  expect(details.getByRole('button', { name: 'Kubernetes' })).toHaveAttribute('aria-expanded', 'true');
  await user.click(trigger);
  const graph = within(await within(await getRoadmap()).findByRole('region', { name: 'Prerequisite roadmap' }));
  expect(graph.getByText('Target station')).toBeInTheDocument();
  await user.click(graph.getByRole('button', { name: 'Open Docker station' }));
  expect(screen.queryByRole('dialog', { name: 'Prerequisite map' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'DevOps Engineer', level: 1 })).toBeInTheDocument();
  expect(details.getByRole('button', { name: /^Docker\b/ })).toHaveAttribute('aria-expanded', 'true');
  expect(details.getByRole('button', { name: 'Kubernetes' })).toHaveAttribute('aria-expanded', 'false');
}, 15000);

it('navigates quiz questions, keeps selections, and displays server grading feedback', async () => {
  setAuthSession({ userId: 'quiz-learner', accessToken: 'test-token', permissions: ['QUIZ_SUBMIT'] });
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });
  await user.click(within(await getMap()).getByRole('button', { name: /^Git\b/ }));
  const stationQuiz = within(await screen.findByRole('region', { name: 'Station quiz' }));
  const trigger = stationQuiz.getByRole('button', { name: 'Take quiz' });
  await user.click(trigger);
  const quiz = within(await screen.findByRole('dialog', { name: 'Station quiz' }));
  const close = quiz.getByRole('button', { name: 'Close quiz' });
  expect(close).toHaveFocus();
  expect(stationQuiz.queryByRole('radio')).not.toBeInTheDocument();
  await quiz.findByText('Question 1 of 5');
  const jump = within(quiz.getByRole('group', { name: 'Jump to question' }));
  const previous = quiz.getByRole('button', { name: 'Previous question' });
  const progress = quiz.getByRole('progressbar', { name: 'Questions answered' });
  const submit = quiz.getByRole('button', { name: 'Submit answers' });
  expect(previous).toBeDisabled();
  expect(submit).toBeDisabled();
  expect(progress).toHaveAttribute('value', '0');

  await user.click(quiz.getAllByRole('radio')[0]);
  expect(progress).toHaveAttribute('value', '1');
  expect(jump.getByRole('button', { name: 'Question 1, answered' })).toHaveAttribute('aria-current', 'step');
  await user.click(jump.getByRole('button', { name: 'Question 3, unanswered' }));
  expect(quiz.getByText('Question 3 of 5').closest('legend')).toHaveFocus();
  expect(quiz.getAllByRole('radio')).toHaveLength(4);

  await user.click(previous);
  expect(quiz.getByText('Question 2 of 5')).toBeInTheDocument();
  expect(submit).toBeDisabled();
  await user.click(jump.getByRole('button', { name: 'Question 1, answered' }));
  expect(quiz.getAllByRole('radio')[0]).toBeChecked();

  async function answer(choices) {
    for (const [index, choice] of choices.entries()) {
      if (index > 0) await user.click(quiz.getByRole('button', { name: 'Next question' }));
      await user.click(quiz.getAllByRole('radio')[choice]);
    }
    expect(quiz.getByText('5 of 5 answered')).toBeInTheDocument();
    expect(quiz.getByRole('button', { name: 'Next question' })).toBeDisabled();
    await user.click(quiz.getByRole('button', { name: 'Submit answers' }));
  }

  await answer([0, 1, 3, 0, 3]);
  expect(await quiz.findByText('Try again', { exact: true })).toBeInTheDocument();
  expect(quiz.getByText('Try again', { exact: true }).closest('p')).toHaveFocus();
  expect(quiz.getByText(/3 \/ 5 correct/)).toBeInTheDocument();
  expect(quiz.getByRole('heading', { name: 'Questions you missed' })).toBeInTheDocument();
  expect(quiz.getAllByRole('listitem')).toHaveLength(2);
  expect(quiz.getAllByRole('listitem').map(item => item.value)).toEqual([1, 4]);
  expect(quiz.queryByRole('radio')).not.toBeInTheDocument();
  await user.click(quiz.getByRole('button', { name: 'Retry quiz' }));
  expect(quiz.getByText('Question 1 of 5').closest('legend')).toHaveFocus();
  expect(quiz.getByText('0 of 5 answered')).toBeInTheDocument();
  await answer([1, 1, 3, 2, 0]);
  expect(await quiz.findByText('Passed', { exact: true })).toBeInTheDocument();
  expect(quiz.getByText(/4 \/ 5 correct/)).toBeInTheDocument();
  expect(quiz.getAllByRole('listitem')).toHaveLength(1);
  expect(quiz.getByRole('listitem')).toHaveAttribute('value', '5');
  expect(quiz.queryByRole('radio')).not.toBeInTheDocument();

  await user.click(close);
  expect(screen.queryByRole('dialog', { name: 'Station quiz' })).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
}, 15000);

it('keeps the zoom and fullscreen controls working', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  const map = within(await getMap());
  await user.click(screen.getByRole('button', { name: 'Zoom in map' }));
  await user.click(screen.getByRole('button', { name: /Current zoom 120%/ }));
  expect(screen.getByRole('button', { name: /Current zoom 100%/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Fit entire map' })).toBeInTheDocument();

  await user.hover(map.getByRole('button', { name: /^Git\b/ }));
  const tooltip = await screen.findByRole('tooltip');
  expect(within(tooltip).getByText('Git')).toBeInTheDocument();
  expect(within(tooltip).getByRole('button', { name: /Open guided path/ })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Enter full screen map' }));
  expect(screen.getByText('DevAtlas Metro')).toBeInTheDocument();

  await user.click(map.getByRole('button', { name: 'Kubernetes' }));
  const guide = within(await getGuide());
  expect(guide.getByRole('button', { name: 'Kubernetes' })).toHaveFocus();
  expect(guide.getByRole('button', { name: 'Back to map' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Exit full screen (Esc)' }));
  expect(screen.queryByRole('button', { name: 'Exit full screen (Esc)' })).not.toBeInTheDocument();
}, 15000);

it('opens a guided stop directly from the preview and from search', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  await getMap();
  await user.click(screen.getByRole('button', { name: /Open station Git/ }));
  const guide = within(await getGuide());
  expect(screen.getByRole('heading', { name: 'Frontend Developer', level: 1 })).toBeInTheDocument();
  expect(guide.getByRole('button', { name: /^Git\b/ })).toHaveAttribute('aria-expanded', 'true');

  const search = screen.getByRole('textbox', { name: 'Search stations' });
  await user.type(search, 'Kubernetes');
  const results = within(screen.getByRole('list', { name: 'Matching stations' }));
  await user.click(results.getByRole('button', { name: 'Kubernetes' }));
  expect(await screen.findByRole('heading', { name: 'DevOps Engineer', level: 1 })).toBeInTheDocument();
  expect(guide.getByRole('button', { name: 'Kubernetes' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.queryByRole('dialog', { name: 'Station details' })).not.toBeInTheDocument();
}, 15000);

it('renders a legacy choice station as a regular stop with its map content', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  const station = within(await getMap()).getByRole('button', { name: /Backend Language/ });
  expect(station).toHaveAttribute('data-kind', 'station');
  await user.click(station);
  const guide = within(await getGuide());
  expect(guide.getByText(/Compare backend language options by ecosystem/, { selector: 'p' })).toBeInTheDocument();
  expect(guide.queryByRole('region', { name: 'Station topics' })).not.toBeInTheDocument();
}, 15000);

it('displays nested API errors and lets the learner retry the map request', async () => {
  server.use(http.get('*/v1/map', () => HttpResponse.json({
    error: { code: 'INTERNAL_ERROR', message: 'Map service temporarily unavailable.', details: null },
  }, { status: 500 }), { once: true }));

  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });
  expect(await screen.findByText('Map service temporarily unavailable.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await getMap()).toBeInTheDocument();
}, 15000);

it('opens the clicked station in its own path when it is outside the filtered route', async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  const map = await getMap();
  const filters = screen.getByRole('group', { name: 'Filter metro lines' });

  await user.click(within(filters).getByRole('button', { name: 'Data Engineer' }));
  expect(within(map).getByRole('button', { name: 'Data Engineering Career Start' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(map).getByRole('button', { name: 'Spreadsheets' })).toHaveAttribute('data-muted', 'true');
  expect(within(screen.getByRole('region', { name: 'Selected station summary' })).getByText('Data Engineering Career Start')).toBeInTheDocument();

  await user.click(within(map).getByRole('button', { name: 'Spreadsheets' }));
  const guide = within(await getGuide());
  expect(screen.getByRole('heading', { name: 'Data Analyst', level: 1 })).toBeInTheDocument();
  expect(guide.getByRole('button', { name: 'Spreadsheets' })).toHaveAttribute('aria-expanded', 'true');

  await user.click(guide.getByRole('button', { name: 'Back to map' }));
  const atlas = within(await getMap());
  expect(screen.queryByRole('button', { name: 'Back to map' })).not.toBeInTheDocument();
  expect(within(filters).getByRole('button', { name: 'All lines' })).toHaveAttribute('aria-pressed', 'true');
  expect(atlas.getByRole('button', { name: 'Spreadsheets' })).toHaveAttribute('data-muted', 'false');
  expect(atlas.getByRole('button', { name: 'Spreadsheets' })).toHaveAttribute('aria-pressed', 'true');
}, 15000);
