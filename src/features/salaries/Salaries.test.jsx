import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { CareerInsights } from './CareerInsights';
import { ComparisonTable } from './components/ComparisonTable';
import { DataSources } from './DataSources';
import { makeSalaryResponse } from './mocks/fixtures';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { formatNumber, formatSalary, safeSourceUrl, visibleSalary } from './format';
import { getSalaryFilters, getSalaryInsights } from './api';

describe('salary data meaning', () => {
  it('loads the supported filters contract', async () => {
    const data = await getSalaryFilters({ signal: new AbortController().signal });
    expect(data.years).toContain(2026);
  });
  it('does not turn missing or insufficient data into zero', () => {
    expect(formatSalary(null)).toBe('Unavailable');
    expect(formatNumber(undefined)).toBe('Unavailable');
    expect(formatSalary(0)).toBe('$0');
    expect(visibleSalary({ status: 'INSUFFICIENT_DATA', medianSalaryUsd: 50000 })).toBeNull();
    expect(safeSourceUrl('javascript:alert(1)')).toBeNull();
  });

  it.each([
    ['a different year', { surveyYear: 2025 }],
    ['a different geography', { geography: 'EG' }],
    ['a different currency', { currency: 'EGP' }],
    ['a malformed observation', { observations: [null] }],
  ])('rejects %s rather than presenting misleading values', async (_label, override) => {
    server.use(http.get('*/careers/insights', () => HttpResponse.json({ ...makeSalaryResponse(), ...override })));
    await expect(getSalaryInsights({ year: 2026, geography: 'GLOBAL' })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('labels illustrative values, their units, source, and sample size', async () => {
    renderWithProviders(<CareerInsights careerSlug="backend" />);
    expect(await screen.findByText('$84,000')).toBeInTheDocument();
    expect(screen.getByLabelText('Sample data notice')).toHaveTextContent('not verified survey results');
    expect(screen.getByText('1,200 respondents in this salary group')).toBeInTheDocument();
    expect(screen.getAllByText('USD / year').length).toBeGreaterThan(0);
    expect(screen.getByText('DevAtlas illustrative dataset')).toBeInTheDocument();
  });

  it('changes the displayed dataset when the year changes', async () => {
    renderWithProviders(<CareerInsights careerSlug="backend" />);
    await screen.findByText('$84,000');
    await userEvent.click(screen.getByRole('combobox', { name: 'Survey year' }));
    await userEvent.click(screen.getByRole('option', { name: '2025' }));
    expect(await screen.findByText('$81,000')).toBeInTheDocument();
    expect(screen.queryByText('$84,000')).not.toBeInTheDocument();
  });

  it('marks insufficient samples and preserves nulls in the comparison table', () => {
    renderWithProviders(<ComparisonTable data={makeSalaryResponse(2025)} />);
    const ai = screen.getByRole('row', { name: /AI \/ ML/ });
    expect(within(ai).getAllByText('Insufficient data')).toHaveLength(3);
    expect(within(ai).queryByText('$0')).not.toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveAccessibleName(/Sample data.*2025.*Global/);
  });

  it('shows a recoverable service error and retries', async () => {
    server.use(http.get('*/api/v1/insights/salary-distribution', () => HttpResponse.json({ message: 'Service unavailable' }, { status: 503 })));
    renderWithProviders(<CareerInsights careerSlug="backend" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable');
    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('$84,000')).toBeInTheDocument();
  });

  it('shows unavailable data when the selected career has no salary observations', async () => {
    server.use(http.get('*/api/v1/insights/salary-distribution', () => HttpResponse.json({
      sampleSize: 0,
      currency: 'USD',
      period: 'year',
      p25: null,
      median: null,
      p75: null,
      suppressed: false,
    })));
    renderWithProviders(<CareerInsights careerSlug="backend" />);
    expect((await screen.findAllByText('Unavailable')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('No published observation is available for this group.').length).toBeGreaterThan(0);
  });

  it('uses supported filters and explains an invalid URL filter', async () => {
    renderWithProviders(<CareerInsights careerSlug="backend" />, { initialEntries: ['/salaries/backend?year=1900&geography=EG'] });
    await screen.findByText('$84,000');
    expect(screen.getByRole('status')).toHaveTextContent("That filter isn't available");
    expect(screen.getByRole('combobox', { name: 'Geography' })).toHaveTextContent('Global');
  });

  it('shows survey scope returned by the analytics API', async () => {
    renderWithProviders(<DataSources />);
    expect(await screen.findByRole('heading', { name: 'Survey analytics' })).toBeInTheDocument();
    expect(screen.getByText('2024')).toBeInTheDocument();
    expect(screen.getByText('Egypt')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore the official survey/ })).toHaveAttribute('href', 'https://survey.stackoverflow.co/');
  });
});
