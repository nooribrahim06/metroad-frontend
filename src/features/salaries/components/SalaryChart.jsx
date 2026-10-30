import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState } from '../../../shared/components';
import { careerLines } from '../../career-lines';
import { formatNumber, formatSalary, visibleSalary } from '../format';

function getChartRows(observations) {
  return careerLines.flatMap((career) => {
    const observation = observations.find((row) => row.careerSlug === career.slug);
    const value = visibleSalary(observation);
    return value === null ? [] : [{ ...observation, value, name: career.name, color: career.color }];
  });
}

function ChartTooltip({ active, payload, data }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return <div className="salary-chart-tooltip">
    <strong>{row.name}</strong><span>{formatSalary(row.value)} USD / year</span>
    <span>Median annual compensation</span>
    <span>{formatNumber(row.salaryRespondentCount)} respondents</span>
    <span>{data.surveyYear} · {data.geographyLabel}</span>
    <span>{data.isDemo ? 'Sample data' : data.source.name}</span>
  </div>;
}

export function SalaryChart({ data }) {
  const rows = getChartRows(data.observations);
  if (!rows.length) return <EmptyState title="No comparable salary values" explanation="Unavailable and insufficient-data groups are listed in the table below." />;
  return <figure className="salary-chart">
    <figcaption><span>Median annual compensation</span><span>USD / year{data.isDemo ? ' · Sample data' : ''}</span></figcaption>
    <div className="salary-chart-canvas" aria-hidden="true">
      <ResponsiveContainer width="100%" height={Math.max(rows.length * 72 + 48, 210)} minWidth={0}>
        <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 64, bottom: 8, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis type="number" domain={[0, 'dataMax']} tickFormatter={(value) => value === 0 ? '$0' : `$${Math.round(value / 1000)}k`}
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} tickCount={4} />
          <YAxis type="category" dataKey="name" width={86} tick={{ fill: 'var(--color-text)', fontSize: 14 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: 'var(--color-surface-muted)' }} content={<ChartTooltip data={data} />} />
          <Bar dataKey="value" barSize={28} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {rows.map((row) => <Cell key={row.careerSlug} fill={row.color} />)}
            <LabelList dataKey="value" position="right" formatter={formatSalary} fill="var(--color-text)" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <p className="salary-chart-note">The scale starts at zero. Exact values and availability are in the table below.</p>
  </figure>;
}
