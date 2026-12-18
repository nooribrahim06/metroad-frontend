import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Bookmark, BriefcaseBusiness, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, EmptyState, ErrorState, LoadingState } from '../../shared/components';
import { JobCard } from './JobsPage';
import { useSavedJobs } from './savedJobsHooks';
import './jobs.css';

export function SavedJobsPanel() {
  const query = useSavedJobs();
  const [allOpen, setAllOpen] = useState(false);
  const dialogRef = useRef(null);
  const items = query.data?.pages.flatMap(page => page.items) ?? [];
  const previewItems = items.slice(0, 2);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (allOpen && !dialog.open) dialog.showModal();
    else if (!allOpen && dialog.open) dialog.close();
    if (!allOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [allOpen]);

  if (query.isPending) return <Card className="saved-jobs-state"><LoadingState message="Loading saved jobs…" /></Card>;
  if (query.isError) return <Card className="saved-jobs-state"><ErrorState title={query.error?.status === 401 ? 'Please sign in again' : 'Saved jobs could not be loaded'} message={query.error?.status === 401 ? 'Your session may have expired. Sign in and try again.' : 'Check your connection, then try again.'} onRetry={() => query.refetch()} /></Card>;
  if (items.length === 0) return <Card className="saved-jobs-empty"><EmptyState title="No saved jobs yet" explanation="Save a role that interests you and it will be waiting here." action={<Link className="button button--primary" to="/jobs"><BriefcaseBusiness size={16} aria-hidden="true" /> Browse jobs</Link>} /></Card>;

  return <section className="saved-jobs" aria-labelledby="saved-jobs-title">
    <header className="saved-jobs__header"><div className="saved-jobs__icon"><Bookmark size={19} aria-hidden="true" /></div><div><p className="eyebrow">Your shortlist</p><h2 id="saved-jobs-title">Saved jobs</h2><p>Roles you want to come back to, all in one place.</p></div><span className="saved-jobs__count">Latest {previewItems.length}</span></header>
    <div className="jobs-list saved-jobs__list">{previewItems.map(item => <JobCard key={`${item.id}:${item.savedAt}`} job={item} saved isAvailable={item.isAvailable} savedAt={item.savedAt} />)}</div>
    <div className="saved-jobs__view"><span>Showing your two most recent saved roles</span><Button className="saved-jobs__view-button" trailingIcon={ArrowUpRight} onClick={() => setAllOpen(true)}>View all saved jobs</Button></div>
    <dialog ref={dialogRef} className="saved-jobs-dialog" aria-labelledby="saved-jobs-dialog-title" onCancel={event => { event.preventDefault(); setAllOpen(false); }} onClick={event => { if (event.target === event.currentTarget) setAllOpen(false); }}>
      <div className="saved-jobs-dialog__surface"><header className="saved-jobs-dialog__header"><div><span className="eyebrow">Your shortlist</span><h2 id="saved-jobs-dialog-title">Saved jobs</h2><p>All the roles you have bookmarked.</p></div><button className="saved-jobs-dialog__close" type="button" aria-label="Close saved jobs" onClick={() => setAllOpen(false)}><X size={21} aria-hidden="true" /></button></header>
        <div className="saved-jobs-dialog__body">{items.length ? <div className="jobs-list saved-jobs__list">{items.map(item => <JobCard key={`${item.id}:${item.savedAt}`} job={item} saved isAvailable={item.isAvailable} savedAt={item.savedAt} />)}</div> : <EmptyState title="No saved jobs yet" explanation="Save a role that interests you and it will be waiting here." action={<Link className="button button--primary" to="/jobs"><BriefcaseBusiness size={16} aria-hidden="true" /> Browse jobs</Link>} />}
          {query.isError && <ErrorState title="Saved jobs could not be loaded" message="Check your connection, then try again." onRetry={() => query.refetch()} />}
          {query.hasNextPage && <div className="saved-jobs__more"><Button variant="secondary" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage}>Load more saved jobs</Button></div>}
          {query.isFetchNextPageError && <ErrorState title="More saved jobs could not be loaded" message="Your current saved jobs are still available." onRetry={() => query.fetchNextPage()} />}
        </div>
      </div>
    </dialog>
  </section>;
}
