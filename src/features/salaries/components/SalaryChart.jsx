import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState, Tabs } from '../../../shared/components';
import { careerLines } from '../../career-lines';
import { formatNumber, formatSalary, hasNumber, observationLabel, visibleSalary } from '../format';

const metrics = [
  {
    id: 'pay', label: 'Pay', title: 'Median annual compensation', unit: 'USD / year',
    value: visibleSalary, format: formatSalary,
    formatTick: (value) => value === 0 ? '$0' : `$${Math.round(value / 1000)}k`,
    sampleField: 'salaryRespondentCount',
    emptyTitle: 'No comparable salary values',
  },
  {
    id: 'experience', label: 'Experience', title: 'Mean professional experience', unit: 'years',
    value: (row) => row?.status === 'AVAILABLE' ? row.meanProfessionalYears : null,
    format: formatNumber, formatTick: formatNumber, sampleField: 'experienceRespondentCount',
    emptyTitle: 'No comparable experience values',
  },
  {
    id: 'sample', label: 'Sample size', title: 'Salary sample size', unit: 'respondents',
    value: (row) => row?.salaryRespondentCount,
    format: formatNumber, formatTick: formatNumber,
    emptyTitle: 'No salary sample sizes available',
  },
];

function getChartRows(observations, metric) {
  return careerLines.flatMap((career) => {
    const observation = observations.find((row) => row.careerSlug === career.slug);
    const value = metric.value(observation);
    return hasNumber(value) ? [{ ...observation, value, name: career.name, color: career.color }] : [];
  });
}

function ChartTooltip({ active, payload, data, metric }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return <div className="salary-chart-tooltip">
    <strong>{row.name}</strong><span>{metric.format(row.value)} {metric.unit}</span>
    <span>{metric.title}</span>
    {metric.sampleField && hasNumber(row[metric.sampleField]) && <span>{formatNumber(row[metric.sampleField])} respondents</span>}
    {row.status !== 'AVAILABLE' && <span>{observationLabel(row)}</span>}
    <span>{data.surveyYear} · {data.geographyLabel}</span>
    <span>{data.isDemo ? 'Sample data' : data.source.name}</span>
  </div>;
}

function MetricChart({ data, metric }) {
  const rows = getChartRows(data.observations, metric);
  if (!rows.length) return <EmptyState title={metric.emptyTitle} explanation="Availability is listed in the table below." />;
  return <figure className="salary-chart-figure">
    <figcaption><span>{metric.title}</span><span>{metric.unit}{data.isDemo ? ' · Sample data' : ''}</span></figcaption>
    <div className="salary-chart-canvas" aria-hidden="true">
      <ResponsiveContainer width="100%" height={Math.max(rows.length * 72 + 48, 210)} minWidth={0}>
        <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 64, bottom: 8, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="3 5" />
          <XAxis type="number" domain={[0, 'dataMax']} tickFormatter={metric.formatTick}
            tick={{ fill: 'var(--color-text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} tickCount={4} />
          <YAxis type="category" dataKey="name" width={86} tick={{ fill: 'var(--color-text)', fontSize: 14 }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: 'var(--color-surface-muted)' }} content={<ChartTooltip data={data} metric={metric} />} />
          <Bar dataKey="value" barSize={28} radius={[0, 4, 4, 0]} animationDuration={420}
            activeBar={{ stroke: 'var(--color-text)', strokeWidth: 1.5 }}>
            {rows.map((row) => <Cell key={row.careerSlug} fill={row.color} />)}
            <LabelList dataKey="value" position="right" formatter={metric.format} fill="var(--color-text)" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <p className="salary-chart-note">The scale starts at zero. Exact values and availability are in the table below.</p>
  </figure>;
}

export function SalaryChart({ data, metric, onMetricChange }) {
  const selected = metrics.find(({ id }) => id === metric);

  return (
    <section className="salary-chart" aria-label="Career comparison chart">
      <Tabs tabs={metrics} activeTab={selected.id} onChange={onMetricChange} label="Comparison metric">
        {(id) => id === selected.id && <MetricChart metric={selected} data={data} />}
      </Tabs>
    </section>
  );
}
