import { useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, ChevronDown, CircleDollarSign, Database, Layers3, SlidersHorizontal, TrendingUp, Users } from 'lucide-react';
import {
  Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { EmptyState, ErrorState, LoadingState, PageContainer, Select } from '../../shared/components';
import { formatNumber, formatSalary } from './format';
import { useSalaryAnalytics } from './analyticsHooks';
import { useInsightFilters } from './insightFiltersHooks';
import { makeInsightFilterOptions } from './insightFiltersApi';
import { TechnologyIcon } from './components/TechnologyIcon';
import { technologyIconUrl } from './components/technologyIconRegistry';
import { usePico } from '../pico';
import './salary-analytics.css';

const shortSalary = (value) => typeof value !== 'number' || !Number.isFinite(value) ? ''
  : value === 0 ? '$0' : `$${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value / 1000)}k`;

function salaryAxis(maxValue) {
  const step = maxValue <= 30_000 ? 5_000 : maxValue <= 100_000 ? 10_000
    : maxValue <= 200_000 ? 25_000 : maxValue <= 500_000 ? 50_000 : 100_000;
  const max = Math.max(step, Math.ceil(maxValue / step) * step);
  return { max, ticks: Array.from({ length: Math.floor(max / step) + 1 }, (_, index) => index * step) };
}

function percentageAxis(maxValue) {
  const step = maxValue <= 25 ? 5 : maxValue <= 60 ? 10 : 20;
  const max = Math.min(100, Math.max(step, Math.ceil(maxValue / step) * step));
  return { max, ticks: Array.from({ length: Math.floor(max / step) + 1 }, (_, index) => index * step) };
}

function FilterPanel({ filters, options, onApply }) {
  const [draft, setDraft] = useState(filters);
  function changeFilter(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
  const selectFields = [
    { key: 'year', label: 'Survey year', options: options.year },
    { key: 'country', label: 'Country', options: options.country },
    { key: 'role', label: 'Career role', options: options.role },
    { key: 'technology', label: 'Technology', options: options.technology },
    { key: 'orgSize', label: 'Organization size', options: options.orgSize },
  ];
  return <form className="analytics-filters" onSubmit={(event) => { event.preventDefault(); onApply(draft); }}>
    <div className="analytics-filters__top">
      <div className="analytics-filters__heading"><span className="analytics-filters__icon"><SlidersHorizontal size={18} aria-hidden="true" /></span><div><h2>Filter the cohort</h2><p>Refine every chart and insight below.</p></div></div>
      <div className="analytics-filter-actions">
        <button type="button" className="analytics-filter-reset" disabled={!Object.values(draft).some(Boolean)} onClick={() => { const empty = Object.fromEntries(selectFields.map(({ key }) => [key, ''])); setDraft(empty); onApply(empty); }}>Reset</button>
        <button type="submit"><SlidersHorizontal size={16} aria-hidden="true" /> Apply filters</button>
      </div>
    </div>
    <div className="analytics-filter-grid">
      {selectFields.map(({ key, label, options }) => <Select key={key} className="analytics-filter-select"
        label={label} value={draft[key]} options={options} searchable onChange={(value) => changeFilter(key, value)} />)}
    </div>
  </form>;
}

function Panel({ title, subtitle, icon: Icon, className = '', children }) {
  return <section className={`analytics-panel ${className}`}>
    <div className="analytics-panel__heading"><div className="analytics-panel__icon"><Icon size={18} aria-hidden="true" /></div><div><h2>{title}</h2><p>{subtitle}</p></div></div>
    {children}
  </section>;
}

function ChartDetails({ id, children }) {
  const [expanded, setExpanded] = useState(false);
  return <>
    <button type="button" className="analytics-details-toggle" aria-expanded={expanded} aria-controls={id}
      onClick={() => setExpanded((value) => !value)}>
      <span>{expanded ? 'Hide details' : 'Show details'}</span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    <div id={id} className={`analytics-details${expanded ? ' is-expanded' : ''}`} aria-hidden={!expanded}>
      <div className="analytics-details__content">{children}</div>
    </div>
  </>;
}

function validTrendPoints(years = []) {
  return years.filter((point) => !point.suppressed && Number.isFinite(point.medianSalary))
    .slice().sort((a, b) => a.year - b.year);
}

function trendChange(points, selectedYear = '') {
  const selectedIndex = selectedYear ? points.findIndex((point) => point.year === Number(selectedYear)) : -1;
  if (selectedYear && selectedIndex <= 0) return null;
  const first = selectedYear ? points[selectedIndex - 1] : points[0];
  const last = selectedYear ? points[selectedIndex] : points.at(-1);
  if (points.length < 2 || !first || !last || first.medianSalary <= 0) return null;
  const change = ((last.medianSalary - first.medianSalary) / first.medianSalary) * 100;
  return { first, last, change, up: change >= 0 };
}

function TrendSparkline({ points }) {
  if (!points.length) return <div className="analytics-hero-card__chart-empty">Trend data will appear with the selected cohort.</div>;
  const values = points.map((point) => point.medianSalary);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || Math.max(1, max * .08);
  const coordinates = points.map((point, index) => ({
    x: points.length === 1 ? 166 : 12 + (index / (points.length - 1)) * 308,
    y: 76 - ((point.medianSalary - min) / spread) * 52,
  }));
  const line = coordinates.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = coordinates[index - 1];
    const controlOffset = (point.x - previous.x) / 3;
    return `${path} C ${previous.x + controlOffset} ${previous.y}, ${point.x - controlOffset} ${point.y}, ${point.x} ${point.y}`;
  }, '');
  const area = `${line} L ${coordinates.at(-1).x} 86 L ${coordinates[0].x} 86 Z`;
  return <svg className="analytics-hero-card__sparkline" viewBox="0 0 332 94" role="img" aria-label={`Median salary trend from ${points[0].year} through ${points.at(-1).year}`}>
    <defs><linearGradient id="analytics-sparkline-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--color-primary)" stopOpacity=".28" /><stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" /></linearGradient></defs>
    <path d={area} fill="url(#analytics-sparkline-fill)" />
    <path className="analytics-hero-card__sparkline-line" d={line} fill="none" stroke="var(--color-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    {coordinates.map((point, index) => <circle key={points[index].year} cx={point.x} cy={point.y} r="5" fill="var(--color-primary)" stroke="white" strokeWidth="2.5"><title>{points[index].year}: {formatSalary(points[index].medianSalary)}</title></circle>)}
  </svg>;
}

