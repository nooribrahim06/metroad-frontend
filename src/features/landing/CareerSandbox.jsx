import { useState } from 'react';
import { ArrowUpRight, Check, LayoutGrid, List, Play, RotateCcw } from 'lucide-react';
import { PicoSprite, usePico } from '../pico';
import { Select } from '../../shared/components/Select';

const departures = [
  { name: 'Museum', platform: '01', status: 'On time', eta: '2 min' },
  { name: 'Orchard', platform: '02', status: 'On time', eta: '3 min' },
  { name: 'Botanic', platform: '03', status: 'Delayed', eta: '6 min' },
];

function FrontendSandbox() {
  const [layout, setLayout] = useState('grid');
  const [columns, setColumns] = useState(3);
  const { react } = usePico();

  function changeLayout(nextLayout) {
    setLayout(nextLayout);
    react({
      state: 'ai_coach',
      careerSlug: 'frontend',
      title: `Switched to ${nextLayout} layout`,
      message: 'One CSS change can completely reshape how users read the board.',
      openBubble: false,
      durationMs: 3000,
    });
  }

  function changeColumns(nextColumns) {
    setColumns(nextColumns);
    react({
      state: 'pointing',
      careerSlug: 'frontend',
      title: `Grid: ${nextColumns} columns`,
      message: `grid-template-columns: repeat(${nextColumns}, 1fr);`,
      openBubble: false,
      durationMs: 2600,
    });
  }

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
              onClick={() => changeLayout('grid')}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              aria-label="List layout"
              aria-pressed={layout === 'list'}
              onClick={() => changeLayout('list')}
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
            onChange={(event) => changeColumns(Number(event.target.value))}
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
      <div className="sandbox-pico-react" aria-hidden="true">
        <PicoSprite
          state={layout === 'grid' ? 'ai_coach' : 'pointing'}
          size={42}
          careerSlug="frontend"
          interactive
          decorative
        />
        <span>{layout === 'grid' ? `${columns}-col CSS Grid snapping nicely!` : 'Clean single-column flex stack!'}</span>
      </div>
    </div>
  );
}

function BackendSandbox() {
  const [destination, setDestination] = useState('Museum');
  const [statusFilter, setStatusFilter] = useState('All services');
  const [response, setResponse] = useState(null);
  const { react } = usePico();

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
        onClick={() => {
          setResponse(destination);
          react({
            state: 'celebrating',
            careerSlug: 'backend',
            title: '200 OK · API response',
            message: `Loaded live platform timing for ${destination}.`,
            durationMs: 3600,
          });
        }}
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
      <div className="sandbox-pico-react" aria-hidden="true">
        <PicoSprite
          state={response ? 'celebrating' : 'idle_hello'}
          size={42}
          careerSlug="backend"
          interactive
          decorative
        />
        <span>{response ? `200 OK! Fast response for ${response}.` : 'Pick a destination & fire the API!'}</span>
      </div>
    </div>
  );
}

function DevopsSandbox() {
  const [step, setStep] = useState(0);
  const [simulateFail, setSimulateFail] = useState(false);
  const { react } = usePico();
  const labels = ['Run checks', 'Build release', 'Deploy release', 'Try again'];
  const blocked = simulateFail && step >= 1;

  function advance() {
    if (step === 3 || blocked) {
      setStep(0);
      return;
    }
    const nextStep = step + 1;
    setStep(nextStep);
    if (simulateFail && nextStep >= 1) {
      react({
        state: 'disappointed',
        careerSlug: 'devops',
        title: 'Pipeline blocked!',
        message: 'Tests failed — CI prevented a broken release from reaching production.',
        durationMs: 4200,
      });
    } else if (nextStep === 3) {
      react({
        state: 'victory',
        careerSlug: 'devops',
        title: 'Release is live!',
        message: 'Checks passed, build succeeded, and deployment shipped safely.',
        durationMs: 4500,
      });
    } else {
      react({
        state: 'lets_go_running',
        careerSlug: 'devops',
        title: nextStep === 1 ? 'Checks passed!' : 'Build complete!',
        message: nextStep === 1 ? 'Ready to build the release artifact.' : 'Ready to deploy to production.',
        openBubble: false,
        durationMs: 3000,
      });
    }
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
      <div className="sandbox-pico-react" aria-hidden="true" data-mood={blocked ? 'fail' : step === 3 ? 'win' : 'normal'}>
        <PicoSprite
          state={blocked ? 'disappointed' : step === 3 ? 'victory' : step > 0 ? 'lets_go_running' : 'idle_hello'}
          size={42}
          careerSlug="devops"
          interactive
          decorative
        />
        <span>
          {blocked
            ? 'Phew! CI caught that bug before Friday.'
            : step === 3
              ? 'Zero-downtime deploy complete!'
              : step > 0
                ? 'Pipeline rolling smoothly… keep going!'
                : 'Ready to test, build & deploy!'}
        </span>
      </div>
    </div>
  );
}

function AiSandbox() {
  const [confidence, setConfidence] = useState(60);
  const { react } = usePico();
  const signals = [23, 41, 58, 76, 92];
  const count = signals.filter((value) => value >= confidence).length;

  function handleConfidenceChange(nextValue) {
    setConfidence(nextValue);
    const matched = signals.filter((value) => value >= nextValue).length;
    react({
      state: 'thinking',
      careerSlug: 'ai',
      title: `Threshold: ${nextValue}%`,
      message: `${matched} of 5 signals pass at this confidence level.`,
      openBubble: false,
      durationMs: 2600,
    });
  }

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
          onChange={(event) => handleConfidenceChange(Number(event.target.value))}
        />
      </label>

      <p className="sandbox-feedback" role="status">
        {count} of 5 signals selected.
      </p>
      <div className="sandbox-pico-react" aria-hidden="true">
        <PicoSprite
          state={count === 0 ? 'thinking' : count >= 4 ? 'celebrating' : 'ai_coach'}
          size={42}
          careerSlug="ai"
          interactive
          decorative
        />
        <span>
          {count === 0
            ? 'Strict threshold! Zero signals snuck through.'
            : count >= 4
              ? 'Wide recall net — catching almost everything!'
              : 'Balanced classifier zone — sweet spot!'}
        </span>
      </div>
    </div>
  );
}

const sandboxes = {
  frontend: FrontendSandbox,
  backend: BackendSandbox,
  devops: DevopsSandbox,
  ai: AiSandbox,
};

export default function CareerSandbox({ slug }) {
  const Sandbox = sandboxes[slug];
  return <Sandbox />;
}
