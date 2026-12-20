import { useQuery } from '@tanstack/react-query';
import { getCompanies } from './adminApi';
import { Building2, ChevronLeft, ChevronRight, UserCheck, UserMinus, CalendarDays, Clock3, Globe2, MailCheck, Settings2, UserRound, BriefcaseBusiness, GraduationCap, MessagesSquare, RefreshCw, Search, ShieldCheck, UsersRound, X } from 'lucide-react';
import { Select } from '../../shared/components';
import './user-directory.css';

const groups = [
  ['', 'All users', UsersRound],
  ['learner', 'Learners', GraduationCap],
  ['advisor', 'Advisors', MessagesSquare],
  ['recruiter', 'Recruiters', BriefcaseBusiness],
  ['administrator', 'Administrators', ShieldCheck],
];

function UserIdentity({ user, name }) {
  const initials = name.split('@')[0].trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <span className="directory-person">
    <span className="directory-avatar" aria-hidden="true">{user.isGuest ? <UsersRound size={17}/> : initials}</span>
    <span><strong>{name}</strong><small>{user.email && user.email !== name ? user.email : user.email ? 'No profile name' : 'No email address'}</small></span>
  </span>;
}

function Filter({ label, value, onChange, options }) {
  return <Select className="directory-select directory-filter" label={label} value={value}
    onChange={onChange} options={options.map(([value, label]) => ({ value, label }))} />;
}

export function DirectoryControls({ counts, filters, update, reset, refresh, busy, total }) {
  const { role, search, active, guest } = filters;
  const filtered = Boolean(search.trim() || role || active || guest);
  return <>
    <header className="directory-heading">
      <div><div className="admin-breadcrumb">DEVATLAS / ADMIN</div>
        <h1>Users{filtered && total != null && <span aria-live="polite">{total.toLocaleString()} matching</span>}</h1>
      </div>
      <button type="button" className="admin-button admin-button--quiet" disabled={busy} onClick={refresh} aria-label="Refresh users">
        <RefreshCw size={16} className={busy ? 'admin-spin' : ''}/> Refresh
      </button>
    </header>
    <div className="directory-groups" role="group" aria-label="Filter by role">
      {groups.map(([id, label, Icon]) => <button key={id} type="button" aria-label={label} aria-describedby={`directory-count-${id || 'all'}`} aria-pressed={role === id} onClick={() => update('role', id)}>
        <Icon size={17} aria-hidden="true"/>{label}
        <span className="directory-count" id={`directory-count-${id || 'all'}`}>{counts[id]?.toLocaleString() ?? '—'}</span>
      </button>)}
    </div>
    <div className="directory-controls">
      <div className="directory-search"><Search size={18} aria-hidden="true"/>
        <input aria-label="Search by name or email" placeholder="Search by name or email" value={search} onChange={event => update('search', event.target.value)}/>
        {search && <button type="button" aria-label="Clear search" onClick={() => update('search', '')}><X size={16}/></button>}
      </div>
      <Filter label="Account status" value={active} onChange={v => update('active', v)} options={[['','All statuses'],['true','Active'],['false','Inactive']]}/>
      <Filter label="Account type" value={guest} onChange={v => update('guest', v)} options={[['','All types'],['false','Registered'],['true','Guest']]}/>
      <button type="button" className="directory-reset" disabled={!filtered} onClick={reset}>Reset</button>
    </div>
  </>;
}

export function DirectoryTable({ rows, nameOf, dateOf, onView }) {
  return <table className="directory-table" aria-label="User accounts">
    <thead><tr>{['User', 'Role', 'Status', 'Account', 'Created', 'Actions'].map(text => <th key={text} scope="col">{text}</th>)}</tr></thead>
    <tbody>{rows.map(user => {
      const name = nameOf(user);
      const Icon = groups.find(([id]) => id === user.role)?.[2] ?? UsersRound;
      return <tr key={user.userId} data-role={user.role}>
        <td><button type="button" className="directory-name" onClick={() => onView(user)}><UserIdentity user={user} name={name}/></button></td>
        <td><span className="directory-role"><Icon size={15} aria-hidden="true"/>{user.role}</span></td>
        <td><span className="directory-status" data-active={user.isActive}>{user.isActive ? 'Active' : 'Inactive'}</span></td>
        <td>{user.isGuest ? 'Guest' : 'Registered'}</td>
        <td><time dateTime={user.createdAt}>{dateOf(user.createdAt)}</time></td>
        <td><div className="directory-actions">
          <button type="button" onClick={() => onView(user)} aria-label={'Details for ' + name}>Details</button>
        </div></td>
      </tr>;
    })}</tbody>
  </table>;
}

