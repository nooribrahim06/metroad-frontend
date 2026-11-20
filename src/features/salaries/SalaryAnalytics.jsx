import { useState } from 'react';
import { Activity, BarChart3, CircleDollarSign, Layers3, SlidersHorizontal, Users } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ApiError } from '../../shared/api/client';
import { EmptyState, ErrorState, LoadingState, PageContainer, Select } from '../../shared/components';
import { apiConfig } from '../../shared/api/config';
import { formatNumber, formatSalary } from './format';
import { useSalaryAnalytics } from './analyticsHooks';
import './salary-analytics.css';

const yearOptions = [
  { value: '', label: 'All years' },
  { value: '2024', label: '2024' },
  { value: '2025', label: '2025' },
  { value: '2026', label: '2026' },
];
const trendYearOptions = [{ value: '', label: 'All available years' }, ...yearOptions.slice(1)];
const shortSalary = (value) => typeof value !== 'number' || !Number.isFinite(value) ? ''
  : value === 0 ? '$0' : `$${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value / 1000)}k`;
const filterOptions = {
  country: [{ value: '', label: 'All countries' }, { value: 'EGY', label: 'Egypt' }],
  role: [
    { value: '', label: 'All career roles' },
    { value: 'backend', label: 'Backend' },
    { value: 'frontend', label: 'Frontend' },
    { value: 'devops', label: 'DevOps' },
    { value: 'ai', label: 'AI / ML' },
  ],
  technology: [
    { value: '', label: 'All technologies' },
    { value: '47', label: 'Python' },
    { value: '61', label: 'PostgreSQL' },
  ],
  orgSize: [
    { value: '', label: 'All organization sizes' },
    { value: '3', label: 'Organization size group 3 · temporary' },
  ],
};

function FilterPanel({ filters, onApply }) {
  const [draft, setDraft] = useState(filters);
  function changeFilter(key, value) {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (key === 'fromYear' && value && current.toYear && Number(current.toYear) < Number(value)) next.toYear = value;
      if (key === 'toYear' && value && current.fromYear && Number(current.fromYear) > Number(value)) next.fromYear = value;
      return next;
    });
  }
  const fromOptions = trendYearOptions.filter((option) => !option.value || !draft.toYear || Number(option.value) <= Number(draft.toYear));
  const toOptions = trendYearOptions.filter((option) => !option.value || !draft.fromYear || Number(option.value) >= Number(draft.fromYear));
  const selectFields = [
    { key: 'year', label: 'Survey year', options: yearOptions },
    { key: 'country', label: 'Country', options: filterOptions.country },
    { key: 'role', label: 'Career role', options: filterOptions.role },
    { key: 'technology', label: 'Technology', options: filterOptions.technology },
    { key: 'orgSize', label: 'Organization size', options: filterOptions.orgSize },
    { key: 'fromYear', label: 'Trend from', options: fromOptions },
    { key: 'toYear', label: 'Trend to', options: toOptions },
  ];
  return <form className="analytics-filters" onSubmit={(event) => { event.preventDefault(); onApply(draft); }}>
    <div className="analytics-filters__heading"><SlidersHorizontal size={18} aria-hidden="true" /><div><h2>Choose a cohort</h2><p>Combine any of these choices to focus on a group of survey respondents.</p></div></div>
    <div className="analytics-filter-grid">
      {selectFields.map(({ key, label, options }) => <Select key={key} className="analytics-filter-select"
        label={label} value={draft[key]} options={options} onChange={(value) => changeFilter(key, value)} />)}
    </div>
    <div className="analytics-filter-actions"><span>Some filter choices are examples for this preview; available options may change with the survey data.</span><button type="submit">Apply filters</button></div>
  </form>;
}

function Panel({ title, subtitle, icon: Icon, className = '', children }) {
  return <section className={`analytics-panel ${className}`}>
    <div className="analytics-panel__heading"><div className="analytics-panel__icon"><Icon size={18} aria-hidden="true" /></div><div><h2>{title}</h2><p>{subtitle}</p></div></div>
    {children}
  </section>;
}

function SampleCaption({ size, suppressed }) {
  return <p className="analytics-caption">{formatNumber(size)} respondents{suppressed ? ' · values suppressed for sample size' : ''}</p>;
}

function SalaryTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return <div className="analytics-tooltip"><strong>{row.bracketLabel ? `Experience ${row.bracketLabel}` : `Survey ${label}`}</strong>
    <span>{row.suppressed ? 'Insufficient data' : `${formatSalary(row.medianSalary ?? row.chartSalary)} median salary`}</span>
    <small>{formatNumber(row.sampleSize)} respondents{row.suppressed ? ' · value suppressed' : ''}</small>
  </div>;
}

function TechnologyTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return <div className="analytics-tooltip"><strong>{row.techName}</strong>
    <span>{row.percentage}% of category respondents</span>
    <small>{formatNumber(row.respondents)} respondents · {formatNumber(row.denominator)} answered</small>
  </div>;
}

function PercentilePanel({ data }) {
  const { p25, median, p75, sampleSize, suppressed } = data;
  const hasPercentiles = p25 !== null && median !== null && p75 !== null;
  const position = (value) => p75 > 0 && value !== null ? `${Math.max(0, Math.min(100, (value / p75) * 100))}%` : '0%';
  const range = { left: position(p25), width: p75 > 0 && p25 !== null ? `${Math.max(0, 100 - (p25 / p75) * 100)}%` : '100%' };
  return <Panel title="Salary distribution" subtitle="Annual compensation · USD" icon={CircleDollarSign} className="analytics-panel--distribution">
    {suppressed ? <div className="analytics-suppressed"><strong>Not enough responses</strong><span>Reliable salary statistics are hidden for this cohort.</span></div>
      : <div className="analytics-percentiles">
        <div className="analytics-percentile-values"><div><span>25th percentile</span><strong>{formatSalary(p25)}</strong></div><div className="is-median"><span>Median</span><strong>{formatSalary(median)}</strong></div><div><span>75th percentile</span><strong>{formatSalary(p75)}</strong></div></div>
        <div className="analytics-percentile-plot">{hasPercentiles ? <>
          <div className="analytics-range" role="img" aria-label={`Interquartile range from ${formatSalary(p25)} to ${formatSalary(p75)}; median ${formatSalary(median)}`}>
            <span className="analytics-range__line" style={{ left: range.left, width: range.width }} /><span className="analytics-range__median" style={{ left: position(median) }} />
          </div>
          <div className="analytics-range-labels"><span style={{ left: position(p25) }}>P25</span><span style={{ left: position(median) }}>Median</span><span style={{ left: '100%' }}>P75</span></div>
          <div className="analytics-range-scale"><span>$0</span><span>{formatSalary(p75)}</span></div>
          <p className="analytics-range-note">The scale runs from $0 to P75. The band shows P25–P75; the marker shows the median.</p>
        </> : <p className="analytics-range-note">Percentile plot unavailable for this response.</p>}</div>
      </div>}
    <SampleCaption size={sampleSize} suppressed={suppressed} />
  </Panel>;
}

function ChartEmpty({ children = 'No data is available for these filters.' }) {
  return <div className="analytics-chart-empty">{children}</div>;
}

function ExperiencePanel({ data }) {
  const rows = data.groups.map((group) => ({ ...group, chartSalary: group.suppressed ? null : group.medianSalary }));
  const chartMax = Math.max(1, ...rows.map((row) => row.chartSalary ?? 0)) * 1.18;
  return <Panel title="Salary by experience" subtitle="Median annual USD by experience bracket" icon={BarChart3}>
    {rows.length ? <div className="analytics-chart">
      <ResponsiveContainer width="100%" height={Math.max(220, rows.length * 48)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 58, left: 4, bottom: 0 }} barCategoryGap="32%">
          <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis type="number" domain={[0, chartMax]} tickFormatter={shortSalary} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="bracketLabel" width={58} interval={0} reversed tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip content={<SalaryTooltip />} />
          <Bar dataKey="chartSalary" radius={[0, 5, 5, 0]} isAnimationActive={false}>
            {rows.map((row) => <Cell key={row.bracketId} fill={row.chartSalary === null ? 'var(--color-border-strong)' : 'var(--color-primary)'} />)}
            <LabelList dataKey="chartSalary" position="right" formatter={shortSalary} fill="var(--color-text)" fontSize={11} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div> : <ChartEmpty />}
    <div className="analytics-group-list">{rows.map((row) => <span key={row.bracketId}>{row.bracketLabel}{row.seniorityLabel ? ` · ${row.seniorityLabel}` : ''}: {row.suppressed ? 'Insufficient data' : `${formatNumber(row.sampleSize)} respondents`}</span>)}</div>
  </Panel>;
}

