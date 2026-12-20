import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { adminPortalFixtureHandlers } from '../../mocks/fixture/adminPortalHandlers';
import { resetFixtureMocks, sessionKey, storeValue } from '../../mocks/fixture/scenarios';
import { setApiAccessToken } from '../../shared/api/client';
import { setAuthSession } from '../../shared/auth/session';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { AdminCompaniesPage, AdminUsersPage } from './AdminPages';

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
  }, 15000);

  it('warns about assigned recruiters, deletes the company, and refreshes company/user lists', async () => {
    const user = userEvent.setup();
    let companyList = [
      { companyId: 17, name: 'Microsoft', slug: 'microsoft', logoUrl: null, websiteUrl: 'https://www.microsoft.com', industry: 'Software', isVerified: true, recruiterCount: 2, createdAt: '2026-12-11T12:00:00.000Z', updatedAt: '2026-12-11T14:00:00.000Z' },
    ];
    let usersList = [
      { userId: 'u-1', email: 'recruiter@microsoft.test', role: 'recruiter', isActive: true, isGuest: false, createdAt: '2026-12-11T12:00:00.000Z', profile: { fullName: 'Salma Fathy' } },
    ];
    server.use(
      http.get('*/api/v1/admin/companies', () => HttpResponse.json({
        companies: companyList,
        pagination: { page: 1, limit: 20, total: companyList.length, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
      })),
      http.delete('*/api/v1/admin/companies/microsoft', () => {
        const [deleted] = companyList;
        companyList = [];
        return HttpResponse.json({ company: deleted, deleted: true });
      }),
      http.get('*/api/v1/admin/users', () => HttpResponse.json({
        users: usersList,
        pagination: { page: 1, limit: 20, total: usersList.length, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
      })),
    );

    renderWithProviders(<>
      <AdminCompaniesPage />
      <AdminUsersPage />
    </>);

    const row = (await screen.findByText('Microsoft')).closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete Microsoft?' })).toBeInTheDocument();
    expect(within(dialog).getByText(/unassign 2 recruiters from this company without removing their recruiter role/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Confirm delete' }));
    await screen.findByText('Microsoft was deleted and 2 recruiters were unassigned.');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByText('Microsoft')).not.toBeInTheDocument());

    const recruiterRow = (await screen.findByText('Salma Fathy')).closest('tr');
    expect(within(recruiterRow).getByText('recruiter')).toBeInTheDocument();
  });

  it('deletes a company from its detail view and refreshes on COMPANY_NOT_FOUND', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminCompaniesPage />);

    await user.click(await screen.findByRole('button', { name: 'Nile Analytics' }));
    const detailDialog = await screen.findByRole('dialog');
    await user.click(within(detailDialog).getByRole('button', { name: 'Delete company' }));

    const confirmDialog = await screen.findByRole('dialog');
    expect(within(confirmDialog).getByRole('heading', { name: 'Delete Nile Analytics?' })).toBeInTheDocument();
    expect(within(confirmDialog).queryByText(/Assigned recruiters will be unassigned/)).not.toBeInTheDocument();

    server.use(http.delete('*/api/v1/admin/companies/nile-analytics', () => HttpResponse.json({
      error: { code: 'COMPANY_NOT_FOUND', message: 'Company does not exist.' },
    }, { status: 404 }), { once: true }));

    await user.click(within(confirmDialog).getByRole('button', { name: 'Confirm delete' }));
    await within(confirmDialog).findByText('COMPANY_NOT_FOUND');
  });
});
