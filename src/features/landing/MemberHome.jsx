import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Map as MapIcon, TrainFront } from 'lucide-react';
import { PageContainer } from '../../shared/components';
import { careerLines, getCareerLine } from '../career-lines';
import { useLearningMap, useMapProgress, useMapRecommendations } from '../learning-map/hooks';
import { MapRequestError, MapAccessNotice } from '../learning-map/MapAccess';
import { MapRecommendations } from '../learning-map/MapPersonalPanel';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { JourneyBoard } from './JourneyBoard';
import { applyJourneyChanges, readJourney, updateJourney } from './journeyProgress';
import { exhibits } from './exhibits';
import './transit.css';
import './member-home.css';
import '../learning-map/learning-map.css';
import '../learning-map/map-personal.css';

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

function JourneyStart({ career, ticketStop, onStart }) {
  const exhibit = exhibits[career.slug];
  return (
    <section className="journey-start" aria-labelledby="journey-start-title">
      <div className="journey-start-copy" aria-live="polite">
        <p className="departure-label"><TrainFront size={16} aria-hidden="true" /> Your first route</p>
        <h2 id="journey-start-title">{career.name}</h2>
        <p>{career.description}</p>
        <ol className="journey-start-skills" aria-label="Example topics on this line">
          {exhibit.stops.map(stop => <li key={stop}>{stop}</li>)}
        </ol>
      </div>
      <div className="journey-start-action">
        <button type="button" className="departure-action" onClick={onStart}>
          {ticketStop ? `Start at ${ticketStop}` : `Start the ${career.name} line`}
        </button>
        <p>You can switch lines any time.</p>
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
      showJobExample={!newAccount}
      preview
      {...actions}
    />
  );
}

function LiveJourney({ career, ...props }) {
  const query = useLearningMap(career.learningLineSlug);
  const session = useAuthSession();
  const progress = useMapProgress();
  const recommendations = useMapRecommendations(10);
  if (query.isPending) return <div className="journey-message" role="status">Loading your learning route…</div>;
  if (!query.data) return (
    <div className="journey-message">
      <p role="alert">Your learning route couldn’t load.</p>
      <button type="button" className="transit-btn" onClick={() => query.refetch()}>Try again</button>
    </div>
  );
  const route = query.data.lines.find(line => line.slug === career.learningLineSlug);
  const byId = new Map(query.data.stations.map(station => [station.id, station]));
  const steps = (route?.stationIds ?? []).map(id => byId.get(id)).filter(Boolean);
  if (!steps.length) return <p className="journey-message" role="status">This line has no stations yet. Choose another line to explore.</p>;

  if (!hasPermission(session, 'PROGRESS_TRACK_OWN')) return <><MapAccessNotice action="track your progress" /><JourneyBoard career={career} steps={steps} {...props} journey={{ ...props.journey, passed: [] }} progressUnavailable /></>;
  if (progress.isPending) return <p role="status">Loading your progress…</p>;
  if (progress.isError) return <MapRequestError error={progress.error} onRetry={progress.refetch} />;
  const verified = progress.data.stations.filter(row => row.verified).map(row => row.stationId);
  const recommendedId = recommendations.data?.recommendations.find(item => steps.some(station => station.id === item.station.stationId))?.station.stationId;
  return <><JourneyBoard career={career} steps={steps} {...props} journey={{ ...props.journey, passed: verified }} recommendedId={recommendedId} /><MapRecommendations /></>;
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
  const ticketStation = !preview && career.slug === params.get('line') ? params.get('station') : null;
  const ticketStop = exhibit.stops[exhibit.stationIds.indexOf(ticketStation)];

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
    changeJourney({ line: career.slug });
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
    <PageContainer className="transit-home member-home" style={{ '--journey-ink': exhibit.ink, '--journey-tint': exhibit.tint }}>
      <header className="journey-header">
        <div>
          <p className="transit-label"><TrainFront size={17} aria-hidden="true" /> {preview ? 'Personal home · Sample data' : 'Your learning journey'}</p>
          <h1 ref={dashboardHeading} tabIndex={-1}>{preview ? 'Your journey' : `Welcome, ${displayName}`}<em>.</em></h1>
          <p>{choosingFirstLine ? 'Choose a career line to get your first station.' : 'Check your progress and pick up at the next station.'}</p>
        </div>
        {preview ? (
          <label className="journey-preview-control">
            Preview as
            <select value={newAccount ? 'new' : 'returning'} onChange={event => {
              setNewAccount(event.target.value === 'new');
              setPreviewStarted(false);
              setLineDraft(null);
            }}>
              <option value="returning">Returning learner</option>
              <option value="new">New learner</option>
            </select>
          </label>
        ) : (
          <Link className="journey-secondary" to="/learning-map"><MapIcon size={17} aria-hidden="true" /> Full learning map</Link>
        )}
      </header>
      <CareerLinePicker selected={career.slug} onSelect={line => choosingFirstLine ? setLineDraft(line) : changeJourney({ line })} />
      {choosingFirstLine ? (
        <JourneyStart career={career} ticketStop={ticketStop} onStart={beginJourney} />
      ) : preview ? (
        <SampleJourney key={career.slug + newAccount} newAccount={newAccount} {...boardProps} />
      ) : (
        <LiveJourney key={career.slug} {...boardProps} />
      )}
      <footer className="journey-footer">
        {preview ? <Link className="text-route" to={`/?line=${career.slug}`}>Back to DevAtlas</Link> : <p>Quiz verification is saved to your account. Saved stations and your browsing position stay in this browser.</p>}
      </footer>
    </PageContainer>
  );
}

