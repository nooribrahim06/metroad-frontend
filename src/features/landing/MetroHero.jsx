import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, Sparkles, Volume2 } from 'lucide-react';
import { careerLines } from '../career-lines';
import { PicoSprite } from '../pico';
import { HeroMetroBackdrop } from './HeroMetroBackdrop';
import { exhibits } from './exhibits';
import './metro-hero.css';

function TrainPoster() {
  return (
    <div className="metro-3d-host">
      <img className="metro-3d-poster" src="/images/metro-train-v4.png" alt="" />
    </div>
  );
}

const MetroTrain3D = lazy(async () => {
  if (typeof window.WebGL2RenderingContext === 'undefined') return { default: TrainPoster };
  try {
    return await import('./MetroTrain3D');
  } catch {
    return { default: TrainPoster };
  }
});

const DEFAULT_CAREER = { slug: 'frontend', name: 'Frontend' };

const HERO_QUIPS = {
  frontend: [
    'Centered a div on the first try! (Don’t check git blame.)',
    'CSS Grid alignment looking crispy today.',
    'Warning: hovering these pixels may spark joy.',
  ],
  backend: [
    '200 OK · Zero dropped packets · Maximum coffee pressure.',
    'SELECT * FROM cool_careers WHERE coffee = TRUE;',
    'APIs humming cleanly behind the curtain.',
  ],
  devops: [
    'Works on my container. Friday-proof deploy ready!',
    'Green pipelines only — no pushing to main blindly.',
    'Spinning up Docker faster than you can say YAML.',
  ],
  ai: [
    '99.4% confident you’re going to love this map.',
    'Model trained on curiosity, snacks, and clean datasets.',
    'Zero hallucinations — just verified career stops.',
  ],
};

const HERO_STATES = {
  frontend: 'idle_hello',
  backend: 'pointing',
  devops: 'lets_go_running',
  ai: 'ai_coach',
};

