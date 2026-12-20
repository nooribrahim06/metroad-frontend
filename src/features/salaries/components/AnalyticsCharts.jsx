import { useEffect, useId, useRef, useState } from 'react';
import { Curve } from 'recharts';
import { animate, motion, useInView, useReducedMotion } from 'motion/react';
import { BarChart3, ChevronDown, Grid2X2, Layers3, List, TrendingUp } from 'lucide-react';
import { formatNumber, formatSalary } from '../format';
import { TechnologyIcon } from './TechnologyIcon';

function useReveal() {
  const ref = useRef(null);
  const visible = useInView(ref, { once: true, margin: '0px 0px -12px 0px' });
  const reduced = useReducedMotion();
  return { ref, ready: visible || reduced, duration: reduced ? 0 : .45 };
}

function Amount({ value }) {
  const { ref, ready, duration } = useReveal();
  const last = useRef(0);
  useEffect(() => {
    if (!Number.isFinite(value) || !ready) return;
    const control = animate(last.current, value, { duration, onUpdate(number) {
      last.current = number;
      if (ref.current) ref.current.textContent = formatSalary(number);
    } });
    return () => control.stop();
  }, [value, ready, duration, ref]);
  return <span aria-label={formatSalary(value)} ref={ref}>{formatSalary(value)}</span>;
}

function Details({ title, children }) {
  return <details className="ci-details"><summary>{title}<ChevronDown size={16} /></summary><div>{children}</div></details>;
}

function Head({ icon: Icon, title, info }) {
  return <header className="ci-panel-head"><span className="ci-icon"><Icon size={19} /></span><div><h2>{title}</h2><p>{info}</p></div></header>;
}

const pay = row => row && !row.suppressed ? row.medianSalary : null;
const salaryLabel = row => row?.suppressed ? 'Suppressed' : formatSalary(pay(row));

function annualChange(row, byYear) {
  const prior = pay(byYear.get(row?.year - 1));
  return Number.isFinite(pay(row)) && prior > 0 ? 100 * (pay(row) - prior) / prior : null;
}

function changeLabel(value) {
  return value === null ? '—' : (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value).toFixed(1) + '%';
}

export function Trend({ data, years, selected, choose }) {
  const { ref, ready, duration } = useReveal();
  const id = useId();
  const [focus, setFocus] = useState(null);
  const [hover, setHover] = useState(null);
  const all = [...new Set([...years, ...data.years.map(row => row.year)])].sort((a,b) => a-b);
  const byYear = new Map(data.years.map(row => [row.year, row]));
  const rows = all.map(year => byYear.get(year) ?? { year });
  const values = rows.map(pay).filter(Number.isFinite);
  const min = Math.min(...values), max = Math.max(...values);
  const y = row => max === min ? 52 : 77 - 48 * (pay(row) - min) / (max - min);
  const x = index => 100 * (index + .5) / rows.length;
  const points = rows.map((row,i) => ({ x:x(i), y:Number.isFinite(pay(row)) ? y(row) : null }));
  const active = all.indexOf(hover ?? focus);
  const current = rows[active] ?? (selected ? byYear.get(Number(selected)) : rows.at(-1));
  const change = annualChange(current, byYear);
  return <div ref={ref}>
    <Head icon={TrendingUp} title="Salary trend" info="Median annual salary · USD" />
    {current && <div className="ci-trend-readout" id={id+'-readout'} role={active >= 0 ? 'tooltip' : undefined} data-inspecting={active >= 0}>
      <div><span>{current.year} median</span><strong>{salaryLabel(current)}</strong><small>{Number.isInteger(current.sampleSize) ? formatNumber(current.sampleSize)+' respondents' : 'Count unavailable'}</small></div>
      {change !== null && <div className="ci-yoy"><span>Year over year</span><strong>{changeLabel(change)}</strong><small>vs. {current.year-1}</small></div>}
    </div>}
    <div className="ci-trend-scroll"><div className="ci-trend-plot" style={{minWidth:rows.length * 58}} onPointerLeave={() => setHover(null)}>
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs><linearGradient id={id+'-gold'} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="90">
          <stop stopColor="#ffbe81" stopOpacity=".38"/><stop offset="1" stopColor="#ff9182" stopOpacity=".01"/>
        </linearGradient><clipPath id={id+'-draw'}>
          <motion.rect x={0} y={0} height={100} initial={{width:0}} animate={{width: ready ? 100 : 0}} transition={{duration:duration*1.6}} />
        </clipPath></defs>
        {[19,43,67,91].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="#ffffff30" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />)}
        <g clipPath={'url(#'+id+'-draw)'}>
          <Curve type="monotoneX" points={points} baseLine={91} stroke="none" fill={'url(#'+id+'-gold)'} />
          <Curve type="monotoneX" points={points} fill="none" stroke="#ffcc89" strokeWidth={3} vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      {active >= 0 && <span className="ci-guide" style={{left:x(active)+'%'}} aria-hidden="true" />}
      {rows.map((row, index) => <button key={row.year}
        onKeyDown={event => {
          if (event.key === 'Escape') { setHover(null); setFocus(null); return; }
          const target = { ArrowLeft: Math.max(0, index-1), ArrowRight: Math.min(rows.length-1, index+1), Home: 0, End: rows.length-1 }[event.key];
          if (target === undefined) return;
          setHover(null);
          event.preventDefault();
          event.currentTarget.parentElement.querySelectorAll('button')[target].focus();
        }} aria-pressed={selected === String(row.year)} aria-label={row.year+', '+salaryLabel(row)}
        aria-describedby={active === index ? id+'-readout' : undefined} data-active={active === index}
        onPointerEnter={() => setHover(row.year)} onFocus={() => setFocus(row.year)} onBlur={() => setFocus(null)}
        onClick={() => choose(String(row.year))}>
        {points[index].y !== null && <span className="ci-trend-mark" style={{top:points[index].y+'%'}}>
          <motion.i initial={{scale:0}} animate={{scale:ready ? 1 : 0}} transition={{duration:duration*.6, delay:duration*index/rows.length}} />
        </span>}<span className="ci-year-label">{row.year}</span>
      </button>)}
    </div></div>
    <p className="ci-hint">{!values.length && 'No reportable median for this cohort. '}Select a year to filter the dashboard.</p>
    <Details title="View yearly data">{rows.length ? <table className="ci-year-table" aria-label="Yearly salary breakdown">
      <thead><tr><th scope="col">Year</th><th scope="col">Median salary</th><th scope="col">Respondents</th><th scope="col">YoY</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.year}><th scope="row">{row.year}</th><td>{salaryLabel(row)}</td><td>{formatNumber(row.sampleSize)}</td><td>{changeLabel(annualChange(row,byYear))}</td></tr>)}</tbody>
    </table> : 'No survey years available.'}</Details>
  </div>;
}

