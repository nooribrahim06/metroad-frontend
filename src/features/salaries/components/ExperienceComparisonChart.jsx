import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState } from '../../../shared/components';
import { careerLines } from '../../career-lines';
import { ComparisonDetails } from './ComparisonDetails';
import { formatNumber, formatSalary } from '../format';

const shortSalary = (value) => value === 0 ? '$0' : `$${Math.round(value / 1000)}k`;

function makeRows(data) {
  const rowsByBracket = new Map();
  data.forEach(({ career, experience }) => experience?.groups.forEach((group) => {
    const row = rowsByBracket.get(group.bracketId) ?? {
      bracketId: group.bracketId,
      bracketLabel: group.bracketLabel,
      minYears: group.minYears ?? group.bracketId,
      metrics: {},
    };
    row.metrics[career.slug] = group;
    row[career.slug] = group.suppressed ? null : group.medianSalary;
    rowsByBracket.set(group.bracketId, row);
  }));
  return [...rowsByBracket.values()].sort((a, b) => a.minYears - b.minYears);
}

function ExperienceTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return <div className="salary-chart-tooltip">
    <strong>{row.bracketLabel} years of experience</strong>
    {careerLines.map((career) => {
      const metric = row.metrics[career.slug];
      return <span key={career.slug}>
        {career.name}: {!metric ? 'No data' : metric.suppressed ? 'Insufficient data' : metric.medianSalary === null
          ? 'Unavailable' : `${formatSalary(metric.medianSalary)} · ${formatNumber(metric.sampleSize)} respondents`}
      </span>;
    })}
  </div>;
}

export function ExperienceComparisonChart({ data }) {
  const rows = makeRows(data);
  const hasValues = rows.some((row) => careerLines.some((career) => row[career.slug] !== null && row[career.slug] !== undefined));
  const max = Math.max(1, ...rows.flatMap((row) => careerLines.map((career) => row[career.slug] ?? 0))) * 1.16;
  if (!hasValues) return <EmptyState title="No experience comparison available" explanation="No role-level salary values are available for these experience brackets." />;

  return <figure className="salary-chart comparison-chart comparison-experience-chart">
    <figcaption><span>Median salary by experience bracket</span><span>USD / year</span></figcaption>
    <div className="salary-chart-canvas" aria-hidden="true">
      <ResponsiveContainer width="100%" height={Math.max(rows.length * 78 + 88, 300)} minWidth={0}>
        <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 0 }} barCategoryGap="26%">
          <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis type="number" domain={[0, max]} tickFormatter={shortSalary}
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} tickCount={5} />
          <YAxis type="category" dataKey="bracketLabel" width={64} reversed
            tick={{ fill: 'var(--color-text)', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: 'var(--color-surface-muted)' }} content={<ExperienceTooltip />} />
          <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: 'var(--text-xs)' }} />
          {careerLines.map((career) => <Bar key={career.slug} dataKey={career.slug} name={career.name}
            fill={career.color} barSize={12} radius={[0, 3, 3, 0]} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
    <ComparisonDetails>
      <p className="salary-chart-note">Each bar is the median annual salary for that career and experience group. Suppressed or unavailable values are not drawn.</p>
      <div className="comparison-detail-list comparison-detail-list--experience" aria-label="Salary details by experience bracket">
        {rows.map((row) => <div key={row.bracketId}>
          <strong>{row.bracketLabel} years</strong>
          <span>{careerLines.map((career) => {
            const metric = row.metrics[career.slug];
            const value = !metric ? 'No data' : metric.suppressed ? 'Insufficient data'
              : metric.medianSalary === null ? 'Unavailable' : formatSalary(metric.medianSalary);
            return `${career.name}: ${value}${metric ? ` · ${formatNumber(metric.sampleSize)} respondents` : ''}`;
          }).join(' · ')}</span>
        </div>)}
      </div>
    </ComparisonDetails>
  </figure>;
}
