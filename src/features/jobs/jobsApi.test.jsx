import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { apiUrl } from '../../shared/api/config';
import { getJobDetails, getJobFilters, getJobs } from './jobsApi';
import { jobsFixtureHandlers } from './mocks/handlers';
import { JobsPage } from './JobsPage';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';

function LocationProbe() {
  return <output data-testid="route-search">{useLocation().search}</output>;
}

describe('Jobs API mapping', () => {
  it('requests the jobs list and preserves filter, sort, and opaque cursor values', async () => {
    let received;
    server.use(http.get(apiUrl('v1/jobs'), ({ request }) => {
      received = new URL(request.url);
      return HttpResponse.json({ items: [], nextCursor: null });
    }));
    const params = new URLSearchParams({ skills: 'python,git', skillMode: 'all', employmentType: 'Full Time', sort: 'oldest', cursor: 'cursor/a+b' });

    await expect(getJobs(params)).resolves.toEqual({ items: [], nextCursor: null });
    expect(received.pathname).toBe('/api/v1/jobs');
    expect(received.searchParams.get('skills')).toBe('python,git');
    expect(received.searchParams.get('skillMode')).toBe('all');
    expect(received.searchParams.get('employmentType')).toBe('Full Time');
    expect(received.searchParams.get('sort')).toBe('oldest');
    expect(received.searchParams.get('cursor')).toBe('cursor/a+b');
  });

  it('uses the filters endpoint without list-only parameters', async () => {
    let received;
    server.use(http.get(apiUrl('v1/jobs/filters'), ({ request }) => {
      received = new URL(request.url);
      return HttpResponse.json({ total: 0, options: {} });
    }));
    const params = new URLSearchParams({ skills: 'python', sort: 'oldest', limit: '50', cursor: 'opaque' });

    await expect(getJobFilters(params)).resolves.toEqual({ total: 0, options: {} });
    expect(received.pathname).toBe('/api/v1/jobs/filters');
    expect(received.searchParams.get('skills')).toBe('python');
    expect(received.searchParams.has('sort')).toBe(false);
    expect(received.searchParams.has('limit')).toBe(false);
    expect(received.searchParams.has('cursor')).toBe(false);
  });

  it('requests one detail by encoded string ID', async () => {
    let received;
    server.use(http.get(apiUrl('v1/jobs/:id'), ({ request, params }) => {
      received = { pathname: new URL(request.url).pathname, id: params.id };
      return HttpResponse.json({ id: String(params.id), applyUrl: 'https://example.com/apply' });
    }));

    await expect(getJobDetails('71')).resolves.toMatchObject({ id: '71' });
    expect(received).toEqual({ pathname: '/api/v1/jobs/71', id: '71' });
  });

  it('serves contract-shaped list, facet, and detail responses from the local fixtures', async () => {
    server.use(...jobsFixtureHandlers);
    const [list, facets] = await Promise.all([
      getJobs(new URLSearchParams()),
      getJobFilters(new URLSearchParams()),
    ]);

    expect(list.items).toHaveLength(20);
    expect(list.items[0]).toMatchObject({ id: '71', companyName: 'Clicksign', salaryMin: null });
    expect(list.nextCursor).toMatch(/^jobs-/);
    expect(facets.total).toBe(21);
    expect(facets.options.skills).toEqual(expect.arrayContaining([expect.objectContaining({ value: 'python', label: 'Python' })]));
    await expect(getJobDetails('71')).resolves.toMatchObject({ id: '71', descriptionText: expect.any(String), applyUrl: expect.any(String) });
  });

  it('keeps the filter rail mounted when all categories are reduced back to the default selection', async () => {
    server.use(...jobsFixtureHandlers);
    const user = userEvent.setup();
    renderWithProviders(<><JobsPage /><LocationProbe /></>, { initialEntries: ['/jobs'] });

    await screen.findByText('21');
    const filterRail = document.querySelector('.jobs-filter--desktop');
    expect(filterRail).toBeInTheDocument();
    await user.click(within(filterRail).getByRole('button', { name: 'Category' }));
    const categoryDialog = await screen.findByRole('dialog', { name: 'Choose category' });
    const categoryOptions = within(categoryDialog.querySelector('.jobs-choice-options'));
    await user.click(categoryOptions.getByRole('button', { name: /All categories/ }));
    await user.click(categoryOptions.getByRole('button', { name: /Non-technical/ }));
    await user.click(within(categoryDialog).getByRole('button', { name: 'Save selection' }));

    await waitFor(() => expect(screen.getByTestId('route-search')).toHaveTextContent('domain=TECHNICAL%2CUNKNOWN'));
    expect(filterRail).toBeInTheDocument();
    expect(within(filterRail).getByRole('heading', { name: 'Filters' })).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
  });

  it('does not restore a stale scroll position when a filter is selected again', async () => {
    server.use(...jobsFixtureHandlers);
    const user = userEvent.setup();
    let scrollPosition = 0;
    const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollPosition });
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    renderWithProviders(<><JobsPage /><LocationProbe /></>, { initialEntries: ['/jobs'] });

    await screen.findByText('21');
    const filterRail = document.querySelector('.jobs-filter--desktop');
    await user.click(within(filterRail).getByRole('button', { name: 'Work mode' }));
    let workModeDialog = await screen.findByRole('dialog', { name: 'Choose work mode' });
    await user.click(within(workModeDialog.querySelector('.jobs-choice-options')).getByRole('button', { name: /Hybrid/ }));
    await user.click(within(workModeDialog).getByRole('button', { name: 'Save selection' }));
    await waitFor(() => expect(screen.getByTestId('route-search')).toHaveTextContent('workMode=HYBRID'));
    scrollPosition = 850;
    await user.click(within(filterRail).getByRole('button', { name: /Work mode/ }));
    workModeDialog = await screen.findByRole('dialog', { name: 'Choose work mode' });
    await user.click(within(workModeDialog.querySelector('.jobs-choice-options')).getByRole('button', { name: /Hybrid/ }));
    await user.click(within(workModeDialog).getByRole('button', { name: 'Save selection' }));
    await waitFor(() => expect(screen.getByTestId('route-search')).toBeEmptyDOMElement());
    scrollPosition = 0;
    scrollTo.mockClear();
    await user.click(within(filterRail).getByRole('button', { name: 'Work mode' }));
    workModeDialog = await screen.findByRole('dialog', { name: 'Choose work mode' });
    await user.click(within(workModeDialog.querySelector('.jobs-choice-options')).getByRole('button', { name: /Hybrid/ }));
    await user.click(within(workModeDialog).getByRole('button', { name: 'Save selection' }));
    await waitFor(() => expect(screen.getByTestId('route-search')).toHaveTextContent('workMode=HYBRID'));

    expect(scrollTo.mock.calls.some(([options]) => options?.top === 850)).toBe(false);
    if (originalScrollY) Object.defineProperty(window, 'scrollY', originalScrollY);
    else delete window.scrollY;
  });
});
