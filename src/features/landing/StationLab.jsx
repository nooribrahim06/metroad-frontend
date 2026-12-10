import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Circle, SlidersHorizontal } from 'lucide-react';
import { exhibits } from './exhibits';

const services = [
  { name:'Orchard', platform:'01', status:'On time' },
  { name:'Museum', platform:'03', status:'Delayed' },
  { name:'Botanic', platform:'02', status:'On time' },
  { name:'Library', platform:'04', status:'On time' },
];
function GridLab() {
  const [columns, setColumns] = useState(2);
  return <>
    <label className="lab-control">Columns <input type="range" min="1" max="4" step="1" value={columns} onChange={e => setColumns(Number(e.target.value))}/><output>{columns}</output></label>
    <div className="lab-grid" style={{gridTemplateColumns:`repeat(${columns}, minmax(0, 1fr))`}}>
      {services.map(({name,platform})=><div key={name}><small>PL. {platform}</small><strong>{name}</strong></div>)}
    </div>
    <code>grid-template-columns: repeat({columns}, 1fr);</code>
  </>;
}
function SqlLab() {
  const [filter, setFilter] = useState('All services');
  const matches=services.filter(row=>filter==='All services'||row.status===filter);
  return <>
    <label className="lab-control">Show <select value={filter} onChange={e=>setFilter(e.target.value)}>{['All services','On time','Delayed'].map(v=><option key={v}>{v}</option>)}</select></label>
    <table className="lab-table"><caption className="sr-only">Filtered departures</caption><thead><tr><th>Service</th><th>Platform</th><th>Status</th></tr></thead><tbody>{matches.map(row=><tr key={row.name}><td>{row.name}</td><td>{row.platform}</td><td>{row.status}</td></tr>)}</tbody></table>
    <code aria-live="polite">SELECT * FROM departures{filter !== 'All services' && ` WHERE status = '${filter}'`}; · {matches.length} rows</code>
  </>;
}
function PipelineLab() {
  const [testsPass,setTestsPass]=useState(false);
  const [result,setResult]=useState(null);
  const stages=result===null?['Ready','Waiting','Waiting']:result?['Passed','Passed','Deployed']:['Passed','Failed','Blocked'];
  return <>
    <label className="lab-control"><input type="checkbox" checked={testsPass} onChange={e=>{setTestsPass(e.target.checked);setResult(null);}}/> Apply the test fix</label>
    <ol className="lab-pipeline">{['Build','Test','Deploy'].map((name,i)=><li key={name}><strong>{name}</strong><small>{stages[i]}</small></li>)}</ol>
    <button className="transit-btn compact" onClick={()=>setResult(testsPass)}>Run pipeline</button>
    <code aria-live="polite">{result===null?'Ready for a test release.':result?'Tests passed. Release reached deployment.':'Test failed. Deployment stopped. Apply the fix and rerun.'}</code>
  </>;
}
function ModelLab() {
  const [threshold,setThreshold]=useState(60);
  const scores=[17,32,54,67,86];
  const count=scores.filter(n=>n>=threshold).length;
  return <>
    <label className="lab-control">Threshold <input type="range" min="0" max="100" value={threshold} onChange={e=>setThreshold(Number(e.target.value))}/><output>{threshold}%</output></label>
    <div className="lab-signals">{scores.map(n=><div key={n} data-lit={n>=threshold}>{n>=threshold?<Check size={17}/>:<Circle size={13}/>}<strong>{n}%</strong></div>)}</div>
    <code aria-live="polite">{count} of 5 samples flagged · score ≥ {threshold}%</code>
  </>;
}
const labs = {frontend:GridLab, backend:SqlLab, devops:PipelineLab, ai:ModelLab};

export function StationLab({ career, stationAvailable = true }) {
  const exhibit=exhibits[career.slug];
  const Lab=labs[career.slug];
  return <section className="station-lab" id="station-lab" style={{'--ex-ink':exhibit.ink,'--ex-tint':exhibit.tint}} aria-labelledby="lab-title">
    <div className="lab-intro"><p className="transit-label"><SlidersHorizontal size={15}/> Station workshop / {exhibit.subject}</p>
      <h2 id="lab-title" tabIndex={-1}>{exhibit.title}.</h2><p>{exhibit.prompt}</p>
      <p className="landing-caption">An interactive example. This activity does not save quiz progress.</p>
      {stationAvailable ? <Link className="text-route" to={`/learning-map?path=${career.learningLineSlug}&station=${exhibit.station}`}>Open the {exhibit.subject} station</Link> : <p className="landing-caption">The linked station is not available in this preview yet.</p>}
    </div>
    <div className="lab-console"><div className="lab-console-head"><span className="window-dots" aria-hidden="true">● ● ●</span> {career.name} sandbox</div><div className="lab-console-body"><Lab/></div></div>
  </section>;
}

