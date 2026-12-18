import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, ChevronRight, MessageCircleQuestion, Minimize2, Sparkles, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { PicoSprite } from './PicoSprite';
import { usePico } from './usePico';
import {
  CAREER_ACCENTS,
  getPicoCoachPrompts,
  getRoutePicoScene,
  PICO_STATES,
} from './picoCatalog';
import './pico.css';

const QUICK_MOOD_BUTTONS = [
  { state: 'idle_hello', label: 'Wave' },
  { state: 'pointing', label: 'Guide' },
  { state: 'ai_coach', label: 'Coach' },
  { state: 'lets_go_running', label: 'Sprint' },
  { state: 'victory', label: 'Trophy' },
];

export function PicoCompanion({ profile }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { session: accountSession } = useAuth();
  const mapSession = useAuthSession();
  const session = accountSession || mapSession;
  const panelId = useId();
  const thinkTimerRef = useRef(null);
  const launcherRef = useRef(null);
  const scrollStopTimerRef = useRef(null);
  const [scrollDir, setScrollDir] = useState('idle');

  const {
    reaction,
    careerSlug: contextCareerSlug,
    pokeCount,
    minimized,
    drawerOpen,
    react,
    clearReaction,
    poke,
    setMinimized,
    setDrawerOpen,
  } = usePico();

  const [tipIndex, setTipIndex] = useState(0);
  const [bubbleDismissedKey, setBubbleDismissedKey] = useState('');
  const [coachAnswer, setCoachAnswer] = useState(null);

  const routeScene = getRoutePicoScene({
    pathname: location.pathname,
    search: location.search,
    isAuthenticated: Boolean(session),
    userName: profile?.fullName || session?.user?.name,
    preferredCareerSlug: contextCareerSlug,
  });

  const routeKey = `${location.pathname}${location.search}`;
  const activeCareerSlug = reaction?.careerSlug || routeScene.careerSlug || contextCareerSlug;
  const activeCareer = activeCareerSlug ? CAREER_ACCENTS[activeCareerSlug] : null;
  const coachPrompts = getPicoCoachPrompts(activeCareerSlug);

  const activeState = reaction?.state || coachAnswer?.answerState || routeScene.state;
  const activeTitle = reaction?.title || coachAnswer?.title || routeScene.title;
  const activeMessage = reaction?.message || coachAnswer?.answer || routeScene.message;
  const activeAction = reaction?.action || coachAnswer?.action || routeScene.actions?.[0];

  const tips = routeScene.tips || [];
  const currentTip = tips.length ? tips[tipIndex % tips.length] : null;
  const showToast = !minimized && !drawerOpen && Boolean(reaction?.openBubble) && bubbleDismissedKey !== String(reaction?.id);
  const effectiveScrollDir = minimized || drawerOpen ? 'idle' : scrollDir;

  useEffect(() => {
    setTipIndex(0);
    setCoachAnswer(null);
  }, [routeKey, contextCareerSlug]);

  useEffect(() => () => {
    if (thinkTimerRef.current) window.clearTimeout(thinkTimerRef.current);
    if (scrollStopTimerRef.current) window.clearTimeout(scrollStopTimerRef.current);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || minimized || drawerOpen) {
      return undefined;
    }
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;
    const mobile = window.matchMedia?.('(max-width: 640px)');

    let lastY = window.scrollY || 0;
    let frameId = null;

    const clearScrollVars = () => {
      const node = launcherRef.current;
      if (node) {
        node.style.setProperty('--pico-scroll-y', '0px');
        node.style.setProperty('--pico-scroll-x', '0px');
        node.style.setProperty('--pico-scroll-tilt', '0deg');
        node.style.setProperty('--pico-scroll-scale', '1');
      }
    };

    const resetScrollPose = () => {
      clearScrollVars();
      setScrollDir('idle');
    };

    const handleScroll = () => {
      if (mobile?.matches) return;
      const currentY = window.scrollY || 0;
      const delta = currentY - lastY;
      lastY = currentY;
      if (Math.abs(delta) < 1) return;

      const nextDir = delta > 0 ? 'down' : 'up';
      setScrollDir((prev) => (prev === nextDir ? prev : nextDir));

      if (scrollStopTimerRef.current) window.clearTimeout(scrollStopTimerRef.current);
      scrollStopTimerRef.current = window.setTimeout(resetScrollPose, 260);

      if (frameId === null) {
        frameId = window.requestAnimationFrame(() => {
          frameId = null;
          const node = launcherRef.current;
          if (!node) return;
          const y = window.scrollY || 0;
          const bob = (Math.sin(y * 0.032) * 7).toFixed(2);
          const sway = (Math.cos(y * 0.018) * 3.5).toFixed(2);
          const tilt = nextDir === 'down' ? '-7deg' : '7deg';
          node.style.setProperty('--pico-scroll-y', `${bob}px`);
          node.style.setProperty('--pico-scroll-x', `${sway}px`);
          node.style.setProperty('--pico-scroll-tilt', tilt);
          node.style.setProperty('--pico-scroll-scale', '1.05');
        });
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      if (scrollStopTimerRef.current) window.clearTimeout(scrollStopTimerRef.current);
      clearScrollVars();
    };
  }, [minimized, drawerOpen]);

  useEffect(() => {
    if (!drawerOpen && !showToast) return undefined;
    function onKeyDown(event) {
      if (event.key !== 'Escape') return;
      if (drawerOpen) setDrawerOpen(false);
      else if (reaction) {
        setBubbleDismissedKey(String(reaction.id));
        clearReaction();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, showToast, reaction, setDrawerOpen, clearReaction]);

  function handleAskCoach(prompt) {
    if (thinkTimerRef.current) window.clearTimeout(thinkTimerRef.current);
    setCoachAnswer(null);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setCoachAnswer(prompt);
      react({
        state: prompt.answerState,
        title: prompt.title,
        message: prompt.answer,
        action: prompt.action,
        openBubble: false,
        durationMs: 7000,
      });
      return;
    }

    react({
      state: 'thinking',
      title: 'Checking the atlas…',
      message: `Looking up "${prompt.question}" for you.`,
      openBubble: false,
      durationMs: 1200,
    });

    thinkTimerRef.current = window.setTimeout(() => {
      setCoachAnswer(prompt);
      react({
        state: prompt.answerState,
        title: prompt.title,
        message: prompt.answer,
        action: prompt.action,
        openBubble: false,
        durationMs: 8000,
      });
    }, 420);
  }

  function handleCycleTip() {
    if (!tips.length) return;
    const nextIndex = (tipIndex + 1) % tips.length;
    setTipIndex(nextIndex);
    setCoachAnswer(null);
    clearReaction();
  }

  function handlePreviewMood(moodState) {
    setCoachAnswer(null);
    const stateInfo = PICO_STATES[moodState];
    react({
      state: moodState,
      title: stateInfo.label,
      message: stateInfo.alt,
      openBubble: false,
      durationMs: 4200,
    });
  }

  if (minimized) {
    return (
      <div className="pico-dock pico-dock--minimized" aria-label="Pico assistant">
        <button
          type="button"
          className="pico-pill"
          onClick={() => {
            setMinimized(false);
            setDrawerOpen(true);
            poke();
          }}
          aria-label="Open Pico guide"
        >
          <PicoSprite state={activeState} size={36} careerSlug={activeCareerSlug} decorative />
          <span>Pico</span>
          {activeCareer && <span className="pico-pill__code" style={{ background: activeCareer.color }}>{activeCareer.code}</span>}
        </button>
      </div>
    );
  }

  return (
    <div
      className="pico-dock"
      aria-label="Pico interactive guide"
      style={activeCareer ? { '--pico-accent': activeCareer.color, '--pico-accent-soft': activeCareer.soft } : undefined}
    >
      {showToast && (
        <div className="pico-toast" role="status" aria-live="polite">
          <div className="pico-toast__header">
            <span className="pico-toast__badge">
              <Sparkles size={12} aria-hidden="true" />
              {activeCareer ? `${activeCareer.name} · Pico` : 'Pico'}
            </span>
            <button
              type="button"
              className="pico-icon-btn"
              aria-label="Dismiss Pico message"
              onClick={() => {
                setBubbleDismissedKey(String(reaction.id));
                clearReaction();
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <strong className="pico-toast__title">{activeTitle}</strong>
          {activeMessage && <p className="pico-toast__text">{activeMessage}</p>}
          <div className="pico-toast__footer">
            {activeAction?.to && (
              <Link
                className="pico-toast__action"
                to={activeAction.to}
                onClick={() => clearReaction()}
              >
                {activeAction.label}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            )}
            <button
              type="button"
              className="pico-toast__more"
              onClick={() => setDrawerOpen(true)}
            >
              Ask Pico
            </button>
          </div>
        </div>
      )}

      {drawerOpen && (
        <section id={panelId} className="pico-drawer" aria-label="Pico interactive guide panel">
          <header className="pico-drawer__header">
            <button
              type="button"
              className="pico-drawer__avatar-btn"
              onClick={poke}
              aria-label="Tap Pico for a playful reaction"
              title="Tap Pico!"
            >
              <PicoSprite
                state={activeState}
                size={76}
                careerSlug={activeCareerSlug}
                interactive
                decorative
                badge={pokeCount > 0 ? `×${pokeCount}` : null}
              />
            </button>
            <div className="pico-drawer__identity">
              <div className="pico-drawer__meta">
                <span className="pico-drawer__tag">{PICO_STATES[activeState]?.label || 'Pico'}</span>
                {activeCareer && (
                  <span className="pico-drawer__career">
                    {activeCareer.code} · {activeCareer.name}
                  </span>
                )}
              </div>
              <h2>{activeTitle}</h2>
            </div>
            <div className="pico-drawer__controls">
              <button
                type="button"
                className="pico-icon-btn"
                aria-label="Minimize Pico"
                title="Minimize Pico"
                onClick={() => setMinimized(true)}
              >
                <Minimize2 size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="pico-icon-btn"
                aria-label="Close Pico panel"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="pico-drawer__body">
            <div className="pico-drawer__speech">
              <p className="pico-drawer__message">{activeMessage}</p>
              {currentTip && (
                <div className="pico-drawer__tip-row">
                  <p className="pico-drawer__tip-text">
                    <span className="pico-drawer__tip-badge">Tip</span>
                    {currentTip}
                  </p>
                  {tips.length > 1 && (
                    <button type="button" className="pico-link-btn" onClick={handleCycleTip}>
                      Next tip <ChevronRight size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="pico-drawer__section">
              <p className="pico-drawer__label">
                <MessageCircleQuestion size={13} aria-hidden="true" />
                Ask Pico anything
              </p>
              <div className="pico-drawer__prompts">
                {coachPrompts.map((prompt) => (
                  <button
                    key={prompt.id}
                    type="button"
                    className={`pico-prompt-btn${coachAnswer?.id === prompt.id ? ' is-active' : ''}`}
                    onClick={() => handleAskCoach(prompt)}
                  >
                    {prompt.question}
                  </button>
                ))}
              </div>
            </div>

            <div className="pico-drawer__section">
              <div className="pico-drawer__moods" role="group" aria-label="Preview Pico moods">
                {QUICK_MOOD_BUTTONS.map((item) => (
                  <button
                    key={item.state}
                    type="button"
                    className={`pico-mood-chip${activeState === item.state ? ' is-active' : ''}`}
                    aria-pressed={activeState === item.state}
                    onClick={() => handlePreviewMood(item.state)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {routeScene.actions?.length > 0 && (
              <div className="pico-drawer__actions">
                {(coachAnswer?.action ? [coachAnswer.action, ...routeScene.actions] : routeScene.actions)
                  .filter((item, index, list) => list.findIndex((other) => other.to === item.to) === index)
                  .slice(0, 2)
                  .map((actionItem) => (
                    <button
                      key={actionItem.to}
                      type="button"
                      className="pico-action-btn"
                      onClick={() => {
                        setDrawerOpen(false);
                        navigate(actionItem.to);
                      }}
                    >
                      <span>{actionItem.label}</span>
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </button>
                  ))}
              </div>
            )}
          </div>
        </section>
      )}

      <div className="pico-launcher-row">
        <button
          type="button"
          className={`pico-launcher${drawerOpen ? ' is-open' : ''}`}
          aria-expanded={drawerOpen}
          aria-controls={drawerOpen ? panelId : undefined}
          aria-label={drawerOpen ? 'Close Pico guide' : `Open Pico guide (${PICO_STATES[activeState]?.label || 'Ready'})`}
          onClick={() => setDrawerOpen((open) => !open)}
        >
          {drawerOpen ? (
            <span className="pico-launcher__close-orb" aria-hidden="true">
              <X size={22} strokeWidth={2.3} />
            </span>
          ) : (
            <span
              ref={launcherRef}
              className="pico-launcher__mascot"
              data-scroll-dir={effectiveScrollDir}
            >
              <PicoSprite
                state={!reaction && effectiveScrollDir !== 'idle' ? (effectiveScrollDir === 'down' ? 'lets_go_running' : 'idle_hello') : activeState}
                size={84}
                careerSlug={activeCareerSlug}
                interactive
                decorative
              />
              <span className="pico-launcher__label">
                <Sparkles size={11} aria-hidden="true" />
                <span>Ask Pico</span>
              </span>
            </span>
          )}
        </button>
        {!drawerOpen && (
          <button
            type="button"
            className="pico-minimize-fab"
            aria-label="Minimize Pico"
            title="Minimize Pico"
            onClick={() => setMinimized(true)}
          >
            <Minimize2 size={13} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
