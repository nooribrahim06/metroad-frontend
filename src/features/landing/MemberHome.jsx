import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, TrainFront } from 'lucide-react';
import { PageContainer } from '../../shared/components';
import { careerLines, getCareerLine } from '../career-lines';
import { useLearningMap, useMapProgress, useMapRecommendations } from '../learning-map/hooks';
import { MapRequestError, MapAccessNotice } from '../learning-map/MapAccess';
import { DashboardOverview } from './DashboardOverview';
import { useResourceSubmissions } from '../learning-map/hooks';
import { fixtureMocksEnabled } from '../../mocks/config';
import './landing.css';
import './dashboard.css';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { JourneyBoard } from './JourneyBoard';
import { applyJourneyChanges, readJourney, updateJourney } from './journeyProgress';
import { exhibits } from './exhibits';
import { MemberDeparture } from './MemberDeparture';
import { JobRecommendations } from './JobRecommendations';
import './transit.css';
import './member-home.css';
import '../learning-map/learning-map.css';
import '../learning-map/map-personal.css';
import './member-home-refresh.css';
import './member-motion.css';

const sampleDescriptions = {
  html: 'Give a page a clear structure with semantic elements.',
  css: 'Build responsive layouts with styles, flexbox, and grid.',
  javascript: 'Make pages respond to user input with JavaScript.',
  'http-web': 'Understand how the web exchanges requests and responses.',
  databases: 'Model real information as structured data.',
  sql: 'Select, filter, and join records with a query.',
  linux: 'Navigate files and run commands in a Linux environment.',
  docker: 'Package an application and its dependencies in a container.',
  'ci-cd': 'Automate build, test, and deployment checks.',
  python: 'Write Python scripts to work with data.',
  'model-training': 'Fit a model to patterns in training data.',
  'model-evaluation': 'Measure how a model performs on new data.',
};

