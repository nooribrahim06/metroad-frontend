import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, Check, Route, BookOpen, BadgeCheck, Bookmark, TrainFront } from 'lucide-react';
import { careerLines, getCareerLine } from '../career-lines';
import { PageContainer } from '../../shared/components';
import { useLearningMap } from '../learning-map/hooks';
import { getSalaryAnalytics } from '../salaries/analyticsApi';
import { TransitPoster } from './TransitPoster';
import { StationLab } from './StationLab';
import { exhibits } from './exhibits';
import './transit.css';
import './landing.css';

const howItWorks = [
  { Icon: Route, title: 'Choose your direction', text: 'Explore a career line and see how its skills connect.' },
  { Icon: BookOpen, title: 'Learn one station at a time', text: 'Follow curated resources and build your understanding.' },
  { Icon: BadgeCheck, title: 'Test what you know', text: 'Pass a station quiz to verify your knowledge.' },
  { Icon: Bookmark, title: 'Make progress yours', text: 'Create an account to save results and pick up where you left off.' },
];

function InsightsPreview() {
  const query = useQuery({ queryKey: ['landing-insights'], queryFn: ({ signal }) => getSalaryAnalytics({}, { signal }), retry: false, staleTime: 60000 });
  const distribution = query.data?.distribution;
  const sample = import.meta.env.VITE_ENABLE_MOCKS === 'true';
  return <section className="landing-insights" aria-labelledby="landing-insights-title">
    <div><p className="eyebrow">A wider perspective</p><h2 id="landing-insights-title">Understand the work.<br /><em>Explore the possibilities.</em></h2><p>Look at salary distributions, experience brackets, and the technologies developers use. Compare the careers you’re curious about.</p><Link className="landing-text-link" to="/salaries/analytics">Explore career insights <ArrowUpRight size={17} /></Link></div>
    <div className="landing-insight-card"><span className="landing-kicker">{sample ? 'Sample salary data' : 'Salary distribution'} · USD / year</span>
      {query.isPending ? <p role="status">Loading salary insights…</p> : query.isError ? <><p>Salary insights couldn’t load.</p><button className="landing-text-link" onClick={() => query.refetch()}>Try again</button></> : <><strong>{distribution?.suppressed || distribution?.median == null ? 'Not available' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(distribution.median)}</strong><p>{distribution?.suppressed ? 'There are too few responses to publish this salary.' : 'Median annual compensation in this sample'}</p><div className="landing-insight-range"><span>25th percentile<b>{distribution?.p25 == null || distribution?.suppressed ? '—' : `$${distribution.p25.toLocaleString()}`}</b></span><span>75th percentile<b>{distribution?.p75 == null || distribution?.suppressed ? '—' : `$${distribution.p75.toLocaleString()}`}</b></span></div></>}
      <small>{sample ? 'Illustrative data for exploring the interface.' : 'Group statistics are not individual salary predictions.'}</small>
    </div>
  </section>;
}

