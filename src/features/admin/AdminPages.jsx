import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, Building2, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, ClipboardCheck, Layers3, LoaderCircle, Plus, RefreshCw, Search, ShieldCheck, UsersRound, X } from 'lucide-react';
import { Select } from '../../shared/components';
import {
  assignRecruiterCompany, assignUserRole, createCareerRole, createCompany, createTechnology,
  decideResourceReview, deleteCareerRole, deleteTechnology, getCareerRoles, getCompanies,
  getAuditLogs, getCompany, getResourceReviews, getTechnologies, getUser, getUsers, setUserStatus,
  updateCompany, updateTechnology,
} from './adminApi';

const ROLES = ['learner', 'administrator', 'advisor', 'recruiter'];
const TECH_CATEGORIES = ['language', 'database', 'framework', 'platform'];
const messageOf = (error) => error?.message || 'The request could not be completed. Try again.';
const dateOf = (value) => value ? new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
const dateTimeOf = (value) => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const auditActionOf = (value = '') => value.split(/[._]/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(' ');
const nameOf = (item) => item?.profile?.fullName || item?.email || (item?.isGuest ? 'Guest account' : 'Unnamed user');

function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function PageHeading({ eyebrow = 'DevAtlas / Admin', title, description, action }) {
  return <header className="admin-page-heading"><div><div className="admin-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</header>;
}

function ErrorNotice({ error, onRetry }) {
  if (!error) return null;
  return <div className="admin-notice admin-notice--error" role="alert"><CircleAlert size={18} /><div><strong>{error.code || 'Request failed'}</strong><span>{messageOf(error)}</span></div>{onRetry && <button className="admin-icon-button" type="button" aria-label="Retry request" onClick={onRetry}><RefreshCw size={16} /></button>}</div>;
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
  function trapDialogKeys(event) {
    if (event.key === 'Escape') { event.preventDefault(); onClose?.(); return; }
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
  const roleQueries = useQueries({ queries: ROLES.map((role) => ({
    queryKey: ['admin', 'dashboard', 'role-count', role],
    queryFn: () => getUsers({ role, page: 1, limit: 1 }),
  })) });
  const activeAdmins = useQuery({ queryKey: ['admin', 'dashboard', 'active-admins'], queryFn: () => getUsers({ role: 'administrator', isActive: true, page: 1, limit: 1 }) });
  const recentUsers = useQuery({ queryKey: ['admin', 'dashboard', 'recent-users'], queryFn: () => getUsers({ page: 1, limit: 5 }) });
  const companies = useQuery({ queryKey: ['admin', 'dashboard', 'companies'], queryFn: () => getCompanies({ page: 1, limit: 3 }) });
  const reviews = useQuery({ queryKey: ['admin', 'dashboard', 'reviews'], queryFn: () => getResourceReviews({ page: 1, limit: 3 }) });
  const recentAudit = useQuery({ queryKey: ['admin', 'dashboard', 'recent-audit'], queryFn: () => getAuditLogs({ page: 1, limit: 3 }) });
  const countsReady = roleQueries.every((query) => query.isSuccess);
  const counts = ROLES.map((role, index) => ({ role, total: roleQueries[index].data?.pagination?.total ?? 0 }));
  const totalUsers = countsReady ? counts.reduce((total, item) => total + item.total, 0) : null;
  const roleTotal = counts.reduce((total, item) => total + item.total, 0);
  const palette = ['#b51f4b', '#e7658c', '#f2a2b8', '#85364f'];
  let offset = 0;
  const slices = counts.map((item, index) => {
    const start = offset;
    offset += roleTotal ? (item.total / roleTotal) * 100 : 0;
    return `${palette[index]} ${start}% ${offset}%`;
  });
  const donutStyle = { background: roleTotal ? `conic-gradient(${slices.join(', ')})` : 'conic-gradient(#f1e2e7 0 100%)' };
  const firstError = [...roleQueries, activeAdmins, recentUsers, companies, reviews, recentAudit].find((query) => query.error)?.error;
  const isLoading = [...roleQueries, activeAdmins, recentUsers, companies, reviews, recentAudit].some((query) => query.isPending);
  const reviewCount = reviews.data?.pagination?.total;
  const metricCards = [
    { title: 'Total users', value: totalUsers, note: 'Across all account roles', icon: UsersRound },
    { title: 'Active admins', value: activeAdmins.data?.pagination?.total, note: 'Verified through the admin API', icon: ShieldCheck },
    { title: 'Recruiters', value: roleQueries[3]?.data?.pagination?.total, note: 'Accounts with recruiter role', icon: BriefcaseBusiness },
    { title: 'Pending reviews', value: reviewCount, note: 'Learning resources waiting', icon: ClipboardCheck },
  ];

  return <div className="admin-page admin-dashboard-page">
    <header className="admin-dashboard-banner"><div className="admin-dashboard-banner__copy"><div className="admin-breadcrumb"><span>DEVATLAS</span><b>/</b><span>ADMIN</span></div><h1>Admin dashboard</h1><p>Manage users, companies, catalog data, and resource reviews from one workspace.</p></div><div className="admin-dashboard-banner__art" aria-hidden="true"><div className="admin-banner-screen"><span /><span /><span /><span /></div><div className="admin-banner-shield"><ShieldCheck size={36} /></div><i /><i /><i /></div></header>
    {firstError && <ErrorNotice error={firstError} />}
    <section className="admin-metrics" aria-label="Live platform summary">
      {metricCards.map(({ title, value, note, icon: Icon }) => <article className="admin-metric-card" key={title}><span className="admin-metric-card__icon"><Icon size={25} /></span><div className="admin-metric-card__copy"><span>{title}</span><strong>{isLoading && value == null ? '…' : value ?? '—'}</strong><small>{note}</small></div><span className="admin-metric-card__wave" aria-hidden="true" /></article>)}
    </section>
    <section className="admin-dashboard-main-grid">
      <article className="admin-dashboard-card admin-role-card"><header className="admin-dashboard-card__heading"><div><h2>User role distribution</h2><p>Account totals by current role</p></div><span className="admin-live-chip"><i /> Live</span></header>
        {countsReady ? <div className="admin-role-summary"><div className="admin-donut" style={donutStyle} role="img" aria-label={`Distribution across ${roleTotal} user accounts`}><div><strong>{roleTotal.toLocaleString()}</strong><span>Users</span></div></div><div className="admin-role-legend">{counts.map((item, index) => <div className="admin-role-legend__row" key={item.role}><i style={{ background: palette[index] }} /><span>{item.role === 'administrator' ? 'Admins' : `${item.role[0].toUpperCase()}${item.role.slice(1)}s`}</span><strong>{item.total.toLocaleString()}</strong><small>{roleTotal ? `${((item.total / roleTotal) * 100).toFixed(1)}%` : '0%'}</small></div>)}</div></div> : <div className="admin-dashboard-placeholder">{roleQueries.some((query) => query.error) ? 'Role totals are unavailable right now.' : 'Loading role totals…'}</div>}
      </article>
      <article className="admin-dashboard-card admin-recent-card"><header className="admin-dashboard-card__heading"><div><h2>Recent user management</h2><p>Newest accounts from the user directory</p></div><Link to="/admin/users">View all users <ArrowRight size={15} /></Link></header>
        {recentUsers.isPending ? <div className="admin-dashboard-placeholder">Loading users…</div> : <div className="admin-recent-list">{recentUsers.data?.users?.length ? recentUsers.data.users.map((user) => <div className="admin-recent-row" key={user.userId}><span className="admin-user-avatar">{(user.profile?.fullName || user.email || 'Guest').slice(0, 1).toUpperCase()}</span><strong>{nameOf(user)}</strong><span className="admin-tag">{user.role === 'administrator' ? 'Admin' : user.role}</span><StatusPill active={user.isActive} /><small>{dateOf(user.createdAt)}</small></div>) : <EmptyState title="No user accounts yet" />}</div>}
      </article>
      <article className="admin-dashboard-card admin-quick-card"><header className="admin-dashboard-card__heading"><div><h2>Quick actions</h2><p>Jump into a supported task</p></div></header><div className="admin-quick-actions"><Link to="/admin/companies" className="admin-quick-action admin-quick-action--primary"><Building2 size={18} /><span>Create company</span><ArrowRight size={17} /></Link><Link to="/admin/users" className="admin-quick-action"><UsersRound size={18} /><span>Manage users</span><ArrowRight size={17} /></Link><Link to="/admin/resource-reviews" className="admin-quick-action"><Layers3 size={18} /><span>Review resources</span><ArrowRight size={17} /></Link></div></article>
    </section>
    <section className="admin-dashboard-bottom-grid">
      <article className="admin-dashboard-card"><header className="admin-dashboard-card__heading"><div><h2>Pending resource reviews</h2><p>Submissions awaiting a decision</p></div><Link to="/admin/resource-reviews">Review queue <ArrowRight size={15} /></Link></header>{reviews.isPending ? <div className="admin-dashboard-placeholder">Loading review queue…</div> : reviews.data?.submissions?.length ? <div className="admin-compact-list">{reviews.data.submissions.map((item) => <div className="admin-compact-row" key={item.resourceId}><span className="admin-compact-icon"><Layers3 size={18} /></span><span><strong>{item.title}</strong><small>{item.station?.title || item.station?.stationId} · {item.resourceType}</small></span><small>{dateOf(item.submittedAt)}</small></div>)}</div> : <EmptyState title="The review queue is clear" detail="No pending resource submissions were returned." />}</article>
      <article className="admin-dashboard-card"><header className="admin-dashboard-card__heading"><div><h2>Companies & recruiter assignments</h2><p>Company records available to administrators</p></div><Link to="/admin/companies">View companies <ArrowRight size={15} /></Link></header>{companies.isPending ? <div className="admin-dashboard-placeholder">Loading companies…</div> : companies.data?.companies?.length ? <div className="admin-compact-list">{companies.data.companies.map((company) => <div className="admin-compact-row" key={company.companyId}><span className="admin-compact-icon"><Building2 size={18} /></span><span><strong>{company.name}</strong><small>{company.industry || company.slug}</small></span><span className="admin-assignment-count">{company.recruiterCount} recruiter{company.recruiterCount === 1 ? '' : 's'}</span><StatusPill active={company.isVerified}>{company.isVerified ? 'Verified' : 'Unverified'}</StatusPill></div>)}</div> : <EmptyState title="No companies found" detail="Create the first company record from the companies workspace." />}</article>
      <article className="admin-dashboard-card admin-audit-summary"><header className="admin-dashboard-card__heading"><div><h2>Recent audit activity</h2><p>Latest administrative events</p></div><Link to="/admin/audit-logs">View audit logs <ArrowRight size={15} /></Link></header>{recentAudit.isPending ? <div className="admin-dashboard-placeholder">Loading audit activity…</div> : recentAudit.error ? <div className="admin-dashboard-placeholder">Audit activity is unavailable right now.</div> : recentAudit.data?.auditLogs?.length ? <div className="admin-audit-list">{recentAudit.data.auditLogs.map((log) => <div className="admin-audit-row" key={log.logId}><span className="admin-compact-icon"><ShieldCheck size={18} /></span><span className="admin-audit-row__copy"><strong>{auditActionOf(log.action)}</strong><small>{log.actor?.fullName || 'Unknown account'} · {log.target?.type || 'record'} {log.target?.id ? `#${log.target.id}` : ''}</small><small>{dateTimeOf(log.createdAt)} · {log.outcome}</small></span></div>)}</div> : <EmptyState title="No audit events yet" detail="Administrative activity will appear here when recorded." />}</article>
    </section>
  </div>;
}

export function AdminUsersPage() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const [guest, setGuest] = useState('');
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(null);
  const [detailId, setDetailId] = useState('');
  const [done, setDone] = useState('');
  const invalidate = useAdminInvalidation();
  const debouncedSearch = useDebouncedValue(search);
  const params = useMemo(() => ({ search: debouncedSearch.trim() || undefined, role: role || undefined, isActive: active || undefined, isGuest: guest || undefined, page, limit: 20 }), [debouncedSearch, role, active, guest, page]);
  const users = useQuery({ queryKey: ['admin', 'users', params], queryFn: ({ signal }) => getUsers(params, { signal }) });
  const detail = useQuery({ queryKey: ['admin', 'user', detailId], queryFn: ({ signal }) => getUser(detailId, { signal }), enabled: Boolean(detailId), retry: false });
  const mutation = useMutation({ mutationFn: async (input) => {
    if (input.type === 'role') return assignUserRole(input.user.userId, { role: input.role, reason: input.reason.trim() });
    if (input.type === 'status') return setUserStatus(input.user.userId, { isActive: input.isActive });
    return assignRecruiterCompany(input.user.userId, { companySlug: input.companySlug.trim() || null });
  }, onSuccess: (_data, input) => { setAction(null); setDone('The user record was updated successfully.'); setDetailId(''); invalidate('users'); invalidate('user'); invalidate('companies'); invalidate('company'); if (input.type === 'role' || input.type === 'status') invalidate('identity'); } });
  const rows = users.data?.users || [];
  const clearDone = () => setDone('');

  return <div className="admin-page">
    <PageHeading title="Users" description="Review account details and make controlled role, status, and recruiter assignment changes." />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={users.error} onRetry={() => users.refetch()} />
    <section className="admin-panel"><div className="admin-toolbar"><SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); clearDone(); }} placeholder="Search by name or email" /><Select className="admin-toolbar__select" label="Role" value={role} onChange={(value) => { setRole(value); setPage(1); }} options={[{ value: '', label: 'All roles' }, ...ROLES.map((item) => ({ value: item, label: item }))]} /><Select className="admin-toolbar__select" label="Account status" value={active} onChange={(value) => { setActive(value); setPage(1); }} options={[{ value: '', label: 'Any status' }, { value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }]} /><Select className="admin-toolbar__select" label="Account type" value={guest} onChange={(value) => { setGuest(value); setPage(1); }} options={[{ value: '', label: 'Guest and registered' }, { value: 'false', label: 'Registered' }, { value: 'true', label: 'Guest' }]} /><button className="admin-icon-button" type="button" onClick={() => users.refetch()} aria-label="Refresh users"><RefreshCw size={16} /></button></div>
      {users.isPending ? <LoadingRows /> : <Table headings={['User', 'Role', 'Status', 'Account', 'Created', 'Actions']} empty={<EmptyState title="No users match these filters" />}>
        {rows.map((user) => <tr key={user.userId}><td><strong>{nameOf(user)}</strong><small className="admin-cell-sub">{user.email || 'No email address'}</small></td><td><span className="admin-tag">{user.role}</span></td><td><StatusPill active={user.isActive} /></td><td>{user.isGuest ? <span className="admin-tag admin-tag--muted">Guest</span> : 'Registered'}</td><td>{dateOf(user.createdAt)}</td><td><div className="admin-row-actions"><button type="button" className="admin-text-button" onClick={() => { setDetailId(user.userId); setDone(''); }}>Details</button><button type="button" className="admin-icon-button" aria-label={`More actions for ${nameOf(user)}`} onClick={() => { setAction({ type: 'choose', user }); setDone(''); }}><span aria-hidden="true">•••</span></button></div></td></tr>)}
      </Table>}
      {!users.isPending && <Pagination data={users.data?.pagination} page={page} onChange={setPage} />}
    </section>
    {action?.type === 'choose' && <Dialog title={`Manage ${nameOf(action.user)}`} description="Choose a separate, confirmed account action." onClose={() => setAction(null)}><div className="admin-dialog__body admin-action-list"><button className="admin-action-choice" type="button" onClick={() => setAction({ ...action, type: 'role', role: action.user.role, reason: '' })}>Change account role <ArrowUpRight size={16} /></button><button className="admin-action-choice" type="button" onClick={() => setAction({ ...action, type: 'status', isActive: !action.user.isActive })}>{action.user.isActive ? 'Deactivate account' : 'Reactivate account'} <ArrowUpRight size={16} /></button>{action.user.role === 'recruiter' && <button className="admin-action-choice" type="button" onClick={() => setAction({ ...action, type: 'company', companySlug: '' })}>Assign or unassign company <ArrowUpRight size={16} /></button>}</div></Dialog>}
    {action?.type === 'role' && <Dialog title="Change user role" description="Role changes are recorded in the audit log. A reason of at least 10 characters is required." onClose={() => !mutation.isPending && setAction(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); mutation.mutate(action); }}><Select className="admin-form__select" label="New role" value={action.role} onChange={(value) => setAction({ ...action, role: value })} options={ROLES.map((item) => ({ value: item, label: item }))} /><label>Reason<textarea required minLength={10} maxLength={500} value={action.reason} onChange={(event) => setAction({ ...action, reason: event.target.value })} /></label><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" disabled={mutation.isPending} onClick={() => setAction(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending || action.reason.trim().length < 10}>{mutation.isPending ? 'Saving…' : 'Confirm role change'}</button></div></form></Dialog>}
    {action?.type === 'status' && <Dialog title={action.isActive ? 'Reactivate this account?' : 'Deactivate this account?'} description={action.isActive ? 'The user must sign in again to start a new session.' : 'This revokes the user’s active sessions. Their account history is retained.'} onClose={() => !mutation.isPending && setAction(null)}><div className="admin-dialog__body"><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" disabled={mutation.isPending} onClick={() => setAction(null)}>Cancel</button><button className="admin-button admin-button--danger" type="button" disabled={mutation.isPending} onClick={() => mutation.mutate(action)}>{mutation.isPending ? 'Saving…' : action.isActive ? 'Confirm reactivation' : 'Confirm deactivation'}</button></div></div></Dialog>}
    {action?.type === 'company' && <Dialog title="Recruiter company assignment" description="Leave this field blank to unassign the recruiter. The company slug is used for the API." onClose={() => !mutation.isPending && setAction(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); mutation.mutate(action); }}><label>Company slug<input value={action.companySlug} maxLength={150} onChange={(event) => setAction({ ...action, companySlug: event.target.value })} placeholder="example-company" /></label><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" disabled={mutation.isPending} onClick={() => setAction(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save assignment'}</button></div></form></Dialog>}
    {detailId && <Dialog title="User details" description={detail.isPending ? 'Loading account…' : 'Account information returned by the backend.'} onClose={() => setDetailId('')} wide><div className="admin-dialog__body">{detail.error && <ErrorNotice error={detail.error} onRetry={() => detail.refetch()} />}{detail.data?.user && <dl className="admin-detail-grid">{Object.entries({ Name: nameOf(detail.data.user), Email: detail.data.user.email || '—', Role: detail.data.user.role, Status: detail.data.user.isActive ? 'Active' : 'Inactive', 'Guest account': detail.data.user.isGuest ? 'Yes' : 'No', 'Email verified': dateOf(detail.data.user.emailVerifiedAt), 'Last login': dateOf(detail.data.user.lastLoginAt), 'Created': dateOf(detail.data.user.createdAt), Country: detail.data.user.profile?.countryCode || '—', Major: detail.data.user.profile?.major || '—', Headline: detail.data.user.profile?.headline || '—', 'Years of experience': detail.data.user.profile?.yearsOfExperience ?? '—' }).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>}{detail.isPending && <LoadingRows />}</div></Dialog>}
  </div>;
}

export function AdminCompaniesPage() {
  const [search, setSearch] = useState(''); const [industry, setIndustry] = useState(''); const [verified, setVerified] = useState(''); const [page, setPage] = useState(1); const [dialog, setDialog] = useState(null); const [done, setDone] = useState('');
  const invalidate = useAdminInvalidation();
  const debouncedSearch = useDebouncedValue(search);
  const params = useMemo(() => ({ search: debouncedSearch.trim() || undefined, industry: industry.trim() || undefined, isVerified: verified || undefined, page, limit: 20 }), [debouncedSearch, industry, verified, page]);
  const companies = useQuery({ queryKey: ['admin', 'companies', params], queryFn: ({ signal }) => getCompanies(params, { signal }) });
  const company = useQuery({ queryKey: ['admin', 'company', dialog?.slug], queryFn: ({ signal }) => getCompany(dialog.slug, { signal }), enabled: dialog?.type === 'detail', retry: false });
  const mutation = useMutation({ mutationFn: ({ type, slug, body }) => type === 'create' ? createCompany(body) : updateCompany(slug, body), onSuccess: () => { setDialog(null); setDone('Company saved successfully.'); invalidate('companies'); invalidate('company'); } });
  const rows = companies.data?.companies || [];
  return <div className="admin-page"><PageHeading title="Companies" description="Create company records and update their profile details. Company deletion is not available in the API." action={<button className="admin-button" type="button" onClick={() => { setDone(''); setDialog({ type: 'create', name: '', websiteUrl: '', logoUrl: '', industry: '', isVerified: true }); }}><Plus size={17} /> Create company</button>} />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={companies.error} onRetry={() => companies.refetch()} />
    <section className="admin-panel"><div className="admin-toolbar"><SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search company name or slug" /><input className="admin-filter-input" value={industry} onChange={(event) => { setIndustry(event.target.value); setPage(1); }} placeholder="Exact industry" aria-label="Filter by industry" /><Select className="admin-toolbar__select" label="Verification" value={verified} onChange={(value) => { setVerified(value); setPage(1); }} options={[{ value: '', label: 'Any verification' }, { value: 'true', label: 'Verified' }, { value: 'false', label: 'Unverified' }]} /><button className="admin-icon-button" type="button" aria-label="Refresh companies" onClick={() => companies.refetch()}><RefreshCw size={16} /></button></div>
      {companies.isPending ? <LoadingRows /> : <Table headings={['Company', 'Industry', 'Recruiters', 'Verification', 'Updated', 'Actions']} empty={<EmptyState title="No companies match this search" />}>
        {rows.map((item) => <tr key={item.companyId}><td><button className="admin-table-link" type="button" onClick={() => setDialog({ type: 'detail', slug: item.slug })}>{item.name}</button><small className="admin-cell-sub">{item.slug}</small></td><td>{item.industry || '—'}</td><td>{item.recruiterCount}</td><td><StatusPill active={item.isVerified}>{item.isVerified ? 'Verified' : 'Unverified'}</StatusPill></td><td>{dateOf(item.updatedAt)}</td><td><button className="admin-text-button" type="button" onClick={() => { setDone(''); setDialog({ type: 'edit', slug: item.slug, name: item.name, websiteUrl: item.websiteUrl || '', logoUrl: item.logoUrl || '', industry: item.industry || '', isVerified: item.isVerified }); }}>Edit</button></td></tr>)}
      </Table>}{!companies.isPending && <Pagination data={companies.data?.pagination} page={page} onChange={setPage} />}</section>
    {['create', 'edit'].includes(dialog?.type) && <Dialog title={dialog.type === 'create' ? 'Create company' : 'Update company'} description={dialog.type === 'create' ? 'The backend generates the company slug.' : 'Changing a name does not change the existing slug.'} onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); const body = { name: dialog.name.trim(), websiteUrl: dialog.websiteUrl.trim() || null, logoUrl: dialog.logoUrl.trim() || null, industry: dialog.industry.trim() || null, isVerified: dialog.isVerified }; mutation.mutate({ ...dialog, body }); }}><label>Name<input required minLength={2} maxLength={150} value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} /></label><label>Website URL<input type="url" pattern="https://.+" maxLength={2048} value={dialog.websiteUrl} onChange={(event) => setDialog({ ...dialog, websiteUrl: event.target.value })} placeholder="https://example.com" /></label><label>Logo URL<input type="url" pattern="https://.+" maxLength={2048} value={dialog.logoUrl} onChange={(event) => setDialog({ ...dialog, logoUrl: event.target.value })} placeholder="https://example.com/logo.png" /></label><label>Industry<input minLength={2} maxLength={100} value={dialog.industry} onChange={(event) => setDialog({ ...dialog, industry: event.target.value })} /></label><label className="admin-check"><input type="checkbox" checked={dialog.isVerified} onChange={(event) => setDialog({ ...dialog, isVerified: event.target.checked })} /> Verified company</label><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)} disabled={mutation.isPending}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending || dialog.name.trim().length < 2}>{mutation.isPending ? 'Saving…' : dialog.type === 'create' ? 'Create company' : 'Save changes'}</button></div></form></Dialog>}
    {dialog?.type === 'detail' && <Dialog title={company.data?.company?.name || 'Company details'} description={company.isPending ? 'Loading company and recruiter details…' : company.data?.company?.slug} onClose={() => setDialog(null)} wide><div className="admin-dialog__body">{company.error && <ErrorNotice error={company.error} onRetry={() => company.refetch()} />}{company.data?.company && <><dl className="admin-detail-grid">{Object.entries({ Slug: company.data.company.slug, Industry: company.data.company.industry || '—', Website: company.data.company.websiteUrl || '—', Recruiters: company.data.company.recruiterCount, Verified: company.data.company.isVerified ? 'Yes' : 'No', Created: dateOf(company.data.company.createdAt) }).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><h3 className="admin-subheading">Assigned recruiters</h3>{company.data.company.recruiters?.length ? company.data.company.recruiters.map((recruiter) => <div className="admin-related-row" key={recruiter.userId}><strong>{recruiter.profile?.fullName || recruiter.email || recruiter.userId}</strong><StatusPill active={recruiter.isActive} /></div>) : <p className="admin-muted">No recruiters assigned.</p>}</>}{company.isPending && <LoadingRows />}</div></Dialog>}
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
  const rows = technologies.data?.technologies || [];
  return <div className="admin-page"><PageHeading title="Technology catalog" description="Manage the complete catalog. The API supports search but does not provide category filters or pagination." action={<button className="admin-button" type="button" onClick={() => { setDone(''); setCheckedMatches(false); setMatchSearch(''); setDialog({ type: 'create', name: '', category: 'framework' }); }}><Plus size={17} /> Add technology</button>} />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={technologies.error} onRetry={() => technologies.refetch()} />
    <section className="admin-panel"><div className="admin-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search technologies" /><span className="admin-result-count">{rows.length} shown · maximum 50</span><button className="admin-icon-button" type="button" aria-label="Refresh technologies" onClick={() => technologies.refetch()}><RefreshCw size={16} /></button></div>
      {technologies.isPending ? <LoadingRows /> : <Table headings={['Technology', 'Category', 'Slug', 'Actions']} empty={<EmptyState title="No technologies found" />}>
        {rows.map((item) => <tr key={item.techId}><td><strong>{item.name}</strong></td><td><span className="admin-tag">{item.category}</span></td><td><code>{item.slug}</code></td><td><div className="admin-row-actions"><button className="admin-text-button" type="button" onClick={() => { setDone(''); setDialog({ type: 'edit', id: item.techId, name: item.name, category: item.category }); }}>Edit</button><button className="admin-text-button admin-text-button--danger" type="button" onClick={() => { setDone(''); setDialog({ type: 'delete', item }); }}>Delete</button></div></td></tr>)}
      </Table>}</section>
    {dialog?.type === 'create' && <Dialog title="Add technology" description="Search for similar entries first, then confirm creation explicitly." onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); if (!checkedMatches || !matchSearch) return; mutation.mutate({ type: 'create', body: { name: dialog.name.trim(), category: dialog.category, confirmed: true } }); }}><label>Name<input required minLength={2} maxLength={100} value={dialog.name} onChange={(event) => { setDialog({ ...dialog, name: event.target.value }); setCheckedMatches(false); setMatchSearch(''); }} /></label><Select className="admin-form__select" label="Category" value={dialog.category} onChange={(value) => setDialog({ ...dialog, category: value })} options={TECH_CATEGORIES.map((category) => ({ value: category, label: category }))} /><button className="admin-button admin-button--quiet" type="button" disabled={dialog.name.trim().length < 1} onClick={() => { setMatchSearch(dialog.name.trim()); setCheckedMatches(false); }}>Search possible matches</button>{matchSearch && <div className="admin-match-list"><strong>Possible existing entries</strong>{matches.isPending ? <p>Searching…</p> : matches.error ? <ErrorNotice error={matches.error} onRetry={() => matches.refetch()} /> : matches.data?.technologies?.length ? matches.data.technologies.map((item) => <span key={item.techId}>{item.name} <small>({item.category})</small></span>) : <p>No similar entries returned.</p>}</div>}{matchSearch && !matches.isPending && !matches.error && <label className="admin-check"><input type="checkbox" checked={checkedMatches} onChange={(event) => setCheckedMatches(event.target.checked)} /> I reviewed the possible matches and confirm this is a distinct technology.</label>}<ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending || !checkedMatches || !matchSearch}>{mutation.isPending ? 'Creating…' : 'Confirm and create'}</button></div></form></Dialog>}
    {dialog?.type === 'edit' && <Dialog title={`Edit ${dialog.name}`} description="Changing a name regenerates its slug. Referenced technology identity may be locked by the API." onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); mutation.mutate({ type: 'edit', id: dialog.id, body: { name: dialog.name.trim(), category: dialog.category } }); }}><label>Name<input required minLength={2} maxLength={100} value={dialog.name} onChange={(event) => setDialog({ ...dialog, name: event.target.value })} /></label><Select className="admin-form__select" label="Category" value={dialog.category} onChange={(value) => setDialog({ ...dialog, category: value })} options={TECH_CATEGORIES.map((category) => ({ value: category, label: category }))} /><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save changes'}</button></div></form></Dialog>}
    {dialog?.type === 'delete' && <Dialog title={`Delete ${dialog.item.name}?`} description="Only unreferenced technologies can be deleted. Related records will not be removed." onClose={() => !mutation.isPending && setDialog(null)}><div className="admin-dialog__body"><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button admin-button--danger" type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ type: 'delete', id: dialog.item.techId })}>{mutation.isPending ? 'Deleting…' : 'Confirm delete'}</button></div></div></Dialog>}
  </div>;
}

