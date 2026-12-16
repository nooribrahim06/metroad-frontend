import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, TrainFront } from 'lucide-react';
import { Select } from '../../shared/components/Select';
import { getPicoAssetUrls, PicoSprite, usePico } from '../pico';
import { exhibits } from './exhibits';

const PRELOAD_STATES = ['idle_hello', 'pointing', 'ai_coach', 'celebrating', 'victory', 'lets_go_running'];

const FUN_REACTIONS = [
  {
    state: 'celebrating',
    title: 'Tickle alert!',
    spark: '✨',
    getLine: (name, career) => `Haha, that tickles! Ready to crush ${career}, ${name}?`,
  },
  {
    state: 'pointing',
    title: 'Binoculars check!',
    spark: '🔭',
    getLine: (_name, _career, stop) => `Next stop spotted ahead: ${stop}!`,
  },
  {
    state: 'lets_go_running',
    title: 'Turbo mode!',
    spark: '🚀',
    getLine: (_name, career) => `Zoom zoom! Express train on the ${career} track!`,
  },
  {
    state: 'ai_coach',
    title: 'Pico’s secret tip',
    spark: '💡',
    getLine: () => 'One verified station today beats ten tabs left open!',
  },
  {
    state: 'victory',
    title: 'Future legend!',
    spark: '🏆',
    getLine: (name) => `Wait… 5 taps?! Okay ${name}, we’re official co-pilots now!`,
  },
];

const QUICK_MOODS = [
  {
    id: 'cheer',
    label: 'High five',
    emoji: '🙌',
    state: 'celebrating',
    spark: '🙌',
    title: 'High five!',
    getLine: (name, career) => `Boom! High five, ${name} — ${career} is yours!`,
  },
  {
    id: 'hype',
    label: 'Hype me up',
    emoji: '🔥',
    state: 'lets_go_running',
    spark: '🔥',
    title: 'Full speed ahead!',
    getLine: (_name, _career, stop) => `Engines warm! Let’s sprint straight into ${stop}!`,
  },
  {
    id: 'tip',
    label: 'Coach tip',
    emoji: '💡',
    state: 'ai_coach',
    spark: '💡',
    title: 'Quick coach tip',
    getLine: (_name, career) => `Skim the outcomes first, then test yourself on the ${career} quizzes.`,
  },
];

