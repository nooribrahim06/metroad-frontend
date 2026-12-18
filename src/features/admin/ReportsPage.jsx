import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, BriefcaseBusiness, Building2, CalendarDays, CircleAlert, RefreshCw, ShieldCheck, UsersRound } from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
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

const CHART_COLORS = ['#d94666', '#f08a36', '#168f86', '#4f6bed', '#9254c8', '#e76f51', '#4e9f70', '#bd8b19'];
const ROLE_COLORS = CHART_COLORS;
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
  return <div className="report-chart-tooltip"><strong>{title}</strong><span>{number(role.count)} accounts</span><small>{role.percentage == null ? 'Share unavailable' : `${number(role.percentage, 2)}% of registered accounts`}</small></div>;
}

function GrowthTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const title = formatDate(`${row.month}-01`, { month: 'long', year: 'numeric' });
  return <div className="report-chart-tooltip"><strong>{title}</strong><span>Cumulative registrations: {number(row.cumulativeRegistrations)}</span><span>New registrations: {number(row.newRegistrations)}</span></div>;
}

function GrowthChartDot({ cx, cy, r = 4 }) {
  return <circle cx={cx} cy={cy} r={r} fill="#c82f59" stroke="none" opacity={1} />;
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

function ReportCard({ title, subtitle, icon, query, filterIssue, children, className = '' }) {
  return <article className={`report-section ${className}`}>
    <ReportHeading title={title} subtitle={subtitle} icon={icon} />
    <QueryPanel query={query} filterIssue={filterIssue}>{children}</QueryPanel>
  </article>;
}

export function ReportsPage({ embedded = false }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const period = '6m';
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
  const roles = rolesReport?.roles || [];
  const selectedRoleData = roles.find((role) => role.role === selectedRole);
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
    <div className="reports-grid">
      <ReportCard id="M01" title="User account statistics" subtitle="Registration activity and account totals" icon={UsersRound} query={userAccounts} filterIssue={rangeIssue}>
        {userMetrics && <div className="report-content"><div className="report-metrics report-metrics--three"><Metric label="Registered users" value={number(userMetrics.totalRegisteredUsers)} /><Metric label="New registrations" value={number(userMetrics.newRegisteredUsers)} detail={`${userReport.period?.from || 'Last 30 days'} – ${userReport.period?.to || 'today'} UTC`} /><Metric label="Guest accounts" value={number(userMetrics.guestAccounts)} /></div><div className="report-card__foot"><Growth direction={userMetrics.growthDirection} percent={userMetrics.registrationGrowthRatePercent} /><span>Previous period: {number(userMetrics.previousPeriodNewRegisteredUsers)}</span></div></div>}
      </ReportCard>

      <ReportCard id="M02" title="Active account statistics" subtitle="Enabled registered accounts, regardless of recent sign-in" icon={Activity} query={activeAccounts}>
        {activeMetrics && <div className="report-content"><div className="report-metrics report-metrics--two"><Metric label="Active accounts" value={number(activeMetrics.activeAccounts)} /><Metric label="Inactive accounts" value={number(activeMetrics.inactiveAccounts)} /></div><div className="report-rate"><span>Activation rate</span><strong>{activeMetrics.activationRatePercent == null ? '—' : `${number(activeMetrics.activationRatePercent, 2)}%`}</strong><small>{number(activeMetrics.totalAccounts)} registered accounts</small></div></div>}
      </ReportCard>

      <ReportCard id="M03" title="Station verification statistics" subtitle="Verified user-station progress records" icon={ShieldCheck} query={stationVerifications} filterIssue={rangeIssue}>
        {stationMetrics && <div className="report-content"><div className="report-metrics report-metrics--three"><Metric label="All verifications" value={number(stationMetrics.totalStationVerifications)} /><Metric label="Current period" value={number(stationMetrics.currentPeriodVerifications)} /><Metric label="Previous period" value={number(stationMetrics.previousPeriodVerifications)} /></div><div className="report-card__foot"><Growth direction={stationMetrics.growthDirection} percent={stationMetrics.verificationGrowthRatePercent} /><span>Verified progress records, not quiz attempts</span></div></div>}
      </ReportCard>

      <ReportCard id="M05" title="User role distribution" subtitle="Select a role to highlight it in the chart" icon={UsersRound} query={roleDistribution}>
        {rolesReport && <div className="report-content report-role-layout">{roles.length ? <>
          <div className="report-chart report-chart--donut">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart key={selectedRole ?? 'all-roles'}>
                <Pie
                  data={roles}
                  dataKey="count"
                  nameKey="role"
                  innerRadius="58%"
                  outerRadius="82%"
                  paddingAngle={0}
                  minAngle={1}
                  isAnimationActive
                  animationBegin={0}
                  animationDuration={650}
                  animationEasing="ease-out"
                >
                  {roles.map((role, index) => <Cell
                    key={role.role}
                    fill={ROLE_COLORS[index % ROLE_COLORS.length]}
                    fillOpacity={selectedRole && selectedRole !== role.role ? 0.16 : 1}
                    stroke="#fff"
                    strokeWidth={1}
                  />)}
                </Pie>
                <Tooltip content={<RoleDistributionTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="report-donut-total">
              <strong>{number(selectedRoleData?.count ?? rolesReport.totalIncludedUsers)}</strong>
              <span>{selectedRoleData ? (selectedRoleData.role === 'administrator' ? 'Administrators' : `${selectedRoleData.role[0].toUpperCase()}${selectedRoleData.role.slice(1)}s`) : 'users'}</span>
            </div>
          </div>
          <div className="report-role-legend">
            <div className="report-role-legend__header">
              <span>Highlight a role</span>
              {selectedRole && <button type="button" onClick={() => setSelectedRole(null)}>Clear highlight</button>}
            </div>
            {roles.map((role, index) => {
              const highlighted = selectedRole === role.role;
              const dimmed = selectedRole && !highlighted;
              return <button className={`report-role-legend__item${highlighted ? ' is-highlighted' : ''}${dimmed ? ' is-dimmed' : ''}`} type="button" key={role.role} aria-pressed={highlighted} onClick={() => toggleRoleHighlight(role.role)}>
                <i style={{ '--role-color': ROLE_COLORS[index % ROLE_COLORS.length] }} />
                <span>{role.role === 'administrator' ? 'Administrators' : `${role.role[0].toUpperCase()}${role.role.slice(1)}s`}</span>
                <strong>{number(role.count)}</strong>
                <small>{role.percentage == null ? '—' : `${number(role.percentage, 2)}%`}</small>
              </button>;
            })}
          </div>
        </> : <p className="report-empty">No role data was returned.</p>}</div>}
      </ReportCard>

      <ReportCard id="M06" title="Platform growth" subtitle="New accounts across complete UTC calendar months" icon={BarChart3} query={platformGrowth} className="report-section--wide">
        {growthReport && <div className="report-content">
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
          <div className="report-chart report-chart--growth"><ResponsiveContainer width="100%" height="100%"><AreaChart data={growthReport.chart || []} margin={{ top: 5, right: 8, bottom: 2, left: 0 }}><defs><linearGradient id="cumulativeGrowthFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#df4569" stopOpacity={0.3} /><stop offset="95%" stopColor="#df4569" stopOpacity={0.025} /></linearGradient></defs><CartesianGrid stroke="#eee7e9" vertical={false} /><XAxis dataKey="month" type="category" interval="preserveStartEnd" tickFormatter={(month) => formatDate(`${month}-01`, { month: 'short' })} minTickGap={12} tick={{ fill: '#75666d', fontSize: 11 }} tickLine={false} axisLine={false} /><YAxis domain={[0, (dataMax) => Math.max(1000, Math.ceil(dataMax / 1000) * 1000)]} tickFormatter={(value) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 0 }).format(value)} tick={{ fill: '#a34754', fontSize: 11 }} tickLine={false} axisLine={false} width={42} /><Tooltip content={<GrowthTooltip />} /><Area type="linear" dataKey="cumulativeRegistrations" name="Cumulative registrations" baseValue={0} stroke="#c82f59" strokeWidth={3} fill="url(#cumulativeGrowthFill)" dot={GrowthChartDot} activeDot={GrowthChartDot} /></AreaChart></ResponsiveContainer></div>
        </div>}
      </ReportCard>

      <ReportCard id="M07" title="Company and recruiter network" subtitle="Registered companies and assigned recruiter counts" icon={Building2} query={companyRecruiter}>
        {companyReport && <div className="report-content">{companyItems.length ? <div className="report-chart report-chart--companies"><ResponsiveContainer width="100%" height="100%"><BarChart data={companyItems} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}><CartesianGrid stroke="#eee7e9" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fill: '#75666d', fontSize: 11 }} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="name" width={88} tick={{ fill: '#59434d', fontSize: 11 }} tickLine={false} axisLine={false} /><Tooltip cursor={{ fill: '#f8f1f3' }} content={<CompanyTooltip />} /><Bar dataKey="recruiters" radius={[0, 5, 5, 0]} maxBarSize={22}>{companyItems.map((company, index) => <Cell key={company.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div> : <p className="report-empty">No companies were returned.</p>}</div>}
      </ReportCard>

      <ReportCard id="M08" title="Survey data overview" subtitle="Imported professional survey dataset" icon={BarChart3} query={surveyOverview}>
        {surveyReport && <div className="report-content"><div className="report-metrics report-metrics--five"><Metric label="Professional responses" value={number(surveyReport.metrics?.totalProfessionalResponses)} /><Metric label="Survey editions" value={number(surveyReport.metrics?.surveyEditions)} /><Metric label="Countries covered" value={number(surveyReport.metrics?.countriesCovered)} /><Metric label="Technologies covered" value={number(surveyReport.metrics?.technologiesCovered)} /><Metric label="Average responses per edition" value={number(surveyReport.metrics?.averageResponsesPerEdition)} /></div></div>}
      </ReportCard>

      <ReportCard id="D01" title="Career role popularity" subtitle="Profile interests, not account permissions; users can choose multiple roles" icon={BriefcaseBusiness} query={careerPopularity} className="report-section--double">
        {popularityReport && <div className="report-content"><div className="report-card__foot"><span>Users with career interests</span><strong>{number(popularityReport.population?.usersWithCareerInterests)}</strong></div>{topCareerRoles.length > 0 && <div className="report-chart report-chart--career"><ResponsiveContainer width="100%" height="100%"><BarChart data={topCareerRoles} layout="vertical" margin={{ top: 2, right: 18, bottom: 0, left: 12 }}><CartesianGrid stroke="#eee7e9" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fill: '#75666d', fontSize: 11 }} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="careerRole" width={145} tick={{ fill: '#59434d', fontSize: 11 }} tickLine={false} axisLine={false} /><Tooltip cursor={{ fill: '#f8f1f3' }} content={<CareerRoleTooltip />} /><Bar dataKey="interestedUsers" radius={[0, 5, 5, 0]} maxBarSize={24}>{topCareerRoles.map((item, index) => <Cell key={item.careerRoleId} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div>}{popularityReport.items?.length ? <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Rank</th><th>Career role</th><th>Interested users</th><th>Share of interested users</th></tr></thead><tbody>{popularityReport.items.map((item) => <tr key={item.careerRoleId}><td>{number(item.rank)}</td><td>{item.careerRole}</td><td>{number(item.interestedUsers)}</td><td>{number(item.percentage, 1)}%</td></tr>)}</tbody></table></div> : <p className="report-empty">No career roles were returned.</p>}<p className="report-footnote">The table includes every career role. Shares can total more than 100% because profiles can select multiple interests.</p></div>}
      </ReportCard>
    </div>
  </PageContainer>;
}
