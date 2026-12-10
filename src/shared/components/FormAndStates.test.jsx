import { useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Select } from './Select';
import { Tabs } from './Tabs';
import { EmptyState, ErrorState, LoadingState } from './states';

const options = [{ value: 'one', label: 'First' }, { value: 'two', label: 'Second' }];

describe('Select', () => {
  it('has a visible label and passes the chosen value to its handler', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Select label="Choose a view" options={options} onChange={onChange} />);
    const select = screen.getByRole('combobox', { name: 'Choose a view' });
    await user.click(select);
    await user.click(screen.getByRole('option', { name: 'Second' }));
    expect(onChange).toHaveBeenCalledWith('two');
    expect(select).toHaveTextContent('Second');
  });

  it('creates distinct IDs for repeated labels and connects helpful/error text', () => {
    render(<>
      <Select label="View" options={options} helperText="Pick one item." error="This choice is unavailable." />
      <Select label="View" options={options} disabled />
    </>);
    const [first, second] = screen.getAllByRole('combobox', { name: 'View' });
    expect(first.id).not.toBe(second.id);
    expect(first).toHaveAttribute('aria-invalid', 'true');
    expect(first).toHaveAccessibleDescription('Pick one item. This choice is unavailable.');
    expect(second).toBeDisabled();
  });
});

function TabsExample() {
  const [activeTab, setActiveTab] = useState('one');
  return <Tabs label="Example views" activeTab={activeTab} onChange={setActiveTab} tabs={[
    { id: 'one', label: 'First', content: 'First panel content' },
    { id: 'unavailable', label: 'Unavailable', disabled: true, content: 'Hidden content' },
    { id: 'two', label: 'Second', content: 'Second panel content' },
    { id: 'three', label: 'Third', content: 'Third panel content' },
  ]} />;
}

describe('Tabs', () => {
  it('links tabs to panels and selects the panel on click', async () => {
    const user = userEvent.setup();
    render(<TabsExample />);
    expect(screen.getByRole('tab', { name: 'First' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'First' })).toHaveTextContent('First panel content');
    await user.click(screen.getByRole('tab', { name: 'Second' }));
    const selected = screen.getByRole('tab', { name: 'Second' });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Second' })).toHaveAttribute('id', selected.getAttribute('aria-controls'));
    expect(screen.queryByRole('tabpanel', { name: 'First' })).not.toBeInTheDocument();
  });

  it('supports arrows, wrapping, Home and End while skipping disabled tabs', async () => {
    const user = userEvent.setup();
    render(<TabsExample />);
    await user.tab();
    expect(screen.getByRole('tab', { name: 'First' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Second' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Third' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'First' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Third' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'First' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Second' })).toHaveAttribute('tabindex', '-1');
  });
});

describe('Request states', () => {
  it('announces loading with a status', () => {
    render(<LoadingState message="Loading collection" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading collection');
  });

  it('displays an error and runs its optional retry action', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<ErrorState title="Could not load" message="Try your connection." onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Try your connection.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('does not invent actions for errors or empty results', () => {
    render(<><ErrorState message="No retry available." /><EmptyState title="No results" explanation="Try another view." /></>);
    expect(screen.getByText('No results')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows a compact retry countdown for API rate limits and unlocks retry when it ends', () => {
    vi.useFakeTimers();
    try {
      const onRetry = vi.fn();
      const view = render(<ErrorState error={{
        status: 429,
        code: 'RATE_LIMIT_EXCEEDED',
        details: { retryAfterSeconds: 2 },
      }} onRetry={onRetry} />);

      expect(screen.getByRole('alert')).toHaveTextContent('Too many requests');
      expect(screen.getByRole('alert')).toHaveTextContent('00:02');
      expect(screen.getByRole('button', { name: 'Try again in 00:02' })).toBeDisabled();

      act(() => vi.advanceTimersByTime(2000));
      expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
      view.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
