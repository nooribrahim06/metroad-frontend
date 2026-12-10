import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, Check, Compass, Ticket, TrainFront } from 'lucide-react';
import { careerLines, getCareerLine } from '../career-lines';
import { PageContainer } from '../../shared/components';
import { TransitPoster } from './TransitPoster';
import { StationLab } from './StationLab';
import { exhibits } from './exhibits';
import './transit.css';

const goals = [
  {id:'learn',label:'Learn a skill',action:'Open my learning map'},
  {id:'research',label:'Understand the role',action:'Explore career insights'},
  {id:'compare',label:'Compare careers',action:'Open career comparison'},
];

function JourneyTicket({career, canSetUpProfile}) {
  const [goal,setGoal]=useState('learn');
  const [issued,setIssued]=useState(false);
  const [stop,setStop]=useState(exhibits[career.slug].station);
  const exhibit=exhibits[career.slug];
  const stopName=exhibit.stops[exhibit.stationIds.indexOf(stop)];
  const receipt=useRef(null);
  const selectedGoal=goals.find(g=>g.id===goal);
  const url={learn:`/learning-map?path=${career.learningLineSlug}&station=${stop}`,research:`/salaries/${career.slug}`,compare:'/salaries/compare'}[goal];
  const profileUrl = '/profile?' + new URLSearchParams({ line: career.slug, station: stop });
  function issueTicket() {
    setIssued(true);
    requestAnimationFrame(() => {
      receipt.current?.focus({ preventScroll: true });
      receipt.current?.scrollIntoView({ block: 'nearest' });
    });
  }
  return <section className="ticket-desk" aria-labelledby="ticket-title">
    <div><p className="transit-label"><Ticket size={16}/> Ticket desk</p><h2 id="ticket-title">Where to <em>next?</em></h2>
      <p>You’ve picked the {career.name} line. What would you like to do with it?</p>
      <div className="goal-picker" role="group" aria-label="Journey goal">{goals.map(g=><button key={g.id} type="button" aria-pressed={g.id===goal} onClick={()=>{setGoal(g.id);setIssued(false);}}>{g.label}</button>)}</div>
      {goal==='learn' && <fieldset className="stop-picker"><legend>Pick your stop</legend>
        {exhibit.stationIds.map((id,i)=><label key={id}><input type="radio" name="ticket-stop" checked={stop===id} onChange={()=>{setStop(id);setIssued(false);}}/>{exhibit.stops[i]}</label>)}
      </fieldset>}
      <button type="button" className="transit-btn" onClick={issueTicket}>{issued?<Check size={17}/>:<Ticket size={17}/>} {issued?'Ticket issued':'Issue my ticket'}</button>
    </div>
    <div className="travel-ticket" data-issued={issued} style={{'--ticket-ink':exhibits[career.slug].ink}}>
      <div className="ticket-inner"><div className="ticket-id"><TrainFront size={18}/> DevAtlas Transit <span>{exhibits[career.slug].code}</span></div>
      <p className="ticket-destination">Destination</p><h3>{career.name}</h3><p>{goal==='learn'?stopName:selectedGoal.label}</p>
      {issued ? (
        <div className="ticket-actions">
          <Link ref={receipt} className="text-route" to={url}>{selectedGoal.action}</Link>
          {canSetUpProfile && goal === 'learn' && <Link className="text-route" to={profileUrl}>Start here with a profile</Link>}
        </div>
      ) : <small>Choose a goal to issue your pass.</small>}</div>
      <div className="ticket-stub" aria-label={issued?'Ticket issued':'Ticket preview'}><span>{issued?'ISSUED':'PREVIEW'}</span><i aria-hidden="true"/></div>
    </div>
  </section>;
}

export function GuestLanding({ canSetUpProfile = false }) {
  const [params,setParams]=useSearchParams();
  const career=getCareerLine(params.get('line'))??getCareerLine('frontend');
  function switchLine(slug) {
    setParams(old=>{const next=new URLSearchParams(old); next.set('line',slug);return next;},{replace:true,preventScrollReset:true});
  }
  function visitStation() {
    const target=document.getElementById('lab-title');
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  return <PageContainer className="transit-home">
    <section className="transit-hero" aria-labelledby="transit-title">
      <div className="transit-copy"><p className="transit-label"><span className="route-symbol" aria-hidden="true"/> Developer career atlas</p>
        <h1 id="transit-title">Pick a line.<br/>Find <em>your</em>{' '}<br/><em>direction.</em></h1>
        <p>Explore four developer careers one station at a time. Choose a line and try a skill from the job.</p>
        <div className="transit-actions"><button className="transit-btn" onClick={visitStation}><TrainFront size={19}/> Try a station</button><Link to="/salaries/compare">Compare careers</Link></div>
      </div>
      <TransitPoster slug={career.slug} onRide={visitStation}/>
    </section>
    <div className="line-selector" role="group" aria-label="Choose your career line">
      {careerLines.map(line=>{
        const ex=exhibits[line.slug];
        return <button key={line.slug} type="button" aria-pressed={career.slug===line.slug} style={{'--line-ink':ex.ink,'--line-tint':ex.tint}} onClick={()=>switchLine(line.slug)}>
          <b>{ex.code}</b><span><strong>{line.name}</strong><small>{ex.origin}</small></span><span className="line-state">{career.slug===line.slug?<Check size={13}/>:null}</span>
        </button>;
      })}
    </div>
    <StationLab key={career.slug} career={career}/>
    <JourneyTicket key={career.slug + '-ticket'} career={career} canSetUpProfile={canSetUpProfile}/>
    <div className="member-invite">
      <Compass size={19} aria-hidden="true" />
      {canSetUpProfile
        ? <Link to={`/profile?line=${career.slug}`}>Set up your learning profile</Link>
        : <span>What happens after you choose a path?</span>}
      <Link to={`/home-preview?line=${career.slug}`}>Preview your personal home <ArrowDown size={14} aria-hidden="true"/></Link>
    </div>
  </PageContainer>;
}

