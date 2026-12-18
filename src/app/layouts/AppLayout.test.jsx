import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from '../../tests/renderWithProviders';

const authState = vi.hoisted(() => ({ session: null, adminVerified: false }));

vi.mock('../../features/auth/AuthProvider', () => ({
  useAuth: () => ({ session: authState.session, adminVerified: authState.adminVerified, signOut: vi.fn() }),
}));
vi.mock('../../shared/auth/useAuthSession', () => ({ useAuthSession: () => authState.session }));

import { AppLayout } from './AppLayout';

function renderLayout() {
  return renderWithProviders(<Routes><Route element={<AppLayout />}><Route path="/" element={<p>Home content</p>} /></Route></Routes>);
}

beforeEach(() => { authState.session = null; authState.adminVerified = false; });

describe('AppLayout role-based portal navigation', () => {
  it('shows Advisor Portal to an advisor account', async () => {
    authState.session = { userId: 'advisor-1', user: { role: 'advisor', email: 'advisor@example.com' } };
    const user = userEvent.setup();
    renderLayout();
    await user.click(screen.getByRole('button', { name: 'Open navigation' }));

    expect(screen.getByRole('link', { name: 'Advisor Portal' })).toHaveAttribute('href', '/advisor');
    expect(screen.queryByRole('link', { name: 'Admin Portal' })).not.toBeInTheDocument();
  });

  it('shows both workspaces to an admin only after admin verification', async () => {
    authState.session = { userId: 'admin-1', user: { role: 'administrator', email: 'admin@example.com' } };
    const user = userEvent.setup();
    const { container, rerender } = renderLayout();
    await user.click(screen.getByRole('button', { name: 'Open navigation' }));

    expect(container.querySelector('.app-shell--admin')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Advisor Portal' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin Portal' })).not.toBeInTheDocument();

    authState.adminVerified = true;
    rerender(<Routes><Route element={<AppLayout />}><Route path="/" element={<p>Home content</p>} /></Route></Routes>);

    expect(screen.getByRole('link', { name: 'Advisor Portal' })).toHaveAttribute('href', '/advisor');
    expect(screen.getByRole('link', { name: 'Admin Portal' })).toHaveAttribute('href', '/admin');
  });
});
