import { RecordPanel, RecordMark } from './RecordPanel';
import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, LoaderCircle, Plus, RefreshCw, Search, X } from 'lucide-react';
import { Select } from '../../shared/components';
import { ReportsPage } from './ReportsPage';
import { DirectoryControls, DirectoryTable, UserDetails, AccountManagement } from './UserDirectory';
import { AdminVisuals } from './AdminVisuals';
import { getPlatformGrowthReport, getUserAccountReport } from './reportsApi';
import {
  assignRecruiterCompany, assignUserRole, createCareerRole, createCompany, createTechnology,
  decideResourceReview, deleteCareerRole, deleteCompany, deleteTechnology, getCareerRoles, getCompanies,
  getCompany, getResourceReviews, getTechnologies, getUser, getUsers, setUserStatus,
  updateCareerRole, updateCompany, updateTechnology,
} from './adminApi';

const ROLES = ['learner', 'administrator', 'advisor', 'recruiter'];
const TECH_CATEGORIES = ['language', 'database', 'framework', 'platform'];
const messageOf = (error) => error?.message || 'The request could not be completed. Try again.';
const normalizeRoleName = (value) => String(value ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
const isValidRoleName = (name) => name.length >= 2 && name.length <= 150 && /[\p{L}\p{N}]/u.test(name);
const dateOf = (value) => value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
const nameOf = (item) => item?.profile?.fullName || item?.email || (item?.isGuest ? 'Guest account' : 'Unnamed user');

function formatUsageBreakdown(usage) {
  if (!usage || typeof usage !== 'object') return '';
  const labels = [
    ['profiles', 'profiles'],
    ['surveyResponses', 'survey responses'],
    ['mapLines', 'map lines'],
    ['jobs', 'jobs'],
  ];
  const parts = labels.flatMap(([key, label]) => {
    const value = usage[key];
    if (typeof value === 'number' && value > 0) return [`${value} ${label}`];
    if (value === true) return [label];
    return [];
  });
  return parts.length ? `Referenced in: ${parts.join(', ')}.` : '';
}

function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function PageHeading({ eyebrow = 'Metroad / Admin', title, description, action }) {
  return <header className="admin-page-heading"><div><div className="admin-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</header>;
}

function ErrorNotice({ error, onRetry }) {
  if (!error) return null;
  const validationDetails = Array.isArray(error.details) ? error.details.filter((item) => item?.message) : [];
  const usageNote = formatUsageBreakdown(error.details?.usage);
  const retryAfter = error.code === 'RATE_LIMIT_EXCEEDED' ? (error.details?.retryAfterSeconds ?? error.retryAfterSeconds) : null;
  return <div className="admin-notice admin-notice--error" role="alert">
    <CircleAlert size={18} />
    <div>
      <strong>{error.code || 'Request failed'}</strong>
      <span>{messageOf(error)}</span>
      {usageNote && <small className="admin-notice__meta">{usageNote}</small>}
      {retryAfter && <small className="admin-notice__meta">Try again in {retryAfter} seconds.</small>}
      {validationDetails.length > 0 && <ul className="admin-notice__list">{validationDetails.map((detail, index) => <li key={`${detail.path || 'detail'}-${index}`}>{detail.message}</li>)}</ul>}
    </div>
    {onRetry && <button className="admin-icon-button" type="button" aria-label="Retry request" onClick={onRetry}><RefreshCw size={16} /></button>}
  </div>;
}

function SuccessNotice({ children }) {
  if (!children) return null;
  return <div className="admin-notice admin-notice--success" role="status"><CircleCheck size={18} /><span>{children}</span></div>;
}

function LoadingRows({ columns = 4 }) {
  return <div className="admin-loading" role="status"><LoaderCircle size={20} className="admin-spin" /> Loading records…<span className="sr-only">{columns} columns</span></div>;
}

function EmptyState({ title = 'No records found', detail = 'Try adjusting your search or filters.' }) {
  return <div className="admin-empty"><span className="admin-empty__icon"><Search size={20} /></span><strong>{title}</strong><p>{detail}</p></div>;
}

function Dialog({ title, description, onClose, children, wide = false }) {
  useEffect(() => {
    // Confirming an action can remove the focused button from the dialog.
    function closeOnEscape(event) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      onClose?.();
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  function trapDialogKeys(event) {
    if (event.key !== 'Tab') return;
    const controls = [...(event.currentTarget.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])'))];
    if (!controls.length) return;
    if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
  }
  return <div className="admin-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
    <section className={`admin-dialog${wide ? ' admin-dialog--wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title" onKeyDown={trapDialogKeys}>
      <header className="admin-dialog__header"><div><h2 id="admin-dialog-title">{title}</h2>{description && <p>{description}</p>}</div><button className="admin-icon-button" type="button" autoFocus aria-label="Close dialog" onClick={onClose}><X size={18} /></button></header>
      {children}
    </section>
  </div>;
}

function SearchBox({ value, onChange, placeholder = 'Search…' }) {
  return <label className="admin-search"><Search size={17} aria-hidden="true" /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>;
}

function Pagination({ data, page, onChange }) {
  if (!data || data.totalPages <= 1) return null;
  return <div className="admin-pagination"><span>Page {data.page} of {data.totalPages} · {data.total} records</span><div><button type="button" className="admin-button admin-button--quiet" disabled={!data.hasPreviousPage} onClick={() => onChange(Math.max(1, page - 1))}><ChevronLeft size={16} /> Previous</button><button type="button" className="admin-button admin-button--quiet" disabled={!data.hasNextPage} onClick={() => onChange(page + 1)}>Next <ChevronRight size={16} /></button></div></div>;
}

function Table({ headings, children, empty }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{headings.map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{hasRows ? children : <tr><td colSpan={headings.length}>{empty || <EmptyState />}</td></tr>}</tbody></table></div>;
}

function StatusPill({ active, children }) {
  const label = children ?? (active ? 'Active' : 'Inactive');
  return <span className={`admin-pill ${active ? 'admin-pill--success' : 'admin-pill--muted'}`}><i />{label}</span>;
}

function useAdminInvalidation() {
  const client = useQueryClient();
  return (prefix) => client.invalidateQueries({ queryKey: ['admin', prefix] });
}

export function AdminDashboard() {
  const totalUsers = useQuery({ queryKey: ['admin', 'reports', ['user-accounts', '', '']], queryFn: ({ signal }) => getUserAccountReport(undefined, { signal }), retry: false, staleTime: 30_000 });
  const activeAdmins = useQuery({ queryKey: ['admin', 'dashboard', 'active-admins'], queryFn: () => getUsers({ role: 'administrator', isActive: true, page: 1, limit: 1 }) });
  const adminAccounts = useQuery({ queryKey: ['admin', 'dashboard', 'admin-accounts'], queryFn: () => getUsers({ role: 'administrator', page: 1, limit: 1 }) });
  const recruiters = useQuery({ queryKey: ['admin', 'dashboard', 'recruiters'], queryFn: () => getUsers({ role: 'recruiter', page: 1, limit: 1 }) });
  const activeRecruiters = useQuery({ queryKey: ['admin', 'dashboard', 'active-recruiters'], queryFn: () => getUsers({ role: 'recruiter', isActive: true, page: 1, limit: 1 }) });
  const pendingReviews = useQuery({ queryKey: ['admin', 'dashboard', 'pending-reviews'], queryFn: () => getResourceReviews({ page: 1, limit: 1 }) });
  const totalUsersData = totalUsers.data?.report ?? totalUsers.data;
  const userMetrics = totalUsersData?.metrics;
  const userGrowth = userMetrics?.registrationGrowthRatePercent;
  const userGrowthDirection = userMetrics?.growthDirection;
  const userGrowthLabel = userGrowth == null || userGrowthDirection === 'no_baseline'
    ? (userMetrics ? `${userMetrics.newRegisteredUsers ?? 0} new in the last 30 days` : totalUsers.isPending ? 'Loading growth…' : 'Growth data unavailable')
    : `${userGrowthDirection === 'increase' ? '↑ +' : userGrowthDirection === 'decrease' ? '↓ −' : '→ '}${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Math.abs(userGrowth))}% vs previous 30 days`;
  const oldestPendingDate = pendingReviews.data?.submissions?.[0]?.submittedAt;
  const oldestPendingDays = oldestPendingDate && Number.isFinite(Date.parse(oldestPendingDate))
    ? Math.max(0, Math.floor((Date.now() - Date.parse(oldestPendingDate)) / 86_400_000))
    : null;
  const monthly = useQuery({
    queryKey: ['admin', 'reports', ['platform-growth', '6m']],
    queryFn: ({ signal }) => getPlatformGrowthReport({ period: '6m' }, { signal }),
    retry: false, staleTime: 30_000,
  });
  const queryClient = useQueryClient();
  const isFetching = [totalUsers, activeAdmins, adminAccounts, recruiters, activeRecruiters, pendingReviews, monthly].some((query) => query.isFetching);
  const dashboardError = [totalUsers, activeAdmins, adminAccounts, recruiters, activeRecruiters, pendingReviews].find((query) => query.error)?.error;

  return <div className="admin-page admin-dashboard-page">
    <header className="atlas-heading"><div className="atlas-heading__row"><div>
      <div className="admin-breadcrumb"><span>METROAD</span><b>/</b><span>ADMIN</span></div>
      <h1>Admin dashboard</h1>
      </div><div className="atlas-heading__actions"><span className="admin-live-chip" aria-label="System status: nominal"><i aria-hidden="true" />Systems nominal</span><button type="button" className="admin-button admin-button--quiet atlas-refresh-button" onClick={() => queryClient.invalidateQueries({ queryKey: ['admin'] })} disabled={isFetching}><RefreshCw size={15} className={isFetching ? 'admin-spin' : undefined} aria-hidden="true" /><span>{isFetching ? 'Refreshing…' : 'Refresh'}</span></button></div></div>
    </header>
    {dashboardError && <ErrorNotice error={dashboardError} />}
    <AdminVisuals generatedAt={totalUsersData?.generatedAt} users={userMetrics?.totalRegisteredUsers} growth={userGrowthLabel} monthly={monthly}
      admins={{ active: activeAdmins.data?.pagination?.total, count: adminAccounts.data?.pagination?.total }}
      recruiters={{ active: activeRecruiters.data?.pagination?.total, count: recruiters.data?.pagination?.total }}
      reviews={pendingReviews.data?.pagination?.total}
      age={pendingReviews.isPending ? 'Loading…' : pendingReviews.error ? 'Review age unavailable' : oldestPendingDays == null ? 'No pending submissions' : `Oldest pending: ${oldestPendingDays} days`} />
    <ReportsPage embedded />
  </div>;
}

export function AdminUsersPage() {
  const [filters, setFilters] = useState({ search: '', role: '', active: '', guest: '' });
  const { search, role, active, guest } = filters;
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(null);
  const [detailId, setDetailId] = useState('');
  const [done, setDone] = useState('');
  const invalidate = useAdminInvalidation();
  const debouncedSearch = useDebouncedValue(search);
  const params = useMemo(() => ({ search: debouncedSearch.trim() || undefined, role: role || undefined, isActive: active || undefined, isGuest: guest || undefined, page, limit: 20 }), [debouncedSearch, role, active, guest, page]);
  const users = useQuery({ queryKey: ['admin', 'users', params], queryFn: ({ signal }) => getUsers(params, { signal }) });
  // Reuse the directory's first page for the overall count, including guests.
  const countQueries = useQueries({
    queries: ['', ...ROLES].map(id => {
      const scope = id ? { role: id, page: 1, limit: 1 } : { page: 1, limit: 20 };
      return {
        queryKey: ['admin', 'users', scope],
        queryFn: ({ signal }) => getUsers(scope, { signal }),
        select: data => data.pagination?.total,
        staleTime: 30_000,
        retry: false,
      };
    }),
  });
  const counts = Object.fromEntries(['', ...ROLES].map((id, i) => [id, countQueries[i].data]));
  const detail = useQuery({ queryKey: ['admin', 'user', detailId], queryFn: ({ signal }) => getUser(detailId, { signal }), enabled: Boolean(detailId), retry: false });
  const mutation = useMutation({ mutationFn: async (input) => {
    if (input.type === 'role') return assignUserRole(input.user.userId, { role: input.role, reason: input.reason.trim() });
    if (input.type === 'status') return setUserStatus(input.user.userId, { isActive: input.isActive });
    return assignRecruiterCompany(input.user.userId, { companySlug: input.companySlug });
  }, onSuccess: (_data, input) => { setAction(null); setDone('The user record was updated successfully.'); setDetailId(''); invalidate('users'); invalidate('user'); invalidate('companies'); invalidate('company'); if (input.type === 'role' || input.type === 'status') invalidate('identity'); } });
  const rows = users.data?.users || [];
  function changeFilters(next) {
    setFilters(next);
    setPage(1);
    setDone('');
  }
  function manage(user) {
    mutation.reset();
    setDetailId('');
    setDone('');
    setAction({ type: 'choose', user });
  }
  const busy = users.isFetching || search !== debouncedSearch;
  return <div className="admin-page user-directory">
    <DirectoryControls counts={counts} filters={filters} busy={busy} total={busy ? undefined : users.data?.pagination?.total}
      update={(field, value) => changeFilters({ ...filters, [field]: value })}
      reset={() => changeFilters({ search: '', role: '', guest: '', active: '' })}
      refresh={() => invalidate('users')} />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={users.error} onRetry={() => users.refetch()} />
    <section className="directory-results" aria-label="Directory results" aria-busy={busy}>
      {users.isPending ? <LoadingRows /> : rows.length ? <DirectoryTable rows={rows} nameOf={nameOf} dateOf={dateOf}
        onView={user => { setDetailId(user.userId); setDone(''); }} />
        : !users.error && <EmptyState title="No users match these filters" detail="Try another name or reset the filters." />}
      {!users.isPending && <Pagination data={users.data?.pagination} page={page} onChange={setPage} />}
    </section>
    {action && <Dialog title="Manage account" wide onClose={() => !mutation.isPending && setAction(null)}>
      <AccountManagement action={action} name={nameOf(action.user)} pending={mutation.isPending}
        onChange={setAction} onSave={() => mutation.mutate(action)}
        onBack={() => manage(action.user)} onCancel={() => setAction(null)}
        onDetails={() => { setAction(null); setDetailId(action.user.userId); }}
        error={<ErrorNotice error={mutation.error} />} />
    </Dialog>}
    {detailId && <Dialog title="User details" onClose={() => setDetailId('')} wide>
      {detail.error && <ErrorNotice error={detail.error} onRetry={() => detail.refetch()} />}
      {detail.isPending && <LoadingRows />}
      {detail.data?.user && <UserDetails user={detail.data.user} name={nameOf(detail.data.user)} dateOf={dateOf}
        onManage={() => manage({ ...detail.data.user, userId: detailId })} />}
    </Dialog>}
  </div>;
}

function CompanyRecruitersEditor({ slug, fallbackName, onBusyChange, onSaved }) {
  const client = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [pending, setPending] = useState(null);
  const [reason, setReason] = useState('');
  const [removing, setRemoving] = useState(null);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState(null);
  const detail = useQuery({ queryKey: ['admin', 'company', slug], queryFn: ({ signal }) => getCompany(slug, { signal }), retry: false });
  const userParams = useMemo(() => ({ search: debouncedSearch.trim() || undefined, isGuest: 'false', page: 1, limit: 20 }), [debouncedSearch]);
  const candidates = useQuery({
    queryKey: ['admin', 'users', 'recruiter-picker', userParams],
    queryFn: ({ signal }) => getUsers(userParams, { signal }),
    // Keep the inline form mounted if the debounced search starts while typing a reason.
    placeholderData: previous => pending ? previous : undefined,
  });
  const company = detail.data?.company;
  const companyName = company?.name || fallbackName || slug;

  function refresh() {
    client.invalidateQueries({ queryKey: ['admin', 'company'] });
    client.invalidateQueries({ queryKey: ['admin', 'companies'] });
    client.invalidateQueries({ queryKey: ['admin', 'users'] });
  }

  function settleSuccess(text) {
    setMessage(text);
    setActionError(null);
    setPending(null);
    setReason('');
    setRemoving(null);
    refresh();
    onSaved?.(text);
  }

  function handleMutationError(error) {
    refresh();
    if (['USER_NOT_RECRUITER', 'USER_NOT_FOUND', 'COMPANY_NOT_FOUND'].includes(error?.code)) {
      setActionError(error);
      setPending(null);
      setRemoving(null);
    }
  }

  const assign = useMutation({
    mutationFn: (user) => assignRecruiterCompany(user.userId, { companySlug: slug }),
    onSuccess: (data, user) => {
      const name = nameOf(user);
      settleSuccess(data?.changed ? `${name} is now assigned to ${companyName}.` : `No changes — ${name} is already assigned to ${companyName}.`);
    },
    onError: handleMutationError,
  });
  const promote = useMutation({
    mutationFn: async ({ user, reason: value }) => {
      const roleResult = await assignUserRole(user.userId, { role: 'recruiter', reason: value.trim() });
      const assignResult = await assignRecruiterCompany(user.userId, { companySlug: slug });
      return { roleResult, assignResult };
    },
    onSuccess: ({ roleResult, assignResult }, { user }) => {
      const name = nameOf(user);
      const roleChanged = roleResult?.changed === true;
      const assignChanged = assignResult?.changed === true;
      let text;
      if (roleChanged && assignChanged) text = `${name} was promoted to recruiter and assigned to ${companyName}.`;
      else if (roleChanged) text = `${name} was promoted to recruiter. No changes — already assigned to ${companyName}.`;
      else if (assignChanged) text = `${name} is now assigned to ${companyName}. No role change was needed.`;
      else text = `No changes — ${name} is already a recruiter assigned to ${companyName}.`;
      settleSuccess(text);
    },
    onError: handleMutationError,
  });
  const remove = useMutation({
    mutationFn: (user) => assignRecruiterCompany(user.userId, { companySlug: null }),
    onSuccess: (data, user) => {
      const name = nameOf(user);
      settleSuccess(data?.changed ? `${name} was removed from ${companyName}.` : `No changes — ${name} was not assigned to this company.`);
    },
    onError: handleMutationError,
  });
  const busy = assign.isPending || promote.isPending || remove.isPending;

  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);

  function selectCandidate(user) {
    setMessage('');
    setActionError(null);
    setReason('');
    setRemoving(null);
    assign.reset();
    promote.reset();
    remove.reset();
    setPending({ type: user.role === 'recruiter' ? 'assign' : 'promote', user });
  }
  function clearPending() {
    if (busy) return;
    setPending(null);
    setReason('');
    assign.reset();
    promote.reset();
  }
  function startRemoving(recruiter) {
    setMessage('');
    setActionError(null);
    setPending(null);
    setReason('');
    assign.reset();
    promote.reset();
    remove.reset();
    setRemoving(recruiter);
  }
  function clearRemoving() {
    if (busy) return;
    setRemoving(null);
    remove.reset();
  }

  const assigned = company?.recruiters || [];
  const assignedIds = new Set(assigned.map((recruiter) => recruiter.userId));
  const candidateRows = candidates.data?.users || [];

  return <section className="admin-company-recruiters" aria-label="Company recruiters">
    <div>
      <h3 className="admin-subheading">Company recruiters</h3>
      <p className="admin-muted">Manage who represents {companyName}. A recruiter can belong to only one company, and reassigning replaces any existing assignment.</p>
    </div>
    <SuccessNotice>{message}</SuccessNotice>
    <ErrorNotice error={actionError} />
    {detail.error && <ErrorNotice error={detail.error} onRetry={() => detail.refetch()} />}
    {detail.isPending ? <p className="admin-muted" role="status">Loading assigned recruiters…</p> : assigned.length ? <div className="admin-recruiter-list">
      {assigned.map((recruiter) => <div className="admin-recruiter-card" key={recruiter.userId}>
        <div className="admin-recruiter-row">
          <div className="admin-recruiter-row__identity">
            <strong>{nameOf(recruiter)}</strong>
            <small className="admin-cell-sub">{recruiter.email || 'No email address'}</small>
          </div>
          <StatusPill active={recruiter.isActive} />
          {removing?.userId === recruiter.userId ? <div className="admin-confirm-inline" role="group" aria-label={`Confirm removing ${nameOf(recruiter)}`}>
            <span>Remove from {companyName}?</span>
            <button type="button" className="admin-button admin-button--danger" disabled={busy} onClick={() => remove.mutate(recruiter)}>{remove.isPending ? 'Removing…' : 'Confirm remove'}</button>
            <button type="button" className="admin-button admin-button--quiet" disabled={busy} onClick={clearRemoving}>Cancel</button>
          </div> : <button type="button" className="admin-text-button admin-text-button--danger" disabled={busy} onClick={() => startRemoving(recruiter)}>Remove</button>}
        </div>
        {removing?.userId === recruiter.userId && remove.error && <div className="admin-confirm-panel"><ErrorNotice error={remove.error} /></div>}
      </div>)}
    </div> : <p className="admin-muted">No recruiters are assigned to this company yet.</p>}
    <div className="admin-recruiter-picker">
      <h3 className="admin-subheading">Assign a recruiter</h3>
      <p className="admin-muted">Search registered users by name or email. Existing recruiters are assigned directly; other registered users are promoted to recruiter first with an audited reason.</p>
      <SearchBox value={search} onChange={(value) => { setSearch(value); setMessage(''); }} placeholder="Search registered users" />
      {candidates.error && <ErrorNotice error={candidates.error} onRetry={() => candidates.refetch()} />}
      {candidates.isPending ? <p className="admin-muted" role="status">Searching users…</p> : candidateRows.length ? <div className="admin-recruiter-list">
        {candidateRows.map((user) => {
          const alreadyAssigned = assignedIds.has(user.userId);
          const active = pending?.user.userId === user.userId;
          return <div className="admin-recruiter-card" key={user.userId}>
            <div className="admin-recruiter-row">
              <div className="admin-recruiter-row__identity">
                <strong>{nameOf(user)}</strong>
                <small className="admin-cell-sub">{user.email || 'No email address'} · {user.role}</small>
              </div>
              {!user.isActive && <StatusPill active={false}>Inactive</StatusPill>}
              {alreadyAssigned ? <span className="admin-tag">Assigned</span> : user.isGuest ? <span className="admin-tag admin-tag--muted">Guest — registration required</span> : <button type="button" className="admin-text-button" disabled={busy || active} onClick={() => selectCandidate(user)}>{user.role === 'recruiter' ? 'Assign' : 'Promote & assign'}</button>}
            </div>
            {active && pending.type === 'assign' && <div className="admin-confirm-panel">
              <p>Assign <strong>{nameOf(pending.user)}</strong> to <strong>{companyName}</strong>?</p>
              <p className="admin-muted">If this recruiter is already assigned to another company, confirming will replace that assignment.</p>
              <ErrorNotice error={assign.error} />
              <div className="admin-form__actions">
                <button type="button" className="admin-button admin-button--quiet" disabled={busy} onClick={clearPending}>Cancel</button>
                <button type="button" className="admin-button" disabled={busy} onClick={() => assign.mutate(pending.user)}>{assign.isPending ? 'Assigning…' : 'Confirm assign'}</button>
              </div>
            </div>}
            {active && pending.type === 'promote' && <div className="admin-confirm-panel">
              <p>Promote <strong>{nameOf(pending.user)}</strong> from <strong>{pending.user.role}</strong> to <strong>recruiter</strong>, then assign to <strong>{companyName}</strong>?</p>
              <p className="admin-muted">Role changes are audited. Provide a reason of 10–500 characters. Assigning will replace any existing company assignment.</p>
              <form className="admin-form admin-form--inline" onSubmit={(event) => { event.preventDefault(); if (reason.trim().length >= 10 && reason.trim().length <= 500) promote.mutate({ user: pending.user, reason }); }}>
                <label>Reason<textarea required minLength={10} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
                <ErrorNotice error={promote.error} />
                <div className="admin-form__actions">
                  <button type="button" className="admin-button admin-button--quiet" disabled={busy} onClick={clearPending}>Cancel</button>
                  <button type="submit" className="admin-button" disabled={busy || reason.trim().length < 10 || reason.trim().length > 500}>{promote.isPending ? 'Promoting…' : 'Promote & assign'}</button>
                </div>
              </form>
            </div>}
          </div>;
        })}
      </div> : <p className="admin-muted">No registered users match this search.</p>}
    </div>
  </section>;
}

export function AdminCompaniesPage() {
  const [search, setSearch] = useState(''); const [industry, setIndustry] = useState(''); const [verified, setVerified] = useState(''); const [page, setPage] = useState(1); const [dialog, setDialog] = useState(null); const [done, setDone] = useState(''); const [recruiterBusy, setRecruiterBusy] = useState(false);
  const client = useQueryClient();
  const invalidate = useAdminInvalidation();
  const debouncedSearch = useDebouncedValue(search);
  const sector = useDebouncedValue(industry);
  const params = useMemo(() => ({ search: debouncedSearch.trim() || undefined, industry: sector.trim() || undefined, isVerified: verified || undefined, page, limit: 20 }), [debouncedSearch, sector, verified, page]);
  const companies = useQuery({ queryKey: ['admin', 'companies', params], queryFn: ({ signal }) => getCompanies(params, { signal }) });
  const company = useQuery({ queryKey: ['admin', 'company', dialog?.slug], queryFn: ({ signal }) => getCompany(dialog.slug, { signal }), enabled: dialog?.type === 'detail', retry: false });
  const mutation = useMutation({
    mutationFn: ({ type, slug, body }) => type === 'create' ? createCompany(body) : type === 'edit' ? updateCompany(slug, body) : deleteCompany(slug),
    onSuccess: (data, variables) => {
      setDialog(null);
      if (variables.type === 'delete') {
        const deletedSlug = data?.company?.slug || variables.slug;
        client.setQueriesData({ queryKey: ['admin', 'companies'] }, (current) => {
          if (!current?.companies) return current;
          return { ...current, companies: current.companies.filter((item) => item.slug !== deletedSlug) };
        });
        client.removeQueries({ queryKey: ['admin', 'company', deletedSlug] });
        const count = data?.company?.recruiterCount ?? 0;
        const companyName = data?.company?.name || variables.item?.name || 'Company';
        setDone(count > 0
          ? `${companyName} was deleted and ${count} recruiter${count === 1 ? ' was' : 's were'} unassigned.`
          : `${companyName} was deleted.`);
        invalidate('companies');
        invalidate('company');
        invalidate('users');
        invalidate('user');
        client.invalidateQueries({ queryKey: ['jobs'] });
        client.invalidateQueries({ queryKey: ['job-detail'] });
        client.invalidateQueries({ queryKey: ['job-recommendations'] });
        client.invalidateQueries({ queryKey: ['saved-jobs'] });
        return;
      }
      setDone('Company saved successfully.');
      invalidate('companies');
      invalidate('company');
    },
    onError: (error) => {
      if (error?.code === 'COMPANY_NOT_FOUND') {
        invalidate('companies');
        invalidate('company');
        invalidate('users');
        invalidate('user');
      }
    },
  });
  const rows = companies.data?.companies || [];
  return <div className="admin-page record-page"><PageHeading title="Companies" description="Create, update, and delete company records and manage assigned recruiters." action={<button className="admin-button" type="button" onClick={() => { setDone(''); mutation.reset(); setDialog({ type: 'create', name: '', websiteUrl: '', logoUrl: '', industry: '', isVerified: true }); }}><Plus size={17} /> Create company</button>} />
    <SuccessNotice>{!dialog && done}</SuccessNotice><ErrorNotice error={companies.error} onRetry={() => companies.refetch()} />
    <RecordPanel title="Company directory" count={companies.data?.pagination?.total} busy={companies.isFetching} filtered={Boolean(search || industry || verified)} onReset={() => { setSearch(''); setIndustry(''); setVerified(''); setPage(1); }}>
      <div className="admin-toolbar"><SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search company name or slug" /><input className="admin-filter-input" value={industry} onChange={(event) => { setIndustry(event.target.value); setPage(1); }} placeholder="Exact industry" aria-label="Filter by industry" /><Select className="admin-toolbar__select" label="Verification" value={verified} onChange={(value) => { setVerified(value); setPage(1); }} options={[{ value: '', label: 'Any verification' }, { value: 'true', label: 'Verified' }, { value: 'false', label: 'Unverified' }]} /><button className="admin-icon-button" type="button" aria-label="Refresh companies" onClick={() => companies.refetch()}><RefreshCw size={16} /></button></div>
      {companies.isPending ? <LoadingRows /> : <Table headings={['Company', 'Industry', 'Recruiters', 'Verification', 'Updated', 'Actions']} empty={<EmptyState title="No companies match this search" />}>
        {rows.map((item) => <tr key={item.companyId}><td data-label="Company"><div className="record-name"><RecordMark kind="companyId" item={item} /><div><button className="admin-table-link" type="button" onClick={() => { setDone(''); mutation.reset(); setDialog({ type: 'detail', slug: item.slug }); }}>{item.name}</button><small className="admin-cell-sub">{item.slug}</small></div></div></td><td data-label="Industry">{item.industry || '—'}</td><td data-label="Recruiters">{item.recruiterCount}</td><td data-label="Verification"><StatusPill active={item.isVerified}>{item.isVerified ? 'Verified' : 'Unverified'}</StatusPill></td><td data-label="Updated">{dateOf(item.updatedAt)}</td><td data-label="Actions"><div className="admin-row-actions"><button className="admin-text-button" type="button" onClick={() => { setDone(''); mutation.reset(); setDialog({ type: 'edit', slug: item.slug, name: item.name, websiteUrl: item.websiteUrl || '', logoUrl: item.logoUrl || '', industry: item.industry || '', isVerified: item.isVerified }); }}>Edit</button><button className="admin-text-button admin-text-button--danger" type="button" onClick={() => { setDone(''); mutation.reset(); setDialog({ type: 'delete', slug: item.slug, item }); }}>Delete</button></div></td></tr>)}
      </Table>}{!companies.isPending && <Pagination data={companies.data?.pagination} page={page} onChange={setPage} />}</RecordPanel>
    {['create', 'edit'].includes(dialog?.type) && <Dialog title={dialog.type === 'create' ? 'Create company' : 'Update company'} description={dialog.type === 'create' ? 'The backend generates the company slug.' : 'Changing a name does not change the existing slug. You can also manage this company’s recruiters below.'} onClose={() => !mutation.isPending && !recruiterBusy && setDialog(null)} wide={dialog.type === 'edit'}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); const body = { name: dialog.name.trim(), websiteUrl: dialog.websiteUrl.trim() || null, logoUrl: dialog.logoUrl.trim() || null, industry: dialog.industry.trim() || null, isVerified: dialog.isVerified }; mutation.mutate({ ...dialog, body }); }}><label>Name<input required minLength={2} maxLength={150} value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} /></label><label>Website URL<input type="url" pattern="https://.+" maxLength={2048} value={dialog.websiteUrl} onChange={(event) => setDialog({ ...dialog, websiteUrl: event.target.value })} placeholder="https://example.com" /></label><label>Logo URL<input type="url" pattern="https://.+" maxLength={2048} value={dialog.logoUrl} onChange={(event) => setDialog({ ...dialog, logoUrl: event.target.value })} placeholder="https://example.com/logo.png" /></label><label>Industry<input minLength={2} maxLength={100} value={dialog.industry} onChange={(event) => setDialog({ ...dialog, industry: event.target.value })} /></label><label className="admin-check"><input type="checkbox" checked={dialog.isVerified} onChange={(event) => setDialog({ ...dialog, isVerified: event.target.checked })} /> Verified company</label><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)} disabled={mutation.isPending || recruiterBusy}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending || dialog.name.trim().length < 2}>{mutation.isPending ? 'Saving…' : dialog.type === 'create' ? 'Create company' : 'Save changes'}</button></div></form>{dialog.type === 'edit' && <CompanyRecruitersEditor slug={dialog.slug} fallbackName={dialog.name} onBusyChange={setRecruiterBusy} onSaved={setDone} />}</Dialog>}
    {dialog?.type === 'detail' && <Dialog title={company.data?.company?.name || 'Company details'} description={company.isPending ? 'Loading company and recruiter details…' : company.data?.company?.slug} onClose={() => setDialog(null)} wide><div className="admin-dialog__body">{company.error && <ErrorNotice error={company.error} onRetry={() => company.refetch()} />}{company.data?.company && <><dl className="admin-detail-grid">{Object.entries({ Slug: company.data.company.slug, Industry: company.data.company.industry || '—', Website: company.data.company.websiteUrl || '—', Recruiters: company.data.company.recruiterCount, Verified: company.data.company.isVerified ? 'Yes' : 'No', Created: dateOf(company.data.company.createdAt) }).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><h3 className="admin-subheading">Assigned recruiters</h3>{company.data.company.recruiters?.length ? company.data.company.recruiters.map((recruiter) => <div className="admin-related-row" key={recruiter.userId}><strong>{recruiter.profile?.fullName || recruiter.email || recruiter.userId}</strong><StatusPill active={recruiter.isActive} /></div>) : <p className="admin-muted">No recruiters assigned.</p>}<div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Close</button><button className="admin-button admin-button--danger" type="button" onClick={() => { mutation.reset(); setDialog({ type: 'delete', slug: company.data.company.slug, item: company.data.company }); }}>Delete company</button></div></>}{company.isPending && <LoadingRows />}</div></Dialog>}
    {dialog?.type === 'delete' && <Dialog title={`Delete ${dialog.item.name}?`} description="This removes the company record permanently. Any linked jobs will remain with their company cleared." onClose={() => !mutation.isPending && setDialog(null)}><div className="admin-dialog__body">{(dialog.item.recruiterCount ?? 0) > 0 && <div className="admin-notice admin-notice--warning" role="status"><CircleAlert size={18} /><div><strong>Assigned recruiters will be unassigned</strong><span>Deleting {dialog.item.name} will unassign {dialog.item.recruiterCount} {dialog.item.recruiterCount === 1 ? 'recruiter' : 'recruiters'} from this company without removing their recruiter role.</span></div></div>}<ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" disabled={mutation.isPending} onClick={() => setDialog(null)}>Cancel</button><button className="admin-button admin-button--danger" type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ type: 'delete', slug: dialog.slug, item: dialog.item })}>{mutation.isPending ? 'Deleting…' : 'Confirm delete'}</button></div></div></Dialog>}
  </div>;
}

export function AdminTechnologiesPage() {
  const [search, setSearch] = useState(''); const [dialog, setDialog] = useState(null); const [done, setDone] = useState(''); const [checkedMatches, setCheckedMatches] = useState(false); const [matchSearch, setMatchSearch] = useState('');
  const invalidate = useAdminInvalidation();
  const debouncedSearch = useDebouncedValue(search);
  const params = useMemo(() => ({ search: debouncedSearch.trim() || undefined, limit: 50 }), [debouncedSearch]);
  const technologies = useQuery({ queryKey: ['admin', 'technologies', params], queryFn: ({ signal }) => getTechnologies(params, { signal }) });
  const matches = useQuery({ queryKey: ['admin', 'technologies', 'matches', matchSearch], queryFn: ({ signal }) => getTechnologies({ search: matchSearch, limit: 50 }, { signal }), enabled: Boolean(matchSearch), retry: false });
  const mutation = useMutation({ mutationFn: ({ type, id, body }) => type === 'create' ? createTechnology(body) : type === 'edit' ? updateTechnology(id, body) : deleteTechnology(id), onSuccess: (_data, variables) => { setDialog(null); setDone(variables.type === 'delete' ? 'Technology deleted.' : 'Technology saved successfully.'); invalidate('technologies'); } });
  const [category, setCategory] = useState('');
  const matchesByName = technologies.data?.technologies || [];
  const rows = category ? matchesByName.filter(item => item.category === category) : matchesByName;
  return <div className="admin-page record-page"><PageHeading title="Technology catalog" description="Browse the first 50 matches and narrow them by category." action={<button className="admin-button" type="button" onClick={() => { setDone(''); setCheckedMatches(false); setMatchSearch(''); setDialog({ type: 'create', name: '', category: 'framework' }); }}><Plus size={17} /> Add technology</button>} />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={technologies.error} onRetry={() => technologies.refetch()} />
    <RecordPanel title="Technologies" count={rows.length} busy={technologies.isFetching} filtered={Boolean(search || category)} onReset={() => { setSearch(''); setCategory(''); }}>
      <div className="record-tabs" role="group" aria-label="Category within search results">{['', ...TECH_CATEGORIES].map((key) => <button type="button" key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>{key || 'All'} <b>{key ? matchesByName.filter(item => item.category === key).length : matchesByName.length}</b></button>)}</div>
      <div className="admin-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search technologies" /><button className="admin-icon-button" type="button" aria-label="Refresh technologies" onClick={() => technologies.refetch()}><RefreshCw size={16} /></button></div>
      {technologies.isPending ? <LoadingRows /> : <Table headings={['Technology', 'Category', 'Slug', 'Actions']} empty={<EmptyState title="No technologies found" />}>
        {rows.map((item) => <tr key={item.techId}><td data-label="Technology"><div className="record-name"><RecordMark kind="techId" item={item} /><div><strong>{item.name}</strong></div></div></td><td data-label="Category"><span className="admin-tag">{item.category}</span></td><td data-label="Slug"><code>{item.slug}</code></td><td data-label="Actions"><div className="admin-row-actions"><button className="admin-text-button" type="button" onClick={() => { setDone(''); setDialog({ type: 'edit', id: item.techId, name: item.name, category: item.category }); }}>Edit</button><button className="admin-text-button admin-text-button--danger" type="button" onClick={() => { setDone(''); setDialog({ type: 'delete', item }); }}>Delete</button></div></td></tr>)}
      </Table>}</RecordPanel>
    {dialog?.type === 'create' && <Dialog title="Add technology" description="Search for similar entries first, then confirm creation explicitly." onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); if (!checkedMatches || !matchSearch) return; mutation.mutate({ type: 'create', body: { name: dialog.name.trim(), category: dialog.category, confirmed: true } }); }}><label>Name<input required minLength={2} maxLength={100} value={dialog.name} onChange={(event) => { setDialog({ ...dialog, name: event.target.value }); setCheckedMatches(false); setMatchSearch(''); }} /></label><Select className="admin-form__select" label="Category" value={dialog.category} onChange={(value) => setDialog({ ...dialog, category: value })} options={TECH_CATEGORIES.map((category) => ({ value: category, label: category }))} /><button className="admin-button admin-button--quiet" type="button" disabled={dialog.name.trim().length < 1} onClick={() => { setMatchSearch(dialog.name.trim()); setCheckedMatches(false); }}>Search possible matches</button>{matchSearch && <div className="admin-match-list"><strong>Possible existing entries</strong>{matches.isPending ? <p>Searching…</p> : matches.error ? <ErrorNotice error={matches.error} onRetry={() => matches.refetch()} /> : matches.data?.technologies?.length ? matches.data.technologies.map((item) => <span key={item.techId}>{item.name} <small>({item.category})</small></span>) : <p>No similar entries returned.</p>}</div>}{matchSearch && !matches.isPending && !matches.error && <label className="admin-check"><input type="checkbox" checked={checkedMatches} onChange={(event) => setCheckedMatches(event.target.checked)} /> I reviewed the possible matches and confirm this is a distinct technology.</label>}<ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending || !checkedMatches || !matchSearch}>{mutation.isPending ? 'Creating…' : 'Confirm and create'}</button></div></form></Dialog>}
    {dialog?.type === 'edit' && <Dialog title={`Edit ${dialog.name}`} description="Changing a name regenerates its slug. Referenced technology identity may be locked by the API." onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ type: 'edit', id: dialog.id, body: { name: dialog.name.trim(), category: dialog.category } }); }}><label>Name<input required minLength={2} maxLength={100} value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} /></label><Select className="admin-form__select" label="Category" value={dialog.category} onChange={(value) => setDialog({ ...dialog, category: value })} options={TECH_CATEGORIES.map((category) => ({ value: category, label: category }))} /><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save changes'}</button></div></form></Dialog>}
    {dialog?.type === 'delete' && <Dialog title={`Delete ${dialog.item.name}?`} description="Only unreferenced technologies can be deleted. Related records will not be removed." onClose={() => !mutation.isPending && setDialog(null)}><div className="admin-dialog__body"><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button admin-button--danger" type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ type: 'delete', id: dialog.item.techId })}>{mutation.isPending ? 'Deleting…' : 'Confirm delete'}</button></div></div></Dialog>}
  </div>;
}

export function AdminCareerRolesPage() {
  const [search, setSearch] = useState(''); const [page, setPage] = useState(1); const [dialog, setDialog] = useState(null); const [done, setDone] = useState(''); const [matchSearch, setMatchSearch] = useState(''); const [confirmed, setConfirmed] = useState(false);
  const client = useQueryClient();
  const invalidate = useAdminInvalidation();
  const debouncedSearch = useDebouncedValue(search);
  const params = useMemo(() => ({ search: debouncedSearch.trim() || undefined, page, limit: 20 }), [debouncedSearch, page]);
  const roles = useQuery({ queryKey: ['admin', 'career-roles', params], queryFn: ({ signal }) => getCareerRoles(params, { signal }) });
  const matches = useQuery({ queryKey: ['admin', 'career-roles', 'matches', matchSearch], queryFn: ({ signal }) => getCareerRoles({ search: matchSearch, page: 1, limit: 50 }, { signal }), enabled: Boolean(matchSearch), retry: false });
  const mutation = useMutation({
    mutationFn: ({ type, id, body }) => type === 'create' ? createCareerRole(body) : type === 'edit' ? updateCareerRole(id, body) : deleteCareerRole(id),
    onSuccess: (data, input) => {
      setDialog(null);
      if (input.type === 'edit') {
        if (data?.careerRole) {
          client.setQueriesData({ queryKey: ['admin', 'career-roles'] }, (current) => {
            if (!current?.careerRoles) return current;
            return {
              ...current,
              careerRoles: current.careerRoles.map((role) => role.roleId === data.careerRole.roleId ? data.careerRole : role),
            };
          });
        }
        setDone(data?.changed === false ? 'No changes — the career role name is unchanged.' : `Career role updated to "${data?.careerRole?.name || input.body.name}".`);
      } else {
        setDone(input.type === 'create' ? 'Career role created.' : 'Career role deleted.');
      }
      invalidate('career-roles');
      client.invalidateQueries({ queryKey: ['profile-options'] });
    },
    onError: (error) => {
      if (error?.code === 'CAREER_ROLE_NOT_FOUND') {
        invalidate('career-roles');
        client.invalidateQueries({ queryKey: ['profile-options'] });
      }
    },
  });
  const rows = roles.data?.careerRoles || [];
  const editedName = dialog?.type === 'edit' ? normalizeRoleName(dialog.name) : '';
  const editNameValid = isValidRoleName(editedName);
  return <div className="admin-page record-page"><PageHeading title="Career roles" description="Search, add, rename, or remove roles in the career role catalog." action={<button className="admin-button" type="button" onClick={() => { setDone(''); mutation.reset(); setMatchSearch(''); setConfirmed(false); setDialog({ type: 'create', name: '' }); }}><Plus size={17} /> Add career role</button>} />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={roles.error} onRetry={() => roles.refetch()} />
    <RecordPanel title="Role directory" count={roles.data?.pagination?.total} busy={roles.isFetching} filtered={Boolean(search)} onReset={() => { setSearch(''); setPage(1); }}>
      <div className="admin-toolbar"><SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search career roles" /><button className="admin-icon-button" type="button" aria-label="Refresh career roles" onClick={() => roles.refetch()}><RefreshCw size={16} /></button></div>
      {roles.isPending ? <LoadingRows /> : <Table headings={['Role', 'Slug', 'Actions']} empty={<EmptyState title="No career roles found" />}>
        {rows.map((item) => <tr key={item.roleId}><td data-label="Role"><div className="record-name"><RecordMark kind="roleId" item={item} /><div><strong>{item.name}</strong></div></div></td><td data-label="Slug"><code>{item.slug}</code></td><td data-label="Actions"><div className="admin-row-actions"><button className="admin-text-button" type="button" onClick={() => { setDone(''); mutation.reset(); setDialog({ type: 'edit', item, id: item.roleId, name: item.name }); }}>Edit</button><button className="admin-text-button admin-text-button--danger" type="button" onClick={() => { setDone(''); mutation.reset(); setDialog({ type: 'delete', item }); }}>Delete</button></div></td></tr>)}
      </Table>}{!roles.isPending && <Pagination data={roles.data?.pagination} page={page} onChange={setPage} />}</RecordPanel>
    {dialog?.type === 'create' && <Dialog title="Add career role" description="Search for possible duplicates before confirming the new role." onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); if (confirmed && matchSearch) mutation.mutate({ type: 'create', body: { name: dialog.name.trim(), confirmed: true } }); }}><label>Name<input required minLength={2} maxLength={150} value={dialog.name} onChange={(event) => { setDialog({ ...dialog, name: event.target.value }); setConfirmed(false); setMatchSearch(''); }} /></label><button className="admin-button admin-button--quiet" type="button" disabled={!dialog.name.trim()} onClick={() => { setMatchSearch(dialog.name.trim()); setConfirmed(false); }}>Search possible matches</button>{matchSearch && <div className="admin-match-list"><strong>Possible existing roles</strong>{matches.isPending ? <p>Searching…</p> : matches.error ? <ErrorNotice error={matches.error} onRetry={() => matches.refetch()} /> : matches.data?.careerRoles?.length ? matches.data.careerRoles.map((item) => <span key={item.roleId}>{item.name}</span>) : <p>No similar roles returned.</p>}</div>}{matchSearch && !matches.isPending && !matches.error && <label className="admin-check"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I reviewed these results and confirm this is a distinct role.</label>}<ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending || !confirmed || !matchSearch}>{mutation.isPending ? 'Creating…' : 'Confirm and create'}</button></div></form></Dialog>}
    {dialog?.type === 'edit' && <Dialog title={`Edit ${dialog.item.name}`} description="Renaming updates the canonical name and regenerates its slug. Referenced roles cannot be renamed." onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); if (editNameValid) mutation.mutate({ type: 'edit', id: dialog.id, body: { name: editedName } }); }}><label>Name<input required minLength={2} maxLength={150} value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} /></label>{dialog.name.trim().length >= 2 && !/[\p{L}\p{N}]/u.test(editedName) && <small className="admin-muted">Name must contain at least one letter or number.</small>}<ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" disabled={mutation.isPending} onClick={() => setDialog(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending || !editNameValid}>{mutation.isPending ? 'Saving…' : 'Save changes'}</button></div></form></Dialog>}
    {dialog?.type === 'delete' && <Dialog title={`Delete ${dialog.item.name}?`} description="The role can only be deleted if it is not referenced by profiles, survey responses, map lines, or jobs." onClose={() => !mutation.isPending && setDialog(null)}><div className="admin-dialog__body"><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" disabled={mutation.isPending} onClick={() => setDialog(null)}>Cancel</button><button className="admin-button admin-button--danger" type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ type: 'delete', id: dialog.item.roleId })}>{mutation.isPending ? 'Deleting…' : 'Confirm delete'}</button></div></div></Dialog>}
  </div>;
}

export function AdminResourceReviewsPage() {
  const [stationId, setStationId] = useState(''); const [page, setPage] = useState(1); const [dialog, setDialog] = useState(null); const [done, setDone] = useState(''); const invalidate = useAdminInvalidation();
  const station = useDebouncedValue(stationId);
  const params = useMemo(() => ({ stationId: station.trim() || undefined, page, limit: 20 }), [station, page]);
  const queue = useQuery({ queryKey: ['admin', 'resource-reviews', params], queryFn: ({ signal }) => getResourceReviews(params, { signal }) });
  const mutation = useMutation({ mutationFn: ({ item, decision, reason }) => decideResourceReview(item.resourceId, decision === 'rejected' ? { decision, reason: reason.trim() } : { decision }), onSuccess: (_data, input) => { setDialog(null); setDone(`Resource ${input.decision}.`); if (rows.length === 1 && page > 1) setPage(page - 1);
    invalidate('resource-reviews');
  }, onError: (error) => {
    if (error.code === 'RESOURCE_ALREADY_REVIEWED') {
      setDialog(null);
      setDone('This resource was already reviewed. The queue has been refreshed.');
      invalidate('resource-reviews');
    }
  } });
  const rows = queue.data?.submissions || [];
  return <div className="admin-page record-page"><PageHeading title="Resource reviews" description="Check each resource before publishing it to the learning map." />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={queue.error} onRetry={() => queue.refetch()} />
    <RecordPanel title="Pending submissions" count={queue.data?.pagination?.total} busy={queue.isFetching} filtered={Boolean(stationId)} onReset={() => { setStationId(''); setPage(1); }}>
      <div className="admin-toolbar"><SearchBox value={stationId} onChange={(value) => { setStationId(value); setPage(1); }} placeholder="Filter by station ID" /><button className="admin-icon-button" type="button" aria-label="Refresh review queue" onClick={() => queue.refetch()}><RefreshCw size={16} /></button></div>
      {queue.isPending ? <LoadingRows /> : <Table headings={['Resource', 'Station', 'Type', 'Submitted by', 'Submitted', 'Actions']} empty={<EmptyState title="No pending submissions" detail="The review queue is clear for these filters." />}>
        {rows.map((item) => <tr key={item.resourceId}><td data-label="Resource"><div className="record-name"><RecordMark kind="resourceId" item={item} /><div><a href={item.url} target="_blank" rel="noreferrer" className="admin-resource-link">{item.title}<ArrowUpRight size={14} /></a><small className="admin-cell-sub">{item.url}</small></div></div></td><td data-label="Station">{item.station?.title || item.station?.stationId || '—'}<small className="admin-cell-sub">{item.station?.stationId || ''}</small></td><td data-label="Type"><span className="admin-tag">{item.resourceType}</span></td><td data-label="Submitted by">{item.submittedBy?.displayName || '—'}</td><td data-label="Submitted">{dateOf(item.submittedAt)}</td><td data-label="Actions"><div className="admin-row-actions"><button className="admin-text-button" type="button" onClick={() => setDialog({ type: 'decision', item, decision: 'approved', reason: '' })}>Approve</button><button className="admin-text-button admin-text-button--danger" type="button" onClick={() => setDialog({ type: 'decision', item, decision: 'rejected', reason: '' })}>Reject</button></div></td></tr>)}
      </Table>}{!queue.isPending && <Pagination data={queue.data?.pagination} page={page} onChange={setPage} />}</RecordPanel>
    {dialog?.type === 'decision' && <Dialog title={dialog.decision === 'approved' ? 'Approve this resource?' : 'Reject this resource?'} description={`${dialog.item.title} · ${dialog.item.station?.title || dialog.item.station?.stationId || 'Learning map'}`} onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); mutation.mutate(dialog); }}>{dialog.decision === 'rejected' && <label>Reason<textarea required minLength={10} maxLength={500} value={dialog.reason} onChange={(event) => setDialog({ ...dialog, reason: event.target.value })} /></label>}<ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className={`admin-button${dialog.decision === 'rejected' ? ' admin-button--danger' : ''}`} type="submit" disabled={mutation.isPending || (dialog.decision === 'rejected' && dialog.reason.trim().length < 10)}>{mutation.isPending ? 'Saving decision…' : `Confirm ${dialog.decision === 'approved' ? 'approval' : 'rejection'}`}</button></div></form></Dialog>}
  </div>;
}