export function AdminCareerRolesPage() {
  const [search, setSearch] = useState(''); const [page, setPage] = useState(1); const [dialog, setDialog] = useState(null); const [done, setDone] = useState(''); const [matchSearch, setMatchSearch] = useState(''); const [confirmed, setConfirmed] = useState(false);
  const invalidate = useAdminInvalidation();
  const debouncedSearch = useDebouncedValue(search);
  const params = useMemo(() => ({ search: debouncedSearch.trim() || undefined, page, limit: 20 }), [debouncedSearch, page]);
  const roles = useQuery({ queryKey: ['admin', 'career-roles', params], queryFn: ({ signal }) => getCareerRoles(params, { signal }) });
  const matches = useQuery({ queryKey: ['admin', 'career-roles', 'matches', matchSearch], queryFn: ({ signal }) => getCareerRoles({ search: matchSearch, page: 1, limit: 50 }, { signal }), enabled: Boolean(matchSearch), retry: false });
  const mutation = useMutation({ mutationFn: ({ type, id, body }) => type === 'create' ? createCareerRole(body) : deleteCareerRole(id), onSuccess: (_data, input) => { setDialog(null); setDone(input.type === 'create' ? 'Career role created.' : 'Career role deleted.'); invalidate('career-roles'); } });
  const rows = roles.data?.careerRoles || [];
  return <div className="admin-page"><PageHeading title="Career roles" description="Search, add, or remove roles. The backend does not currently provide role editing or a details endpoint." action={<button className="admin-button" type="button" onClick={() => { setDone(''); setMatchSearch(''); setConfirmed(false); setDialog({ type: 'create', name: '' }); }}><Plus size={17} /> Add career role</button>} />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={roles.error} onRetry={() => roles.refetch()} />
    <section className="admin-panel"><div className="admin-toolbar"><SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search career roles" /><button className="admin-icon-button" type="button" aria-label="Refresh career roles" onClick={() => roles.refetch()}><RefreshCw size={16} /></button></div>
      {roles.isPending ? <LoadingRows /> : <Table headings={['Role', 'Slug', 'Actions']} empty={<EmptyState title="No career roles found" />}>
        {rows.map((item) => <tr key={item.roleId}><td><strong>{item.name}</strong></td><td><code>{item.slug}</code></td><td><button className="admin-text-button admin-text-button--danger" type="button" onClick={() => { setDone(''); setDialog({ type: 'delete', item }); }}>Delete</button></td></tr>)}
      </Table>}{!roles.isPending && <Pagination data={roles.data?.pagination} page={page} onChange={setPage} />}</section>
    {dialog?.type === 'create' && <Dialog title="Add career role" description="Search for possible duplicates before confirming the new role." onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); if (confirmed && matchSearch) mutation.mutate({ type: 'create', body: { name: dialog.name.trim(), confirmed: true } }); }}><label>Name<input required minLength={2} maxLength={150} value={dialog.name} onChange={(event) => { setDialog({ ...dialog, name: event.target.value }); setConfirmed(false); setMatchSearch(''); }} /></label><button className="admin-button admin-button--quiet" type="button" disabled={!dialog.name.trim()} onClick={() => { setMatchSearch(dialog.name.trim()); setConfirmed(false); }}>Search possible matches</button>{matchSearch && <div className="admin-match-list"><strong>Possible existing roles</strong>{matches.isPending ? <p>Searching…</p> : matches.error ? <ErrorNotice error={matches.error} onRetry={() => matches.refetch()} /> : matches.data?.careerRoles?.length ? matches.data.careerRoles.map((item) => <span key={item.roleId}>{item.name}</span>) : <p>No similar roles returned.</p>}</div>}{matchSearch && !matches.isPending && !matches.error && <label className="admin-check"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> I reviewed these results and confirm this is a distinct role.</label>}<ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button" type="submit" disabled={mutation.isPending || !confirmed || !matchSearch}>{mutation.isPending ? 'Creating…' : 'Confirm and create'}</button></div></form></Dialog>}
    {dialog?.type === 'delete' && <Dialog title={`Delete ${dialog.item.name}?`} description="The role can only be deleted if it is not referenced by profiles, survey responses, or map lines." onClose={() => !mutation.isPending && setDialog(null)}><div className="admin-dialog__body"><ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className="admin-button admin-button--danger" type="button" disabled={mutation.isPending} onClick={() => mutation.mutate({ type: 'delete', id: dialog.item.roleId })}>{mutation.isPending ? 'Deleting…' : 'Confirm delete'}</button></div></div></Dialog>}
  </div>;
}