function AnalyticsHero({ data, selectedYear }) {
  const median = data?.distribution && !data.distribution.suppressed && Number.isFinite(data.distribution.median)
    ? data.distribution.median : null;
  const trendPoints = validTrendPoints(data?.trend?.years ?? []);
  const change = trendChange(trendPoints, selectedYear);
  return <header className="analytics-hero">
    <svg className="analytics-hero__metro" viewBox="0 0 420 220" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="analytics-metro-body" x1="52" y1="95" x2="371" y2="176" gradientUnits="userSpaceOnUse"><stop stopColor="#fff" stopOpacity=".98"/><stop offset=".7" stopColor="#fffafd" stopOpacity=".96"/><stop offset="1" stopColor="#f0dce3" stopOpacity=".96"/></linearGradient>
        <linearGradient id="analytics-metro-glass" x1="78" y1="99" x2="351" y2="131" gradientUnits="userSpaceOnUse"><stop stopColor="#3d2633" stopOpacity=".92"/><stop offset=".56" stopColor="#74435a" stopOpacity=".88"/><stop offset="1" stopColor="#382330" stopOpacity=".94"/></linearGradient>
        <linearGradient id="analytics-metro-windshield" x1="316" y1="101" x2="365" y2="147" gradientUnits="userSpaceOnUse"><stop stopColor="#382330"/><stop offset="1" stopColor="#704159"/></linearGradient>
      </defs>
      <path d="M50 198H370M67 207H353" stroke="#8d2949" strokeOpacity=".22" strokeWidth="2" strokeLinecap="round" />
      <path d="M62 158V119C62 100 77 85 96 85H302C325 85 345 101 352 122L368 157C372 168 364 178 352 178H77C68 178 62 170 62 158Z" fill="url(#analytics-metro-body)" stroke="#8d2949" strokeOpacity=".42" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M80 115C81 102 91 93 104 93H297C315 93 329 104 334 120L339 135H78L80 115Z" fill="url(#analytics-metro-glass)" stroke="#fff" strokeOpacity=".85" strokeWidth="2" />
      <path d="M338 119C345 122 350 128 353 136L362 158C364 163 361 168 355 168H339V119Z" fill="url(#analytics-metro-windshield)" stroke="#fff" strokeOpacity=".82" strokeWidth="2" />
      <path d="M347 142 359 146M348 149 362 153" stroke="#fff" strokeOpacity=".2" strokeWidth="1.5" />
      <path d="M143 95V135M201 95V135M259 95V135" stroke="#fff" strokeOpacity=".55" strokeWidth="2" />
      <path d="M151 138V167M267 138V167" stroke="#8d2949" strokeOpacity=".3" strokeWidth="1.7" />
      <path d="M75 144H341V169H76C70 169 67 165 69 159L75 144Z" fill="#a32143" fillOpacity=".46" />
      <path d="M78 147H341" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" />
      <path d="M177 143V148M235 143V148" stroke="#fff" strokeOpacity=".82" strokeWidth="2" strokeLinecap="round" />
      <path d="M83 158H99M322 158H338" stroke="#fff" strokeOpacity=".94" strokeWidth="3" strokeLinecap="round" />
      <path d="M103 178H326" stroke="#8d2949" strokeOpacity=".46" strokeWidth="3" />
      <path d="M114 179C114 174 118 170 123 170H140C145 170 149 174 149 179M281 179C281 174 285 170 290 170H307C312 170 316 174 316 179" fill="#f7edf1" stroke="#8d2949" strokeOpacity=".38" strokeWidth="2" />
      <circle cx="131" cy="187" r="10" fill="#5a3445" fillOpacity=".74" stroke="#fff" strokeOpacity=".82" strokeWidth="2" />
      <circle cx="299" cy="187" r="10" fill="#5a3445" fillOpacity=".74" stroke="#fff" strokeOpacity=".82" strokeWidth="2" />
      <circle cx="131" cy="187" r="3" fill="#fff" fillOpacity=".76" />
      <circle cx="299" cy="187" r="3" fill="#fff" fillOpacity=".76" />
    </svg>
    <div className="analytics-hero__copy">
      <p className="analytics-eyebrow"><span /> CAREER INSIGHTS</p>
      <h1>Salary, with <em>context.</em></h1>
      <p className="analytics-hero__description">Explore real compensation and technology trends from surveyed developers, and see how they change by role, experience and region.</p>
      <div className="analytics-context">
        <span><Database size={16} aria-hidden="true" /> Real survey data</span>
        <span><Users size={16} aria-hidden="true" /> 50K+ respondents</span>
        <span><CalendarDays size={16} aria-hidden="true" /> 2024–2026</span>
      </div>
    </div>
    <div className="analytics-hero__visual" aria-label="Featured salary insight">
      <article className="analytics-hero-card">
        <div className="analytics-hero-card__header">
          <span className="analytics-hero-card__icon"><TrendingUp size={23} aria-hidden="true" /></span>
          <div className="analytics-hero-card__metric"><span>Median salary{selectedYear ? ` · ${selectedYear}` : ''}</span><strong className="analytics-hero-card__value">{median === null ? '—' : formatSalary(median)}</strong></div>
          {change && <div className="analytics-hero-card__growth"><strong className={change.up ? '' : 'is-negative'}>{change.up ? '+' : '−'}{Math.abs(change.change).toFixed(1)}%</strong><span>vs. {change.first.year}</span></div>}
        </div>
        <TrendSparkline points={trendPoints} />
      </article>
    </div>
  </header>;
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
        </> : <p className="analytics-range-note">Percentile plot unavailable for this response.</p>}</div>
      </div>}
    <ChartDetails id="distribution-chart-details">
      <div className="analytics-detail-summary">
        <span><Users size={15} aria-hidden="true" /><strong>{formatNumber(sampleSize)}</strong> respondents{suppressed ? ' · values suppressed for sample size' : ''}</span>
      </div>
    </ChartDetails>
  </Panel>;
}