function DetailSection({ title, rows }) {
  return <section className="user-facts">
    <h3>{title}</h3>
    <dl>{rows.map(([Icon, label, value]) =>
      <div key={label}>
        <dt><Icon size={16} aria-hidden="true"/>{label}</dt>
        <dd>{value}</dd>
      </div>
    )}</dl>
  </section>;
}

function AccountSummary({ user, name }) {
  const RoleIcon = groups.find(([id]) => id === user.role)?.[2] ?? UsersRound;
  return <div className="user-record-intro">
        <UserIdentity user={user} name={name}/>
        <div className="user-record-tags">
          <span className="directory-role"><RoleIcon size={15} aria-hidden="true"/>{user.role}</span>
          <span className="directory-status" data-active={user.isActive}>{user.isActive ? 'Active' : 'Inactive'}</span>
        </div>
      </div>;
}

export function UserDetails({ user, name, dateOf, onManage }) {
  const profile = user.profile ?? {};
  const profileRows = [
    [Globe2, 'Country', profile.countryCode],
    [GraduationCap, 'Major', profile.major],
    [BriefcaseBusiness, 'Years of experience', profile.yearsOfExperience],
  ].filter(([, , value]) => value != null && value !== '');
  return <>
    <div className="user-record">
      <AccountSummary user={user} name={name}/>
      <DetailSection title="Account" rows={[
        [UserRound, 'Account type', user.isGuest ? 'Guest' : 'Registered'],
        [MailCheck, 'Email verified', user.emailVerifiedAt ? dateOf(user.emailVerifiedAt) : user.email ? 'Not verified' : 'No email'],
        [CalendarDays, 'Created', dateOf(user.createdAt)],
        [Clock3, 'Last login', user.lastLoginAt ? dateOf(user.lastLoginAt) : 'No login recorded'],
      ]}/>
      <DetailSection title="Profile" rows={profileRows}/>
      {profile.headline && <p className="user-headline">{profile.headline}</p>}
      {!profileRows.length && !profile.headline && <p className="user-headline">No profile details added yet.</p>}
    </div>
    <footer className="user-record-footer">
      <button type="button" className="admin-button" onClick={onManage}><Settings2 size={17} aria-hidden="true"/>Manage account</button>
    </footer>
  </>;
}

function AccountChoice({ icon: Icon, label, description, onClick, danger }) {
  return <button type="button" className="account-choice" data-danger={danger} onClick={onClick} aria-label={label}>
    <Icon size={19} aria-hidden="true"/>
    <span><strong>{label}</strong><small>{description}</small></span>
    <ChevronRight size={17} aria-hidden="true"/>
  </button>;
}

async function loadCompanyOptions({ signal }) {
  const options = [];
  let page = 1;
  while (true) {
    const result = await getCompanies({ page, limit: 50 }, { signal });
    options.push(...result.companies.map(company => ({ value: company.slug, label: company.name })));
    if (!(page < result.pagination?.totalPages)) break;
    page += 1;
  }
  return options.sort((a, b) => a.label.localeCompare(b.label));
}

