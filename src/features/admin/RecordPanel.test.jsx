import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { RecordPanel, RunSummary } from './RecordPanel';

it('keeps the search value when switching layouts and delegates filter reset', async () => {
  const user = userEvent.setup();
  const reset = vi.fn();
  render(<RecordPanel title="Directory" count={2} filtered onReset={reset}>
    <input aria-label="Search" defaultValue="Atlas" />
  </RecordPanel>);
  await user.click(screen.getByRole('button', { name: 'Card view' }));
  const panel = screen.getByRole('region', { name: 'Directory' });
  expect(panel).toHaveClass('is-grid');
  expect(screen.getByLabelText('Search')).toHaveValue('Atlas');
  await user.click(screen.getByRole('button', { name: 'Table view' }));
  expect(panel).not.toHaveClass('is-grid');
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(reset).toHaveBeenCalledOnce();
});

it('recalculates job totals when the visible runs change', () => {
  const runs = [{ jobsInserted: 3 }, { jobsInserted: 5, jobsUpdated: 2 }];
  const { rerender } = render(<RunSummary runs={runs} />);
  expect(within(screen.getByText('Added')).getByText('8')).toBeInTheDocument();
  rerender(<RunSummary runs={runs.slice(1)} />);
  expect(within(screen.getByText('Added')).getByText('5')).toBeInTheDocument();
  rerender(<RunSummary runs={[]} />);
  expect(screen.queryByText('Added')).toBeNull();
});