export function MemberDeparture({
  career,
  displayName,
  choosingFirstLine,
  start,
  firstStop,
  resume,
  preview,
  newAccount,
  onPreviewChange,
  onOpen,
  headingRef,
}) {
  const exhibit = exhibits[career.slug];
  const { react } = usePico();
  const cardRef = useRef(null);
  const sparkTimersRef = useRef([]);
  const preloadedRef = useRef(false);
  const [tapCount, setTapCount] = useState(0);
  const [activeMoment, setActiveMoment] = useState(null);
  const [ctaHovered, setCtaHovered] = useState(false);
  const [floatingSparks, setFloatingSparks] = useState([]);

  function preloadStates() {
    if (preloadedRef.current || typeof Image === 'undefined') return;
    preloadedRef.current = true;
    PRELOAD_STATES.forEach((stateId) => {
      const urls = getPicoAssetUrls(stateId, 256);
      const img = new Image();
      img.src = urls.webp;
    });
  }

  useEffect(() => {
    setActiveMoment(null);
  }, [career.slug]);

  useEffect(() => () => {
    sparkTimersRef.current.forEach((id) => window.clearTimeout(id));
  }, []);

  const destination = !choosingFirstLine && start
    ? `/learning-map?${new URLSearchParams({ path: career.learningLineSlug, station: start.id })}`
    : '/learning-map';

  const stopLabel = (choosingFirstLine ? firstStop : start?.name) || 'the learning map';
  const defaultState = choosingFirstLine ? 'idle_hello' : resume ? 'pointing' : 'lets_go_running';
  const defaultBubble = choosingFirstLine
    ? `Hey ${displayName}! Pick a line and I’ll guide your route.`
    : resume
      ? `Welcome back, ${displayName}! Ready to continue ${stopLabel}?`
      : `All aboard, ${displayName}! Let’s kick off ${career.name}.`;

  const picoState = ctaHovered
    ? 'lets_go_running'
    : activeMoment?.state || defaultState;

  const bubbleText = ctaHovered
    ? `Ticket stamped! Let’s jump into ${stopLabel}!`
    : activeMoment?.line || defaultBubble;

  const bubbleKey = ctaHovered ? 'cta-hover' : (activeMoment?.key || `${career.slug}-${defaultState}`);

  function spawnSpark(symbol) {
    const id = Date.now() + Math.random();
    const x = Math.round(Math.random() * 56 - 28);
    setFloatingSparks((prev) => [...prev.slice(-4), { id, symbol, x }]);
    const timerId = window.setTimeout(() => {
      setFloatingSparks((prev) => prev.filter((item) => item.id !== id));
      sparkTimersRef.current = sparkTimersRef.current.filter((item) => item !== timerId);
    }, 850);
    sparkTimersRef.current.push(timerId);
  }

  function handleCardPointerMove(event) {
    const node = cardRef.current;
    if (!node || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    node.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    node.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    node.style.setProperty('--parallax-x', `${((px - 0.5) * 18).toFixed(2)}px`);
    node.style.setProperty('--parallax-y', `${((py - 0.5) * 12).toFixed(2)}px`);
  }

  function handleCardPointerLeave() {
    const node = cardRef.current;
    if (!node) return;
    node.style.setProperty('--mx', '72%');
    node.style.setProperty('--my', '48%');
    node.style.setProperty('--parallax-x', '0px');
    node.style.setProperty('--parallax-y', '0px');
  }

  function triggerMoment(item, count = tapCount) {
    const line = item.getLine(displayName, career.name, stopLabel);
    setActiveMoment({
      id: item.id || item.state,
      state: item.state,
      line,
      key: `${item.state}-${count}-${Date.now()}`,
    });
    spawnSpark(item.spark);
    react({
      state: item.state,
      careerSlug: career.slug,
      title: item.title,
      message: line,
      openBubble: false,
      durationMs: 4200,
    });
  }

  function handlePicoClick() {
    const nextTap = tapCount + 1;
    setTapCount(nextTap);
    const picked = FUN_REACTIONS[(nextTap - 1) % FUN_REACTIONS.length];
    triggerMoment(picked, nextTap);
  }

  return (
    <header
      ref={cardRef}
      className="member-departure member-departure--playful"
      onPointerEnter={preloadStates}
      onPointerMove={handleCardPointerMove}
      onPointerLeave={handleCardPointerLeave}
      data-cta-hovered={ctaHovered ? 'true' : undefined}
    >
      <div className="member-departure__main">
        <div className="member-departure__spotlight" aria-hidden="true" />
        <div className="member-departure__welcome">
          <p className="member-departure__label">
            <span className="departure-live-dot" aria-hidden="true" />
            <TrainFront size={16} aria-hidden="true" />
            <span>{preview ? 'Personal home · Sample data' : 'Your learning journey'}</span>
          </p>
          <h1 ref={headingRef} tabIndex={-1}>
            {preview ? (
              <>Your <em className="editorial">journey</em></>
            ) : (
              <>Welcome, <em className="editorial">{displayName}!</em></>
            )}
          </h1>
          <p className="member-departure__subtitle">
            {choosingFirstLine
              ? 'Choose a career line to start exploring its stations.'
              : resume
                ? `Pick up where you left off on the ${career.name} line.`
                : `Explore the stations on the ${career.name} line.`}
          </p>

          <div className="departure-play-bar" role="group" aria-label="Play with Pico">
            {QUICK_MOODS.map((mood) => (
              <button
                key={mood.id}
                type="button"
                className={`departure-chip${activeMoment?.id === mood.id ? ' is-active' : ''}`}
                onClick={() => triggerMoment(mood)}
              >
                <span aria-hidden="true">{mood.emoji}</span>
                <span>{mood.label}</span>
              </button>
            ))}
            {tapCount > 0 && (
              <span className="departure-tap-count" aria-live="polite">
                {tapCount} {tapCount === 1 ? 'boop' : 'boops'}!
              </span>
            )}
          </div>

          {preview && (
            <Select
              className="landing-select member-preview-select"
              label="Preview as"
              value={newAccount ? 'new' : 'returning'}
              onChange={onPreviewChange}
              options={[
                { value: 'returning', label: 'Returning learner' },
                { value: 'new', label: 'New learner' },
              ]}
            />
          )}
        </div>

        <div key={career.slug} className="departure-stage">
          <div className="departure-scenery" aria-hidden="true">
            <span className="departure-cloud departure-cloud--one" />
            <span className="departure-cloud departure-cloud--two" />
            <span className="departure-star departure-star--one">✦</span>
            <span className="departure-star departure-star--two">✦</span>
            <svg className="departure-skyline" viewBox="0 0 360 200" fill="currentColor">
              <circle cx="206" cy="100" r="88" opacity=".14" />
              <path opacity=".14" d="M0 176v-44h36v-27h14V76h22v44h22V48h28v82h83V88h26v29h33V58h12V38h6V21h3v17h7v20h12v90h16v-47h30v75Z" />
              <path opacity=".22" d="M12 176v-20h19v-16h26v-40l32-11v55h22v-35h20v67h109v-44h21v-25h30v26h32v26h37v17Z" />
            </svg>
            <div className="departure-track">
              <span />
              <span />
              <span />
            </div>
          </div>

          <div key={bubbleKey} className="departure-bubble" aria-live="polite">
            <span>{bubbleText}</span>
          </div>

          <div className="departure-pico">
            <div className="departure-sparks" aria-hidden="true">
              {floatingSparks.map((item) => (
                <span key={item.id} className="departure-spark-pop" style={{ '--spark-x': `${item.x}px` }}>
                  {item.symbol}
                </span>
              ))}
            </div>
            <div className="departure-shadow" aria-hidden="true" />
            <button
              type="button"
              className="departure-pico-trigger"
              onClick={handlePicoClick}
              aria-label={`Interactive Pico mascot for ${career.name} line. Click for a reaction.`}
              title="Boop Pico!"
            >
              <PicoSprite
                state={picoState}
                size={184}
                careerSlug={career.slug}
                interactive
                decorative
              />
            </button>
          </div>
        </div>
      </div>

      <div className="member-pass__stub">
        <div className="member-pass__top">
          <span className="member-pass__code">{exhibit.code}</span>
          <span>{career.name} line</span>
          <span className="member-pass__boarding">Boarding</span>
        </div>
        <span className="member-pass__caption">
          {choosingFirstLine ? 'Starting point' : resume ? 'Last opened' : 'First stop'}
        </span>
        <strong key={career.slug}>
          {(choosingFirstLine ? firstStop : start?.name) || 'Explore the map'}
        </strong>
        <div className="member-pass__mini-route" aria-hidden="true">
          <i className="is-done" />
          <i className={resume ? 'is-done' : 'is-next'} />
          <i />
        </div>
        <Link
          className="landing-button departure-cta"
          to={destination}
          onMouseEnter={() => setCtaHovered(true)}
          onMouseLeave={() => setCtaHovered(false)}
          onFocus={() => setCtaHovered(true)}
          onBlur={() => setCtaHovered(false)}
          onClick={() => { if (start && !choosingFirstLine) onOpen(start.id); }}
        >
          <span>{!choosingFirstLine && start ? resume ? 'Continue learning' : 'Start learning' : 'Full learning map'}</span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
