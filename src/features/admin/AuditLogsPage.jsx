import './records.css';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, CircleAlert, FileSearch, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { Select } from '../../shared/components';
import { AdminDateRangePicker } from './AdminDateRangePicker';
import { getAuditLog, getAuditLogOptions, getAuditLogs } from './adminApi';
import './audit-logs.css';

function actorName(actor) {
  return actor?.fullName || (actor?.userId ? 'Account ' + actor.userId.slice(0, 8) : 'Unknown account');
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const errorMessage = (error) => error?.message || 'The request could not be completed.';
const dateOnly = (value) => value ? new Date(value).toISOString().slice(0, 10) : '';

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function actionLabel(action = '') {
  return action.split(/[._]/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(' ');
}

function ErrorNotice({ error, onRetry }) {
  if (!error) return null;
  return <div className="admin-notice admin-notice--error" role="alert"><CircleAlert size={18} /><div><strong>{error.code || 'Request failed'}</strong><span>{errorMessage(error)}</span></div>{onRetry && <button className="admin-icon-button" type="button" aria-label="Retry request" onClick={onRetry}><RefreshCw size={16} /></button>}</div>;
}

function LoadingState() {
  return <div className="admin-loading" role="status"><span className="audit-spinner" /> Loading audit events…</div>;
}

function EmptyState({ filtered }) {
  return <div className="audit-empty"><span><FileSearch size={22} /></span><strong>{filtered ? 'No events match these filters' : 'No audit events yet'}</strong><p>{filtered ? 'Try changing or clearing one of the filters.' : 'Administrative activity will appear here when recorded.'}</p></div>;
}

function Pagination({ pagination, onChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  return <div className="admin-pagination"><span>Page {pagination.page} of {pagination.totalPages} · {pagination.total} events</span><div><button type="button" className="admin-button admin-button--quiet" disabled={!pagination.hasPreviousPage} onClick={() => onChange(Math.max(1, pagination.page - 1))}><ChevronLeft size={16} /> Previous</button><button type="button" className="admin-button admin-button--quiet" disabled={!pagination.hasNextPage} onClick={() => onChange(pagination.page + 1)}>Next <ChevronRight size={16} /></button></div></div>;
}

function AuditLogDetails({ logId, onClose }) {
  const detail = useQuery({ queryKey: ['admin', 'audit-log', logId], queryFn: ({ signal }) => getAuditLog(logId, { signal }), enabled: Boolean(logId), retry: false });
  const auditLog = detail.data?.auditLog;
  const metadata = auditLog?.metadata && typeof auditLog.metadata === 'object' ? Object.entries(auditLog.metadata) : [];

  return <div className="admin-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="admin-dialog admin-dialog--wide audit-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="audit-detail-title" onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
      <header className="admin-dialog__header"><div><span className="admin-eyebrow">Audit event</span><h2 id="audit-detail-title">{auditLog ? actionLabel(auditLog.action) : 'Event details'}</h2><p>{auditLog ? formatDateTime(auditLog.createdAt) : 'Inspect the recorded administrative event.'}</p></div><button className="admin-icon-button" type="button" autoFocus aria-label="Close event details" onClick={onClose}><X size={18} /></button></header>
      {detail.isPending ? <div className="admin-dialog__body"><LoadingState /></div> : detail.error ? <div className="admin-dialog__body"><ErrorNotice error={detail.error} onRetry={() => detail.refetch()} /></div> : auditLog && <div className="admin-dialog__body audit-detail-body">
        <dl className="admin-detail-grid">
          <div><dt>Event ID</dt><dd><code>{auditLog.logId}</code></dd></div>
          <div><dt>Actor</dt><dd>{actorName(auditLog.actor)}<small>{auditLog.actor?.userId || 'No account ID'}</small></dd></div>
          <div><dt>Action</dt><dd>{actionLabel(auditLog.action)}<small>{auditLog.action}</small></dd></div>
          <div><dt>Outcome</dt><dd><span className={`audit-outcome audit-outcome--${auditLog.outcome}`}>{auditLog.outcome}</span></dd></div>
          <div><dt>Target type</dt><dd>{auditLog.target?.type || '—'}</dd></div>
          <div><dt>Target</dt><dd>{auditLog.target?.label || auditLog.target?.id || '—'}{auditLog.target?.label && auditLog.target?.id && <small>{auditLog.target.id}</small>}</dd></div>
        </dl>
        <section className="audit-metadata"><h3>Recorded details</h3>{metadata.length ? <dl>{metadata.map(([key, value]) => <div key={key}><dt>{actionLabel(key)}</dt><dd>{value !== null && typeof value === 'object' ? <pre>{JSON.stringify(value, null, 2)}</pre> : value == null ? '—' : String(value)}</dd></div>)}</dl> : <p>No additional safe metadata was recorded for this event.</p>}</section>
      </div>}
    </section>
  </div>;
}

export function AuditLogsPage() {
  const [draft, setDraft] = useState({ actorUserId: '', action: '', entityType: '', entityId: '', outcome: '', from: '', to: '' });
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [selectedLogId, setSelectedLogId] = useState('');
  const optionsQuery = useQuery({ queryKey: ['admin', 'audit-log-options'], queryFn: ({ signal }) => getAuditLogOptions({ signal }), retry: false, staleTime: 60_000 });
  const params = {
    ...filters,
    ...(filters.from ? { from: `${filters.from}T00:00:00.000Z` } : {}),
    ...(filters.to ? { to: `${filters.to}T23:59:59.999Z` } : {}),
    page,
    limit: 20,
  };
  const logsQuery = useQuery({ queryKey: ['admin', 'audit-logs', params], queryFn: ({ signal }) => getAuditLogs(params, { signal }), retry: false, placeholderData: (previousData) => previousData });
  const options = optionsQuery.data?.options;
  const actorInvalid = Boolean(draft.actorUserId && !UUID_PATTERN.test(draft.actorUserId.trim()));
  const datesInvalid = Boolean(draft.from && draft.to && draft.to < draft.from);
  const latest = dateOnly(options?.dateRange?.latest);
  const earliest = dateOnly(options?.dateRange?.earliest);
  const accessDenied = optionsQuery.error?.status === 403 || logsQuery.error?.status === 403;
  const hasFilters = Object.values(filters).some(Boolean);

  function updateDraft(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function applyFilters(event) {
    event.preventDefault();
    if (actorInvalid || datesInvalid) return;
    const next = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()]));
    setFilters(next);
    setPage(1);
  }

  function focusActor(actorUserId) {
    const next = { ...filters, actorUserId };
    setDraft(current => Object.fromEntries(Object.keys(current).map(key => [key, next[key] || ''])));
    setFilters(next);
    setPage(1);
  }

  function clearFilters() {
    setDraft({ actorUserId: '', action: '', entityType: '', entityId: '', outcome: '', from: '', to: '' });
    setFilters({});
    setPage(1);
  }

  if (accessDenied) return <section className="admin-denied" role="alert"><span className="admin-eyebrow">403 · Access denied</span><h1>Audit log access required</h1><p>Your account does not have permission to view administrative audit events.</p></section>;

  return <div className="admin-page audit-page">
    <header className="admin-page-heading audit-heading"><div><div className="admin-eyebrow">DevAtlas / Admin / Governance</div><h1>Audit logs</h1><p>Review a traceable record of administrative changes and decisions.</p></div><div className="audit-heading__badge"><ShieldCheck size={18} /><span>Read only</span></div></header>

    {(optionsQuery.error || logsQuery.error) && <ErrorNotice error={optionsQuery.error || logsQuery.error} onRetry={() => { optionsQuery.refetch(); logsQuery.refetch(); }} />}

    <section className="admin-panel audit-filter-panel">
      <div className="audit-filter-heading"><div><span className="audit-filter-icon"><Search size={17} /></span><div><h2>Find an event</h2><p>Filter by actor, action, target, result, or date.</p></div></div><button className="admin-icon-button" type="button" aria-label="Refresh audit logs" onClick={() => { optionsQuery.refetch(); logsQuery.refetch(); }}><RefreshCw size={16} /></button></div>
      <form className="audit-filters" onSubmit={applyFilters}>
        <label>Actor user ID<input value={draft.actorUserId} onChange={(event) => updateDraft('actorUserId', event.target.value)} placeholder="Search actor UUID" aria-invalid={actorInvalid} /></label>
        <div className="audit-filter-choice"><span>Action</span><Select className="audit-filter-select" label="Action" value={draft.action} onChange={(value) => updateDraft('action', value)} searchable options={[{ value: '', label: 'All actions' }, ...(options?.actions || []).map((action) => ({ value: action, label: actionLabel(action) }))]} /></div>
        <div className="audit-filter-choice"><span>Entity type</span><Select className="audit-filter-select" label="Entity type" value={draft.entityType} onChange={(value) => updateDraft('entityType', value)} searchable options={[{ value: '', label: 'All entities' }, ...(options?.entityTypes || []).map((entityType) => ({ value: entityType, label: actionLabel(entityType) }))]} /></div>
        <label>Entity ID<input value={draft.entityId} onChange={(event) => updateDraft('entityId', event.target.value)} maxLength={200} placeholder="Search target record ID" /></label>
        <div className="audit-filter-choice"><span>Outcome</span><Select className="audit-filter-select" label="Outcome" value={draft.outcome} onChange={(value) => updateDraft('outcome', value)} searchable options={[{ value: '', label: 'All outcomes' }, ...(options?.outcomes || ['success', 'failure']).map((outcome) => ({ value: outcome, label: actionLabel(outcome) }))]} /></div>
        <div className="audit-filter-date"><span>Date range</span><AdminDateRangePicker from={draft.from} to={draft.to} minDate={earliest || '2000-01-01'} maxDate={latest || new Date().toISOString().slice(0, 10)} label="Audit log date range" onChange={(from, to) => setDraft((current) => ({ ...current, from, to }))} /></div>
        <div className="audit-filter-actions"><button type="submit" className="admin-button" disabled={actorInvalid || datesInvalid}><Search size={16} /> Apply filters</button><button type="button" className="admin-button admin-button--quiet" onClick={clearFilters} disabled={!hasFilters && !Object.values(draft).some(Boolean)}>Clear</button></div>
      </form>
      {(actorInvalid || datesInvalid) && <p className="audit-validation" role="alert">{actorInvalid ? 'Enter a valid UUID for the actor.' : 'The end date must be on or after the start date.'}</p>}
    </section>

    <section className="admin-panel audit-results-panel">
      <div className="audit-results-heading"><div><h2>Recorded events</h2><p>{logsQuery.data?.pagination?.total ?? '—'} events · newest first</p></div>{filters.actorUserId && <button type="button" className="admin-text-button" onClick={() => focusActor('')}>Clear actor filter</button>}
        <button type="button" className="admin-icon-button" aria-label="Refresh events" disabled={logsQuery.isFetching} onClick={() => logsQuery.refetch()}><RefreshCw size={16} /></button></div>
      {logsQuery.isPending ? <LoadingState /> : logsQuery.error ? <div className="audit-error-empty"><ErrorNotice error={logsQuery.error} onRetry={() => logsQuery.refetch()} /></div> : <>
        <div className="admin-table-wrap"><table className="admin-table audit-table"><thead><tr><th>Event</th><th>Actor</th><th>Target</th><th>Outcome</th><th>Date and time</th><th><span className="sr-only">Details</span></th></tr></thead><tbody>
          {logsQuery.data?.auditLogs?.length ? logsQuery.data.auditLogs.map((log) => <tr key={log.logId}>
            <td><strong className="event-name">{actionLabel(log.action)}</strong><small className="admin-cell-sub">{log.action}</small></td>
            <td data-label="Actor">{UUID_PATTERN.test(log.actor?.userId || '') ? <button type="button" className="admin-table-link" title="Filter by this actor" onClick={() => focusActor(log.actor.userId)}>{actorName(log.actor)}</button> : actorName(log.actor)}<small className="admin-cell-sub">{log.actor?.userId || '—'}</small></td>
            <td data-label="Target"><span className="admin-tag">{actionLabel(log.target?.type || 'unknown')}</span><small className="admin-cell-sub">{log.target?.label || log.target?.id || '—'}</small></td>
            <td data-label="Outcome"><span className={`audit-outcome audit-outcome--${log.outcome}`}>{actionLabel(log.outcome)}</span></td>
            <td data-label="Recorded">{formatDateTime(log.createdAt)}</td>
            <td><button type="button" className="admin-text-button" onClick={() => setSelectedLogId(log.logId)}>Details</button></td>
          </tr>) : <tr><td colSpan="6"><EmptyState filtered={hasFilters} /></td></tr>}
        </tbody></table></div>
        <Pagination pagination={logsQuery.data?.pagination} onChange={setPage} />
      </>}
    </section>
    {selectedLogId && <AuditLogDetails logId={selectedLogId} onClose={() => setSelectedLogId('')} />}
  </div>;
}
