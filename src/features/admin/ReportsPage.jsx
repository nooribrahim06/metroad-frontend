import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, BriefcaseBusiness, Building2, CalendarDays, CircleAlert, RefreshCw, ShieldCheck, UsersRound } from 'lucide-react';
import {
  ReferenceLine, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import { PageContainer } from '../../shared/components/PageContainer';
import { AdminDateRangePicker } from './AdminDateRangePicker';
import {
  getActiveAccountReport, getCareerRolePopularityReport, getCompanyRecruiterNetworkReport,
  getPlatformGrowthReport, getStationVerificationReport, getSurveyDataOverviewReport,
  getUserAccountReport, getUserRoleDistributionReport,
} from './reportsApi';
import './reports.css';
import { ActivityGauge, PeriodStats, Rankings, MonthColumns, SurveyStrip } from './DashboardCharts';
import { Comparison } from './AdminVisuals';

const CHART_COLORS = ['#d94666', '#f08a36', '#168f86', '#4f6bed', '#9254c8', '#e76f51', '#4e9f70', '#bd8b19'];
const DASHBOARD_ROLES = ['#743452', '#e5ac65', '#14776f', '#a77b90'];
const number = (value, digits = 0) => value == null
  ? '—'
  : new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(value);
const reportOf = (query) => query.data?.report ?? query.data;

function dateRangeIssue(from, to) {
  if (!from && !to) return '';
  if (!from || !to) return 'Choose both dates to apply a custom range. Clear both dates to use the default 30-day period.';
  const fromDay = Date.parse(`${from}T00:00:00Z`);
  const toDay = Date.parse(`${to}T00:00:00Z`);
  const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(fromDay) || Number.isNaN(toDay)) return 'Enter valid calendar dates.';
  if (toDay < fromDay) return 'The end date must be on or after the start date.';
  if (toDay > today) return 'The end date cannot be in the future (UTC).';
  if ((toDay - fromDay) / 86400000 + 1 > 366) return 'The selected range cannot exceed 366 days.';
  return '';
}

function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(new Date(`${value}T00:00:00.000Z`));
}

function useReportQuery(key, queryFn, enabled = true) {
  return useQuery({ queryKey: ['admin', 'reports', key], queryFn, enabled, retry: false, staleTime: 30_000 });
}

function QueryPanel({ query, filterIssue, children, className = '' }) {
  const [waitSeconds, setWaitSeconds] = useState(0);
  useEffect(() => {
    if (query.error?.status !== 429) {
      setWaitSeconds(0);
      return undefined;
    }
    const seconds = Math.max(1, Number(query.error.details?.retryAfterSeconds) || 42);
    setWaitSeconds(seconds);
    let timer;
    timer = window.setInterval(() => setWaitSeconds((value) => {
      if (value <= 1) {
        window.clearInterval(timer);
        return 0;
      }
      return value - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [query.error]);

  let message = '';
  if (query.error?.status === 500) message = 'This report is unavailable right now. Please try again later.';
  else if (query.error?.status === 401) message = 'Your session may have expired. Sign in again to view reports.';
  else if (query.error?.status === 403) message = 'Your account does not have permission to view this report.';
  else if (query.error?.status === 429) message = waitSeconds
    ? `Too many requests. You can retry in ${waitSeconds} seconds.`
    : 'The request limit has cleared. You can try again.';
  else if (query.error?.status === 400) {
    const details = query.error.details;
    message = Array.isArray(details) ? details[0]?.message : query.error.message;
    message ||= 'Check the selected filters and try again.';
  } else if (query.error) message = query.error.message || 'The report could not be loaded.';

  return <section className={`report-card ${className}`}>
    {filterIssue
      ? <div className="report-state report-state--hint"><CalendarDays size={19} /><p>{filterIssue}</p></div>
      : query.isPending
        ? <div className="report-state" role="status"><span className="report-spinner" />Loading report…</div>
        : query.error
          ? <div className="report-state report-state--error" role="alert"><CircleAlert size={19} /><p>{message}</p>{query.error.status !== 403 && query.error.status !== 401 && <button className="admin-icon-button" type="button" onClick={() => query.refetch()} disabled={waitSeconds > 0} aria-label={waitSeconds ? `Retry in ${waitSeconds} seconds` : 'Retry report'}><RefreshCw size={16} /></button>}</div>
          : children}
  </section>;
}

function ReportHeading({ title, icon: Icon }) {
  return <header className="report-card__heading"><span className="report-card__icon"><Icon size={19} aria-hidden="true" /></span><div><h2>{title}</h2></div></header>;
}

function Metric({ label, value, detail }) {
  return <div className="report-metric"><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</div>;
}

function RoleDistributionTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const role = payload[0].payload;
  const title = role.role === 'administrator' ? 'Administrators' : `${role.role?.[0]?.toUpperCase()}${role.role?.slice(1)}s`;
  return <div className="report-chart-tooltip"><strong>{title}</strong><span>{number(role.count)} {role.count === 1 ? 'account' : 'accounts'} · {role.percentage == null ? 'Share unavailable' : `${number(role.percentage, 2)}%`}</span></div>;
}

function GrowthTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const title = formatDate(`${row.month}-01`, { month: 'long', year: 'numeric' });
  return <div className="report-chart-tooltip"><strong>{title}</strong><span>Cumulative registrations: {number(row.cumulativeRegistrations)}</span><span>New registrations: {number(row.newRegistrations)}</span></div>;
}


function CompanyTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const company = payload[0].payload;
  return <div className="report-chart-tooltip"><strong>{company.name}</strong><span>{number(company.recruiters)} recruiters</span></div>;
}

function CareerRoleTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const careerRole = payload[0].payload;
  return <div className="report-chart-tooltip"><strong>{careerRole.careerRole}</strong><span>{number(careerRole.interestedUsers)} interested users</span><small>{number(careerRole.percentage, 1)}% of users with career interests</small></div>;
}