function KeyTakeawayPanel({ data }) {
  const distribution = data.distribution;
  const change = trendChange(validTrendPoints(data.trend?.years));
  return <Panel title="Key takeaway" subtitle="What stands out in this cohort" icon={Activity} className="analytics-panel--takeaway">
    {distribution.suppressed || distribution.median === null
      ? <div className="analytics-takeaway__empty"><strong>Not enough responses</strong><span>Salary details are hidden until the cohort has enough responses.</span></div>
      : <>
        <p className="analytics-takeaway__lead">The cohort median is <strong>{formatSalary(distribution.median)}</strong>.</p>
        {distribution.p25 !== null && distribution.p75 !== null && <p className="analytics-takeaway__range">The middle half of responses falls between <strong>{formatSalary(distribution.p25)}</strong> and <strong>{formatSalary(distribution.p75)}</strong>.</p>}
        <ChartDetails id="takeaway-details">
        <div className="analytics-detail-summary">
          <span><Users size={15} aria-hidden="true" /><strong>{formatNumber(distribution.sampleSize)}</strong> respondents</span>
          {change && <span className="analytics-change"><span className={`analytics-change__value ${change.up ? 'is-positive' : 'is-negative'}`}>{change.up ? <ArrowUpRight size={15} aria-hidden="true" /> : <ArrowDownRight size={15} aria-hidden="true" />}{Math.abs(change.change).toFixed(1)}%</span><small>from {change.first.year} to {change.last.year}</small></span>}
        </div>
        </ChartDetails>
      </>}
  </Panel>;
}

