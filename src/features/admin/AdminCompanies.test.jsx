import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '../../mocks/server';
import { adminPortalFixtureHandlers } from '../../mocks/fixture/adminPortalHandlers';
import { resetFixtureMocks, sessionKey, storeValue } from '../../mocks/fixture/scenarios';
import { setApiAccessToken } from '../../shared/api/client';
import { setAuthSession } from '../../shared/auth/session';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { AdminCompaniesPage } from './AdminPages';

const adminSession = {
  accessToken: 'mock.jwt.access-token.admin-test',
  userId: '10000000-0000-4000-8000-000000000005',
  permissions: [],
  user: { userId: '10000000-0000-4000-8000-000000000005', email: 'admin@devatlas.test', role: 'administrator' },
};

beforeEach(() => {
  resetFixtureMocks();
  setAuthSession(adminSession);
  setApiAccessToken(adminSession.accessToken);
  storeValue(sessionKey, adminSession);
  server.use(...adminPortalFixtureHandlers);
});

afterEach(() => {
  setApiAccessToken(null);
});

describe('AdminCompaniesPage recruiter assignment', () => {
  it('assigns, reassigns, unassigns, and promotes recruiters from the company edit dialog', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminCompaniesPage />);

    const metaRow = (await screen.findByText('Meta')).closest('tr');
    await user.click(within(metaRow).getByRole('button', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Company recruiters' })).toBeInTheDocument();

    const salmaCard = (await within(dialog).findByRole('button', { name: 'Remove' })).closest('.admin-recruiter-card');
    await user.click(within(salmaCard).getByRole('button', { name: 'Remove' }));
    await user.click(within(salmaCard).getByRole('button', { name: 'Confirm remove' }));
    await within(dialog).findByText('Salma Fathy was removed from Meta.');
    await waitFor(() => expect(within(dialog).queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument());

    const search = within(dialog).getByPlaceholderText('Search registered users');
    await user.type(search, 'Karim');
    const karimCard = (await within(dialog).findByText('karim@example.test · recruiter', { exact: false })).closest('.admin-recruiter-card');
    await user.click(within(karimCard).getByRole('button', { name: 'Assign' }));
    expect(within(dialog).getByText(/If this recruiter is already assigned to another company/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Confirm assign' }));
    await within(dialog).findByText('Karim Nabil is now assigned to Meta.');
    expect(within(dialog).getByRole('button', { name: 'Remove' })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'Nour');
    const nourCard = (await within(dialog).findByText('nour@example.test · learner', { exact: false })).closest('.admin-recruiter-card');
    await user.click(within(nourCard).getByRole('button', { name: 'Promote & assign' }));
    const reason = within(dialog).getByLabelText('Reason');
    await user.type(reason, 'Approved for recruiting team.');
    await user.click(within(reason.closest('form')).getByRole('button', { name: 'Promote & assign' }));
    await within(dialog).findByText('Nour Ibrahim was promoted to recruiter and assigned to Meta.');
  });
});
