import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, TicketCheck, CircleAlert, BriefcaseBusiness } from 'lucide-react';
import { PicoSprite } from '../pico';
import { dashboardMonths } from './dashboardMonths';
import './admin-visuals.css';

const format = value => value == null ? '—' : value.toLocaleString();
const monthName = (month, long = false) => new Date(month + '-01T00:00:00Z').toLocaleString('en-US', {
  month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC',
});

function RegistrationRoute({ data, pending, error }) {
  const [total, setTotal] = useState(false);
  const [month, setMonth] = useState(null);
  const [pinned, setPinned] = useState(false);
  const field = total ? 'cumulativeRegistrations' : 'newRegistrations';
  const rows = data?.filter(item => Number.isFinite(item[field])) ?? [];
  if (!rows.length && error) return <p role="status">Couldn’t load registration history.</p>;
  if (!rows.length) return <p role="status">{pending ? 'Loading registrations…' : 'No monthly registration data available.'}</p>;
  const peak = Math.max(1, ...rows.map(row => row[field]));
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(peak / 3)));
  const step = unit * [1, 2, 2.5, 5, 10].find(n => Number.isInteger(n * unit) && n * unit * 3 >= peak);
  const ticks = [3, 2, 1, 0].map(i => i * step);
  const level = value => 144 - 128 * value / ticks[0];
  const points = rows.map((row, i) => ({
    x: (i + .5) * 600 / rows.length, y: level(row[field]), row,
  }));
  const line = points.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
  const current = points.find(point => point.row.month === month) ?? points.at(-1);
  return <>
    <div className="atlas-chart-controls">
      <span aria-live="polite"><b>{format(current.row[field])}</b> {total ? 'cumulative' : 'new'} · {monthName(current.row.month, true)}{current.row.partial && ' (so far)'}</span>
      <div role="group" aria-label="Registration measure">
        <button aria-pressed={!total} onClick={() => setTotal(false)}>Monthly</button>
        <button aria-pressed={total} onClick={() => setTotal(true)}>Cumulative</button>
      </div>
    </div>
    <div className="atlas-plot">
      <div className="atlas-axis" aria-hidden="true">
        {ticks.map(value => <span key={value}>{value.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 })}</span>)}
      </div>
    <div className="atlas-route" role="group" aria-label="Select a registration month">
      <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="atlas-glow" x2="0" y2="1">
          <stop stopColor="#ffbe81" stopOpacity=".38"/><stop offset="1" stopColor="#ff9182" stopOpacity=".01"/>
        </linearGradient></defs>
        {ticks.map(level).map(y => <path key={y} d={'M0 ' + y + 'h600'} stroke="#ffffff30" strokeDasharray="3 6"/>)}
        <path d={line + ' V144 H' + points[0].x + ' Z'} fill="url(#atlas-glow)"/>
        <path key={field} className="atlas-track" d={line} pathLength="1" stroke="#ffcc89" strokeWidth="3" strokeLinejoin="round" fill="none"/>
      </svg>
      {points.map(({ row, y }) => <button key={row.month} style={{ '--level': y / 1.6 + '%' }}
        aria-label={monthName(row.month, true) + ', ' + format(row[field]) + ' registrations'}
        aria-pressed={current.row === row} onClick={() => { setMonth(row.month); setPinned(true); }}
        onFocus={() => { if (!pinned) setMonth(row.month); }}
        onPointerMove={() => { if (!pinned) setMonth(row.month); }}>
        <span>{monthName(row.month)}</span>
      </button>)}
      <i style={{ left: current.x / 6 + '%', top: current.y / 1.6 + '%' }}></i>
    </div>
    </div>
  </>;
}

function CrewRing({ label, active, count }) {
  const fraction = count > 0 && active != null ? Math.min(active / count, 1) : 0;
  return <div className="atlas-crew">
    <div>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="34" stroke="#ede7e3"/>
        <circle cx="40" cy="40" r="34" stroke="currentColor" pathLength="1" strokeDasharray="1"
          strokeDashoffset={1 - fraction} strokeLinecap={fraction ? 'round' : 'butt'}/>
      </svg>
      <b>{count && active != null ? Math.round(fraction * 100) + '%' : '—'}</b>
    </div>
    <span>{label}<small>{count == null || active == null ? 'Unavailable' : format(active) + ' of ' + format(count) + ' active'}</small></span>
  </div>;
}

export function AdminVisuals({ generatedAt, users, growth, monthly, admins, recruiters, reviews, age }) {
  return <section className="atlas-board" aria-label="Live platform summary">
    <article className="atlas-growth">
      <div className="atlas-kicker">Registered users</div>
      <strong>{format(users)}</strong>
      <span className="atlas-growth-note">{growth}</span>
      <RegistrationRoute data={dashboardMonths((monthly.data?.report ?? monthly.data)?.chart, users, generatedAt)} pending={monthly.isPending} error={monthly.error}/>
    </article>
    <div className="atlas-side">
      <section>
        <Link to="/admin/users">Team activity <ArrowUpRight size={18}/></Link>
        <div className="atlas-roles">
          <CrewRing label="Administrators" {...admins}/>
          <CrewRing label="Recruiters" {...recruiters}/>
        </div>
      </section>
      <Link to="/admin/resource-reviews" className="atlas-ticket">
        <div>
          <span className="atlas-ticket-top">
            <span className="atlas-kicker"><TicketCheck size={16}/> Pending reviews</span>
            <span className={`atlas-ticket-tag${reviews === 0 ? ' is-zero' : ''}`}>{reviews === 0 ? 'Inbox zero' : 'Needs a look'}</span>
          </span>
          <strong>{format(reviews)}</strong>
          <small>{age}</small>
          <b>Review resources <ArrowUpRight size={16}/></b>
        </div>
        <PicoSprite decorative state={reviews === 0 ? 'celebrating' : 'progress_dashboard'} size={106}/>
      </Link>
    </div>
  </section>;
}

export function Comparison({ items }) {
  const max = Math.max(1, ...items.map(([, value]) => value ?? 0));
  return <div className="atlas-comparison">{items.map(([label, value]) =>
    <div key={label}><span>{label}</span><div><i style={{ width: (value ?? 0) / max * 100 + '%' }}/></div><b>{format(value)}</b></div>
  )}</div>;
}

export function JobActivity({ data, selected, onFilter }) {
  return <div className="atlas-jobs">
    <div><span className="atlas-kicker"><BriefcaseBusiness size={16}/> Active now</span><strong>{format(data.active)}</strong></div>
    <div><b>Listing changes · 24h</b><Comparison items={[[ 'Added', data.added24h ], [ 'Closed', data.closed24h ]]}/></div>
    <button aria-pressed={selected} onClick={onFilter}>
      <span className="atlas-kicker"><CircleAlert size={16}/> Failed runs · 24h</span>
      <strong>{format(data.failedRuns24h)}</strong>
      <span>{selected ? 'Clear filter' : 'Filter runs'} <ArrowUpRight size={15}/></span>
    </button>
  </div>;
}
