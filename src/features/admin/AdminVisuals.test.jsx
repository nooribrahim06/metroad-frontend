import { expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { MonthColumns } from './DashboardCharts';
import { AdminVisuals, JobActivity } from './AdminVisuals';

it('keeps the selected month when switching between new and cumulative registrations', async () => {
  const user = userEvent.setup();
  const chart = [
    { month: '2026-05', newRegistrations: 18, cumulativeRegistrations: 125 },
    { month: '2026-06', newRegistrations: 0, cumulativeRegistrations: 125 },
  ];
  renderWithProviders(<AdminVisuals monthly={{ data: { report: { chart } } }} reviews={0} />);
  expect(screen.getByRole('button', { name: /June 2026, 0/ })).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: /May 2026/ }));
  const june = screen.getByRole('button', { name: /June 2026/ });
  await user.hover(june);
  await user.tab();
  expect(june).toHaveFocus();
  expect(screen.getByText('18')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Cumulative' }));
  expect(screen.getByText('125')).toBeVisible();
  expect(screen.getByRole('button', { name: /May 2026/ })).toHaveAttribute('aria-pressed', 'true');
  await user.click(june);
  expect(june).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('link', { name: /Review resources/ })).toHaveAttribute('href', '/admin/resource-reviews');
});

it('lets keyboard users filter failed runs even when no listings changed', async () => {
  const user = userEvent.setup();
  const onFilter = vi.fn();
  renderWithProviders(<JobActivity data={{ active: 5, added24h: 0, closed24h: 0, failedRuns24h: 2 }}
    selected={false} onFilter={onFilter} />);
  const filter = screen.getByRole('button', { name: /Failed runs/i });
  filter.focus();
  await user.keyboard('{Enter}');
  expect(onFilter).toHaveBeenCalledTimes(1);
});

it('includes the partial UTC month without counting registrations from the previous month twice', async () => {
  const user = userEvent.setup();
  const chart = Array.from({ length: 6 }, (_, index) => ({
    month: '2026-' + (index + 7).toString().padStart(2, '0'),
    newRegistrations: 2, cumulativeRegistrations: (index + 1) * 2,
  }));
  renderWithProviders(<AdminVisuals monthly={{ data: { report: { chart } } }}
    generatedAt="2027-01-31T12:00:00Z" users={17} />);
  expect(screen.queryByRole('button', { name: /July 2026/ })).toBeNull();
  expect(screen.getByRole('button', { name: /January 2027, 5 registrations/ })).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: 'Cumulative' }));
  expect(screen.getByRole('button', { name: /January 2027, 17 registrations/ })).toHaveAttribute('aria-pressed', 'true');
  expect(chart).toHaveLength(6);
});


it.each([[3, 4], [6, 2], [12, 1]])('includes December and averages all %i displayed months', (months, average) => {
  const chart = Array.from({ length: months }, (_, i) => ({
    month: new Date(Date.UTC(2026, 11 - months + i, 1)).toISOString().slice(0, 7),
    newRegistrations: i === 0 ? 5 : 0, cumulativeRegistrations: 5,
  }));
  renderWithProviders(<MonthColumns report={{ chart }} users={17} generatedAt="2026-12-20T12:00:00Z" />);
  expect(screen.getAllByRole('button')).toHaveLength(months);
  expect(screen.getByRole('button', { name: '2026-12, 12 registrations' })).toBeVisible();
  expect(screen.getByText(/per month/)).toHaveTextContent(average + ' per month');
  expect(parseFloat(screen.getByRole('separator').style.bottom)).toBeCloseTo(100 / months);
});
