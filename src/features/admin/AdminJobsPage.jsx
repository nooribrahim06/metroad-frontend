import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Check, ChevronRight, CircleDashed, Clock3, LoaderCircle, Pause, Play, RotateCcw, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, Select, StatCard } from '../../shared/components';
import { getAdminJobRuns, getAdminJobsOverview, getAdminJobSources, requestAdminJobSourceSync, setAdminJobSourceEnabled } from './adminApi';
import './admin-jobs.css';

const STATUSES = ['RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED', 'NOT_MODIFIED'];
const STATUS_LABELS = { RUNNING: 'Running', SUCCESS: 'Success', PARTIAL: 'Partial', FAILED: 'Failed', NOT_MODIFIED: 'Not modified' };
const SOURCES = [{ slug: 'himalayas', name: 'Himalayas' }, { slug: 'jobicy', name: 'Jobicy' }, { slug: 'remotive', name: 'Remotive' }];
const integer = new Intl.NumberFormat();

function fullTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(date);
}

function relativeTime(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const units = [['day', 86400], ['hour', 3600], ['minute', 60]];
  const unit = units.find(([, size]) => Math.abs(seconds) >= size) || ['second', 1];
  return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(Math.round(seconds / unit[1]), unit[0]);
}

function timeLabel(value) {
  if (!value) return <span>Never</span>;
  return <time dateTime={value} title={fullTime(value)} aria-label={`${relativeTime(value)}; ${fullTime(value)}`} tabIndex={0}>{relativeTime(value)}</time>;
}

