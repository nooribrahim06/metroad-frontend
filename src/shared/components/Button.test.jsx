import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { renderWithProviders } from '../../tests/renderWithProviders';

describe('Button', () => {
  it.each(['primary', 'secondary', 'ghost'])('renders the %s variant', (variant) => {
    renderWithProviders(<Button variant={variant}>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass(`button--${variant}`);
  });

  it('cannot be used when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithProviders(<Button disabled onClick={onClick}>Save</Button>);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('keeps its label and prevents a duplicate action while loading', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithProviders(<Button loading onClick={onClick}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('defaults to a non-submit action inside a form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event) => event.preventDefault());
    const onClick = vi.fn();
    renderWithProviders(<form onSubmit={onSubmit}><Button onClick={onClick}>Preview</Button></form>);
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