export function Distribution({ data }) {
  const { p25, median, p75, suppressed, sampleSize } = data;
  const valid = !suppressed && [p25, median, p75].every(Number.isFinite) && p25 <= median && median <= p75;
  const pos = value => p75 > 0 ? value/p75*100 : 0;
  return <>
    <Head icon={BarChart3} title="Salary distribution" info="Annual compensation · USD" />
    {suppressed ? <p className="ci-empty">Too few responses to report salary percentiles.</p> : <>
      <p className="ci-stat-label">Median salary</p><strong className="ci-big"><Amount value={median} /></strong>
      {valid ? <><div className="ci-range" role="img" aria-label={'P25 '+formatSalary(p25)+', P50 '+formatSalary(median)+', P75 '+formatSalary(p75)}>
        <span style={{ left:pos(p25)+'%', width:(pos(p75)-pos(p25))+'%' }} />
        {[p25,median,p75].map((v,i) => <i key={i} data-level={i} style={{ left:pos(v)+'%' }} />)}
      </div><div className="ci-quartiles">{[p25,median,p75].map((v,i) => <div key={i}><span><i data-level={i}/>P{(i+1)*25}</span><b>{formatSalary(v)}</b></div>)}</div>
      <p>The middle 50% earned between <b>{formatSalary(p25)}</b> and <b>{formatSalary(p75)}</b>.</p></> : <div><p>Percentile range unavailable for this cohort.</p>
        {Number.isFinite(p25) && <p>P25 � {formatSalary(p25)}</p>}
        {Number.isFinite(p75) && <p>P75 � {formatSalary(p75)}</p>}</div>}
    </>}
    <Details title="How percentiles work"><p>P25, P50 and P75 mark the salaries at or below which 25%, 50% and 75% of respondents fall.</p><p>{formatNumber(sampleSize)} salary responses.</p></Details>
  </>;
}

const experienceColors = ['#65405D', '#7E405F', '#983E60', '#A43D61', '#B85D75', '#C77989'];

