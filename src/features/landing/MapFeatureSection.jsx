import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Code2,
  Database,
  GitBranch,
  LayoutGrid,
  List,
  Play,
  RotateCcw,
  Route,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { careerLines } from '../career-lines';
import { Select } from '../../shared/components/Select';
import { exhibits } from './exhibits';
import './map-feature.css';

const careerMeta = {
  frontend: {
    Icon: Code2,
    headline: 'Build what people see.',
    prompt: 'Switch layouts and column counts to rearrange a live departure board.',
  },
  backend: {
    Icon: Database,
    headline: 'Power what happens behind the scenes.',
    prompt: 'Send an API request or filter timetable rows to inspect the live response.',
  },
  devops: {
    Icon: GitBranch,
    headline: 'Ship changes safely to production.',
    prompt: 'Step a release through checks, build, and deployment.',
  },
  ai: {
    Icon: Sparkles,
    headline: 'Teach software to spot patterns.',
    prompt: 'Adjust the confidence threshold to see which signals pass.',
  },
};

const departures = [
  { name: 'Museum', platform: '01', status: 'On time', eta: '2 min' },
  { name: 'Orchard', platform: '02', status: 'On time', eta: '3 min' },
  { name: 'Botanic', platform: '03', status: 'Delayed', eta: '6 min' },
];