export function AdminResourceReviewsPage() {
  const [stationId, setStationId] = useState(''); const [page, setPage] = useState(1); const [dialog, setDialog] = useState(null); const [done, setDone] = useState(''); const invalidate = useAdminInvalidation();
  const params = useMemo(() => ({ stationId: stationId.trim() || undefined, page, limit: 20 }), [stationId, page]);
  const queue = useQuery({ queryKey: ['admin', 'resource-reviews', params], queryFn: ({ signal }) => getResourceReviews(params, { signal }) });
  const mutation = useMutation({ mutationFn: ({ item, decision, reason }) => decideResourceReview(item.resourceId, decision === 'rejected' ? { decision, reason: reason.trim() } : { decision }), onSuccess: (_data, input) => { setDialog(null); setDone(`Resource ${input.decision}.`); invalidate('resource-reviews'); } });
  const rows = queue.data?.submissions || [];
  return <div className="admin-page"><PageHeading title="Resource reviews" description="Review pending learning-map resource submissions. Rejections require a reason." />
    <SuccessNotice>{done}</SuccessNotice><ErrorNotice error={queue.error} onRetry={() => queue.refetch()} />
    <section className="admin-panel"><div className="admin-toolbar"><SearchBox value={stationId} onChange={(value) => { setStationId(value); setPage(1); }} placeholder="Filter by station ID" /><button className="admin-icon-button" type="button" aria-label="Refresh review queue" onClick={() => queue.refetch()}><RefreshCw size={16} /></button></div>
      {queue.isPending ? <LoadingRows /> : <Table headings={['Resource', 'Station', 'Type', 'Submitted by', 'Submitted', 'Actions']} empty={<EmptyState title="No pending submissions" detail="The review queue is clear for these filters." />}>
        {rows.map((item) => <tr key={item.resourceId}><td><a href={item.url} target="_blank" rel="noreferrer" className="admin-resource-link">{item.title}<ArrowUpRight size={14} /></a><small className="admin-cell-sub">{item.url}</small></td><td>{item.station?.title || item.station?.stationId || '—'}<small className="admin-cell-sub">{item.station?.stationId || ''}</small></td><td><span className="admin-tag">{item.resourceType}</span></td><td>{item.submittedBy?.displayName || '—'}</td><td>{dateOf(item.submittedAt)}</td><td><div className="admin-row-actions"><button className="admin-text-button" type="button" onClick={() => setDialog({ type: 'decision', item, decision: 'approved', reason: '' })}>Approve</button><button className="admin-text-button admin-text-button--danger" type="button" onClick={() => setDialog({ type: 'decision', item, decision: 'rejected', reason: '' })}>Reject</button></div></td></tr>)}
      </Table>}{!queue.isPending && <Pagination data={queue.data?.pagination} page={page} onChange={setPage} />}</section>
    {dialog?.type === 'decision' && <Dialog title={dialog.decision === 'approved' ? 'Approve this resource?' : 'Reject this resource?'} description={`${dialog.item.title} · ${dialog.item.station?.title || dialog.item.station?.stationId || 'Learning map'}`} onClose={() => !mutation.isPending && setDialog(null)}><form className="admin-form" onSubmit={(event) => { event.preventDefault(); mutation.mutate(dialog); }}>{dialog.decision === 'rejected' && <label>Reason<textarea required minLength={10} maxLength={500} value={dialog.reason} onChange={(event) => setDialog({ ...dialog, reason: event.target.value })} /></label>}<ErrorNotice error={mutation.error} /><div className="admin-form__actions"><button className="admin-button admin-button--quiet" type="button" onClick={() => setDialog(null)}>Cancel</button><button className={`admin-button${dialog.decision === 'rejected' ? ' admin-button--danger' : ''}`} type="submit" disabled={mutation.isPending || (dialog.decision === 'rejected' && dialog.reason.trim().length < 10)}>{mutation.isPending ? 'Saving decision…' : `Confirm ${dialog.decision}`}</button></div></form></Dialog>}
  </div>;
}