export function MetroHero({ career = DEFAULT_CAREER, onCycleCareer, onSelectCareer }) {
  const [mobile, setMobile] = useState(() => window.matchMedia?.('(max-width: 650px)')?.matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.('(max-width: 650px)');
    if (!query) return undefined;
    const update = () => setMobile(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const section = useRef(null);
  const copy = useRef(null);
  const stage = useRef(null);
  const scrollProgressRef = useRef(0);
  const [surgeTrigger, setSurgeTrigger] = useState(0);
  const [boops, setBoops] = useState(0);

  const exhibit = exhibits[career.slug] || exhibits.frontend;
  const quips = HERO_QUIPS[career.slug] || HERO_QUIPS.frontend;
  const currentQuip = quips[boops % quips.length];
  const picoState = boops > 0 && boops % 3 === 0 ? 'celebrating' : (HERO_STATES[career.slug] || 'idle_hello');

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return undefined;
    let frame = 0;
    const header = document.querySelector('.site-header');

    const update = () => {
      frame = 0;
      const root = section.current;
      if (!root || !copy.current || !stage.current) return;
      const headerHeight = header?.getBoundingClientRect().height || 0;
      root.style.setProperty('--hero-header', `${headerHeight}px`);
      const rect = root.getBoundingClientRect();
      const stageHeight = stage.current.clientHeight || 1;
      const p = media.matches
        ? 0
        : Math.max(0, Math.min(1, (headerHeight - rect.top) / Math.max(1, rect.height - stageHeight)));

      scrollProgressRef.current = p;
      window.dispatchEvent(new Event('metro-scroll-progress'));
      root.style.setProperty('--scroll-rush', p.toFixed(3));
      copy.current.style.opacity = String(1 - Math.max(0, Math.min(1, (p - 0.25) / 0.34)));
      copy.current.inert = p >= 0.48;
      root.dataset.progress = p.toFixed(3);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    media.addEventListener('change', schedule);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    observer?.observe(section.current);
    if (header) observer?.observe(header);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      media.removeEventListener('change', schedule);
    };
  }, []);

  function handleTrainInteract() {
    setSurgeTrigger((count) => count + 1);
    onCycleCareer?.();
  }

  function handleCopilotTap() {
    setBoops((count) => count + 1);
  }

  return (
    <section
      ref={section}
      className="metro-hero"
      aria-labelledby="transit-title"
      data-career={career.slug}
      style={{ '--train-ink': exhibit.ink, '--train-tint': exhibit.tint, '--train-accent': exhibit.accent }}
    >
      <div ref={stage} className="metro-hero__stage">
        <HeroMetroBackdrop career={career.slug} />
        <div className="metro-hero__inner">
          <div ref={copy} className="metro-hero__copy" data-landing-copy>
            <p className="eyebrow">Metroad · Tech Career Navigator</p>
            <h1 id="transit-title" aria-label="Find your direction in tech.">
              Find your <em className="editorial">direction</em> in tech.
            </h1>
            <p className="metro-hero__lead">
              Follow interactive metro learning maps, explore real salary data, and preview where your skills lead.
            </p>
            <div className="hero-line-switch" role="group" aria-label="Preview a metro career track">
              {careerLines.map((line) => {
                const active = line.slug === career.slug;
                const lineExhibit = exhibits[line.slug];
                return (
                  <button
                    key={line.slug}
                    type="button"
                    className={`hero-line-pill${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    aria-label={`Switch hero line to ${line.name}`}
                    style={{ '--pill-ink': lineExhibit.ink, '--pill-tint': lineExhibit.tint }}
                    onClick={() => onSelectCareer?.(line.slug)}
                  >
                    <span className="hero-line-pill__code" aria-hidden="true">{lineExhibit.code}</span>
                    <span>{line.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="metro-hero__actions">
              <a className="landing-button metro-hero__cta" href="#landing-map">
                Explore the map <ArrowUpRight size={18} aria-hidden="true" />
              </a>
              <Link className="landing-text-link" to="/salaries/compare">
                Compare careers
              </Link>
            </div>
            <button
              type="button"
              className="hero-pico-copilot"
              onClick={handleCopilotTap}
              aria-label={`Pico co-pilot note for ${career.name}: ${currentQuip}`}
            >
              <PicoSprite state={picoState} size={52} careerSlug={career.slug} interactive decorative />
              <span className="hero-pico-copilot__copy">
                <span className="hero-pico-copilot__tag">
                  <b>Pico · {exhibit.code}</b>
                  <span>{boops > 0 ? `${boops} tap${boops > 1 ? 's' : ''}!` : 'Tap for wisdom'}</span>
                </span>
                <strong>{currentQuip}</strong>
              </span>
            </button>
          </div>

          {!mobile && <div className="metro-hero__camera">
            <div className="metro-hero__stage-3d">
              <button
                type="button"
                className="metro-train-trigger"
                onClick={handleTrainInteract}
                aria-label={`Interactive metro train showing ${career.name} line. Activate to switch line.`}
              >
                <Suspense fallback={<div className="metro-3d-host" aria-hidden="true" />}>
                  <MetroTrain3D
                    career={career}
                    express={false}
                    scrollProgressRef={scrollProgressRef}
                    surgeTrigger={surgeTrigger}
                  />
                </Suspense>
                {surgeTrigger > 0 && (
                  <span key={surgeTrigger} className="metro-train-honk" aria-hidden="true">
                    <Volume2 size={13} /> CHOO CHOO · {exhibit.code}!
                  </span>
                )}
                <span className="metro-train-hint">
                  <Sparkles size={13} aria-hidden="true" />
                  {exhibit.code} {career.name} · Click train to switch
                </span>
              </button>
            </div>
          </div>}
        </div>



        <a className="metro-hero__scroll-cue" href="#landing-map" aria-label="Scroll down to ride into the learning map">
          <span>Scroll to ride</span>
          <ArrowDown size={15} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