function ChartEmpty({ children = 'No data is available for these filters.' }) {
  return <div className="analytics-chart-empty">{children}</div>;
}

function ExperiencePanel({ data }) {
  const rows = data.groups.map((group) => ({ ...group, chartSalary: group.suppressed ? null : group.medianSalary }));
  const axis = salaryAxis(Math.max(0, ...rows.map((row) => row.chartSalary ?? 0)));
  const labelWidth = Math.max(58, ...rows.map((row) => String(row.bracketLabel).length * 8 + 16));
  return <Panel title="Salary by experience" subtitle="Median annual USD by experience bracket" icon={BarChart3} className="analytics-panel--experience">
    {rows.length ? <div className="analytics-chart">
      <ResponsiveContainer width="100%" height={Math.max(200, rows.length * 40)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 62, left: 4, bottom: 0 }} barCategoryGap="34%">
          <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis type="number" domain={[0, axis.max]} ticks={axis.ticks} tickFormatter={shortSalary} tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="bracketLabel" width={labelWidth} interval={0} reversed tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip content={<SalaryTooltip />} />
          <Bar dataKey="chartSalary" radius={[0, 5, 5, 0]} isAnimationActive animationDuration={650}>
            {rows.map((row) => <Cell key={row.bracketId} fill={row.chartSalary === null ? 'var(--color-border-strong)' : 'var(--color-primary)'} />)}
            <LabelList dataKey="chartSalary" position="right" formatter={(value) => value == null ? '' : shortSalary(value)} fill="var(--color-text)" fontSize={10} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div> : <ChartEmpty />}
    {rows.length > 0 && <ChartDetails id="experience-chart-details">
    <div className="analytics-data-list analytics-data-list--experience" aria-label="Experience group details">
      {rows.map((row) => <div key={row.bracketId}>
        <strong>{row.bracketLabel}{row.seniorityLabel ? ` · ${row.seniorityLabel}` : ''}</strong>
        <span>{row.suppressed ? 'Insufficient data' : formatSalary(row.medianSalary)} · {formatNumber(row.sampleSize)} respondents</span>
      </div>)}
    </div>
    </ChartDetails>}
  </Panel>;
}