export function Experience({ data, median }) {
  const { ref, ready } = useReveal();
  const [active, setActive] = useState(null);
  const lowerBound = row => Number.isFinite(row.minYears) ? row.minYears : Number(row.bracketLabel.match(/\d+/)?.[0] ?? -1);
  const rows = [...data.groups].sort((a,b) => lowerBound(b)-lowerBound(a));
  const ceiling = Math.max(1, median ?? 0, ...rows.map(row => pay(row) ?? 0));
  return <div ref={ref}><Head icon={BarChart3} title="Salary by experience" info="Median annual salary by experience bracket" />
    {Number.isFinite(median) && <p className="ci-reference"><i/> Cohort median · {formatSalary(median)}</p>}
    <div className="ci-experience">
      {rows.length > 0 && Number.isFinite(median) && <div className="ci-median-overlay" aria-hidden="true"><span><i style={{left:median/ceiling*100+'%'}} /></span></div>}
      {rows.map((row, index) => {
      const shade = Math.round(index * (experienceColors.length - 1) / Math.max(1, rows.length - 1));
      const value = pay(row);
      const diff = Number.isFinite(value) && Number.isFinite(median) ? value - median : null;
      return <button key={row.bracketId} style={{ '--ci-bar-color': experienceColors[shade] }} aria-expanded={active === row.bracketId}
        onMouseEnter={() => setActive(row.bracketId)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(row.bracketId)} onBlur={() => setActive(null)} onClick={() => setActive(row.bracketId)}>
        <span>{row.bracketLabel}</span><span>{Number.isFinite(value) && <span className="ci-track"><i style={{width:(ready ? value/ceiling*100 : 0)+'%'}} /></span>}</span><b>{salaryLabel(row)}</b>
        {active === row.bracketId && <span className="ci-tooltip">{row.sampleSize} respondents{diff !== null && <small>{diff === 0 ? 'At the cohort median' : formatSalary(Math.abs(diff))+(diff > 0 ? ' above' : ' below')+' the cohort median'}</small>}</span>}
      </button>;
    })}</div>{!data.groups.length && <p>No experience brackets available.</p>}
    <Details title="Compare brackets">{rows.map(row => <p key={row.bracketId}><b>{row.bracketLabel}</b> {row.seniorityLabel} · {salaryLabel(row)} · {formatNumber(row.sampleSize)} respondents</p>)}</Details>
  </div>;
}

export function Technologies({ data, selected, choose }) {
  const { ref, ready, duration } = useReveal();
  const [grid, setGrid] = useState(false);
  const [limit, setLimit] = useState(5);
  const rows = [...data.technologies].sort((a,b) => b.percentage-a.percentage);
  return <div ref={ref}><Head icon={Layers3} title="Technology explorer" info="Share of respondents who used each technology. Your other filters set the comparison group." />
    <div className="ci-explorer-controls"><div>{[5,10].filter(n => n===5 || rows.length>5).map(n =>
      <button key={n} aria-pressed={limit===n} onClick={() => setLimit(n)}>Top {n}</button>)}</div>
      <div><button aria-label="List view" aria-pressed={!grid} onClick={() => setGrid(false)}><List size={18}/></button><button aria-label="Grid view" aria-pressed={grid} onClick={() => setGrid(true)}><Grid2X2 size={17}/></button></div></div>
    {!grid && rows.length > 0 && <div className="ci-tech-axis" aria-hidden="true"><div>{[0,25,50,75,100].map(tick =>
      <span key={tick} style={{left:tick+'%'}}>{tick}%</span>)}</div></div>}
    <div className={'ci-tech-list'+(grid?' is-grid':'')}>{rows.slice(0,limit).map((row,i) =>
      <motion.button layout={duration ? 'position' : false} transition={{ duration }} key={row.techId} aria-pressed={selected===String(row.techId)} onClick={() => choose(String(row.techId))}>
        <span className="ci-rank">{String(i+1).padStart(2,'0')}</span><span className="ci-tech-logo" aria-hidden="true" data-initials={row.techName.slice(0,2).toUpperCase()}><TechnologyIcon slug={row.slug} name={row.techName} category={row.category} /></span><strong>{row.techName}</strong>
        <b>{row.percentage}%</b><span className="ci-track"><i style={{ width:(ready ? row.percentage : 0)+'%' }}/></span>
      </motion.button>)}</div>{!rows.length && <p>No technologies match this cohort.</p>}
    <Details title="View adoption counts"><p>{formatNumber(data.cohortSize)} respondents in the comparison cohort. Each percentage uses the number who answered for that technology category.</p>
      {rows.map(row => <p key={row.techId}><b>{row.techName}</b> · {formatNumber(row.respondents)} of {formatNumber(row.denominator)}</p>)}</Details>
  </div>;
}