function TrendPanel({ data }) {
  const rows = data.years.map((point) => ({ ...point, chartSalary: point.suppressed ? null : point.medianSalary }));
  return <Panel title="Salary trend" subtitle="Median annual compensation over survey years" icon={Activity}>
    {rows.length ? <div className="analytics-chart">
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={rows} margin={{ top: 22, right: 18, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis dataKey="year" tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis width={58} domain={[0, 'dataMax']} tickFormatter={shortSalary} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip content={<SalaryTooltip />} />
          <Line type="monotone" dataKey="chartSalary" stroke="var(--color-primary)" strokeWidth={3} connectNulls={false} dot={{ r: 5, fill: 'var(--color-primary)' }} activeDot={{ r: 7 }} isAnimationActive={false}>
            <LabelList dataKey="chartSalary" position="top" formatter={shortSalary} fill="var(--color-text)" fontSize={11} />
          </Line>
        </LineChart>
      </ResponsiveContainer>
    </div> : <ChartEmpty />}
    <div className="analytics-group-list analytics-group-list--counts">{rows.map((row) => <span key={row.year}>{row.year}: {formatNumber(row.sampleSize)} respondents{row.suppressed ? ' · salary suppressed' : ''}</span>)}</div>
  </Panel>;
}

function TechnologiesPanel({ data }) {
  const rows = data.technologies;
  return <Panel title="Top technologies" subtitle="Respondents who have worked with each technology" icon={Layers3} className="analytics-panel--wide">
    {rows.length ? <div className="analytics-chart analytics-chart--tech">
      <ResponsiveContainer width="100%" height={Math.max(240, rows.length * 42)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 52, left: 12, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis type="number" domain={[0, 'dataMax']} tickFormatter={(value) => `${value}%`} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="techName" width={116} tick={{ fill: 'var(--color-text)', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip content={<TechnologyTooltip />} />
          <Bar dataKey="percentage" fill="var(--color-primary)" radius={[0, 5, 5, 0]} isAnimationActive={false}>
            <LabelList dataKey="percentage" position="right" formatter={(value) => `${value}%`} fill="var(--color-text)" fontSize={11} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div> : <ChartEmpty>No technologies match this cohort.</ChartEmpty>}
    {rows.length > 0 && <div className="analytics-tech-counts" aria-label="Technology respondent counts">
      {rows.map((item) => <div key={item.techId}><span>{item.techName}</span><span>{formatNumber(item.respondents)} / {formatNumber(item.denominator)} respondents</span></div>)}
    </div>}
    <p className="analytics-caption"><strong>{formatNumber(data.cohortSize)}</strong> respondents in cohort. Percentages use category-specific denominators; respondents may use multiple technologies.</p>
  </Panel>;
}

function AnalyticsContent({ data }) {
  return <div className="analytics-grid">
    <PercentilePanel data={data.distribution} />
    <ExperiencePanel data={data.experience} />
    <TrendPanel data={data.trend} />
    <TechnologiesPanel data={data.technologies} />
  </div>;
}

function AnalyticsState({ query }) {
  if (query.isPending) return <LoadingState message="Loading salary and career analytics…" />;
  if (query.error) return <ErrorState title="Analytics could not be loaded" message={query.error.message} onRetry={() => query.refetch()} />;
  if (!query.data) return <EmptyState title="No analytics available" explanation="Try a different cohort or clear some filters." />;
  return <AnalyticsContent data={query.data} />;
}

export function SalaryAnalytics() {
  const query = useSalaryAnalytics();
  return <PageContainer className="salary-analytics-page">
    <nav className="analytics-navigation" aria-label="Salary pages">
      <NavLink to={`/salaries/analytics${query.search}`}>Career insights</NavLink>
      <NavLink to={`/salaries/compare${query.search}`}>Compare careers</NavLink>
      <NavLink to={`/salaries/sources${query.search}`}>Sources &amp; methodology</NavLink>
    </nav>
    <header className="analytics-header">
      <p className="analytics-eyebrow">CAREER INSIGHTS / SURVEY ANALYTICS</p>
      <h1>Salary, with <em>context.</em></h1>
      <p>Explore annual compensation and technology trends for surveyed developers. Figures describe respondents in the selected cohort.</p>
      <div className="analytics-context"><span><CircleDollarSign size={16} /> Annual compensation in USD</span><span><Users size={16} /> Sample size shown with every result</span><span>Technology means “have worked with”</span></div>
    </header>
    {apiConfig.useMocks && <aside className="analytics-demo-notice"><strong>Sample data preview</strong><span>Figures below are illustrative mock responses, not published survey results.</span></aside>}
    <FilterPanel key={JSON.stringify(query.filters)} filters={query.filters} onApply={query.applyFilters} />
    {query.isFetching && !query.isPending && <p className="analytics-refreshing" role="status">Updating analytics…</p>}
    <AnalyticsState query={query} />
    <p className="analytics-footnote">Survey statistics describe groups of respondents; they are not salary guarantees. Suppressed values remain hidden, and missing values are never shown as zero.</p>
  </PageContainer>;
}
