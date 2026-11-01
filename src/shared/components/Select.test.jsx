import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Select } from './Select';

const options = [2026, 2025, 2024, 2023].map((year) => ({ value: year, label: String(year) }));

describe('shared select interaction', () => {
  it('skips disabled choices and submits the selected value with a form', async () => {
    const user = userEvent.setup();
    render(<form data-testid="form"><Select label="View" name="view" defaultValue="one"
      options={[{ value: 'one', label: 'First' }, { value: 'blocked', label: 'Unavailable', disabled: true }, { value: 'two', label: 'Second' }]} /></form>);
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByRole('option', { name: 'Unavailable' }));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByRole('combobox')).toHaveTextContent('Second');
    expect(new FormData(screen.getByTestId('form')).get('view')).toBe('two');
  });

  it('selects a year beyond the first two using the keyboard and keeps focus', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Select label="Survey year" value={2026} options={options} onChange={onChange} />);
    const control = screen.getByRole('combobox', { name: 'Survey year' });
    await user.tab();
    await user.keyboard('{Enter}{End}{Enter}');
    expect(onChange).toHaveBeenCalledWith(2023);
    expect(control).toHaveFocus();
    expect(control).toHaveAttribute('aria-expanded', 'false');
  });

  it('dismisses on Escape and outside clicks without changing the selection', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<><Select label="Survey year" value={2026} options={options} onChange={onChange} /><button>Outside</button></>);
    const control = screen.getByRole('combobox');
    await user.click(control);
    expect(screen.getByRole('option', { name: '2026' })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await user.click(control);
    await user.click(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