function Growth({ direction, percent, label = 'vs previous period' }) {
  if (direction === 'no_baseline' || percent == null) return <span className="report-growth report-growth--neutral">No previous-period baseline</span>;
  const kind = direction === 'increase' ? 'up' : direction === 'decrease' ? 'down' : 'neutral';
  const sign = direction === 'increase' ? '+' : direction === 'decrease' ? '−' : '';
  return <span className={`report-growth report-growth--${kind}`}>{sign}{number(Math.abs(percent), 2)}% {label}</span>;
}

function RoleDetails({ embedded, count, children }) {
  return embedded ? <details><summary>All career roles ({count})</summary>{children}</details> : children;
}

function ReportCard({ id, controls, title, subtitle, icon, query, filterIssue, children, className = '' }) {
  return <article data-report={id} className={`report-section ${className}`}>
    <ReportHeading title={title} subtitle={subtitle} icon={icon} />
    {controls}
    <QueryPanel query={query} filterIssue={filterIssue}>{children}</QueryPanel>
  </article>;
}

export function ReportsPage({ embedded = false }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [period, setPeriod] = useState('6m');
  const [category, setCategory] = useState('All');
  const [hoveredRole, setHoveredRole] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const rangeIssue = dateRangeIssue(from, to);
  const dateFilters = from && to && !rangeIssue ? { from, to } : undefined;
  const dateQueryEnabled = !rangeIssue;

  const userAccounts = useReportQuery(['user-accounts', from, to], ({ signal }) => getUserAccountReport(dateFilters, { signal }), dateQueryEnabled);
  const activeAccounts = useReportQuery('active-accounts', ({ signal }) => getActiveAccountReport({ signal }));
  const stationVerifications = useReportQuery(['station-verifications', from, to], ({ signal }) => getStationVerificationReport(dateFilters, { signal }), dateQueryEnabled);
  const roleDistribution = useReportQuery('user-role-distribution', ({ signal }) => getUserRoleDistributionReport({ signal }));
  const platformGrowth = useReportQuery(['platform-growth', period], ({ signal }) => getPlatformGrowthReport({ period }, { signal }));
  const companyRecruiter = useReportQuery('company-recruiter-network', ({ signal }) => getCompanyRecruiterNetworkReport({ signal }));
  const surveyOverview = useReportQuery('survey-data-overview', ({ signal }) => getSurveyDataOverviewReport({ signal }));
  const careerPopularity = useReportQuery('career-role-popularity', ({ signal }) => getCareerRolePopularityReport({ signal }));

  const userReport = reportOf(userAccounts);
  const userMetrics = userReport?.metrics;
  const activeReport = reportOf(activeAccounts);
  const activeMetrics = activeReport?.metrics;
  const stationReport = reportOf(stationVerifications);
  const stationMetrics = stationReport?.metrics;
  const rolesReport = reportOf(roleDistribution);
  const roleColors = embedded ? DASHBOARD_ROLES : CHART_COLORS;
  const roles = rolesReport?.roles || [];
  const displayedRole = selectedRole ?? hoveredRole;
  const selectedRoleData = roles.find((role) => role.role === displayedRole);
  const growthReport = reportOf(platformGrowth);
  const growthSummary = growthReport?.summary;
  const growthMonths = Number.parseInt(growthReport?.period?.selected, 10);
  const growthPeriodLabel = Number.isFinite(growthMonths) ? `${growthMonths} months` : 'selected period';
  const companyReport = reportOf(companyRecruiter);
  const surveyReport = reportOf(surveyOverview);
  const popularityReport = reportOf(careerPopularity);
  const accessDenied = [
    userAccounts, activeAccounts, stationVerifications, roleDistribution,
    platformGrowth, companyRecruiter, surveyOverview, careerPopularity,
  ].some((query) => query.error?.status === 403);
  const companyItems = companyReport?.topCompanies?.map((item) => ({ name: item.name, recruiters: item.recruiters })) || [];
  if (companyReport?.otherCompaniesRecruiterCount > 0) companyItems.push({ name: 'Others', recruiters: companyReport.otherCompaniesRecruiterCount });
  const topCareerRoles = popularityReport?.items?.slice(0, 5) || [];

  function toggleRoleHighlight(roleName) {
    setHoveredRole(null);
    setSelectedRole((current) => current === roleName ? null : roleName);
  }

  if (accessDenied) {
    return <section className="admin-denied" role="alert">
      <span className="admin-eyebrow">403 · Access denied</span>
      <h1>Report access required</h1>
      <p>Your account does not have permission to view the admin reports.</p>
    </section>;
  }

  return <PageContainer className={`admin-page reports-page${embedded ? ' reports-page--embedded' : ''}`}>
    {!embedded && <>
      <header className="reports-banner"><div><span className="admin-eyebrow">DevAtlas / Admin / Insights</span><h1>Platform reports</h1><p>Read current platform metrics and trends from the reporting API.</p></div><div className="reports-banner__mark" aria-hidden="true"><BarChart3 size={31} /></div></header>
      <section className="reports-toolbar" aria-label="Report filters">
        <div className="reports-toolbar__copy"><span className="reports-toolbar__icon"><CalendarDays size={18} /></span><div><strong>Reporting period</strong><span>UTC dates · up to 366 days</span></div></div>
        <AdminDateRangePicker from={from} to={to} presets label="Custom report date range" onChange={(nextFrom, nextTo) => { setFrom(nextFrom); setTo(nextTo); }} />
      </section>
    </>}
    {embedded && <div className="insight-toolbar">
      <h2>Platform insights</h2>
      <div role="group" aria-label="Filter insights">
        {['All', 'Activity', 'Audience', 'Careers', 'Survey'].map(name =>
          <button type="button" key={name} aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>)}
      </div>
    </div>}
    <div className="reports-grid" data-category={category}>
      <ReportCard id="M01" title={embedded ? 'Registrations' : 'User account statistics'} subtitle="Registration activity and account totals" icon={UsersRound} query={userAccounts} filterIssue={rangeIssue}>
        {userMetrics && (embedded ? <PeriodStats current={userMetrics.newRegisteredUsers} previous={userMetrics.previousPeriodNewRegisteredUsers} change={userMetrics.registrationGrowthRatePercent} detail={number(userMetrics.totalRegisteredUsers) + " registered · " + number(userMetrics.guestAccounts) + " guests"} /> : <div className="report-content"><div className="atlas-report-total"><b>{number(userMetrics.totalRegisteredUsers)} registered users</b><span>{number(userMetrics.guestAccounts)} guest accounts</span></div>
          <small>{userReport.period?.from || 'Last 30 days'} – {userReport.period?.to || 'today'} UTC</small>
          <Comparison items={[[ 'New registrations', userMetrics.newRegisteredUsers ], [ 'Previous period', userMetrics.previousPeriodNewRegisteredUsers ]]}/>
          <div className="report-card__foot"><Growth direction={userMetrics.growthDirection} percent={userMetrics.registrationGrowthRatePercent} /></div></div>)}
      </ReportCard>

      <ReportCard id="M02" title={embedded ? 'Account activation' : 'Active account statistics'} subtitle="Enabled registered accounts, regardless of recent sign-in" icon={Activity} query={activeAccounts}>
        {activeMetrics && (embedded ? <ActivityGauge metrics={activeMetrics} /> : <div className="report-content"><Comparison items={[[ 'Active accounts', activeMetrics.activeAccounts ], [ 'Inactive accounts', activeMetrics.inactiveAccounts ]]}/><div className="report-rate"><span>Activation rate</span><strong>{activeMetrics.activationRatePercent == null ? '—' : `${number(activeMetrics.activationRatePercent, 2)}%`}</strong><small>{number(activeMetrics.totalAccounts)} registered accounts</small></div></div>)}
      </ReportCard>

      <ReportCard id="M03" title={embedded ? 'Station verifications' : 'Station verification statistics'} subtitle="Verified user-station progress records" icon={ShieldCheck} query={stationVerifications} filterIssue={rangeIssue}>
        {stationMetrics && (embedded ? <PeriodStats current={stationMetrics.currentPeriodVerifications} previous={stationMetrics.previousPeriodVerifications} change={stationMetrics.verificationGrowthRatePercent} detail={"All-time verifications · " + number(stationMetrics.totalStationVerifications)} /> : <div className="report-content"><div className="atlas-report-total"><b>{number(stationMetrics.totalStationVerifications)} total verifications</b></div>
          <Comparison items={[[ 'Current period', stationMetrics.currentPeriodVerifications ], [ 'Previous period', stationMetrics.previousPeriodVerifications ]]}/>
          <div className="report-card__foot"><Growth direction={stationMetrics.growthDirection} percent={stationMetrics.verificationGrowthRatePercent} /><span>Verified progress records, not quiz attempts</span></div></div>)}
      </ReportCard>

      <ReportCard id="M05" title="User role distribution" subtitle="Select a role to highlight it in the chart" icon={UsersRound} query={roleDistribution}>
        {rolesReport && <div className="report-content report-role-layout">{roles.length ? <>
          <div className="report-chart report-chart--donut">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart key={embedded ? 'dashboard' : selectedRole ?? 'all-roles'}>
                <Pie
                  onMouseEnter={embedded && !selectedRole ? (_, index) => setHoveredRole(roles[index].role) : undefined}
                  onMouseLeave={embedded ? () => setHoveredRole(null) : undefined}
                  onClick={embedded ? (_, index) => toggleRoleHighlight(roles[index].role) : undefined}
                  data={roles}
                  dataKey="count"
                  nameKey="role"
                  innerRadius="58%"
                  outerRadius="82%"
                  paddingAngle={0}
                  minAngle={1}
                  isAnimationActive={!embedded}
                  animationBegin={0}
                  animationDuration={650}
                  animationEasing="ease-out"
                >
                  {roles.map((role, index) => <Cell
                    key={role.role}
                    fill={roleColors[index % roleColors.length]}
                    className={embedded && displayedRole === role.role ? 'role-sector-active' : undefined}
                    style={embedded ? { opacity: displayedRole && displayedRole !== role.role ? 0.32 : 1 } : undefined}
                    fillOpacity={!embedded && selectedRole && selectedRole !== role.role ? 0.16 : 1}
                    stroke="#fff"
                    strokeWidth={1}
                  />)}
                </Pie>
                {!embedded && <Tooltip content={<RoleDistributionTooltip />} position={{ x: 0, y: -36 }}
                  allowEscapeViewBox={{ y: true }} wrapperStyle={{ zIndex: 2, width: '100%' }} />}
              </PieChart>
            </ResponsiveContainer>
            <div className="report-donut-total" aria-live="polite">
              <strong>{number(selectedRoleData?.count ?? rolesReport.totalIncludedUsers)}</strong>
              {embedded && selectedRoleData ? <span>{selectedRoleData.percentage == null ? '—' : number(selectedRoleData.percentage, 2) + '%'}</span>
                : <span>{selectedRoleData ? (selectedRoleData.role === 'administrator' ? 'Administrators' : `${selectedRoleData.role[0].toUpperCase()}${selectedRoleData.role.slice(1)}s`) : 'users'}</span>}
            </div>
          </div>
          <div className="report-role-legend">
            <div className="report-role-legend__header">
              <span>Highlight a role</span>
              {(embedded || selectedRole) && <button type="button" style={{ visibility: selectedRole ? 'visible' : 'hidden' }} onClick={() => setSelectedRole(null)}>Clear highlight</button>}
            </div>
            {roles.map((role, index) => {
              const highlighted = displayedRole === role.role;
              const dimmed = selectedRole && !highlighted;
              return <button className={`report-role-legend__item${highlighted ? ' is-highlighted' : ''}${dimmed ? ' is-dimmed' : ''}`} type="button" key={role.role} aria-pressed={selectedRole === role.role}
                onMouseEnter={embedded && !selectedRole ? () => setHoveredRole(role.role) : undefined}
                onMouseLeave={embedded ? () => setHoveredRole(null) : undefined}
                onClick={() => toggleRoleHighlight(role.role)}>
                <i style={{ '--role-color': roleColors[index % roleColors.length] }} />
                <span>{role.role === 'administrator' ? 'Administrators' : `${role.role[0].toUpperCase()}${role.role.slice(1)}s`}</span>
                <strong>{number(role.count)}</strong>
                <small>{role.percentage == null ? '—' : `${number(role.percentage, 2)}%`}</small>
              </button>;
            })}
          </div>
        </> : <p className="report-empty">No role data was returned.</p>}</div>}
      </ReportCard>

      <ReportCard id="M06" controls={embedded && <div className="month-period" role="group" aria-label="Registration period">
        {['3m','6m','12m'].map(value => <button type="button" key={value} aria-pressed={period === value}
          onClick={() => setPeriod(value)}>{value}</button>)}
      </div>} title="Registrations vs. average" subtitle="New accounts across complete UTC calendar months" icon={BarChart3} query={platformGrowth} className="report-section--wide">
        {growthReport && (embedded ? <MonthColumns key={period} report={growthReport} users={userMetrics?.totalRegisteredUsers}
          generatedAt={userReport?.generatedAt} pending={userAccounts.isPending} /> : <div className="report-content">
          <div className="report-growth-summary">
            <div className="report-growth-stat report-growth-stat--trend">
              <span>Registration growth · {growthPeriodLabel}</span>
              <strong className={`report-growth-stat__value report-growth-stat__value--${growthSummary?.growthDirection || 'neutral'}`}>
                {growthSummary?.growthRatePercent == null ? '—' : `${growthSummary.growthDirection === 'increase' ? '+' : growthSummary.growthDirection === 'decrease' ? '−' : ''}${number(Math.abs(growthSummary.growthRatePercent), 1)}%`}
              </strong>
              <small>{growthSummary?.growthRatePercent == null ? 'No previous-period baseline' : `vs previous ${growthPeriodLabel}`}</small>
            </div>
            <div className="report-growth-stat report-growth-stat--average">
              <span>Avg. new users per month</span>
              <strong className="report-growth-stat__value">{number(growthSummary?.averageMonthlyRegistrations)}</strong>
              <small>Across the selected period</small>
            </div>
          </div>
          <div className="report-chart report-chart--growth">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={growthReport.chart || []} margin={{ top: 8, right: 8, bottom: 2, left: 0 }}>
                <CartesianGrid stroke="#eee7e9" vertical={false} />
                <XAxis dataKey="month" tickFormatter={month => formatDate(month + '-01', { month: 'short' })} tick={{ fill: '#665460', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis width={38} tick={{ fill: '#665460', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<GrowthTooltip />} cursor={{ fill: '#f9f4f2' }} />
                <Bar dataKey="newRegistrations" name="New registrations" radius={[6, 6, 0, 0]} maxBarSize={38}>
                  {growthReport.chart?.map(row => <Cell key={row.month} fill={row.newRegistrations >= growthSummary?.averageMonthlyRegistrations ? '#08766b' : '#b33055'} />)}
                </Bar>
                {growthSummary?.averageMonthlyRegistrations != null && <ReferenceLine y={growthSummary.averageMonthlyRegistrations} stroke="#462638" strokeDasharray="4 3" />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>)}
      </ReportCard>

      <ReportCard id="M07" title={embedded ? 'Recruiters by company' : 'Company and recruiter network'} subtitle="Registered companies and assigned recruiter counts" icon={Building2} query={companyRecruiter}>
        {companyReport && (embedded ? <Rankings summary={companyReport.summary} items={companyItems.map(item => [item.name, item.recruiters])} /> : <div className="report-content">{companyItems.length ? <div className="report-chart report-chart--companies"><ResponsiveContainer width="100%" height="100%"><BarChart data={companyItems} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}><CartesianGrid stroke="#eee7e9" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fill: '#75666d', fontSize: 11 }} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" width={88} tick={{ fill: '#59434d', fontSize: 11 }} tickLine={false} axisLine={false} /><Tooltip cursor={{ fill: '#f8f1f3' }} content={<CompanyTooltip />} /><Bar dataKey="recruiters" radius={[0, 5, 5, 0]} maxBarSize={22}>{companyItems.map((company, index) => <Cell key={company.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div> : <p className="report-empty">No companies were returned.</p>}</div>)}
      </ReportCard>

      <ReportCard id="M08" title={embedded ? 'Survey coverage' : 'Survey data overview'} subtitle="Imported professional survey dataset" icon={BarChart3} query={surveyOverview}>
        {surveyReport && (embedded ? <SurveyStrip metrics={surveyReport.metrics} /> : <div className="report-content"><div className="report-metrics report-metrics--five"><Metric label="Professional responses" value={number(surveyReport.metrics?.totalProfessionalResponses)} /><Metric label="Survey editions" value={number(surveyReport.metrics?.surveyEditions)} /><Metric label="Countries covered" value={number(surveyReport.metrics?.countriesCovered)} /><Metric label="Technologies covered" value={number(surveyReport.metrics?.technologiesCovered)} /><Metric label="Average responses per edition" value={number(surveyReport.metrics?.averageResponsesPerEdition)} /></div></div>)}
      </ReportCard>

      <ReportCard id="D01" title="Career role popularity" subtitle="Profile interests, not account permissions; users can choose multiple roles" icon={BriefcaseBusiness} query={careerPopularity} className="report-section--double">
        {popularityReport && <div className="report-content">
          {!embedded && <div className="report-card__foot"><span>Users with career interests</span><strong>{number(popularityReport.population?.usersWithCareerInterests)}</strong></div>}
          {embedded ? <Rankings
            metrics={[
              ['Interested users', popularityReport.population?.usersWithCareerInterests],
              ['Roles selected', popularityReport.items?.filter(item => item.interestedUsers > 0).length],
              ['Total roles', popularityReport.items?.length],
            ]}
            items={topCareerRoles.map(item => [item.careerRole, item.interestedUsers, item.percentage])}
          /> : topCareerRoles.length > 0 && <div className="report-chart report-chart--career"><ResponsiveContainer width="100%" height="100%"><BarChart data={topCareerRoles} layout="vertical" margin={{ top: 2, right: 18, bottom: 0, left: 12 }}><CartesianGrid stroke="#eee7e9" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fill: '#75666d', fontSize: 11 }} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="careerRole" width={145} tick={{ fill: '#59434d', fontSize: 11 }} tickLine={false} axisLine={false} /><Tooltip cursor={{ fill: '#f8f1f3' }} content={<CareerRoleTooltip />} /><Bar dataKey="interestedUsers" radius={[0, 5, 5, 0]} maxBarSize={24}>{topCareerRoles.map((item, index) => <Cell key={item.careerRoleId} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div>}
          <RoleDetails embedded={embedded} count={popularityReport.items?.length ?? 0}>{popularityReport.items?.length ? <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Rank</th><th>Career role</th><th>Interested users</th><th>Share of interested users</th></tr></thead><tbody>{popularityReport.items.map((item) => <tr key={item.careerRoleId}><td>{number(item.rank)}</td><td>{item.careerRole}</td><td>{number(item.interestedUsers)}</td><td>{number(item.percentage, 1)}%</td></tr>)}</tbody></table></div> : <p className="report-empty">No career roles were returned.</p>}<p className="report-footnote">The table includes every career role. Shares can total more than 100% because profiles can select multiple interests.</p></RoleDetails></div>}
      </ReportCard>
    </div>
  </PageContainer>;
}
