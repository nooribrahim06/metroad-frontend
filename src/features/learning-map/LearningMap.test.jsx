import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import LearningMapPage from '../../pages/LearningMapPage';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../tests/renderWithProviders';

const getMap = () => screen.findByRole('group', { name: 'Station map' });
const getDetails = () => screen.findByRole('dialog', { name: 'Station details' });
const getRoadmap = () => screen.findByRole('dialog', { name: 'Prerequisite map' });

it('renders the atlas, filters locally and requests details only after a station is opened', async () => {
  const calls = [];
  server.use(http.get('*/v1/map/stations/:stationId', ({ params }) => {
    calls.push(params.stationId);
  }));
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  const map = await getMap();
  expect(within(map).getAllByRole('button')).toHaveLength(92);
  expect(within(map).getByRole('button', { name: /^Git\b/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(calls).toEqual([]);

  const filters = screen.getByRole('group', { name: 'Filter metro lines' });
  await user.click(within(filters).getByRole('button', { name: 'Backend Developer' }));
  expect(screen.getByRole('button', { name: 'Backend Developer guided path' })).toBeInTheDocument();
  expect(within(map).getByRole('button', { name: 'Mobile Foundations' })).toHaveAttribute('data-muted', 'true');

  await user.click(within(map).getByRole('button', { name: /^Git\b/ }));
  const details = within(await getDetails());
  expect(await details.findByRole('button', { name: 'View DevOps Engineer path' })).toBeInTheDocument();
  expect(details.getByRole('link', { name: /Git by Example/ })).toHaveAttribute('href', 'https://antonz.org/git-by-example/');
  const gitBasicsSummary = details.getByText('Git Basics').closest('summary');
  expect(gitBasicsSummary.closest('details')).not.toHaveAttribute('open');
  expect(details.getByText('Repository')).not.toBeVisible();
  await user.click(gitBasicsSummary);
  expect(gitBasicsSummary.closest('details')).toHaveAttribute('open');
  expect(details.getByText('Repository')).toBeVisible();
  expect(calls).toEqual(['git']);
}, 15000);

it('opens a guided path from its slug and keeps mandatory and optional stops in order', async () => {
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map?path=backend'] });

  const guide = await screen.findByRole('region', { name: 'Guided path' });
  const steps = within(guide).getAllByRole('listitem').filter((item) => item.parentElement.classList.contains('learning-map__steps'));
  expect(steps).toHaveLength(16);
  expect(within(steps[0]).getByRole('button', { name: /Backend Career Start/ })).toHaveAttribute('aria-expanded', 'true');
  expect(within(steps[1]).getByRole('button', { name: /Programming Foundations/ })).toHaveAttribute('aria-expanded', 'false');
  expect(within(guide).getByRole('button', { name: /Node\.js.*Optional/ })).toBeInTheDocument();
  expect(within(steps.at(-1)).getByRole('button', { name: /Distributed Systems/ })).toBeInTheDocument();
});

it('shows no quiz and an empty prerequisite roadmap for a starting station', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map?path=frontend'] });

  const guide = within(await screen.findByRole('region', { name: 'Guided path' }));
  expect(await guide.findByText('Assessment unavailable')).toBeInTheDocument();
  const trigger = guide.getByRole('button', { name: 'View prerequisite map' });
  await user.click(trigger);
  const roadmap = within(await getRoadmap());
  expect(await roadmap.findByText('This station has no prerequisites.')).toBeInTheDocument();
  expect(guide.queryByRole('dialog')).not.toBeInTheDocument();
  await user.click(roadmap.getByRole('button', { name: 'Close prerequisite map' }));
  expect(screen.queryByRole('dialog', { name: 'Prerequisite map' })).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});

it('opens a separate roadmap card and navigates to a prerequisite station', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });
  await user.click(within(await getMap()).getByRole('button', { name: /Kubernetes/ }));
  const details = within(await getDetails());
  const trigger = await details.findByRole('button', { name: 'View prerequisite map' });
  await user.click(trigger);
  const roadmap = within(await getRoadmap());
  const close = roadmap.getByRole('button', { name: 'Close prerequisite map' });
  expect(close).toHaveFocus();
  expect(details.queryByRole('region', { name: 'Prerequisite roadmap' })).not.toBeInTheDocument();
  await user.click(close);
  expect(trigger).toHaveFocus();
  expect(details.getByRole('heading', { name: 'Kubernetes', level: 2 })).toBeInTheDocument();
  await user.click(trigger);
  const graph = within(await within(await getRoadmap()).findByRole('region', { name: 'Prerequisite roadmap' }));
  expect(graph.getByText('Target station')).toBeInTheDocument();
  await user.click(graph.getByRole('button', { name: 'Open Docker station' }));
  expect(screen.queryByRole('dialog', { name: 'Prerequisite map' })).not.toBeInTheDocument();
  expect(details.getByRole('heading', { name: 'Docker', level: 2 })).toBeInTheDocument();
}, 15000);

