import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Check, Circle, Clock3, MapPin, Sparkles, TrainFront } from 'lucide-react';
import { StationQuiz } from '../learning-map/StationQuiz';
import { useStationPrerequisites } from '../learning-map/hooks';
import { usePico } from '../pico';

const filters = [
  { id: 'all', label: 'All' },
  { id: 'remaining', label: 'To do' },
  { id: 'saved', label: 'Saved' },
  { id: 'passed', label: 'Passed' },
];

function mapLink(career, stationId) {
  const params = new URLSearchParams({ path: career.learningLineSlug });
  if (stationId) params.set('station', stationId);
  return '/learning-map?' + params;
}

function DepartureBoard({ career, next, resume, assessed, passed, onInspect, onOpen }) {
  const count = assessed.filter(station => passed.has(station.id)).length;
  const anchor = assessed.findIndex(station => station.id === next?.id);
  const firstVisible = Math.max(0, Math.min(anchor - 2, assessed.length - 5));
  const milestones = assessed.slice(firstVisible, firstVisible + 5);

  return (
    <section className="departure-board" aria-label="Progress and next station">
      <div className="departure-progress">
        <div className="departure-label"><TrainFront size={16} aria-hidden="true" /> {career.name} line</div>
        <h2 className="journey-progress-title">Your progress</h2>
        <p className="departure-count" aria-live="polite"><strong>{count}</strong><span> / {assessed.length} quizzes passed</span></p>
        {assessed.length > 0 && <progress value={count} max={assessed.length} aria-label={`${career.name} quizzes passed`} />}
        {milestones.length > 0 && (
          <ol className="departure-stops" aria-label="Nearby stations">
            {milestones.map(station => {
              const complete = passed.has(station.id);
              const suggested = station.id === next?.id;
              return (
                <li key={station.id} data-passed={complete} data-next={suggested}>
                  <button
                    type="button"
                    onClick={() => onInspect(station.id)}
                    aria-label={`Inspect ${station.name}${suggested ? ', recommended' : complete ? ', quiz passed' : ''}`}
                  >
                    <span className="departure-dot" aria-hidden="true">{complete ? <Check size={13} /> : <Circle size={9} />}</span>
                    <span className="departure-name">{station.name}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <div className="departure-next">
        <div className="departure-label"><MapPin size={16} aria-hidden="true" /> {next ? 'Recommended station' : 'Route overview'}</div>
        <h2>{next?.name ?? (assessed.length && count === assessed.length ? 'Quizzes complete' : 'Explore the line')}</h2>
        <p>{next ? 'A suggested next station based on your progress.' : assessed.length && count === assessed.length ? 'You’ve passed every available quiz on this line.' : 'Explore the map and review the recommended stations below.'}</p>
        {next?.prerequisiteCount > 0 && (
          <p className="departure-prerequisites">{next.prerequisiteCount === 1 ? '1 prerequisite to review' : `${next.prerequisiteCount} prerequisites to review`}</p>
        )}
        {next && <button type="button" className="departure-action" onClick={() => onInspect(next.id)}>Inspect next station</button>}
        {resume && (
          <Link to={mapLink(career, resume.id)} onClick={() => onOpen(resume.id)} className="departure-resume">
            <Clock3 size={15} aria-hidden="true" /> Resume {resume.name}
          </Link>
        )}
      </div>
    </section>
  );
}

function StationPrerequisites({ station, career, stationsOnLine, passed, onInspect }) {
  const query = useStationPrerequisites(station.id);
  if (query.isPending) return <p role="status">Loading prerequisites…</p>;
  if (!query.data) return (
    <div className="journey-prerequisite-error">
      <p>Prerequisites couldn’t load.</p>
      <button type="button" className="journey-secondary" onClick={() => query.refetch()}>Try again</button>
    </div>
  );

  const directIds = new Set(query.data.edges
    .filter(edge => edge.targetStationId === station.id)
    .map(edge => edge.sourceStationId));
  const prerequisites = query.data.nodes.filter(node => directIds.has(node.stationId));
  if (!prerequisites.length) return <p>No direct prerequisites are listed in the map.</p>;

  return (
    <ul className="journey-prerequisites">
      {prerequisites.map(({ stationId, title, lines }) => {
        const onCurrentLine = stationsOnLine.has(stationId);
        const linkedCareer = lines[0] ? { learningLineSlug: lines[0].slug } : career;
        return (
          <li key={stationId}>
            {onCurrentLine ? (
              <button type="button" className="text-route" onClick={() => onInspect(stationId)}>{title}</button>
            ) : (
              <Link className="text-route" to={mapLink(linkedCareer, stationId)}>{title}</Link>
            )}
            {passed.has(stationId) && <small>Quiz passed</small>}
          </li>
        );
      })}
    </ul>
  );
}

function StationDetail({ station, career, passed, stationsOnLine, bookmarked, preview, heading, onBookmark, onOpen, onPass, onInspect }) {
  const [showPrerequisites, setShowPrerequisites] = useState(false);
  const complete = passed.has(station.id);
  return (
    <section className="journey-inspector" aria-labelledby="journey-station-title">
      <div className="journey-inspector-head">
        <div>
          <p className="transit-label">
            {complete && <Sparkles size={13} aria-hidden="true" />}
            <span>{complete ? 'Quiz passed' : 'Station details'}</span>
          </p>
          <h3 ref={heading} tabIndex={-1} id="journey-station-title">{station.name}</h3>
        </div>
        <button
          type="button"
          className="journey-bookmark"
          aria-label="Save station"
          aria-pressed={bookmarked}
          onClick={() => onBookmark(station.id, !bookmarked)}
        >
          <Bookmark size={18} aria-hidden="true" /> {bookmarked ? 'Saved' : 'Save'}
        </button>
      </div>
      <p>{station.description}</p>
      <div className="journey-station-meta">
        {station.difficulty && <span>{station.difficulty}</span>}
        {station.estimatedTimeMinutes > 0 && <span><Clock3 size={14} aria-hidden="true" /> {station.estimatedTimeMinutes} min</span>}
        {station.prerequisiteCount > 0 && <span>{station.prerequisiteCount} {station.prerequisiteCount === 1 ? 'prerequisite' : 'prerequisites'}</span>}
      </div>
      {station.learningOutcomes?.length > 0 && (
        <details className="journey-outcomes">
          <summary>What you’ll learn</summary>
          <ul>{station.learningOutcomes.map(outcome => <li key={outcome.outcomeNumber}>{outcome.outcomeText}</li>)}</ul>
        </details>
      )}
      {!preview && station.prerequisiteCount > 0 && (
        <details className="journey-outcomes" onToggle={event => setShowPrerequisites(event.currentTarget.open)}>
          <summary>Review prerequisites</summary>
          {showPrerequisites && <StationPrerequisites station={station} career={career} stationsOnLine={stationsOnLine} passed={passed} onInspect={onInspect} />}
        </details>
      )}
      <div className="journey-station-actions">
        <Link className="journey-secondary" to={mapLink(career, station.id)} onClick={() => onOpen(station.id)}>Open in learning map</Link>
      </div>
      {!preview && station.quiz?.available && (
        <StationQuiz
          stationId={station.id}
          stationTitle={station.name}
          quiz={station.quiz}
          onPass={onPass}
        />
      )}
    </section>
  );
}

function RouteWindow({ steps, selectedId, passed, onInspect }) {
  const selectedIndex = Math.max(0, steps.findIndex(step => step.id === selectedId));
  const first = Math.max(0, Math.min(selectedIndex - 2, steps.length - 6));
  const passedCount = steps.filter(step => passed.has(step.id)).length;
  return <nav className="member-route" aria-label="Your nearby stations">
    <div className="member-route__head">
      <span className="member-route__label"><TrainFront size={14} aria-hidden="true" /> A few stops on your route</span>
      <span className="member-route__counter">{passedCount} / {steps.length} verified</span>
    </div>
    <ol style={{ '--current-stop': selectedId == null ? undefined : selectedIndex - first }} data-selected={selectedId != null}>{steps.slice(first, first + 6).map((step, index) => <li key={step.id} style={{ '--stop-index': index }} data-current={step.id === selectedId} data-passed={passed.has(step.id)}>
      <button type="button" aria-label={`Jump to ${step.name}`} aria-pressed={step.id === selectedId} onClick={() => onInspect(step.id)}>
        <span className="member-route__dot">{passed.has(step.id) ? <Check size={16} aria-hidden="true" /> : String(first + index + 1).padStart(2, '0')}</span>
        <span>{step.name}</span>
      </button>
    </li>)}</ol>
  </nav>;
}

export function JourneyBoard({ career, steps, journey, preview, hideSummary = false, onOpen, onBookmark, onPass, recommendedId, progressUnavailable }) {
  const [filter, setFilter] = useState('all');
  const [selection, setSelection] = useState(null);
  const heading = useRef(null);
  const savedControl = useRef(null);
  const { react } = usePico();
  const passed = new Set(journey.passed);
  const saved = new Set(journey.saved);
  const assessed = steps.filter(station => station.hasQuiz);
  const stationsOnLine = new Set(steps.map(station => station.id));
  const next = preview ? assessed.find(station => !passed.has(station.id)) : assessed.find(station => station.id === recommendedId && !passed.has(station.id));
  const resume = steps.find(station => station.id === journey.lastOpened[career.slug]);
  const visible = steps.filter(station => {
    if (filter === 'passed') return passed.has(station.id);
    if (filter === 'remaining') return station.hasQuiz && !passed.has(station.id);
    if (filter === 'saved') return saved.has(station.id);
    return true;
  });
  const preferred = selection ?? next?.id ?? resume?.id;
  const station = visible.find(item => item.id === preferred) ?? visible[0];

  function inspect(id, { keepFilter = false, reveal = true } = {}) {
    if (!keepFilter) setFilter('all');
    setSelection(id);
    if (reveal) {
      requestAnimationFrame(() => {
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView({ block: 'center' });
      });
    }
  }

  function bookmark(id, save) {
    onBookmark(id, save);
    const target = steps.find(item => item.id === id);
    react({
      state: save ? 'celebrating' : 'idle_hello',
      careerSlug: career.slug,
      title: save ? 'Saved to your pocket!' : 'Removed bookmark',
      message: save
        ? `${target?.name || 'This station'} is bookmarked under your Saved filter.`
        : `${target?.name || 'This station'} was removed from Saved.`,
      openBubble: false,
      durationMs: 3200,
    });
    if (filter === 'saved' && !save) savedControl.current?.focus();
  }

  function recordPass(id, savedJourney) {
    if (filter === 'remaining') setFilter('all');
    setSelection(id);
    onPass(id, savedJourney);
  }

  return (
    <>
      {!progressUnavailable && !hideSummary && <DepartureBoard career={career} next={next} resume={resume} assessed={assessed} passed={passed} onInspect={inspect} onOpen={onOpen} />}
      {hideSummary && steps.length > 0 && <RouteWindow steps={steps} selectedId={station?.id} passed={passed} onInspect={inspect} />}
      <section className="journey-explorer" aria-labelledby="journey-explorer-title">
        <div className="journey-explorer-heading">
          <h2 id="journey-explorer-title">Explore your stations</h2>
          <div className="journey-filters" role="group" aria-label="Filter stations">
            {filters.filter(item => !progressUnavailable || ['all', 'saved'].includes(item.id)).map(item => (
              <button
                key={item.id}
                ref={item.id === 'saved' ? savedControl : undefined}
                type="button"
                aria-pressed={item.id === filter}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <p className="sr-only" aria-live="polite">{visible.length} stations shown</p>
        {station ? (
          <div className="journey-explorer-layout">
            <ol className="journey-station-list" aria-label="Stations on this line">
              {visible.map(item => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={station.id === item.id}
                    onClick={() => inspect(item.id, { keepFilter: true, reveal: window.matchMedia('(max-width: 700px)').matches })}
                  >
                    <span className="journey-station-marker">{passed.has(item.id) ? <Check size={13} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" />}</span>
                    <span><strong>{item.name}</strong><small>{progressUnavailable ? 'Progress unavailable' : passed.has(item.id) ? 'Quiz passed' : item.id === next?.id ? 'Recommended' : item.hasQuiz ? 'Quiz available' : 'Learning resources'}</small></span>
                    {saved.has(item.id) && <Bookmark size={15} aria-label="Saved" />}
                  </button>
                </li>
              ))}
            </ol>
            <StationDetail
              key={station.id}
              station={station}
              career={career}
              passed={passed}
              stationsOnLine={stationsOnLine}
              bookmarked={saved.has(station.id)}
              preview={preview}
              heading={heading}
              onBookmark={bookmark}
              onOpen={onOpen}
              onPass={recordPass}
              onInspect={inspect}
            />
          </div>
        ) : (
          <p className="journey-message">{filter === 'saved' ? 'Save a station and it will appear here.' : filter === 'passed' ? 'Quizzes you pass on this line will appear here.' : 'There are no remaining quizzes on this line.'}</p>
        )}
      </section>
    </>
  );
}
