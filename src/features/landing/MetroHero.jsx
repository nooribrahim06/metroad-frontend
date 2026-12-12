import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, Sparkles } from 'lucide-react';
import { MetroTrain3D } from './MetroTrain3D';
import { HeroMetroBackdrop } from './HeroMetroBackdrop';
import { exhibits } from './exhibits';
import './metro-hero.css';

const DEFAULT_CAREER = { slug: 'frontend', name: 'Frontend' };

export function MetroHero({ career = DEFAULT_CAREER, onCycleCareer }) {
  const section = useRef(null);
  const copy = useRef(null);
  const stage = useRef(null);
  const scrollProgressRef = useRef(0);
  const [surgeTrigger, setSurgeTrigger] = useState(0);

  const exhibit = exhibits[career.slug] || exhibits.frontend;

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

  return (
    <section
      ref={section}
      className="metro-hero"
      aria-labelledby="transit-title"
      style={{ '--train-ink': exhibit.ink, '--train-tint': exhibit.tint, '--train-accent': exhibit.accent }}


    >
      <div ref={stage} className="metro-hero__stage">
        <HeroMetroBackdrop career={career.slug} />
        <div className="metro-hero__inner">
          <div ref={copy} className="metro-hero__copy" data-landing-copy>
            <p className="eyebrow">DevAtlas · Tech Career Navigator</p>
            <h1 id="transit-title" aria-label="Find your direction in tech.">
              Find your <em className="editorial">direction</em> in tech.
            </h1>
            <p className="metro-hero__lead">
              Follow interactive metro learning maps, explore real salary data, and preview where your skills lead.
            </p>
            <div className="metro-hero__actions">
              <a className="landing-button metro-hero__cta" href="#landing-map">
                Explore the map <ArrowUpRight size={18} aria-hidden="true" />
              </a>
              <Link className="landing-text-link" to="/salaries/compare">
                Compare careers
              </Link>
            </div>
          </div>

          <div className="metro-hero__camera">
            <div className="metro-hero__stage-3d">
              <button
                type="button"
                className="metro-train-trigger"
                onClick={handleTrainInteract}
                aria-label={`Interactive metro train showing ${career.name} line. Activate to switch line.`}
              >
                <MetroTrain3D
                  career={career}
                  express={false}
                  scrollProgressRef={scrollProgressRef}

                  surgeTrigger={surgeTrigger}
                />
                <span className="metro-train-hint">
                  <Sparkles size={13} aria-hidden="true" />
                  {exhibit.code} {career.name} · Switch line
                </span>
              </button>
            </div>
          </div>
        </div>



        <a className="metro-hero__scroll-cue" href="#landing-map" aria-label="Scroll down to ride into the learning map">
          <span>Scroll to ride</span>
          <ArrowDown size={15} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