it('lets the server grade a complete quiz and shows only pass or retry', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });
  await user.click(within(await getMap()).getByRole('button', { name: /^Git\b/ }));
  const quiz = within(await screen.findByRole('region', { name: 'Station quiz' }));
  await user.click(quiz.getByRole('button', { name: 'Take quiz' }));
  await quiz.findByText(/A developer wants to record only two reviewed files/);

  async function answer(choices) {
    for (const [index, choice] of choices.entries()) {
      const fieldset = quiz.getAllByRole('group')[index];
      await user.click(within(fieldset).getAllByRole('radio')[choice]);
    }
    await user.click(quiz.getByRole('button', { name: 'Submit answers' }));
  }

  expect(quiz.getByRole('button', { name: 'Submit answers' })).toBeDisabled();
  await answer([0, 0, 0, 0, 0]);
  expect(await quiz.findByText('Try again', { exact: true })).toBeInTheDocument();
  await user.click(quiz.getByRole('button', { name: 'Retry quiz' }));
  await answer([1, 1, 3, 2, 0]);
  expect(await quiz.findByText('Passed', { exact: true })).toBeInTheDocument();
  expect(quiz.queryByText(/verified|\d\/5/i)).not.toBeInTheDocument();
}, 15000);

it('keeps the zoom and fullscreen controls working', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  await getMap();
  await user.click(screen.getByRole('button', { name: 'Zoom in map' }));
  await user.click(screen.getByRole('button', { name: /Current zoom 120%/ }));
  expect(screen.getByRole('button', { name: /Current zoom 100%/ })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Enter full screen map' }));
  const exitButtons = screen.getAllByRole('button', { name: 'Exit full screen (Esc)' });
  expect(screen.getByText('DevAtlas Metro')).toBeInTheDocument();
  await user.click(exitButtons[0]);
  expect(screen.queryByRole('button', { name: 'Exit full screen (Esc)' })).not.toBeInTheDocument();
}, 15000);

it('opens station details from the preview and from search without an extra click', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  await getMap();
  await user.click(screen.getByRole('button', { name: /Open station Git/ }));
  const details = within(await getDetails());
  expect(details.getByRole('heading', { name: 'Git' })).toBeInTheDocument();
  await user.click(details.getByRole('button', { name: 'Close station card' }));

  const search = screen.getByRole('textbox', { name: 'Search stations' });
  await user.type(search, 'Kubernetes');
  const results = within(screen.getByRole('list', { name: 'Matching stations' }));
  await user.click(results.getByRole('button', { name: 'Kubernetes' }));
  expect(within(await getDetails()).getByRole('heading', { name: 'Kubernetes' })).toBeInTheDocument();
}, 15000);

it('renders choice station options directly from its topics', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  const station = within(await getMap()).getByRole('button', { name: /Backend Language/ });
  expect(station).toHaveAttribute('data-kind', 'choice');
  await user.click(station);
  const topics = within(await screen.findByRole('region', { name: 'Station topics' }));
  expect(topics.getByText('Language Options')).toBeInTheDocument();
  expect(topics.getByText('Java')).toBeInTheDocument();
  expect(topics.getByText('Python')).toBeInTheDocument();
  expect(topics.getByText('Go')).toBeInTheDocument();
  expect(topics.queryByText('Java Learning Tree')).not.toBeInTheDocument();
}, 15000);

it('displays nested API errors and lets the learner retry station detail', async () => {
  server.use(http.get('*/v1/map/stations/git', () => HttpResponse.json({
    error: { code: 'INTERNAL_ERROR', message: 'Station service temporarily unavailable.', details: null },
  }, { status: 500 }), { once: true }));

  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });
  await user.click(within(await getMap()).getByRole('button', { name: /^Git\b/ }));
  const details = within(await getDetails());
  expect(await details.findByText('Station service temporarily unavailable.')).toBeInTheDocument();
  await user.click(details.getByRole('button', { name: 'Try again' }));
  expect(await details.findByRole('heading', { name: 'Learning outcomes' })).toBeInTheDocument();
}, 15000);

it('syncs selected station with the filtered route and clears filter when selecting an off-line station', async () => {
  const user = userEvent.setup();
  renderWithProviders(<LearningMapPage />, { initialEntries: ['/learning-map'] });

  const map = await getMap();
  const filters = screen.getByRole('group', { name: 'Filter metro lines' });

  await user.click(within(filters).getByRole('button', { name: 'Data Engineer' }));
  expect(within(map).getByRole('button', { name: 'Data Engineering Career Start' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(map).getByRole('button', { name: 'Spreadsheets' })).toHaveAttribute('data-muted', 'true');
  expect(within(screen.getByRole('region', { name: 'Selected station summary' })).getByText('Data Engineering Career Start')).toBeInTheDocument();

  await user.click(within(map).getByRole('button', { name: 'Spreadsheets' }));
  await getDetails();
  expect(within(filters).getByRole('button', { name: 'All lines' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(map).getByRole('button', { name: 'Spreadsheets' })).toHaveAttribute('data-muted', 'false');
  expect(within(map).getByRole('button', { name: 'Spreadsheets' })).toHaveAttribute('aria-pressed', 'true');
}, 15000);