function clockTime(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

function runDuration(run) {
  if (!run.finishedAt || !run.startedAt) return 'Unavailable';
  const milliseconds = Math.max(0, new Date(run.finishedAt) - new Date(run.startedAt));
  if (!Number.isFinite(milliseconds)) return 'Unavailable';
  return milliseconds < 60_000 ? `${(milliseconds / 1000).toFixed(1)} sec` : `${Math.floor(milliseconds / 60_000)} min ${Math.floor(milliseconds % 60_000 / 1000)} sec`;
}

function triggerLabel(value) {
  return ({ MANUAL: 'Manual', SCHEDULED: 'Scheduled', RECOVERY: 'Recovery' })[value] || value || '—';
}

function Status({ status }) {
  const Icon = status === 'SUCCESS' ? Check : status === 'RUNNING' ? LoaderCircle : status === 'PARTIAL' ? CircleDashed : status === 'FAILED' ? AlertCircle : CircleDashed;
  const tone = status === 'SUCCESS' ? 'success' : status === 'RUNNING' ? 'information' : status === 'PARTIAL' ? 'warning' : status === 'FAILED' ? 'error' : 'neutral';
  return <Badge tone={tone} className={`admin-job-status admin-job-status--${String(status || 'none').toLowerCase()}`}><Icon size={14} aria-hidden="true" />{STATUS_LABELS[status] || 'No runs'}</Badge>;
}

function ErrorNotice({ error, onRetry, onReset }) {
  if (!error) return null;
  return <div className="admin-job-state"><ErrorState title={error.status === 403 ? 'Jobs management access required' : 'Job sync data could not be loaded'} message={error.message || 'Something went wrong while loading job sync data.'} error={error} onRetry={onRetry && error.status !== 401 && error.status !== 403 ? onRetry : undefined} />{onReset && <Button variant="ghost" onClick={onReset}>Reset filters</Button>}</div>;
}

function SkeletonRows({ message = 'Loading job sync data…' }) {
  return <LoadingState message={message} />;
}

function SourceCard({ source, pending, onEnable, onSync, onSelect }) {
  const now = Date.now();
  const blockedUntil = source.blockedUntil ? new Date(source.blockedUntil).getTime() : 0;
  const blocked = blockedUntil > now;
  const running = source.lastStatus === 'RUNNING';
  const availability = !source.isEnabled ? 'Paused' : blocked ? `Wait until ${clockTime(source.blockedUntil)}` : running ? 'Running' : 'Available';
  const deadlines = [source.nextSyncAt, source.blockedUntil].filter(Boolean).map((date) => new Date(date).getTime()).filter(Number.isFinite);
  const dueAt = deadlines.length ? Math.max(...deadlines) : null;
  const due = dueAt == null ? 'No deadline set' : dueAt <= now ? 'Due' : `Due ${clockTime(new Date(dueAt).toISOString())}`;
  const frequency = source.syncIntervalMinutes ? source.syncIntervalMinutes % 60 === 0 ? `Every ${source.syncIntervalMinutes / 60} hr${source.syncIntervalMinutes === 60 ? '' : 's'}` : `Every ${source.syncIntervalMinutes} min` : 'Frequency unavailable';
  const locked = pending || !source.isEnabled || blocked || running;
  return <article className={`admin-job-source${source.selected ? ' is-selected' : ''}`}>
    <div className="admin-job-source__name"><button type="button" className="admin-job-source__select" onClick={() => onSelect(source.slug)}>{source.displayName}<ChevronRight size={15} aria-hidden="true" /></button><small>{frequency}</small></div>
    <div className="admin-job-source__cell"><span className="admin-job-mobile-label">Last run</span><Status status={source.lastStatus} /></div>
    <div className="admin-job-source__cell"><span className="admin-job-mobile-label">Last success</span>{timeLabel(source.lastSuccessAt)}</div>
    <div className="admin-job-source__cell"><span className="admin-job-mobile-label">Next due</span><span title={dueAt == null ? '' : fullTime(new Date(dueAt).toISOString())}>{due}</span></div>
    <div className="admin-job-source__availability"><span className="admin-job-mobile-label">Availability</span><span className={`admin-job-availability${!source.isEnabled ? ' is-paused' : blocked ? ' is-waiting' : ''}`}>{availability}</span></div>
    <div className="admin-job-source__controls"><button type="button" role="switch" aria-checked={source.isEnabled} aria-label={`${source.isEnabled ? 'Pause' : 'Enable'} ${source.displayName}`} className="admin-job-switch" disabled={pending} onClick={() => onEnable(source)}><i aria-hidden="true" /></button><Button variant="secondary" className="admin-job-sync" leadingIcon={Play} loading={pending} disabled={locked} onClick={() => onSync(source)} title={locked && source.isEnabled ? availability : `Request ${source.displayName} sync`}>Sync now</Button></div>
  </article>;
}

function RunDetails({ run, onClose, closeButtonRef }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    closeButtonRef.current?.focus();
    function onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
      if (event.key === 'Tab') {
        const elements = [...(dialogRef.current?.querySelectorAll('button:not([disabled]), a[href]') || [])];
        if (!elements.length) return;
        if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements.at(-1).focus(); }
        else if (!event.shiftKey && document.activeElement === elements.at(-1)) { event.preventDefault(); elements[0].focus(); }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, [onClose, closeButtonRef]);
  const sourceName = SOURCES.find((source) => source.slug === run.source)?.name || run.source;
  const fields = [['Trigger', triggerLabel(run.triggerType)], ['Attempt', run.attempt], ['Started', fullTime(run.startedAt)], ['Finished', fullTime(run.finishedAt)], ['Duration', runDuration(run)], ['Records received', run.jobsFound], ['New listings', run.jobsInserted], ['Updated', run.jobsUpdated], ['Unchanged', run.jobsUnchanged], ['Closed', run.jobsClosed], ['Failed records', run.jobsFailed]];
  return <div className="admin-job-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><aside ref={dialogRef} className="admin-job-drawer" role="dialog" aria-modal="true" aria-labelledby="admin-job-drawer-title"><header><div><span className="admin-eyebrow">Run details</span><h2 id="admin-job-drawer-title">{sourceName}</h2></div><button ref={closeButtonRef} type="button" className="admin-icon-button" aria-label="Close run details" onClick={onClose}><X size={18} /></button></header><div className="admin-job-drawer__body"><Status status={run.status} /><dl className="admin-job-detail-grid">{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value == null || value === '' ? '—' : value}</dd></div>)}</dl><div className="admin-job-run-id"><span>Run ID</span><code>{String(run.syncId)}</code></div>{run.errorMessage && <section className="admin-job-run-error"><h3><AlertCircle size={16} /> Error</h3><p>{run.errorMessage}</p></section>}</div></aside></div>;
}

