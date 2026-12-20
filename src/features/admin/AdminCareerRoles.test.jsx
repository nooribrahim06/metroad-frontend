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
import { AdminCareerRolesPage } from './AdminPages';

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

describe('AdminCareerRolesPage editing', () => {
  it('renames an unreferenced role with strict payload and updates name and slug from backend response', async () => {
    const user = userEvent.setup();
    let sentBody = null;
    let currentRole = { roleId: 12, name: 'Data Analyst', slug: 'data-analyst' };
    server.use(
      http.get('*/api/v1/admin/career-roles', () => HttpResponse.json({
        careerRoles: [currentRole],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
      })),
      http.patch('*/api/v1/admin/career-roles/12', async ({ request }) => {
        sentBody = await request.json();
        currentRole = { roleId: 12, name: sentBody.name, slug: 'platform-engineer-custom' };
        return HttpResponse.json({
          careerRole: currentRole,
          changed: true,
        });
      }),
    );

    renderWithProviders(<AdminCareerRolesPage />);

    const row = (await screen.findByText('Data Analyst')).closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog');
    const input = within(dialog).getByLabelText('Name');
    await user.clear(input);
    await user.type(input, '  Platform   Engineer  ');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await screen.findByText('Career role updated to "Platform Engineer".');
    expect(sentBody).toEqual({ name: 'Platform Engineer' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('Platform Engineer')).toBeInTheDocument();
    expect(screen.getByText('platform-engineer-custom')).toBeInTheDocument();
  });

  it('handles changed: false as a no-op even for referenced roles', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminCareerRolesPage />);

    const row = (await screen.findByText('Backend Developer')).closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await screen.findByText('No changes — the career role name is unchanged.');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows usage breakdown on CAREER_ROLE_IN_USE and validation details on VALIDATION_ERROR', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminCareerRolesPage />);

    const row = (await screen.findByText('Backend Developer')).closest('tr');
    await user.click(within(row).getByRole('button', { name: 'Edit' }));

    const dialog = await screen.findByRole('dialog');
    const input = within(dialog).getByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'Systems Engineer');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await within(dialog).findByText('CAREER_ROLE_IN_USE');
    expect(within(dialog).getByText(/Referenced in: 2 profiles, 1 map lines, 1 jobs\./)).toBeInTheDocument();

    server.use(http.patch('*/api/v1/admin/career-roles/5', () => HttpResponse.json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request body.',
        details: [{ path: 'body.name', message: 'Name contains forbidden characters.' }],
      },
    }, { status: 400 }), { once: true }));

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await within(dialog).findByText('VALIDATION_ERROR');
    expect(within(dialog).getByText('Name contains forbidden characters.')).toBeInTheDocument();
  });

  it('refreshes the catalog list on CAREER_ROLE_NOT_FOUND', async () => {
    const user = userEvent.setup();
    let listCalls = 0;
    server.use(
      http.get('*/api/v1/admin/career-roles', () => {
        listCalls += 1;
        return HttpResponse.json({
          careerRoles: [{ roleId: 12, name: 'Data Analyst', slug: 'data-analyst' }],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
        });
      }),
      http.patch('*/api/v1/admin/career-roles/12', () => HttpResponse.json({
        error: { code: 'CAREER_ROLE_NOT_FOUND', message: 'Career role does not exist.' },
      }, { status: 404 })),
    );

    renderWithProviders(<AdminCareerRolesPage />);
    const row = (await screen.findByText('Data Analyst')).closest('tr');
    const callsBefore = listCalls;

    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog');
    const input = within(dialog).getByLabelText('Name');
    await user.clear(input);
    await user.type(input, 'Analytics Engineer');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await within(dialog).findByText('CAREER_ROLE_NOT_FOUND');
    await waitFor(() => expect(listCalls).toBeGreaterThan(callsBefore));
  });
});