function TrendPanel({ data }) {
  const rows = data.years.map((point) => ({ ...point, chartSalary: point.suppressed ? null : point.medianSalary }));
  const axis = salaryAxis(Math.max(0, ...rows.map((row) => row.chartSalary ?? 0)));
  const valueLabelInset = Math.max(14, ...rows.map((row) => shortSalary(row.chartSalary).length * 7 + 10));
  return <Panel title="Salary trend" subtitle="Median annual compensation over survey years" icon={Activity} className="analytics-panel--trend">
    {rows.length ? <div className="analytics-chart">
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={rows} margin={{ top: 26, right: 16, left: 2, bottom: 0 }}>
          <defs>
            <linearGradient id="salary-trend-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#a51f49" stopOpacity=".26" />
              <stop offset="100%" stopColor="#a51f49" stopOpacity=".035" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis dataKey="year" padding={{ left: valueLabelInset, right: 10 }} interval="preserveStartEnd" minTickGap={24} tick={{ fill: 'var(--color-text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis width={52} domain={[0, axis.max]} ticks={axis.ticks} tickFormatter={shortSalary} tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip content={<SalaryTooltip />} />
          <Area type="monotone" dataKey="chartSalary" baseValue={0} stroke="none" fill="url(#salary-trend-area)" fillOpacity={1} connectNulls={false} isAnimationActive animationDuration={650} />
          <Line type="monotone" dataKey="chartSalary" stroke="var(--color-primary)" strokeWidth={3} connectNulls={false} dot={{ r: 4, fill: 'var(--color-primary)' }} activeDot={{ r: 7 }} isAnimationActive animationDuration={700}>
            <LabelList dataKey="chartSalary" position="top" offset={10} formatter={(value) => value == null ? '' : shortSalary(value)} fill="var(--color-text)" fontSize={11} />
          </Line>
        </ComposedChart>
      </ResponsiveContainer>
    </div> : <ChartEmpty />}
    {rows.length > 0 && <ChartDetails id="salary-trend-details">
    <div className="analytics-data-list analytics-data-list--years" aria-label="Salary trend details">
      {rows.map((row) => <div key={row.year}>
        <strong>{row.year}</strong>
        <span>{row.suppressed ? 'Salary suppressed' : formatSalary(row.medianSalary)} · {formatNumber(row.sampleSize)} respondents</span>
      </div>)}
    </div>
    </ChartDetails>}
  </Panel>;
}

function wrapTechnologyLabel(value, maxLength = 14) {
  const lines = [];
  let line = '';
  for (const word of String(value).trim().split(/\s+/)) {
    if (word.length > maxLength) {
      if (line) lines.push(line);
      line = '';
      for (let index = 0; index < word.length; index += maxLength) {
        const chunk = word.slice(index, index + maxLength);
        if (index + maxLength < word.length) lines.push(chunk);
        else line = chunk;
      }
    } else if (line && line.length + word.length + 1 > maxLength) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [String(value)];
}

function TechnologiesPanel({ data }) {
  const rows = data.technologies;
  const axis = percentageAxis(Math.max(0, ...rows.map((row) => row.percentage)));
  const maxLabelLines = Math.max(1, ...rows.map((row) => wrapTechnologyLabel(row.techName).length));
  const categoryHeight = Math.max(36, maxLabelLines * 16);
  const TechnologyTick = ({ x, y, payload }) => {
    const row = rows.find((item) => item.techName === payload.value);
    const iconUrl = technologyIconUrl(row?.slug, payload.value);
    const lines = wrapTechnologyLabel(payload.value);
    return <g transform={`translate(${x},${y})`}>
      <title>{payload.value}</title>
      {iconUrl ? <image href={iconUrl} x={-128} y={-8} width={16} height={16} /> : <>
        <circle cx={-120} cy={0} r={8} fill="var(--color-accent-soft)" />
        <text x={-120} y={4} textAnchor="middle" fill="var(--color-primary)" fontSize={10}>{String(payload.value).slice(0, 1)}</text>
      </>}
      <text x={-104} y={4 - ((lines.length - 1) * 6)} textAnchor="start" fill="var(--color-text)" fontSize={11}>
        {lines.map((line, index) => <tspan key={`${payload.value}-${index}`} x={-104} dy={index === 0 ? 0 : 12}>{line}</tspan>)}
      </text>
    </g>;
  };
  return <Panel title="Top technologies" subtitle="Respondents who have worked with each technology" icon={Layers3} className="analytics-panel--wide">
    {rows.length ? <div className="analytics-chart analytics-chart--tech">
      <ResponsiveContainer width="100%" height={Math.max(220, rows.length * categoryHeight)}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 54, left: 8, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis type="number" domain={[0, axis.max]} ticks={axis.ticks} tickFormatter={(value) => `${value}%`} tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="techName" width={136} interval={0} tick={<TechnologyTick />} axisLine={false} tickLine={false} />
          <Tooltip content={<TechnologyTooltip />} />
          <Bar dataKey="percentage" fill="var(--color-primary)" radius={[0, 5, 5, 0]} isAnimationActive animationDuration={650}>
            <LabelList dataKey="percentage" position="right" formatter={(value) => `${value}%`} fill="var(--color-text)" fontSize={11} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div> : <ChartEmpty>No technologies match this cohort.</ChartEmpty>}
    {rows.length > 0 && <ChartDetails id="technology-chart-details">
      <div className="analytics-data-list analytics-data-list--technologies" aria-label="Technology respondent counts">
      {rows.map((item) => <div key={item.techId}>
        <strong><TechnologyIcon slug={item.slug} name={item.techName} category={item.category} />{item.techName}</strong>
        <span>{formatNumber(item.respondents)} / {formatNumber(item.denominator)} respondents</span>
      </div>)}
      </div>
      <p className="analytics-caption"><strong>{formatNumber(data.cohortSize)}</strong> respondents in cohort. Percentages use category-specific denominators; hover over a bar for counts.</p>
    </ChartDetails>}
  </Panel>;
}

function AnalyticsContent({ data }) {
  return <div className="analytics-grid">
    <PercentilePanel data={data.distribution} />
    <KeyTakeawayPanel data={data} />
    <ExperiencePanel data={data.experience} />
    <TrendPanel data={data.trend} />
    <TechnologiesPanel data={data.technologies} />
  </div>;
}

function AnalyticsState({ query }) {
  if (query.isPending) return <LoadingState message="Loading salary and career analytics…" />;
  if (query.error) return <ErrorState title="Analytics could not be loaded" message={query.error.message} error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data) return <EmptyState title="No analytics available" explanation="Try a different cohort or clear some filters." />;
  return <AnalyticsContent data={query.data} />;
}

export function SalaryAnalytics() {
  const query = useSalaryAnalytics();
  const filterQuery = useInsightFilters();
  const { react } = usePico();
  const filterOptions = filterQuery.data ? makeInsightFilterOptions(filterQuery.data) : null;
  const requestError = filterQuery.error ?? query.error;

  function applyAnalyticsFilters(nextFilters) {
    query.applyFilters(nextFilters);
    const activeCount = Object.values(nextFilters).filter(Boolean).length;
    react({
      state: activeCount ? 'progress_dashboard' : 'ai_coach',
      title: activeCount ? `Applied ${activeCount} filter${activeCount > 1 ? 's' : ''}` : 'Cleared analytics filters',
      message: activeCount
        ? 'Charts and percentiles refreshed for your selected cohort.'
        : 'Showing overall global developer survey figures.',
      openBubble: false,
      durationMs: 3800,
    });
  }
  return <PageContainer className="salary-analytics-page">
    <AnalyticsHero data={query.data} selectedYear={query.filters.year} />
    {requestError ? <ErrorState
      title={filterQuery.error ? 'Filter options could not be loaded' : 'Analytics could not be loaded'}
      message={requestError.message}
      error={requestError}
      onRetry={() => (filterQuery.error ? filterQuery.refetch() : query.refetch())}
    /> : <>
      {filterQuery.isPending && <LoadingState message="Loading available filters…" />}
      {filterOptions && <FilterPanel key={JSON.stringify(query.filters)} filters={query.filters} options={filterOptions} onApply={applyAnalyticsFilters} />}
      {query.isFetching && !query.isPending && <p className="analytics-refreshing" role="status">Updating analytics…</p>}
      <AnalyticsState query={query} />
    </>}
    <p className="analytics-footnote">Survey statistics describe groups of respondents; they are not salary guarantees. Suppressed values remain hidden, and missing values are never shown as zero.</p>
  </PageContainer>;
}
