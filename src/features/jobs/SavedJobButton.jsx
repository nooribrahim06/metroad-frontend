import { useEffect, useRef, useState } from 'react';
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bookmark, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { setJobSaved } from './savedJobsApi';

const isJobId = value => typeof value === 'string' && /^\d+$/.test(value);

function updateSavedStatus(status, jobId, saved) {
  if (!status || !Array.isArray(status.savedIds)) return status;
  const savedIds = new Set(status.savedIds.map(String));
  if (saved) savedIds.add(jobId);
  else savedIds.delete(jobId);
  return { ...status, savedIds: [...savedIds] };
}

function updateSavedPages(data, jobId) {
  if (!data?.pages) return data;
  return {
    ...data,
    pages: data.pages.map(page => ({ ...page, items: page.items.filter(item => String(item.id) !== jobId) })),
  };
}

export function SavedJobButton({ jobId, saved = false, statusLoading = false, className = '', onUnavailable }) {
  const id = String(jobId ?? '');
  const session = useAuthSession();
  const location = useLocation();
  const queryClient = useQueryClient();
  const dialogRef = useRef(null);
  const [signInPromptOpen, setSignInPromptOpen] = useState(false);
  const mutationKey = ['saved-job', session?.userId ?? null, id];
  const mutationCount = useIsMutating({ mutationKey });
  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ nextSaved }) => setJobSaved(id, nextSaved),
    onMutate: async ({ nextSaved }) => {
      if (!session) return null;
      const statusFilter = { queryKey: ['saved-job-status', session.userId] };
      const savedFilter = { queryKey: ['saved-jobs', session.userId] };
      await Promise.all([queryClient.cancelQueries(statusFilter), queryClient.cancelQueries(savedFilter)]);
      const previousStatuses = queryClient.getQueriesData(statusFilter);
      const previousSavedPages = queryClient.getQueriesData(savedFilter);
      queryClient.setQueriesData(statusFilter, current => updateSavedStatus(current, id, nextSaved));
      if (!nextSaved) queryClient.setQueriesData(savedFilter, current => updateSavedPages(current, id));
      return { statusFilter, savedFilter, previousStatuses, previousSavedPages };
    },
    onError: (error, _variables, context) => {
      if (!context) return;
      context.previousStatuses.forEach(([key, value]) => queryClient.setQueryData(key, value));
      context.previousSavedPages.forEach(([key, value]) => queryClient.setQueryData(key, value));
      if (error?.status === 404) onUnavailable?.();
    },
    onSuccess: () => {
      if (session) queryClient.invalidateQueries({ queryKey: ['saved-jobs', session.userId] });
    },
  });
  const pending = mutationCount > 0;
  const validId = isJobId(id);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (signInPromptOpen && !dialog.open) dialog.showModal();
    else if (!signInPromptOpen && dialog.open) dialog.close();
  }, [signInPromptOpen]);

  function handleClick(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!session) { setSignInPromptOpen(true); return; }
    if (pending || statusLoading || !validId) return;
    mutation.reset();
    mutation.mutate({ nextSaved: !saved });
  }

  const returnTo = `${location.pathname}${location.search}`;
  const signInUrl = `/sign-in?${new URLSearchParams({ returnTo })}`;
  return <>
    <button className={`job-save-button${saved ? ' is-saved' : ''}${className ? ` ${className}` : ''}`}
      type="button" aria-label={saved ? 'Remove from saved' : 'Save job'} aria-pressed={saved}
      aria-busy={pending || undefined} title={saved ? 'Remove from saved' : 'Save job'}
      disabled={!validId || pending || Boolean(session && statusLoading)} onClick={handleClick}>
      <Bookmark size={18} aria-hidden="true" />
    </button>
    {mutation.error && <span className="job-save-error" role="alert">{mutation.error.message || 'Could not update saved jobs. Try again.'}</span>}
    {!session && <dialog ref={dialogRef} className="job-save-dialog" aria-labelledby="job-save-prompt-title"
      onCancel={() => setSignInPromptOpen(false)} onClick={event => { if (event.target === event.currentTarget) setSignInPromptOpen(false); }}>
      <div className="job-save-dialog__content"><button className="job-save-dialog__close" type="button" aria-label="Close sign-in prompt" onClick={() => setSignInPromptOpen(false)}><X size={19} aria-hidden="true" /></button>
        <span className="job-save-dialog__icon"><Bookmark size={21} aria-hidden="true" /></span><p className="eyebrow">Keep good roles close</p>
        <h2 id="job-save-prompt-title">Sign in to save this job</h2><p>Saved jobs stay together in your profile, ready when you want to come back.</p>
        <div className="job-save-dialog__actions"><Link className="button button--primary" to={signInUrl}>Sign in</Link><button className="button button--secondary" type="button" onClick={() => setSignInPromptOpen(false)}>Maybe later</button></div>
      </div>
    </dialog>}
  </>;
}