function CareerLinePicker({ selected, onSelect }) {
  return (
    <div className="journey-lines" role="group" aria-label="Choose your career line">
      {careerLines.map(line => (
        <button
          key={line.slug}
          type="button"
          aria-pressed={selected === line.slug}
          style={{ '--chip-color': exhibits[line.slug].ink, '--chip-bg': exhibits[line.slug].tint }}
          onClick={() => onSelect(line.slug)}
        >
          <span className="journey-line-code" aria-hidden="true">{exhibits[line.slug].code}</span>
          {line.name}
          {selected === line.slug && <Check className="journey-line-check" size={16} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

function JourneyStart({ career, ticketStop, onStart, stops, loading, failed, onRetry }) {
  const available = stops.length > 0;
  return (
    <section className="journey-start" aria-labelledby="journey-start-title">
      <div className="journey-start-copy" aria-live="polite">
        <p className="departure-label"><TrainFront size={16} aria-hidden="true" /> Your first route</p>
        <h2 id="journey-start-title">{career.name}</h2>
        <p>{career.description}</p>
        {available && <ol className="journey-start-skills" aria-label="First stations on this line">
          {stops.slice(0, 3).map(stop => <li key={stop.id}>{stop.name}</li>)}
        </ol>}
      </div>
      <div className="journey-start-action">
        <button type="button" className="departure-action" onClick={onStart} disabled={!available}>
          {ticketStop ? `Start at ${ticketStop}` : `Start the ${career.name} line`}
        </button>
        {failed ? <div role="alert">
          <p>We couldn’t load this line.</p>
          <button type="button" className="landing-text-link" onClick={onRetry}>Try again</button>
        </div> : <p role="status">{loading ? 'Loading stations…' : available ? 'You can switch lines any time.' : 'This path is not available in the current map. Choose another line to get started.'}</p>}
      </div>
    </section>
  );
}

function SampleJourney({ career, journey, newAccount, ...actions }) {
  const exhibit = exhibits[career.slug];
  const steps = exhibit.stationIds.map((id, index) => ({
    id,
    name: exhibit.stops[index],
    hasQuiz: true,
    description: sampleDescriptions[id],
  }));
  const passed = newAccount ? [] : [steps[0].id];

  return (
    <JourneyBoard
      career={career}
      steps={steps}
      journey={{ ...journey, passed }}
      preview
      {...actions}
    />
  );
}

function LiveJourney({ career, query, steps, ...props }) {
  const session = useAuthSession();
  const progress = useMapProgress();
  const recommendations = useMapRecommendations();
  if (query.isPending) return <div className="journey-message" role="status">Loading your learning route…</div>;
  if (query.error?.code === 'LINE_NOT_FOUND') return <p className="journey-message" role="status">This line is not available in the current map. Choose another line to explore.</p>;
  if (!query.data) return (
    <div className="journey-message">
      <p role="alert">Your learning route couldn’t load.</p>
      <button type="button" className="transit-btn" onClick={() => query.refetch()}>Try again</button>
    </div>
  );
  if (!steps.length) return <p className="journey-message" role="status">This line has no stations yet. Choose another line to explore.</p>;

  if (!hasPermission(session, 'PROGRESS_TRACK_OWN')) return <><MapAccessNotice action="track your progress" /><JourneyBoard career={career} steps={steps} {...props} journey={{ ...props.journey, passed: [] }} progressUnavailable /></>;
  const verified = (progress.data?.stations || []).filter(row => row.verified).map(row => row.stationId);
  const recommendedId = recommendations.data?.recommendations.find(item => steps.some(station => station.id === item.station.stationId))?.station.stationId;
  return <>{!fixtureMocksEnabled && steps.filter(item => item.hasQuiz).length > 0 && steps.filter(item => item.hasQuiz).every(item => verified.includes(item.id)) && <p className="journey-complete" role="status">You’ve verified every quiz station on this path. Explore another line whenever you’re ready.</p>}<JourneyBoard hideSummary progressUnavailable={!progress.data} career={career} steps={steps} {...props} journey={{ ...props.journey, passed: verified }} recommendedId={recommendedId} /></>;
}

function Contributions() {
  const session = useAuthSession();
  const query = useResourceSubmissions();
  if (!hasPermission(session, 'RESOURCE_SUBMISSION_VIEW_OWN')) return null;
  const rows = query.data?.pages.flatMap(page => page.submissions).slice(0, 3) || [];
  return <section className="journey-contributions" aria-labelledby="contributions-title"><div className="landing-section-heading"><div><p className="eyebrow">Learning goes both ways</p><h2 id="contributions-title">Your contributions</h2></div><Link className="landing-text-link" to="/learning-map/submissions">All submissions</Link></div>
    {query.isPending ? <p role="status">Loading your submissions…</p> : query.isError ? <MapRequestError error={query.error} onRetry={query.refetch} /> : !rows.length ? <p className="landing-caption">Found a helpful resource? Suggest it from a station and track its review here.</p> : <ul className="journey-contribution-list">{rows.map(item => <li key={item.resourceId}><Link to={`/learning-map?${new URLSearchParams({ station: item.station.stationId })}`}>{item.title}</Link><span className="dashboard-pill" data-status={item.status}>{item.status}</span>{item.rejectionReason && <small>{item.rejectionReason}</small>}</li>)}</ul>}
  </section>;
}

export default function MemberHome({ profile, preview = false }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [journey, setJourney] = useState(() => readJourney(profile));
  const [newAccount, setNewAccount] = useState(false);
  const [previewStarted, setPreviewStarted] = useState(false);
  const [lineDraft, setLineDraft] = useState(null);
  const dashboardHeading = useRef(null);
  const moveFocus = useRef(false);
  const choosingFirstLine = preview ? newAccount && !previewStarted : !getCareerLine(journey.line);
  const lastExplored = journey.lastOpenedLine ?? Object.keys(journey.lastOpened).at(-1);
  const suggestedLine = getCareerLine(params.get('line')) ?? getCareerLine(lastExplored);
  const selectedLine = choosingFirstLine ? lineDraft ?? suggestedLine?.slug : journey.line ?? suggestedLine?.slug;
  const career = getCareerLine(selectedLine) ?? getCareerLine('frontend');
  const exhibit = exhibits[career.slug];
  const mapQuery = useLearningMap(career.learningLineSlug);
  const currentLine = mapQuery.data?.lines.find(line => line.slug === career.learningLineSlug);
  const byId = new Map(mapQuery.data?.stations.map(station => [station.id, station]));
  const routeStations = (currentLine?.stationIds ?? []).map(id => byId.get(id)).filter(Boolean);
  const resume = routeStations.find(station => station.id === journey.lastOpened[career.slug]);
  const start = resume || routeStations[0];
  const ticketStation = !preview && career.slug === params.get('line') ? params.get('station') : null;
  const ticketStop = routeStations.find(station => station.id === ticketStation)?.name;

  useEffect(() => {
    if (!choosingFirstLine && moveFocus.current) {
      dashboardHeading.current?.focus();
      moveFocus.current = false;
    }
  }, [choosingFirstLine]);

  function changeJourney(changes) {
    const saved = preview ? null : updateJourney(profile, changes);
    setJourney(previous => saved ?? applyJourneyChanges(previous, changes));
  }

  function beginJourney() {
    changeJourney({ line: career.slug, ...(ticketStop ? { opened: { line: career.slug, id: ticketStation } } : {}) });
    if (ticketStop) {
      const stop = new URLSearchParams({ path: career.learningLineSlug, station: ticketStation });
      navigate('/learning-map?' + stop);
      return;
    }
    moveFocus.current = true;
    if (preview) setPreviewStarted(true);
  }

  const boardProps = {
    career,
    journey,
    onOpen: id => changeJourney({ opened: { line: career.slug, id } }),
    onBookmark: (id, save) => changeJourney({ bookmark: { id, save } }),
    onPass: () => {},
  };
  const displayName = profile?.fullName?.trim().split(/\s+/)[0] || 'traveler';

  return (
    <PageContainer className="transit-home member-home member-home--v2" style={{ '--journey-ink': exhibit.ink, '--journey-tint': exhibit.tint }}>
      <MemberDeparture
        career={career}
        displayName={displayName}
        choosingFirstLine={choosingFirstLine}
        start={start}
        firstStop={ticketStop || routeStations[0]?.name}
        resume={resume}
        preview={preview}
        newAccount={newAccount}
        headingRef={dashboardHeading}
        onOpen={id => changeJourney({ opened: { line: career.slug, id } })}
        onPreviewChange={value => {
          setNewAccount(value === 'new');
          setPreviewStarted(false);
          setLineDraft(null);
        }}
      />
      {!preview && !choosingFirstLine && <DashboardOverview />}
      <div className="journey-path-heading">
        <h2>{choosingFirstLine ? "Choose your direction." : "Your route, your next stop."}</h2>
        <CareerLinePicker selected={career.slug} onSelect={line => choosingFirstLine ? setLineDraft(line) : changeJourney({ line })} />
      </div>
      {choosingFirstLine ? (
        <JourneyStart key={career.slug} career={career} ticketStop={ticketStop} stops={preview ? exhibit.stationIds.map((id, index) => ({ id, name: exhibit.stops[index] })) : routeStations}
          loading={!preview && mapQuery.isPending}
          failed={!preview && !mapQuery.data && mapQuery.isError && mapQuery.error?.code !== 'LINE_NOT_FOUND'}
          onRetry={() => mapQuery.refetch()} onStart={beginJourney} />
      ) : preview ? (
        <SampleJourney key={career.slug + newAccount} newAccount={newAccount} {...boardProps} />
      ) : (
        <LiveJourney key={career.slug} query={mapQuery} steps={routeStations} {...boardProps} />
      )}
      {!preview && choosingFirstLine && <DashboardOverview />}
      {!preview && <div className="member-outlook"><JobRecommendations /><Contributions /></div>}
      {preview && <footer className="journey-footer"><Link className="text-route" to={`/?line=${career.slug}`}>Back to DevAtlas</Link></footer>}
    </PageContainer>
  );
}

