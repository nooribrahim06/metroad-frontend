import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState } from '../../../shared/components';
import { ComparisonDetails } from './ComparisonDetails';
import { formatNumber, formatSalary } from '../format';

const shortSalary = (value) => value === 0 ? '$0' : `$${Math.round(value / 1000)}k`;

function ComparisonTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { career, distribution } = payload[0].payload;
  return <div className="salary-chart-tooltip">
    <strong>{career.name}</strong>
    {distribution.suppressed || distribution.median === null
      ? <span>{distribution.suppressed ? 'Insufficient data' : 'Median unavailable'}</span>
      : <span>{formatSalary(distribution.median)} USD / year · median</span>}
    <span>{formatNumber(distribution.sampleSize)} respondents</span>
  </div>;
}

export function SalaryChart({ data }) {
  const rows = data.map(({ career, distribution }) => ({
    career,
    name: career.name,
    distribution,
    median: distribution.suppressed ? null : distribution.median,
  }));
  const max = Math.max(1, ...rows.map((row) => row.median ?? 0)) * 1.2;
  if (!rows.some((row) => row.median !== null)) return <EmptyState title="No comparable salary values" explanation="Salary values are unavailable or suppressed for these career groups." />;

  return <figure className="salary-chart comparison-chart">
    <figcaption><span>Median annual compensation by career</span><span>USD / year</span></figcaption>
    <div className="salary-chart-canvas" aria-hidden="true">
      <ResponsiveContainer width="100%" height={Math.max(rows.length * 64 + 48, 240)} minWidth={0}>
        <BarChart data={rows} layout="vertical" margin={{ top: 24, right: 76, bottom: 8, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis type="number" domain={[0, max]} tickFormatter={shortSalary}
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} tickCount={5} />
          <YAxis type="category" dataKey="name" width={92}
            tick={{ fill: 'var(--color-text)', fontSize: 14 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: 'var(--color-surface-muted)' }} content={<ComparisonTooltip />} />
          <Bar dataKey="median" barSize={30} radius={[0, 5, 5, 0]} isAnimationActive={false}>
            {rows.map((row) => <Cell key={row.career.slug} fill={row.career.color} />)}
            <LabelList dataKey="median" position="right" formatter={(value) => value === null ? '' : formatSalary(value)} fill="var(--color-text)" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <ComparisonDetails>
      <p className="salary-chart-note">Each bar starts at zero. Suppressed values remain hidden; sample sizes are shown below.</p>
      <div className="comparison-detail-list" aria-label="Median salary details by career">
        {rows.map((row) => <div key={row.career.slug}>
          <strong>{row.career.name}</strong>
          <span>{row.distribution.suppressed ? 'Insufficient data' : row.median === null ? 'Unavailable' : formatSalary(row.median)} · {formatNumber(row.distribution.sampleSize)} respondents</span>
        </div>)}
      </div>
    </ComparisonDetails>
  </figure>;
}
