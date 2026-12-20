import { dashboardMonths } from './dashboardMonths';
import { useLayoutEffect, useRef, useState } from 'react';
import { Globe2, Layers, MessagesSquare, Code2, ChartColumn } from 'lucide-react';
import './dashboard-charts.css';

const fmt = value => value == null ? '—' : value.toLocaleString('en-US', { maximumFractionDigits: 2 });

export function PeriodStats({ current, previous, change, detail }) {
  const max = Math.max(current ?? 0, previous ?? 0, 1);
  const delta = current != null && previous != null ? current - previous : null;
  return <div className="insight period-stats">
    <div className="period-value">
      <strong>{fmt(current)}</strong>
      <span>Last 30 days</span>
      {delta != null && <b>{delta > 0 ? '+' : ''}{fmt(change ?? delta)}{change != null ? '%' : ''} vs previous</b>}
    </div>
    <div className="period-columns">
      {['Previous', 'Current'].map((label, index) => {
        const value = index ? current : previous;
        return <div key={label}>
          <div><i style={{height: (value ?? 0) / max * 100 + '%'}}><b>{fmt(value)}</b></i></div>
          <span>{label}</span>
        </div>;
      })}
    </div>
    <footer>{detail}</footer>
  </div>;
}

export function ActivityGauge({ metrics }) {
  const [inactive, setInactive] = useState(false);
  const rate = inactive && metrics.totalAccounts ? metrics.inactiveAccounts / metrics.totalAccounts * 100 : metrics.activationRatePercent;
  return <div className="insight activation">
    <div className="activation-dial">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" stroke="#ffffff21"/>
        <circle cx="50" cy="50" r="44" pathLength="100" stroke={inactive ? '#ffca89' : '#8ce0cc'}
          strokeDasharray="100" strokeDashoffset={100 - (rate ?? 0)} strokeLinecap={rate ? 'round' : 'butt'}/>
      </svg>
      <div aria-live="polite"><strong>{rate == null ? '—' : fmt(rate) + '%'}</strong>
        <span>{inactive ? 'Inactive' : 'Active'}</span>
      </div>
    </div>
    <div className="status-toggle">
      <button type="button" aria-pressed={!inactive} onClick={() => setInactive(false)}>Active <b>{fmt(metrics.activeAccounts)}</b></button>
      <button type="button" aria-pressed={inactive} onClick={() => setInactive(true)}>Inactive <b>{fmt(metrics.inactiveAccounts)}</b></button>
    </div>
    <footer>{fmt(metrics.totalAccounts)} registered accounts</footer>
  </div>;
}

export function MonthColumns({ report, users, generatedAt, pending }) {
  const [month, setMonth] = useState(null);
  const rows = dashboardMonths(report.chart, users, generatedAt) ?? [];
  const latest = rows.at(-1);
  const scroll = useRef(null);
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, [latest?.month, pending]);
  const selected = rows.find(row => row.month === month);
  if (pending) return <p className="insight" role="status">Loading registrations…</p>;
  const peak = Math.max(0, ...rows.map(row => row.newRegistrations));
  if (!rows.length) return <p className="insight">No monthly data available.</p>;
  const total = rows.reduce((sum, row) => sum + row.newRegistrations, 0);
  const avg = total / rows.length;
  return <div className="insight month-columns">
    <div><b>{fmt(avg)}</b> per month · {fmt(total)} new in {rows.length} months</div>
    <div className="month-scroll" ref={scroll}>
    <div style={{ minWidth: peak ? rows.length * 2.6 + 'rem' : undefined }} className={peak ? 'month-bars' : 'month-calendar'}>
      {peak > 0 && avg != null && <hr style={{bottom: avg / peak * 100 + '%'}}/>}
      {rows.map(row => <button type="button" key={row.month} data-current={row.partial} aria-pressed={selected === row}
        aria-label={row.month + ', ' + fmt(row.newRegistrations) + ' registrations'}
        onClick={() => setMonth(selected === row ? null : row.month)}>
        <i style={{height: peak ? row.newRegistrations / peak * 100 + '%' : 0}}>
          <b>{fmt(row.newRegistrations)}</b>
        </i>
        <span>{new Date(row.month + '-01T00:00Z').toLocaleString('en-US', {month:'short', timeZone:'UTC'})}</span>
      </button>)}
    </div>
    </div>
    <footer aria-live="polite"><span key={selected?.month ?? 'summary'}>{selected
      ? <>{selected.month} · {fmt(selected.newRegistrations)} new · {fmt(selected.cumulativeRegistrations)} total{selected.partial && ' so far'}</>
      : <>{peak ? 'Dashed line shows the monthly average' : 'No registrations'} · {latest.partial ? latest.month + ' so far (UTC)' : 'Complete months only · current data unavailable'}</>}</span></footer>
  </div>;
}

export function Rankings({ items, summary, metrics }) {
  const [selection, setSelection] = useState(null);
  const max = Math.max(1, ...items.map(([,n]) => n));
  const stats = summary ? [
    ['Companies', summary.totalCompanies],
    ['Recruiters', summary.totalRecruiters],
    ['Avg. per company', summary.averageRecruitersPerCompany],
  ] : metrics;
  const assigned = items.reduce((sum, [, count]) => sum + count, 0);
  const single = summary && items.length === 1 && summary.totalRecruiters > 0;
  const share = single ? assigned / summary.totalRecruiters * 100 : 0;
  return <div className="ranking">
    {stats && <div className="network-values">
      {stats.map(([label, value]) => <span key={label}><b>{fmt(value)}</b>{label}</span>)}
    </div>}
    {single ? <button type="button" className="company-share" aria-pressed={selection === 0}
      onClick={() => setSelection(selection === 0 ? null : 0)}>
      <span className="company-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="43" stroke="#e6dddf"/>
          <circle cx="50" cy="50" r="43" stroke="#08796d" pathLength="100" strokeDasharray={share + ' 100'}/>
        </svg>
        <b>{fmt(share)}%</b>
      </span>
      <span><strong>{items[0][0]}</strong>
        {fmt(assigned)} of {fmt(summary.totalRecruiters)} recruiters
        <small>{selection === 0 ? fmt(summary.totalRecruiters - assigned) + ' unassigned' : 'View assignment details'}</small>
      </span>
    </button> : <>
    {items.length === 0 && <p>No results yet.</p>}
    {items.map(([name,n,percent],i) => <button type="button" className="ranking-row" key={name + i}
      aria-pressed={selection === i} onClick={() => setSelection(selection === i ? null : i)}>
      <span>{name}</span><b>{fmt(n)}</b><span className="ranking-track"><i style={{width: n / max * 100 + '%'}}/></span>
      {selection === i && <small>{summary
        ? fmt(n) + ' assigned · ' + fmt(summary.totalRecruiters) + ' recruiters across the platform'
        : percent == null ? 'Share unavailable' : fmt(percent) + '% of users with career interests'}</small>}
    </button>)}
    </>}
  </div>;
}

export function SurveyStrip({ metrics = {} }) {
  return <div className="insight survey-strip">{[
    [MessagesSquare,'Professional responses',metrics.totalProfessionalResponses],
    [Layers,'Editions',metrics.surveyEditions],
    [Globe2,'Countries',metrics.countriesCovered],
    [Code2,'Technologies',metrics.technologiesCovered],
    [ChartColumn,'Avg. per edition',metrics.averageResponsesPerEdition],
  ].map(([Icon,label,n]) => <div key={label}><Icon size={19} aria-hidden="true"/><strong>{fmt(n)}</strong>{label}</div>)}</div>;
}
