import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronUp, Code2, Database, GitBranch, Route, SlidersHorizontal, Sparkles } from 'lucide-react';
import { careerLines } from '../career-lines';
import { PicoSprite } from '../pico';
import { Select } from '../../shared/components/Select';
import { exhibits } from './exhibits';
import './map-feature.css';

const CareerSandbox = lazy(() => import('./CareerSandbox'));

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

const orderedLines = ['frontend', 'backend', 'devops', 'ai'].map(slug => careerLines.find(line => line.slug === slug));
const MAP_VIEWBOX_WIDTH = 960;
const MAP_VIEWBOX_HEIGHT = 250;
const points = [[105, 168], [255, 168], [405, 118], [555, 118], [705, 68], [855, 68]];
const ACTIVE_ROUTE_PATH = 'M 36 168 H 255 C 325 168, 335 118, 405 118 H 555 C 625 118, 635 68, 705 68 H 924';

export function MapFeatureSection({ career, line, stations, selectedStation, query, onSelectCareer, onSelectStation }) {
  const [demoOpen, setDemoOpen] = useState(false);
  const exhibit = exhibits[career.slug];
  const meta = careerMeta[career.slug];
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
          <span aria-hidden="true">Choose a career line</span>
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
        <svg className="map-atlas__drawing" key={career.slug} viewBox={`0 0 ${MAP_VIEWBOX_WIDTH} ${MAP_VIEWBOX_HEIGHT}`} fill="none" aria-hidden="true" preserveAspectRatio="none">
          <path d="M0 54 H260 Q290 54 315 76 L515 212 Q540 226 575 226 H960" stroke="#83233e" strokeWidth="2.5" opacity=".09" vectorEffect="non-scaling-stroke" />
          <path d="M255 0 V42 Q255 68 285 68 H525 Q555 68 555 96 V250" stroke="#48477d" strokeWidth="2.5" opacity=".1" vectorEffect="non-scaling-stroke" />
          <path d="M0 214 H355 Q385 214 410 192 L615 56 Q640 42 675 42 H960" stroke="#904026" strokeWidth="2.5" opacity=".09" vectorEffect="non-scaling-stroke" />
          <path className="map-atlas__route-build" d={ACTIVE_ROUTE_PATH} stroke="var(--route-color)" strokeWidth="4.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <g className="map-atlas__runner">
            <circle r="7" fill="var(--route-color)" opacity=".22">
              <animateMotion dur="6.5s" repeatCount="indefinite" path={ACTIVE_ROUTE_PATH} />
            </circle>
            <circle r="3.5" fill="var(--route-color)">
              <animateMotion dur="6.5s" repeatCount="indefinite" path={ACTIVE_ROUTE_PATH} />
            </circle>
          </g>
        </svg>
        <ol className="map-atlas__stations" key={stops.map(stop => stop.id).join(',')} aria-label={`${career.name} stations`}>
          {stops.map((station, index) => {
            const point = points[Math.round(index * (points.length - 1) / Math.max(1, stops.length - 1))];
            const active = selectedStation?.id === station.id;
            const url = `/learning-map?${new URLSearchParams({ path: career.learningLineSlug, station: station.id })}`;
            return <li key={station.id} className="map-atlas__station" data-active={active} style={{ left: `${(point[0] / MAP_VIEWBOX_WIDTH) * 100}%`, top: `${(point[1] / MAP_VIEWBOX_HEIGHT) * 100}%` }}>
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
          {query.isPending ? <p role="status">Loading this path…</p> : query.isError && query.error?.code !== 'LINE_NOT_FOUND' ? <div role="alert"><p>This path couldn’t load.</p><button type="button" className="landing-text-link" onClick={() => query.refetch()}>Try again</button></div> : selectedStation ? <div className="map-atlas__inspector-row"><PicoSprite state={demoOpen ? 'ai_coach' : 'pointing'} size={46} careerSlug={career.slug} interactive decorative /><div><span className="map-atlas__stop-label">Selected station</span><h3>{selectedStation.name}</h3><p>{selectedStation.description || 'Explore the resources, then test your understanding.'}</p><div className="map-atlas__station-actions"><Link className="landing-text-link" to={`/learning-map?${new URLSearchParams({ path: career.learningLineSlug, station: selectedStation.id })}`}>Open station <ArrowUpRight size={16} aria-hidden="true" /></Link>{line && <Link className="landing-text-link" to={mapUrl}>Explore this path <ArrowUpRight size={16} aria-hidden="true" /></Link>}</div></div></div> : <div className="map-atlas__inspector-row"><PicoSprite state={demoOpen ? 'ai_coach' : 'thinking'} size={44} careerSlug={career.slug} interactive decorative /><p>This path’s interactive preview is not available yet. Try the Frontend line or explore career insights.</p></div>}
        </div>
        <button type="button" className="map-atlas__try" data-landing-motion aria-expanded={demoOpen} aria-controls="map-live-demo" onClick={() => setDemoOpen(open => !open)}><SlidersHorizontal size={18} aria-hidden="true" /><span>{demoOpen ? 'Close live preview' : `Try ${career.name} live`}</span>{demoOpen ? <ChevronUp size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}</button>
      </div>
      {demoOpen && (
        <aside id="map-live-demo" className="map-feature__sandbox map-atlas__demo" key={career.slug} aria-label={`${career.name} interactive sandbox`}>
          <div className="map-feature__sandbox-head">
            <span className="map-feature__sandbox-label">A small taste of {career.name}</span>
            <h3>{meta.headline}</h3>
            <p>{meta.prompt}</p>
          </div>
          <div className="map-feature__sandbox-card">
            <Suspense fallback={null}>
              <CareerSandbox slug={career.slug} />
            </Suspense>
          </div>
          <p className="landing-caption">An interactive example. Quiz progress is saved only in your account.</p>
        </aside>
      )}
    </div>
  </section>;
}
