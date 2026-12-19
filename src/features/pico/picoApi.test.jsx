import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { server } from '../../mocks/server';
import { setAuthSession } from '../../shared/auth/session';
import { PicoCompanion, PicoProvider } from './index';
import { picoContext, picoTargets, sendPicoMessage } from './picoApi';

afterEach(() => setAuthSession(null));

function Destination() {
  const { pathname, search } = useLocation();
  return <output data-testid="destination">{pathname + search}</output>;
}

it.each([
  ['navigate_to_jobs', {}, '/jobs'],
  ['navigate_to_salary_analytics', {}, '/salaries/analytics'],
  ['navigate_to_profile', {}, '/profile'],
  ['navigate_to_career_map', {}, '/learning-map'],
  ['open_cv_import', {}, '/profile?import=cv'],
  ['apply_job_filters', { filters: { country: ['DE'], workMode: ['REMOTE'] } }, '/jobs?country=DE&workMode=REMOTE'],
  ['open_job', { jobId: '123' }, '/jobs/123', 'Open job #123'],
  ['open_station', { stationId: 'http-web' }, '/learning-map?station=http-web', 'Open station · http-web'],
])('handles %s and keeps the conversation open', async (type, fields, path, label) => {
  localStorage.clear();
  authenticate();
  const user = userEvent.setup();
  server.use(
    http.get('*/api/v1/pico/suggestions', () => HttpResponse.json({
      bubble: 'Hello', shortcuts: [{ id: 'try', label: 'Test action', prompt: 'Go' }],
    })),
    http.post('*/api/v1/pico/chat', () => HttpResponse.json({
      message: 'Here we go', actions: [{ type, ...fields }], suggestions: [],
    })),
  );
  render(<MemoryRouter><Destination /><PicoProvider><PicoCompanion live /></PicoProvider></MemoryRouter>);
  await user.click(screen.getByTitle('Ask Pico'));
  await user.click(await screen.findByText('Test action'));
  await screen.findByText('Here we go');
  const location = screen.getByTestId('destination');
  expect(location.textContent).toBe('/');
  if (label) {
    expect(screen.queryByText(/^Opening /)).toBeNull();
    await user.click(screen.getByText(label));
  } else {
    expect(screen.getByText(/^Opening /)).toBeVisible();
  }
  await waitFor(() => expect(location.textContent).toBe(path), { timeout: 3000 });
  expect(screen.getByText('Here we go')).toBeVisible();
});

function authenticate() {
  setAuthSession({ userId: 'pico-test', accessToken: 'fixture', permissions: [], source: 'backend' });
}

it('maps station context and combines navigation with filters', () => {
  expect(picoContext({ pathname: '/learning-map', search: '?station=http-web&path=1' }))
    .toEqual({ page: 'career-map', stationId: 'http-web' });
  expect(picoTargets([{ type: 'navigate_to_jobs' }, { type: 'apply_job_filters',
    filters: { skills: ['React','SQL'], workMode: ['REMOTE'], minSalary: 0, unknown: 1 } }]))
    .toEqual([{ to: '/jobs?skills=React%2CSQL&workMode=REMOTE&minSalary=0', label: 'Filtered jobs', filters: true }]);
});

it('sends only the last ten previous chat messages', async () => {
  authenticate();
  let body;
  server.use(http.post('*/api/v1/pico/chat', async ({ request }) => {
    body = await request.json();
    return HttpResponse.json({ message: 'ok' });
  }));
  const turns = Array.from({length: 12}, (_, i) => ({ user: i % 2 === 0, text: String(i) }));
  await sendPicoMessage(' now ', [...turns, {local:true, text:'failed'}], { page: 'jobs' });
  expect(body.history).toHaveLength(10);
  expect(body.history[0]).toEqual({ role: 'user', content: '2' });
  expect(body.history[9]).toEqual({ role: 'assistant', content: '11' });
  expect(body.message).toBe('now');
});

it('loads personalized shortcuts and sends follow-ups with job context', async () => {
  localStorage.clear();
  authenticate();
  const user = userEvent.setup();
  const calls = [];
  server.use(http.get('*/api/v1/pico/suggestions', ({request}) => {
    calls.push([request.headers.get('Authorization'), new URL(request.url).search]);
    return HttpResponse.json({ bubble: 'Ready?', shortcuts: [{ id:'fit', label:'Check match', prompt:'Am I a match?' }] });
  }), http.post('*/api/v1/pico/chat', async ({request}) => {
    calls.push([request.headers.get('Authorization'), await request.json()]);
    return HttpResponse.json({ message:'First reply', actions:[{ type:'open_job', jobId:'456' }],
      suggestions:[{label:'More',prompt:'Tell me more'}] });
  }));
  render(<MemoryRouter initialEntries={['/jobs/123']}><PicoProvider><PicoCompanion live /></PicoProvider></MemoryRouter>);
  await user.click(screen.getByTitle('Ask Pico'));
  await user.click(await screen.findByText('Check match'));
  expect(await screen.findByText('Open job #456')).toBeVisible();
  expect(calls[0]).toEqual(['Bearer fixture','?page=job-detail&jobId=123']);
  expect(calls[1]).toEqual(['Bearer fixture',{ message:'Am I a match?',history:[],context:{page:'job-detail',jobId:'123'} }]);
  await user.click(screen.getByText('More'));
  await screen.findByText('Tell me more');
  expect(calls[2][1].history).toEqual([{role:'user',content:'Am I a match?'},{role:'assistant',content:'First reply'}]);
});
