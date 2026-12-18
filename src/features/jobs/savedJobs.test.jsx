import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { server } from '../../mocks/server';
import { setAuthSession } from '../../shared/auth/session';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { getSavedJobStatuses, getSavedJobs, setJobSaved } from './savedJobsApi';
import { SavedJobButton } from './SavedJobButton';
import { useSavedJobStatuses } from './savedJobsHooks';
import { jobsFixtureHandlers } from './mocks/handlers';
import { SavedJobsPanel } from './SavedJobsPanel';

const session = { accessToken: 'saved-jobs-test-token', userId: 'saved-jobs-test-user', permissions: [] };

function SavedJobControlHarness() {
  const status = useSavedJobStatuses([{ id: '71' }]);
  return <SavedJobButton jobId="71" saved={status.savedIds.includes('71')} statusLoading={status.isPending} />;
}

beforeEach(() => {
  setAuthSession(session);
  window.sessionStorage.removeItem('devatlas:mock:saved-jobs');
  server.use(...jobsFixtureHandlers);
});

afterEach(() => {
  window.sessionStorage.removeItem('devatlas:mock:saved-jobs');
});

describe('Saved jobs contract', () => {
  it('toggles the saved state from the job control and keeps the accessible label in sync', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SavedJobControlHarness />);

    const save = await screen.findByRole('button', { name: 'Save job' });
    await user.click(save);
    const remove = await screen.findByRole('button', { name: 'Remove from saved' });
    expect(remove).toHaveAttribute('aria-pressed', 'true');

    await user.click(remove);
    const unsaved = await screen.findByRole('button', { name: 'Save job' });
    expect(unsaved).toHaveAttribute('aria-pressed', 'false');
    await expect(getSavedJobStatuses(['71'])).resolves.toEqual({ savedIds: [] });
  });

  it('saves idempotently, batches status, pages with an opaque cursor, and removes', async () => {
    await expect(setJobSaved('71', true)).resolves.toEqual({ id: '71', saved: true });
    const firstPage = await getSavedJobs({ limit: 2 });
    const savedAt = firstPage.items.find(item => item.id === '71').savedAt;

    await setJobSaved('72', true);
    await setJobSaved('73', true);
    await setJobSaved('71', true);
    await expect(getSavedJobStatuses(['71', '72', '71', '999'])).resolves.toEqual({ savedIds: ['71', '72'] });

    const page = await getSavedJobs({ limit: 2 });
    expect(page.items).toHaveLength(2);
    expect(page.nextBefore).toEqual(expect.any(String));
    const nextPage = await getSavedJobs({ before: page.nextBefore, limit: 2 });
    expect(nextPage.items).toHaveLength(1);
    expect(nextPage.nextBefore).toBeNull();
    expect([...page.items, ...nextPage.items].filter(item => item.id === '71')[0].savedAt).toBe(savedAt);

    await expect(setJobSaved('71', false)).resolves.toEqual({ id: '71', saved: false });
    await expect(getSavedJobStatuses(['71'])).resolves.toEqual({ savedIds: [] });
    await expect(setJobSaved('999', false)).resolves.toEqual({ id: '999', saved: false });
    await expect(setJobSaved('999', true)).rejects.toMatchObject({ status: 404 });
  });

  it('shows only two saved job cards and opens the complete list in an overlay', async () => {
    await setJobSaved('71', true);
    await setJobSaved('72', true);
    await setJobSaved('73', true);

    const originalShowModal = HTMLDialogElement.prototype.showModal;
    const originalClose = HTMLDialogElement.prototype.close;
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.setAttribute('open', ''); } });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() { this.removeAttribute('open'); } });

    try {
      const user = userEvent.setup();
      const { container } = renderWithProviders(<SavedJobsPanel />);
      await screen.findByRole('heading', { name: 'Saved jobs' });
      await waitFor(() => expect(container.querySelector('.saved-jobs__list')?.querySelectorAll(':scope > .job-card')).toHaveLength(2));

      await user.click(screen.getByRole('button', { name: 'View all saved jobs' }));
      const dialog = await screen.findByRole('dialog', { name: 'Saved jobs' });
      expect(dialog).toHaveAttribute('open');
      expect(within(dialog).getAllByRole('article')).toHaveLength(3);

      await user.click(within(dialog).getByRole('button', { name: 'Close saved jobs' }));
      expect(dialog).not.toHaveAttribute('open');
    } finally {
      if (originalShowModal) Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: originalShowModal });
      else delete HTMLDialogElement.prototype.showModal;
      if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: originalClose });
      else delete HTMLDialogElement.prototype.close;
    }
  });
});
