import { useState } from 'react';
import { ArrowLeftRight, Check, Layers, BriefcaseBusiness, GraduationCap, Laptop, Building2, Smartphone, Server, PanelsTopLeft,
  Workflow, ShieldCheck, Database, ChartNoAxesCombined, BrainCircuit, Bot, Bug, CodeXml } from 'lucide-react';
import { ErrorState, PageContainer, Select } from '../../shared/components';
import { useCareerComparison } from './comparisonHooks';
import { formatNumber, formatSalary } from './format';
import { SkillLogo } from './SkillLogo';
import pico from './pico-analyst.webp';
import './salary-comparison.css';

function Analyst({ pending, error }) {
  return <div className="cc-analyst" aria-hidden="true">
    <div className={pending || error ? 'cc-pose checking' : 'cc-pose'} style={{ backgroundImage: 'url(' + pico + ')' }} />
    {!error && <i className="cc-touch" />}
  </div>;
}

const trackIcons = {
  frontend: PanelsTopLeft, backend: Server, mobile: Smartphone, devops: Workflow,
  cybersecurity: ShieldCheck, 'qa-automation': Bug, 'data-engineer': Database,
  'data-analyst': ChartNoAxesCombined, 'ml-engineer': BrainCircuit, 'ai-engineer': Bot,
};

function CareerIcon({ slug }) {
  const Glyph = trackIcons[slug] ?? CodeXml;
  return <Glyph aria-hidden="true" strokeWidth={1.8} />;
}

function TrackCard({ index, track, side, options, onChange }) {
  const salary = side?.salary;
  return <div className="cc-card" style={{ '--track': track?.colorHex }}>
    <Select searchable label={index ? 'Second career' : 'First career'} value={track?.slug}
      options={options} onChange={onChange} disabled={!track} />
    <div className="cc-pay">
      {!salary ? <span className="cc-placeholder" /> :
        <strong key={side.slug} className={salary.median === null ? 'cc-na' : ''}>
          {salary.suppressed ? 'Insufficient data' : formatSalary(salary.median)}
        </strong>}
      <small>Median salary · USD per year</small>
    </div>
  </div>;
}

const metrics = [
  ['Open jobs', side => side.openJobs],
  ['Junior share', side => side.junior.percent, '%'],
  ['Remote jobs', side => side.workModeKnown || !side.openJobs ? side.remoteJobs : null],
  ['Hiring companies', side => side.hiringCompanies],
];

const metricIcons = { 'Open jobs': BriefcaseBusiness, 'Junior share': GraduationCap, 'Remote jobs': Laptop, 'Hiring companies': Building2 };

function Metric({ metric: [label, read, unit = ''], sides, tracks }) {
  const Glyph = metricIcons[label];
  const values = sides.map(side => side ? read(side) : null);
  const max = unit ? 100 : Math.max(1, ...values.filter(value => value !== null));
  function half(i) {
    const value = values[i];
    return <div className="cc-half" style={{ '--track': tracks[i]?.colorHex }}>
      <span aria-label={value === null ? 'Unavailable' : undefined}>{value === null ? '—' : formatNumber(value) + unit}</span>
      <div className="cc-rail" aria-hidden="true"><i style={{ width: (value ?? 0) / max * 100 + '%' }} /></div>
    </div>;
  }
  return <div className="cc-row">{half(0)}<b><Glyph size={16} aria-hidden="true" />{label}</b>{half(1)}</div>;
}

function Skills({ sides, tracks, shared }) {
  const [only, setOnly] = useState(false);
  return <section className="cc-skills">
    <div className="cc-heading"><h2>Top skills</h2>
      <button type="button" aria-pressed={only} onClick={() => setOnly(!only)}>
        {only ? <Check size={15} /> : <Layers size={15} />} Shared only · {shared.length}
      </button>
    </div>
    {only && !shared.length ? <p>No shared skills in these top five lists.</p> :
      <div className="cc-columns">{sides.map((side, i) =>
        <div key={side.slug} style={{ '--track': tracks[i].colorHex }}>
          <h3>{tracks[i].title}</h3>
          {!side.topSkills.length && <p>No skill data for this track.</p>}
          {side.topSkills.filter(skill => !only || shared.includes(skill.id)).map(skill =>
            <div className="cc-skill" key={skill.id} style={{ '--delay': side.topSkills.indexOf(skill) * 55 + 'ms' }}>
              <SkillLogo name={skill.name} /><span>{skill.name} {shared.includes(skill.id) && <Layers size={14} aria-label="Shared skill" />}</span>
              <small>{formatNumber(skill.mentions)} jobs</small>
            </div>)}
        </div>)}</div>}
  </section>;
}

export function CompareCareers() {
  const { left, right, sides, tracks, data, query, change } = useCareerComparison();
  const pair = [left, right];
  const selected = pair.map(slug => tracks.find(track => track.slug === slug));
  const swap = () => change(right, left);
  return <PageContainer className="cc-page">
    <header className="cc-hero">
      <div>{data?.meta.demo && <small>Sample data</small>}
        <h1>Compare <em>careers<svg viewBox="0 0 180 14" aria-hidden="true">
          <path d="M3 11Q75 -1 177 6Q97 4 56 12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg></em></h1></div>
      <Analyst key={left + ':' + right} pending={!data} error={query.isError} />
    </header>
    <div className="cc-panel" aria-busy={!data && !query.isError}>
      {query.isError && !data ? <>
        <ErrorState title="Couldn’t load this comparison" message={query.error.message} error={query.error} onRetry={() => query.refetch()} />
        <button type="button" onClick={() => change('backend', 'devops')}>Reset careers</button>
      </> : <>
        <div className="cc-columns cc-pair">
          {pair.map((slug, index) => <TrackCard key={index} index={index} track={selected[index]} side={sides[index]}
            options={tracks.map(track => ({ value: track.slug, label: track.title,
              prefix: <span className="cc-symbol" style={{ '--accent': track.colorHex }}><CareerIcon slug={track.slug} /></span> }))}
            onChange={value => {
              if (value === slug) return;
              if (value === pair[1 - index]) swap();
              else if (index) change(left, value);
              else change(value, right);
            }} />)}
          <button className="cc-swap" disabled={!tracks.length} type="button" onClick={swap} aria-label="Swap careers">
            <ArrowLeftRight size={20} />
          </button>
        </div>
        <div className="cc-metrics">{metrics.map(metric =>
          <Metric key={metric[0]} metric={metric} sides={sides} tracks={selected} />)}</div>
        {data && <Skills sides={sides} tracks={selected} shared={data.sharedSkillIds} />}
        <details><summary>How to read these numbers</summary>
          <p>Worldwide annual median pay pools the survey years listed below. Samples below {data?.meta.minSalarySample ?? 20} responses are hidden.</p>
          <p>Other figures cover active listings in our feeds. Company counts use names. Junior share uses listings with known seniority, including mixed levels. Remote counts only confirmed remote listings.</p>
          {data && sides.map((side, i) => <p key={side.slug}>{selected[i].title}: {formatNumber(side.salary.sampleSize)} responses ({side.salary.surveyYears.join(', ') || 'no years available'}), {side.junior.known} with known seniority, {side.workModeKnown} with known work mode.</p>)}
          <p>Bars compare counts within each row. Percentages use a 0–100 scale. A dash means unavailable. The layers icon marks skills in both top five lists.</p>
        </details>
      </>}
    </div>
  </PageContainer>;
}