function FrontendSandbox() {
  const [layout, setLayout] = useState('grid');
  const [columns, setColumns] = useState(3);

  return (
    <div className="sandbox-body">
      <div className="sandbox-toolbar">
        <span>Departure board · CSS</span>
        <div className="sandbox-toolbar__controls">
          <div className="sandbox-toggle" role="group" aria-label="Preview layout">
            <button
              type="button"
              aria-label="Grid layout"
              aria-pressed={layout === 'grid'}
              onClick={() => setLayout('grid')}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              aria-label="List layout"
              aria-pressed={layout === 'list'}
              onClick={() => setLayout('list')}
            >
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      {layout === 'grid' && (
        <label className="sandbox-range">
          <span>Columns</span>
          <input
            type="range"
            min="1"
            max="3"
            step="1"
            value={columns}
            onChange={(event) => setColumns(Number(event.target.value))}
          />
          <output>{columns}</output>
        </label>
      )}

      <div
        className="sandbox-board"
        data-layout={layout}
        style={layout === 'grid' ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      >
        {departures.map((item) => (
          <div key={item.name} className="sandbox-board__card">
            <span className="sandbox-mono">{item.platform}</span>
            <strong>{item.name}</strong>
            <small>{item.eta}</small>
          </div>
        ))}
      </div>

      <code className="sandbox-code" aria-live="polite">
        {layout === 'grid'
          ? `grid-template-columns: repeat(${columns}, 1fr);`
          : 'flex-direction: column; /* list view */'}
      </code>
      <p className="sandbox-feedback" role="status">
        {layout === 'grid'
          ? `Same content in a ${columns}-column grid.`
          : 'Same content. A completely different layout.'}
      </p>
    </div>
  );
}

function BackendSandbox() {
  const [destination, setDestination] = useState('Museum');
  const [statusFilter, setStatusFilter] = useState('All services');
  const [response, setResponse] = useState(null);

  const filtered = departures.filter(
    (row) => statusFilter === 'All services' || row.status === statusFilter,
  );

  return (
    <div className="sandbox-body">
      <div className="sandbox-toolbar">
        <span>Timetable API & SQL</span>
        <span className="sandbox-mono">Sample API</span>
      </div>

      <div className="sandbox-form-row">
        <div className="sandbox-field">
          <span aria-hidden="true">Destination</span>
          <Select
            className="landing-select"
            label="Destination"
            value={destination}
            onChange={(value) => {
              setDestination(value);
              setResponse(null);
            }}
            options={departures.map(item => ({ value: item.name, label: item.name }))}
          />
        </div>

        <div className="sandbox-field">
          <span aria-hidden="true">Filter status</span>
          <Select
            className="landing-select"
            label="Filter status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={['All services', 'On time', 'Delayed'].map(status => ({ value: status, label: status }))}
          />
        </div>
      </div>

      <button
        type="button"
        className="sandbox-action"
        onClick={() => setResponse(destination)}
      >
        Send request <ArrowUpRight size={15} aria-hidden="true" />
      </button>

      <div className="sandbox-response" role="status">
        {response ? (
          <>
            <span className="sandbox-status-ok">
              <Check size={14} aria-hidden="true" /> 200 OK
            </span>
            <strong>{response}</strong>
            <small>
              Platform {departures.findIndex((item) => item.name === response) + 1} · Next train in 3 min
            </small>
          </>
        ) : (
          <span>Send a request to inspect the API response.</span>
        )}
      </div>

      <code className="sandbox-code" aria-live="polite">
        SELECT * FROM departures{statusFilter !== 'All services' ? ` WHERE status = '${statusFilter}'` : ''}; · {filtered.length} rows
      </code>
    </div>
  );
}

function DevopsSandbox() {
  const [step, setStep] = useState(0);
  const [simulateFail, setSimulateFail] = useState(false);
  const labels = ['Run checks', 'Build release', 'Deploy release', 'Try again'];
  const blocked = simulateFail && step >= 1;

  function advance() {
    if (step === 3 || blocked) {
      setStep(0);
      return;
    }
    setStep(step + 1);
  }

  return (
    <div className="sandbox-body">
      <div className="sandbox-toolbar">
        <span>Release pipeline</span>
        <span className="sandbox-mono">v1.0</span>
      </div>

      <label className="sandbox-checkbox">
        <input
          type="checkbox"
          checked={simulateFail}
          onChange={(event) => {
            setSimulateFail(event.target.checked);
            setStep(0);
          }}
        />
        Simulate failing test check
      </label>

      <ol className="sandbox-pipeline">
        {['Check', 'Build', 'Deploy'].map((label, index) => {
          const isFailed = simulateFail && index === 0 && step >= 1;
          const isDone = !isFailed && step > index && !blocked;
          return (
            <li key={label} data-complete={isDone} data-failed={isFailed}>
              <span>{isDone ? <Check size={17} /> : index + 1}</span>
              <strong>{label}</strong>
              <small>
                {isFailed ? 'Failed' : isDone ? 'Complete' : step === index && !blocked ? 'Ready' : 'Waiting'}
              </small>
            </li>
          );
        })}
      </ol>

      <button type="button" className="sandbox-action" onClick={advance}>
        {step === 3 || blocked ? <RotateCcw size={15} /> : <Play size={15} />}
        {blocked ? 'Reset pipeline' : labels[step]}
      </button>

      <p className="sandbox-feedback" role="status">
        {blocked
          ? 'Checks failed. Deployment blocked until tests pass.'
          : [
              'Start with a healthy change.',
              'Checks passed. Ready to build.',
              'Build complete. Ready to go live.',
              'You shipped it. Your release is live.',
            ][step]}
      </p>
    </div>
  );
}

function AiSandbox() {
  const [confidence, setConfidence] = useState(60);
  const signals = [23, 41, 58, 76, 92];
  const count = signals.filter((value) => value >= confidence).length;

  return (
    <div className="sandbox-body">
      <div className="sandbox-toolbar">
        <span>Signal classifier</span>
        <span className="sandbox-mono">Sample model</span>
      </div>

      <div className="sandbox-signals">
        {signals.map((value) => {
          const selected = value >= confidence;
          return (
            <div key={value} data-selected={selected}>
              <span>{selected ? <Check size={16} /> : <span className="sandbox-dot" />}</span>
              <strong>{value}%</strong>
            </div>
          );
        })}
      </div>

      <label className="sandbox-range sandbox-range--stacked">
        <div className="sandbox-range__head">
          <span>Minimum confidence</span>
          <output>{confidence}%</output>
        </div>
        <input
          aria-label="Minimum confidence"
          type="range"
          min="0"
          max="100"
          value={confidence}
          onChange={(event) => setConfidence(Number(event.target.value))}
        />
      </label>

      <p className="sandbox-feedback" role="status">
        {count} of 5 signals selected.
      </p>
    </div>
  );
}

const sandboxes = {
  frontend: FrontendSandbox,
  backend: BackendSandbox,
  devops: DevopsSandbox,
  ai: AiSandbox,
};

const orderedLines = ['frontend', 'backend', 'devops', 'ai'].map(slug => careerLines.find(line => line.slug === slug));
const points = [[110, 270], [250, 270], [390, 200], [520, 200], [665, 95], [815, 95]];

export function MapFeatureSection({ career, line, stations, selectedStation, query, onSelectCareer, onSelectStation }) {
  const [demoOpen, setDemoOpen] = useState(false);
  const exhibit = exhibits[career.slug];
  const meta = careerMeta[career.slug];
  const Sandbox = sandboxes[career.slug];
  const mapUrl = `/learning-map?${new URLSearchParams({ path: career.learningLineSlug })}`;
  const sampleMode = import.meta.env.VITE_ENABLE_MOCKS === 'true';
  const stops = stations.length ? stations.slice(0, 6) : sampleMode ? exhibit.mapPreviewStops.map((name, index) => ({ id: `guide-${index}`, name, preview: true })) : [];
  return <section id="landing-map" className="map-feature map-atlas" aria-labelledby="landing-map-title" style={{ '--route-color': exhibit.ink, '--route-tint': exhibit.tint, '--route-accent': exhibit.accent }}>
    <div className="landing-section-heading">
      <div data-landing-copy><p className="eyebrow">01 · Metro Learning Map</p><h2 id="landing-map-title">Follow a line. <em className="editorial">Find your next stop.</em></h2></div>
      <Link className="landing-button" to="/learning-map">Open Metro Map <ArrowUpRight size={18} aria-hidden="true" /></Link>
    </div>
    <div className="map-atlas__sheet">
      <div className="map-atlas__toolbar">
        <span className="map-atlas__identity"><span>{exhibit.code}</span><strong>{career.name} line</strong></span>
        <div className="map-atlas__selector">
          <span aria-hidden="true">Choose your line</span>
          <Select
            className="landing-select"
            label="Choose a career line"
            value={career.slug}
            onChange={onSelectCareer}
            options={orderedLines.map(item => ({
              value: item.slug,
              label: item.name,
              prefix: <span className="landing-line-dot" style={{ '--line-ink': exhibits[item.slug].ink }} aria-hidden="true" />,
            }))}
          />
        </div>
      </div>
      <div className="map-atlas__canvas" data-landing-motion>
        {stops.length > 0 && <span className="map-atlas__hint">{stations.length ? 'Pick a station. See what comes next.' : 'An example of the route ahead.'}</span>}
        {stops.length > 0 ? <>
        <svg className="map-atlas__drawing" key={career.slug} viewBox="0 0 960 450" fill="none" aria-hidden="true" preserveAspectRatio="none">
          <path d="M0 95H260Q285 95 300 110L570 380Q585 395 610 395H960" stroke="#83233e" strokeWidth="3" opacity=".09" />
          <path d="M250 0V110Q250 140 280 140H665Q690 140 690 170V450" stroke="#48477d" strokeWidth="3" opacity=".1" />
          <path d="M0 380H380Q405 380 425 360L665 120Q680 105 710 105H960" stroke="#904026" strokeWidth="3" opacity=".09" />
          <path className="map-atlas__route-build" pathLength="1" d="M40 270H250Q270 270 285 255L370 215Q385 200 405 200H520Q545 200 560 185L635 110Q650 95 675 95H920" stroke="var(--route-color)" strokeWidth="5" strokeLinecap="round" />
          <circle cx="690" cy="95" r="11" fill="var(--color-surface)" stroke="var(--route-color)" strokeWidth="2" opacity=".3" />
        </svg>
        <ol className="map-atlas__stations" key={stops.map(stop => stop.id).join(',')} aria-label={`${career.name} stations`}>
          {stops.map((station, index) => {
            const point = points[Math.round(index * (points.length - 1) / Math.max(1, stops.length - 1))];
            const active = selectedStation?.id === station.id;
            const url = `/learning-map?${new URLSearchParams({ path: career.learningLineSlug, station: station.id })}`;
            return <li key={station.id} className="map-atlas__station" data-active={active} style={{ left: `${point[0] / 960 * 100}%`, top: `${point[1] / 450 * 100}%` }}>
              <button type="button" className="map-feature__node" disabled={station.preview} aria-pressed={active} aria-label={`Inspect station ${station.name}`} onClick={() => onSelectStation(station.id)}>{String(index + 1).padStart(2, '0')}</button>
              <div>{station.preview ? <strong>{station.name}</strong> : <Link className="map-feature__station-link" to={url}>{station.name}</Link>}<small>{station.preview ? 'Example stop' : station.kind === 'start' ? 'Start here' : station.hasQuiz ? 'Learn & quiz' : 'Resources'}</small></div>
            </li>;
          })}
        </ol>
        <span className="map-atlas__caption">{stations.length ? 'Your first few stops. The full map goes further.' : 'Example route · Open the full map to explore.'}</span>
        </> : <div className="map-atlas__empty" role="status"><Route size={30} aria-hidden="true" /><p>{query.isPending ? 'Loading this line…' : query.isError && query.error?.code !== 'LINE_NOT_FOUND' ? 'This line couldn’t load. Try again below.' : 'No published stations are available on this line yet.'}</p><Link className="landing-text-link" to="/learning-map">Explore all lines <ArrowUpRight size={16} aria-hidden="true" /></Link></div>}
      </div>
      <div className="map-atlas__bottom">
        <div className="map-atlas__inspector" aria-live="polite">
          {query.isPending ? <p role="status">Loading this path…</p> : query.isError && query.error?.code !== 'LINE_NOT_FOUND' ? <div role="alert"><p>This path couldn’t load.</p><button type="button" className="landing-text-link" onClick={() => query.refetch()}>Try again</button></div> : selectedStation ? <><span className="map-atlas__stop-label">Selected station</span><h3>{selectedStation.name}</h3><p>{selectedStation.description || 'Explore the resources, then test your understanding.'}</p><div className="map-atlas__station-actions"><Link className="landing-text-link" to={`/learning-map?${new URLSearchParams({ path: career.learningLineSlug, station: selectedStation.id })}`}>Open station <ArrowUpRight size={16} aria-hidden="true" /></Link>{line && <Link className="landing-text-link" to={mapUrl}>Explore this path <ArrowUpRight size={16} aria-hidden="true" /></Link>}</div></> : <p>This path’s interactive preview is not available yet. Try the Frontend line or explore career insights.</p>}
        </div>
        <button type="button" className="map-atlas__try" data-landing-motion aria-expanded={demoOpen} aria-controls="map-live-demo" onClick={() => setDemoOpen(open => !open)}><SlidersHorizontal size={18} aria-hidden="true" /><span>{demoOpen ? 'Close live preview' : `Try ${career.name} live`}</span><ArrowRight size={17} aria-hidden="true" /></button>
      </div>
      {demoOpen && <aside id="map-live-demo" className="map-feature__sandbox map-atlas__demo" key={career.slug} aria-label={`${career.name} interactive sandbox`}><div className="map-feature__sandbox-head"><span className="map-feature__sandbox-label">A small taste of {career.name}</span><h3>{meta.headline}</h3><p>{meta.prompt}</p></div><div className="map-feature__sandbox-card"><Sandbox /></div><p className="landing-caption">An interactive example. Quiz progress is saved only in your account.</p></aside>}
    </div>
  </section>;
}
