import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { MyProfile } from './MyProfile';

const STORAGE_KEY = 'devatlas:mock-profile';
const profile = {
  profileId: '8dd41096-51ad-4db4-9cf8-00ca1a08c3f9',
  fullName: 'Ahmed Hamdy',
  major: null,
  headline: null,
  bio: 'Hello',
  avatarUrl: null,
  experienceLevel: null,
  yearsOfExperience: 5,
  githubUrl: null,
  linkedinUrl: null,
  portfolioUrl: null,
  updatedAt: '2026-11-26T16:30:00.000Z',
};

beforeEach(() => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
});

afterEach(() => {
  window.localStorage.removeItem(STORAGE_KEY);
});

describe('MyProfile form feedback', () => {
  it('opens the CV workspace from a Pico action', async () => {
    renderWithProviders(<MyProfile />, { initialEntries: ['/profile?import=cv'] });
    expect(await screen.findByRole('heading', { name: /Import from your CV/i })).toBeVisible();
  });

  it('creates a profile with a trimmed name and omits blank optional values', async () => {
    const user = userEvent.setup();
    let submittedBody;
    window.localStorage.removeItem(STORAGE_KEY);
    const createdProfile = { ...profile, fullName: 'Ahmed Hamdy' };
    server.use(http.post('*/api/v1/users/me/profile', async ({ request }) => {
      submittedBody = await request.json();
      return HttpResponse.json({ profile: createdProfile }, { status: 201 });
    }));
    renderWithProviders(<MyProfile />);

    await screen.findByRole('heading', { name: 'Set up your profile' });
    await user.type(screen.getByRole('textbox', { name: 'Full name' }), '  Ahmed Hamdy  ');
    await user.click(screen.getByRole('button', { name: 'Create profile' }));

    expect(await screen.findByRole('heading', { name: 'My profile' })).toBeInTheDocument();
    expect(submittedBody).toEqual({ fullName: 'Ahmed Hamdy' });
  });

  it('patches only edited fields and sends null when clearing an optional field', async () => {
    const user = userEvent.setup();
    let patchBody;
    server.use(http.patch('*/api/v1/users/me/profile', async ({ request }) => {
      patchBody = await request.json();
      return HttpResponse.json({ profile: { ...profile, ...patchBody, updatedAt: '2026-11-27T10:00:00.000Z' } });
    }));
    renderWithProviders(<MyProfile />);

    await screen.findByRole('heading', { name: 'My profile' });
    await user.click(screen.getByRole('button', { name: 'Edit profile' }));
    await user.clear(screen.getByRole('textbox', { name: 'About you (optional)' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('heading', { name: 'My profile' })).toBeInTheDocument();
    expect(patchBody).toEqual({ bio: null });
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
  });

  it('shows and focuses the required name error when saving a blank name', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MyProfile />);

    await screen.findByRole('heading', { name: 'My profile' });
    await user.click(screen.getByRole('button', { name: 'Edit profile' }));
    const fullName = screen.getByRole('textbox', { name: 'Full name' });
    await user.clear(fullName);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter your name (2–100 characters).');
    expect(fullName).toHaveAttribute('aria-invalid', 'true');
    await waitFor(() => expect(fullName).toHaveFocus());
  });

  it('rejects unsupported URL schemes and more than one decimal place', async () => {
    const user = userEvent.setup();
    let patchCalls = 0;
    server.use(http.patch('*/api/v1/users/me/profile', () => {
      patchCalls += 1;
      return HttpResponse.json({ profile });
    }));
    renderWithProviders(<MyProfile />);

    await screen.findByRole('heading', { name: 'My profile' });
    await user.click(screen.getByRole('button', { name: 'Edit profile' }));
    const years = screen.getByRole('spinbutton', { name: 'Years of experience (optional)' });
    await user.clear(years);
    await user.type(years, '1.25');
    await user.type(screen.getByRole('textbox', { name: 'GitHub URL (optional)' }), 'ftp://github.com/example');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Enter a whole number from 0 to 70.')).toBeInTheDocument();
    expect(screen.getByText('GitHub URL must use HTTPS.')).toBeInTheDocument();
    expect(patchCalls).toBe(0);
  });

  it('returns to profile view without sending PATCH when nothing changed', async () => {
    const user = userEvent.setup();
    let patchCalls = 0;
    server.use(http.patch('*/api/v1/users/me/profile', async ({ request }) => {
      patchCalls += 1;
      return HttpResponse.json({ profile: { ...profile, ...(await request.json()) } });
    }));
    renderWithProviders(<MyProfile />);

    await screen.findByRole('heading', { name: 'My profile' });
    await user.click(screen.getByRole('button', { name: 'Edit profile' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('heading', { name: 'My profile' })).toBeInTheDocument();
    expect(patchCalls).toBe(0);
  });

  it('saves more than ten technologies because skills have no selection limit', async () => {
    const user = userEvent.setup();
    let patchBody;
    server.use(http.patch('*/api/v1/users/me/profile', async ({ request }) => {
      patchBody = await request.json();
      return HttpResponse.json({ profile: { ...profile, ...patchBody } });
    }));
    renderWithProviders(<MyProfile />);

    await screen.findByRole('heading', { name: 'My profile' });
    await user.click(screen.getByRole('button', { name: 'Edit profile' }));
    await user.click(screen.getByRole('button', { name: 'Skills & technologies (optional)' }));
    const dialog = screen.getByRole('dialog', { name: 'Choose skills & technologies' });
    const technologies = within(dialog).getAllByRole('checkbox');
    expect(technologies).toHaveLength(12);
    for (const technology of technologies) await user.click(technology);
    await user.click(within(dialog).getByRole('button', { name: 'Save selection' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(patchBody).toEqual({ technologyIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }));
  });

  it('does not offer a way to delete the profile', async () => {
    renderWithProviders(<MyProfile />);

    await screen.findByRole('heading', { name: 'My profile' });
    expect(screen.getByRole('button', { name: 'Edit profile' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });
});

