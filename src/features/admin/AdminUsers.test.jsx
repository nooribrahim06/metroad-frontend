import { expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { AdminUsersPage } from './AdminPages';
import { getUsers, getUser, setUserStatus, getCompanies, assignRecruiterCompany } from './adminApi';

vi.mock('./adminApi', () => ({
  getUsers: vi.fn(), getUser: vi.fn(), setUserStatus: vi.fn(), getCompanies: vi.fn(), assignRecruiterCompany: vi.fn(),
}));

const account = { userId: '42', profile: { fullName: 'Nour Adel' }, role: 'recruiter', isActive: false, isGuest: false };

it('combines filters and resets to the first unfiltered page', async () => {
  const user = userEvent.setup();
  getUsers.mockResolvedValue({ users: [], pagination: { total: 0, totalPages: 0 } });
  renderWithProviders(<AdminUsersPage />);
  await user.click(screen.getByRole('button', { name: 'Recruiters' }));
  await user.click(screen.getByRole('combobox', { name: 'Account status' }));
  await user.click(screen.getByRole('option', { name: 'Inactive' }));
  await user.click(screen.getByRole('combobox', { name: 'Account type' }));
  await user.click(screen.getByRole('option', { name: 'Registered' }));
  await user.type(screen.getByLabelText('Search by name or email'), 'Nour');
  await waitFor(() => expect(getUsers).toHaveBeenCalledWith(expect.objectContaining({
    search: 'Nour', role: 'recruiter', isActive: 'false', isGuest: 'false', page: 1,
  }), expect.anything()));
  getUsers.mockClear();
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(getUsers).toHaveBeenCalledWith(expect.objectContaining({
    search: undefined, role: undefined, isActive: undefined, isGuest: undefined, page: 1,
  }), expect.anything()));
});

it('opens account actions from details and cancels reactivation without writing', async () => {
  const user = userEvent.setup();
  getUsers.mockResolvedValue({ users: [account], pagination: { total: 1, totalPages: 1 } });
  getUser.mockResolvedValue({ user: account });
  renderWithProviders(<AdminUsersPage />);
  const details = await screen.findByRole('button', { name: 'Details for Nour Adel' });
  expect(screen.queryByRole('button', { name: /More actions for/ })).toBeNull();
  await user.click(details);
  await user.click(await screen.findByRole('button', { name: 'Manage account' }));
  await user.click(screen.getByRole('button', { name: 'Reactivate account' }));
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(setUserStatus).not.toHaveBeenCalled();
});

it('keeps directory totals across filters including zero-count roles', async () => {
  const user = userEvent.setup();
  getUsers.mockImplementation(async ({role, isGuest}) => ({
    users: [], pagination: {total: isGuest ? 1 : role === 'learner' ? 35 : role ? 0 : 35, totalPages: 1},
  }));
  renderWithProviders(<AdminUsersPage />);
  const group = name => screen.getByRole('button', { name });
  await waitFor(() => expect(group('All users')).toHaveAccessibleDescription('35'));
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Users$/);
  await user.click(screen.getByRole('combobox', { name: 'Account type' }));
  await user.click(screen.getByRole('option', { name: 'Guest' }));
  await screen.findByText('1 matching');
  expect(group('Learners')).toHaveAccessibleDescription('35');
  expect(group('Recruiters')).toHaveAccessibleDescription('0');
  expect(group('All users')).toHaveAccessibleDescription('35');
  await user.click(group('Reset'));
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Users$/);
  await user.type(screen.getByLabelText('Search by name or email'), 'Nour');
  await screen.findByText('35 matching');
  await user.click(group('Clear search'));
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Users$/);
});

it('searches all company pages and sends only the selected slug', async () => {
  const user = userEvent.setup();
  getUsers.mockResolvedValue({ users: [account] });
  getUser.mockResolvedValue({ user: account });
  getCompanies.mockImplementation(async ({page}) => ({
    companies: [page === 1 ? {name:'Alpha', slug:'alpha'} : {name:'Nile Tech', slug:'nile-tech'}],
    pagination: {totalPages: 2},
  }));
  renderWithProviders(<AdminUsersPage />);
  const click = async name => user.click(await screen.findByRole('button', { name }));
  await click('Details for Nour Adel');
  await click('Manage account');
  await click('Assign or unassign company');
  expect(screen.getByRole('button', { name: 'Save assignment' })).toBeDisabled();
  await user.click(await screen.findByRole('combobox', { name: 'Company' }));
  await user.type(screen.getByLabelText('Search company'), 'Nile');
  await user.click(screen.getByRole('option', { name: 'Nile Tech' }));
  await click('Save assignment');
  await waitFor(() => expect(assignRecruiterCompany).toHaveBeenCalledWith('42', { companySlug: 'nile-tech' }));
});
