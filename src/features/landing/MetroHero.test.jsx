import { act, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { MetroHero } from './MetroHero';

it('omits the train on phones and restores it when the viewport widens', () => {
  const phone = Object.assign(new EventTarget(), { matches: true });
  const other = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', query => query === '(max-width: 650px)' ? phone : other);
  try {
    const { unmount } = renderWithProviders(<MetroHero />);
    const train = () => screen.queryByRole('button', { name: /Interactive metro train/i });
    expect(train()).toBeNull();
    phone.matches = false;
    act(() => { phone.dispatchEvent(new Event('change')); });
    expect(train()).toBeInTheDocument();
    phone.matches = true;
    act(() => { phone.dispatchEvent(new Event('change')); });
    expect(train()).toBeNull();
    unmount();
  } finally {
    vi.unstubAllGlobals();
  }
});