export function AccountManagement({ action, name, pending, onChange, onSave, onBack, onCancel, onDetails, error }) {
  const { user, type } = action;
  const choosing = type === 'choose';
  const companies = useQuery({
    queryKey: ['admin', 'companies', 'assignment-options'],
    queryFn: loadCompanyOptions, enabled: type === 'company', staleTime: 30000, retry: false,
  });
  const removing = type === 'company' && action.companySlug === null;
  const invalidCompany = type === 'company' && !removing &&
    !companies.data?.some(option => option.value === action.companySlug);
  const deactivate = type === 'status' && !action.isActive;
  const statusLabel = user.isActive ? 'Deactivate account' : 'Reactivate account';
  const title = type === 'role' ? 'Change account role' : type === 'company' ? 'Company assignment' : statusLabel;
  const confirm = type === 'role' ? 'Confirm role change' : type === 'company'
    ? (removing ? 'Remove assignment' : 'Save assignment')
    : deactivate ? 'Confirm deactivation' : 'Confirm reactivation';
  const invalidRole = type === 'role' && (action.reason.trim().length < 10 || action.role === user.role);
  return <>
    <div className="user-record">
      <AccountSummary user={user} name={name}/>
      {choosing ? <section className="account-options">
        <h3>Account actions</h3>
        <AccountChoice icon={ShieldCheck} label="Change account role" description="Update permissions and record a reason."
          onClick={() => onChange({ user, type: 'role', role: user.role, reason: '' })}/>
        {user.role === 'recruiter' && <AccountChoice icon={Building2} label="Assign or unassign company"
          description="Link this recruiter to a company or remove the link."
          onClick={() => onChange({ user, type: 'company', companySlug: '' })}/>}
        <AccountChoice icon={user.isActive ? UserMinus : UserCheck} label={statusLabel} danger={user.isActive}
          description={user.isActive ? 'End active sessions and block sign-in.' : 'Allow this user to sign in again.'}
          onClick={() => onChange({ user, type: 'status', isActive: !user.isActive })}/>
      </section> : <form id="account-edit" className="admin-form account-edit" onSubmit={event => {
        event.preventDefault();
        if (!pending && !invalidRole && !invalidCompany) onSave();
      }}>
        <button type="button" className="account-back" disabled={pending} onClick={onBack}><ChevronLeft size={15}/>Account actions</button>
        <h3>{title}</h3>
        {type === 'role' && <>
          <div onKeyDown={event => {
            if (event.key === 'Escape' && event.target.getAttribute('aria-expanded') === 'true') event.stopPropagation();
          }}>
            <Select className="directory-select directory-new-role" label="New role" disabled={pending}
              value={action.role} onChange={role => onChange({ ...action, role })}
              options={groups.slice(1).map(([value, , Icon]) => ({
                value, label: value[0].toUpperCase() + value.slice(1), prefix: <Icon size={16} aria-hidden="true"/>,
              }))} />
          </div>
          <label>Reason
            <textarea required disabled={pending} minLength={10} maxLength={500} value={action.reason}
              placeholder="Why is this role changing?" onChange={event => onChange({ ...action, reason: event.target.value })}/>
          </label>
          <p>Recorded in the audit log. Minimum 10 characters. ({action.reason.trim().length}/500)</p>
        </>}
        {type === 'company' && <>
          {companies.isPending ? <p role="status">Loading companies…</p>
            : companies.isError ? <p role="alert">Could not load companies. <button type="button" onClick={() => companies.refetch()}>Retry</button></p>
            : !companies.data.length ? <p role="status">No companies available yet.</p>
            : <div onKeyDown={event => {
              if (event.key === 'Escape' && event.target.matches('input, [aria-expanded="true"]')) event.stopPropagation();
              if (event.key === 'Enter' && event.target.matches('input')) event.preventDefault();
            }}>
              <Select className="directory-select directory-new-role company-picker" label="Company"
                searchable disabled={pending || removing} value={action.companySlug ?? ''}
                options={companies.data} onChange={companySlug => onChange({ ...action, companySlug })}/>
            </div>}
          <label className="admin-check company-remove">
            <input type="checkbox" checked={removing} disabled={pending}
              onChange={event => onChange({ ...action, companySlug: event.target.checked ? null : '' })}/>
            Remove current company assignment
          </label>
        </>}
        {type === 'status' && <p className="account-warning" data-danger={deactivate}>
          {deactivate ? 'This will end all active sessions and prevent sign-in. Account history will be retained.' : 'Access will be restored. The user must sign in again to start a new session.'}
        </p>}
        {error}
      </form>}
    </div>
    <footer className="user-record-footer account-footer">
      <button type="button" className="admin-button" disabled={pending} onClick={choosing ? onDetails : onCancel}>
        {choosing && <ChevronLeft size={16}/>}{choosing ? 'User details' : 'Cancel'}
      </button>
      {!choosing && <button className="admin-button" type="submit" form="account-edit" disabled={pending || invalidRole || invalidCompany}
        data-danger={deactivate || removing}>
        {pending ? 'Saving…' : confirm}
      </button>}
    </footer>
  </>;
}