export function GuestLanding() {
  const [params, setParams] = useSearchParams();
  const career = getCareerLine(params.get('line')) || getCareerLine('frontend');
  const exhibit = exhibits[career.slug];
  const query = useLearningMap(career.learningLineSlug);
  const line = query.data?.lines.find(item => item.slug === career.learningLineSlug);
  const stations = (line?.stationIds || []).map(id => query.data.stations.find(item => item.id === id)).filter(Boolean);
  const mapUrl = `/learning-map?${new URLSearchParams({ path: career.learningLineSlug })}`;
  const sampleStation = stations.find(station => station.id === exhibit.station);
  const selectedStation = stations.find(station => station.id === params.get('station')) || sampleStation || stations[0];
  const returnTo = `/?${new URLSearchParams({ line: career.slug, ...(selectedStation ? { station: selectedStation.id } : {}) })}`;
  const authQuery = new URLSearchParams({ returnTo });
  function visitStation() { document.getElementById('station-lab')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }
  return <PageContainer className="transit-home guest-landing">
    <section className="transit-hero landing-hero" aria-labelledby="transit-title">
      <div className="transit-copy"><p className="transit-label"><span className="route-symbol" aria-hidden="true" /> Your developer career atlas</p><h1 id="transit-title">Find your<br /><em>direction</em><br />in tech.</h1><p>Explore career paths, follow a learning map, and test your understanding one station at a time.</p><div className="transit-actions"><Link className="landing-button" to={line ? mapUrl : '/learning-map'}>Explore learning map <ArrowUpRight size={18} /></Link><Link to="/salaries/compare">Compare careers</Link></div><div className="landing-hero-note"><span /> Explore freely. Create an account when you’re ready to save your journey.</div></div>
      <TransitPoster slug={career.slug} onRide={visitStation} />
    </section>
    <section className="landing-paths" aria-labelledby="landing-paths-title"><div className="landing-section-heading"><div><p className="eyebrow">Four lines. Many possibilities.</p><h2 id="landing-paths-title">Which way will you go?</h2></div><p>You don’t need your whole future figured out.<br />Start with something you’re curious about.</p></div>
      <div className="landing-career-grid" role="group" aria-label="Choose your career line">{careerLines.map(item => <button key={item.slug} aria-pressed={career.slug === item.slug} style={{ '--route-color': exhibits[item.slug].ink, '--route-tint': exhibits[item.slug].tint }} onClick={() => setParams(current => { const next = new URLSearchParams(current); next.set('line', item.slug); next.delete('station'); return next; }, { replace: true, preventScrollReset: true })}><span className="landing-career-code">{exhibits[item.slug].code}{career.slug === item.slug && <Check size={15} />}</span><strong>{item.name}</strong><span>{item.description}</span><small>{item.focus}</small></button>)}</div>
    </section>
    <section className="landing-map-preview" style={{ '--route-color': exhibit.ink, '--route-tint': exhibit.tint }} aria-labelledby="landing-map-title"><div className="landing-section-heading"><div><p className="eyebrow">A path you can follow</p><h2 id="landing-map-title">The {career.name} line.</h2></div>{line && <Link className="landing-text-link" to={mapUrl}>Explore this path <ArrowUpRight size={18} /></Link>}</div>
      {query.isPending ? <p role="status">Loading this path…</p> : query.isError && query.error?.code !== 'LINE_NOT_FOUND' ? <div role="alert"><p>This path couldn’t load.</p><button className="landing-text-link" onClick={() => query.refetch()}>Try again</button></div> : !stations.length ? <div className="landing-empty"><Route size={28} /><p>This path’s interactive preview is not available yet. Try the Frontend line or explore career insights.</p><Link className="landing-text-link" to="/salaries/compare">Compare careers <ArrowRight size={16} /></Link></div> : <><ol className="landing-route-stops">{stations.slice(0, 6).map((station, index) => <li key={station.id}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span><Link to={`/learning-map?${new URLSearchParams({ path: career.learningLineSlug, station: station.id })}`}>{station.name}</Link><small>{station.kind === 'start' ? 'Start here' : station.hasQuiz ? 'Learn & test' : 'Learning resources'}</small></li>)}</ol><p className="landing-caption">Each station brings a skill into focus. Follow the resources, then test your understanding.</p></>}
    </section>
    <StationLab key={career.slug} career={career} stationAvailable={Boolean(sampleStation)} />
    <section className="landing-how" aria-labelledby="landing-how-title"><p className="eyebrow">Small steps. A clear route.</p><h2 id="landing-how-title">From curious to confident.</h2><div className="landing-how-grid">{howItWorks.map(({ Icon, title, text }, index) => <article key={title}><span><Icon size={23} /><b>0{index + 1}</b></span><h3>{title}</h3><p>{text}</p></article>)}</div><p className="landing-caption">Opening a station is a first step. Quiz results are what verify your progress.</p></section>
    <InsightsPreview />
    <section className="landing-account" aria-labelledby="landing-account-title"><div className="landing-account-icon" aria-hidden="true"><TrainFront size={33} /></div><p className="eyebrow">Your next chapter</p><h2 id="landing-account-title">Make this <em>your journey.</em></h2><p>Save your quiz results, see your progress, and return to the station where you left off.</p><Link className="landing-button" to={`/sign-up?${authQuery}`}>Create account <ArrowUpRight size={18} /></Link><Link className="landing-text-link" to={`/sign-in?${authQuery}`}>Already have an account? Sign in</Link></section>
  </PageContainer>;
}