function PauseDialog({ source, onCancel, onConfirm, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.querySelector('button:not([disabled])')?.focus();
    const handle = (event) => {
      if (event.key === 'Escape' && !busy) { event.preventDefault(); onCancel(); return; }
      if (event.key !== 'Tab') return;
      const controls = [...(ref.current?.querySelectorAll('button:not([disabled])') || [])];
      if (!controls.length) return;
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [busy, onCancel]);
  return <div className="admin-job-dialog-backdrop"><section ref={ref} className="admin-job-confirm" role="alertdialog" aria-modal="true" aria-labelledby="admin-job-confirm-title"><span className="admin-job-confirm__icon"><Pause size={19} /></span><h2 id="admin-job-confirm-title">Pause {source.displayName} syncs?</h2><p>A run already in progress may finish.</p><div><Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button><Button onClick={onConfirm} loading={busy}>{busy ? 'Pausing…' : 'Pause syncs'}</Button></div></section></div>;
}

export function AdminJobsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [pauseTarget, setPauseTarget] = useState(null);
  const [selectedRun, setSelectedRun] = useState(null);
  const [detailsTrigger, setDetailsTrigger] = useState(null);
  const [toast, setToast] = useState(null);
  const [queuedUntil, setQueuedUntil] = useState(0);
  const [pollExpired, setPollExpired] = useState(false);
  const [newRunsAvailable, setNewRunsAvailable] = useState(false);
  const [runRefreshKey, setRunRefreshKey] = useState(0);
  const closeRef = useRef(null);
  const historyHeading = useRef(null);
  const sourceFilter = searchParams.get('source') || '';
  const statusFilter = searchParams.get('status') || '';
  const overview = useQuery({ queryKey: ['admin', 'jobs', 'overview'], queryFn: ({ signal }) => getAdminJobsOverview({ signal }), retry: false, refetchInterval: queuedUntil > Date.now() ? 5000 : false, refetchIntervalInBackground: false });
  const sources = useQuery({ queryKey: ['admin', 'jobs', 'sources'], queryFn: ({ signal }) => getAdminJobSources({ signal }), retry: false, refetchInterval: queuedUntil > Date.now() ? 5000 : false, refetchIntervalInBackground: false });
  const runs = useInfiniteQuery({ queryKey: ['admin', 'jobs', 'runs', sourceFilter, statusFilter, runRefreshKey], queryFn: ({ pageParam, signal }) => getAdminJobRuns({ source: sourceFilter, status: statusFilter, limit: 20, before: pageParam }, { signal }), initialPageParam: undefined, getNextPageParam: (lastPage) => lastPage?.nextBefore || undefined, retry: false, refetchInterval: (query) => queuedUntil > Date.now() && (query.state.data?.pages?.length || 1) <= 1 ? 5000 : false, refetchIntervalInBackground: false });
  const runItems = useMemo(() => runs.data?.pages.flatMap((page) => page?.runs || []) || [], [runs.data]);
  const checkNewestRuns = useQuery({ queryKey: ['admin', 'jobs', 'runs-check', sourceFilter, statusFilter], queryFn: ({ signal }) => getAdminJobRuns({ source: sourceFilter, status: statusFilter, limit: 1 }, { signal }), enabled: queuedUntil > Date.now() && Boolean(runs.data?.pages.length > 1) && !newRunsAvailable, retry: false, refetchInterval: queuedUntil > Date.now() && !newRunsAvailable ? 5000 : false, refetchIntervalInBackground: false });
  const sourceMutation = useMutation({ mutationFn: ({ slug, enabled }) => setAdminJobSourceEnabled(slug, enabled), onSuccess: (response, variables) => {
    queryClient.setQueryData(['admin', 'jobs', 'sources'], (current) => current && ({ ...current, sources: current.sources?.map((source) => source.slug === response.slug ? { ...source, isEnabled: response.isEnabled } : source) }));
    const source = sources.data?.sources?.find((item) => item.slug === variables.slug);
    setToast({ tone: 'success', text: `${source?.displayName || variables.slug} syncs ${variables.enabled ? 'enabled' : 'paused'}` });
    queryClient.invalidateQueries({ queryKey: ['admin', 'jobs', 'sources'] });
  }, onError: (error) => {
    setToast({ tone: 'error', text: error.message || 'The source setting could not be changed. Current state is being refreshed.' });
    queryClient.invalidateQueries({ queryKey: ['admin', 'jobs', 'sources'] });
  } });
  const syncMutation = useMutation({ mutationFn: (slug) => requestAdminJobSourceSync(slug), retry: false, onSuccess: (response, slug) => {
    const source = sources.data?.sources?.find((item) => item.slug === slug);
    const name = source?.displayName || SOURCES.find((item) => item.slug === slug)?.name || slug;
    setToast({ tone: 'success', text: `${name} sync queued` }); setPollExpired(false); setQueuedUntil(Date.now() + 60_000);
    queryClient.invalidateQueries({ queryKey: ['admin', 'jobs', 'sources'] });
    if (runs.data?.pages.length > 1) queryClient.invalidateQueries({ queryKey: ['admin', 'jobs', 'runs-check', sourceFilter, statusFilter] });
    else queryClient.invalidateQueries({ queryKey: ['admin', 'jobs', 'runs', sourceFilter, statusFilter] });
  }, onError: (error, slug) => {
    const blockedUntil = error.details?.blockedUntil;
    if (blockedUntil) {
      queryClient.setQueryData(['admin', 'jobs', 'sources'], (current) => current && ({ ...current, sources: current.sources?.map((source) => source.slug === slug ? { ...source, blockedUntil } : source) }));
      setToast({ tone: 'error', text: `Source is cooling down until ${fullTime(blockedUntil)}.` });
    } else setToast({ tone: 'error', text: error.message || 'The sync request could not be queued.' });
    queryClient.invalidateQueries({ queryKey: ['admin', 'jobs', 'sources'] });
  } });
  useEffect(() => {
    if (!queuedUntil) return undefined;
    const timer = window.setTimeout(() => {
      setPollExpired(true);
      setQueuedUntil(0);
    }, Math.max(0, queuedUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [queuedUntil]);
  useEffect(() => { if (!toast) return undefined; const timer = window.setTimeout(() => setToast(null), 7000); return () => window.clearTimeout(timer); }, [toast]);
  useEffect(() => {
    const shownId = runs.data?.pages[0]?.runs?.[0]?.syncId;
    const newestId = checkNewestRuns.data?.runs?.[0]?.syncId;
    if (newestId != null && String(shownId ?? '') !== String(newestId)) setNewRunsAvailable(true);
  }, [runs.data, checkNewestRuns.data]);
  useEffect(() => { setNewRunsAvailable(false); }, [sourceFilter, statusFilter]);
  useEffect(() => { if (!selectedRun && detailsTrigger) { detailsTrigger.focus(); setDetailsTrigger(null); } }, [selectedRun, detailsTrigger]);
  useEffect(() => {
    if (!selectedRun && !pauseTarget) return undefined;
    const root = document.documentElement;
    const body = document.body;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyPadding = body.style.paddingRight;
    const scrollbarGap = Math.max(0, window.innerWidth - root.clientWidth);
    root.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    if (scrollbarGap) {
      const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${currentPadding + scrollbarGap}px`;
    }
    return () => {
      root.style.overflow = previousRootOverflow;
      body.style.overflow = previousBodyOverflow;
      body.style.paddingRight = previousBodyPadding;
    };
  }, [selectedRun, pauseTarget]);

  function setFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next, { replace: true });
  }
  function selectSource(slug) {
    setFilter('source', sourceFilter === slug ? '' : slug);
    requestAnimationFrame(() => historyHeading.current?.focus());
  }
  function clearFilters() { setSearchParams({}, { replace: true }); }
  async function refresh() {
    overview.refetch(); sources.refetch();
    if (runs.data?.pages.length > 1) {
      const result = await checkNewestRuns.refetch();
      const shownId = runs.data.pages[0]?.runs?.[0]?.syncId;
      const newestId = result.data?.runs?.[0]?.syncId;
      if (newestId != null && String(shownId ?? '') !== String(newestId)) setNewRunsAvailable(true);
    } else runs.refetch();
  }
  function beginSourceChange(source) {
    if (source.isEnabled) setPauseTarget(source);
    else sourceMutation.mutate({ slug: source.slug, enabled: true });
  }
  function submitPause() {
    if (!pauseTarget) return;
    sourceMutation.mutate({ slug: pauseTarget.slug, enabled: false }, { onSettled: () => setPauseTarget(null) });
  }
  const closeDetails = useCallback(() => setSelectedRun(null), []);
  function refreshNewestRuns() { setNewRunsAvailable(false); setQueuedUntil(0); setRunRefreshKey((value) => value + 1); }
  const fixturePreview = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true' && import.meta.env.VITE_MOCK_DATA === 'fixture';

  return <div className="admin-page admin-jobs-page">
    <header className="admin-page-heading admin-jobs-heading"><div><div className="admin-eyebrow">DevAtlas / Admin / Operations</div><h1>Jobs</h1><p>Monitor incoming listings, keep sources available, and review sync activity.</p></div><div className="admin-jobs-heading__refresh"><span title={overview.dataUpdatedAt ? fullTime(overview.dataUpdatedAt) : ''}>{overview.dataUpdatedAt ? `Updated ${clockTime(overview.dataUpdatedAt)}` : 'Updated after refresh'}</span><Button variant="secondary" className="admin-jobs-refresh" disabled={overview.isFetching || sources.isFetching || runs.isFetching} onClick={refresh}>Refresh</Button></div></header>
    {fixturePreview && <div className="admin-job-preview-banner"><span>Preview data</span>Local examples for reviewing this dashboard. Source actions only affect this mock session.</div>}

    <section className="admin-jobs-metrics" aria-label="Job metrics">
      {overview.isPending && !overview.data ? <div className="admin-job-state"><SkeletonRows message="Loading job metrics…" /></div> : !overview.data ? <ErrorNotice error={overview.error} onRetry={() => overview.refetch()} /> :
        [['Active now', overview.data?.active, null], ['Added · 24h', overview.data?.added24h, null], ['Closed · 24h', overview.data?.closed24h, null], ['Failed runs · 24h', overview.data?.failedRuns24h, 'FAILED']].map(([label, value, filter]) => {
          const onKeyDown = filter ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setFilter('status', statusFilter === filter ? '' : filter); } } : undefined;
          return <StatCard key={label} label={label} value={value == null ? '—' : integer.format(value)} icon={filter && Number(value) > 0 ? AlertCircle : undefined} supportingText={filter ? 'Rolling 24 hours' : undefined} className={`admin-job-metric${filter && Number(value) > 0 ? ' is-alert' : ''}${filter && statusFilter === filter ? ' is-selected' : ''}`} role={filter ? 'button' : undefined} tabIndex={filter ? 0 : undefined} aria-label={filter ? `${integer.format(Number(value ?? 0))} failed runs in the last 24 hours. Filter all failed runs.` : undefined} onKeyDown={onKeyDown} onClick={filter ? () => setFilter('status', statusFilter === filter ? '' : filter) : undefined} />;
        })}
    </section>
    {overview.data && overview.error && <ErrorNotice error={overview.error} onRetry={() => overview.refetch()} />}

    <section aria-labelledby="admin-jobs-sources-heading" className="admin-jobs-section">
      <div className="admin-section-heading"><div><h2 id="admin-jobs-sources-heading">Sources</h2><p>Availability and most recent provider activity.</p></div></div>
      <Card className="admin-job-sources">
        <div className="admin-job-source-head"><span>Source</span><span>Last run</span><span>Last success</span><span>Next due</span><span>Availability</span><span>Actions</span></div>
        {sources.isPending && !sources.data ? <SkeletonRows /> : !sources.data ? <ErrorNotice error={sources.error} onRetry={() => sources.refetch()} /> : <>{sources.error && <ErrorNotice error={sources.error} onRetry={() => sources.refetch()} />}{sources.data.sources?.length ? sources.data.sources.map((source) => <SourceCard key={source.slug} source={{ ...source, selected: sourceFilter === source.slug }} pending={sourceMutation.isPending && sourceMutation.variables?.slug === source.slug || syncMutation.isPending && syncMutation.variables === source.slug} onEnable={beginSourceChange} onSync={(item) => syncMutation.mutate(item.slug)} onSelect={selectSource} />) : <EmptyState title="No job sources registered yet" explanation="Registered sync sources will appear here." />}</>}
      </Card>
    </section>

    <section aria-labelledby="admin-jobs-runs-heading" className="admin-jobs-section admin-jobs-history">
      <div className="admin-section-heading"><div><h2 id="admin-jobs-runs-heading" ref={historyHeading} tabIndex={-1}>Run history</h2><p>Latest sync attempts across all dates.</p></div><div className="admin-job-filters"><Select className="admin-job-filter-select" label="Source" value={sourceFilter} onChange={(value) => setFilter('source', value)} options={[{ value: '', label: 'All sources' }, ...SOURCES.map((source) => ({ value: source.slug, label: source.name }))]} /><Select className="admin-job-filter-select" label="Status" value={statusFilter} onChange={(value) => setFilter('status', value)} options={[{ value: '', label: 'All statuses' }, ...STATUSES.map((status) => ({ value: status, label: status === 'FAILED' ? 'All failed runs' : STATUS_LABELS[status] }))]} />{(sourceFilter || statusFilter) && <Button variant="ghost" className="admin-job-reset" leadingIcon={RotateCcw} onClick={clearFilters}>Reset</Button>}</div></div>
      {toast && <div className={`admin-job-toast is-${toast.tone}`} role={toast.tone === 'success' ? 'status' : 'alert'} aria-live="polite">{toast.tone === 'success' ? <Check size={17} /> : toast.tone === 'error' ? <AlertCircle size={17} /> : <Clock3 size={17} />}{toast.text}</div>}
      {pollExpired && <div className="admin-job-poll-note" role="status">Queued request accepted. Check run history for updates.</div>}
      {newRunsAvailable && <div className="admin-job-new-runs"><span>New runs are available.</span><Button variant="secondary" onClick={refreshNewestRuns}>Show newest runs</Button></div>}
      {runs.isPending && !runs.data ? <SkeletonRows /> : !runs.data ? <ErrorNotice error={runs.error} onRetry={() => runs.refetch()} onReset={(runs.error?.status === 400 && (sourceFilter || statusFilter)) ? clearFilters : null} /> : <>{runs.error && <ErrorNotice error={runs.error} onRetry={() => runs.refetch()} onReset={(runs.error?.status === 400 && (sourceFilter || statusFilter)) ? clearFilters : null} />}{runItems.length ? <>
        <Card className="admin-job-runs">
          <div className="admin-job-run-head"><span>Source</span><span>Started</span><span>Result</span><span>Added</span><span>Updated</span><span>Closed</span><span><span className="sr-only">Details</span></span></div>
          {runItems.map((run) => <div className="admin-job-run-row" key={`${run.syncId}-${run.attempt}`}><span className="admin-job-run-source">{SOURCES.find((source) => source.slug === run.source)?.name || run.source}</span><time className="admin-job-run-time" title={fullTime(run.startedAt)} aria-label={fullTime(run.startedAt)} tabIndex={0} dateTime={run.startedAt}>{clockTime(run.startedAt) || '—'}</time><Status status={run.status} /><span className="admin-job-run-count" data-label="Added"><span className="sr-only">Added </span>{integer.format(run.jobsInserted ?? 0)}</span><span className="admin-job-run-count" data-label="Updated"><span className="sr-only">Updated </span>{integer.format(run.jobsUpdated ?? 0)}</span><span className="admin-job-run-count" data-label="Closed"><span className="sr-only">Closed </span>{integer.format(run.jobsClosed ?? 0)}</span><button type="button" className="admin-icon-button admin-job-details-button" aria-label={`View ${SOURCES.find((source) => source.slug === run.source)?.name || run.source} run details`} onClick={(event) => { setDetailsTrigger(event.currentTarget); setSelectedRun(run); }}><ChevronRight size={17} /></button></div>)}
        </Card>
        {runs.hasNextPage && <div className="admin-job-load-older"><Button variant="secondary" loading={runs.isFetchingNextPage} onClick={() => runs.fetchNextPage()}>Load older runs</Button></div>}
      </> : <EmptyState title={sourceFilter || statusFilter ? 'No runs match these filters' : 'No syncs recorded yet'} explanation={sourceFilter || statusFilter ? 'Try clearing the filters to see other run history.' : 'Sync attempts will appear here when a source runs.'} action={(sourceFilter || statusFilter) && <Button variant="secondary" onClick={clearFilters}>Reset filters</Button>} />}</>}
    </section>
    {selectedRun && <RunDetails run={selectedRun} onClose={closeDetails} closeButtonRef={closeRef} />}
    {pauseTarget && <PauseDialog source={pauseTarget} onCancel={() => setPauseTarget(null)} onConfirm={submitPause} busy={sourceMutation.isPending} />}
  </div>;
}
