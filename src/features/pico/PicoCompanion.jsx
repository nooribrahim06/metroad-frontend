import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Eye, EyeOff, ChevronRight, Lightbulb, MessageCircleMore, TrainFront, SquarePen, ArrowUp, Sparkles, X } from 'lucide-react';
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
import { usePetPosition, mockReply } from './PicoPreview.js';
import { usePicoApi } from './usePicoApi';
import './pico.css';
import './companion.css';

function getGreeting(path, scene) {
  if (path === '/learning-map' && scene.state === 'pointing') {
    return ['All aboard!', 'Pick a station. I’ll bring the quizzes, you bring the snacks.'];
  }
  if (path === '/') return ['Hey, I’m Pico!', 'Got a dream job? Let’s find the first stop on your way there.'];
  if (path === '/jobs') return ['Next stop, payday!', 'Tell me what you like building. I’ll help you narrow the search.'];
  if (path === '/salaries/analytics') return ['Let’s talk numbers!', 'Pick a role and a country. I’ve got my calculator ready.'];
  return ['Pico here!', scene.message];
}

const QUICK_MOOD_BUTTONS = [
  { state: 'idle_hello', label: 'Wave' },
  { state: 'pointing', label: 'Guide' },
  { state: 'ai_coach', label: 'Coach' },
  { state: 'lets_go_running', label: 'Sprint' },
  { state: 'victory', label: 'Trophy' },
];

function PicoBubble({ text = '', instant }) {
  const words = text.split(' ');
  const [count, setCount] = useState(1);
  const animate = !instant && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (!animate || count >= words.length) return;
    const timer = setTimeout(() => setCount(n => n + 1), 100);
    return () => clearTimeout(timer);
  }, [animate, count, words.length]);
  return animate ? <span aria-label={text}>{words.slice(0, count).join(' ')}
    <span style={{ visibility: 'hidden' }}>{' ' + words.slice(count).join(' ')}</span></span> : text;
}

export function PicoCompanion({ profile, live = import.meta.env.VITE_ENABLE_MOCKS !== 'true' && !import.meta.env.TEST }) {
  const auth = useAuthSession();
  return <PicoWidget key={auth?.userId ?? 'guest'} profile={profile} live={live} signedIn={Boolean(auth?.accessToken)} />;
}

// Cohort selections stay on the same assistant page and use the same suggestions.
const analyticsLocation = { pathname: '/salaries/analytics', search: '', key: 'salary-analytics' };

function PicoWidget({ profile, live, signedIn }) {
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

    minimized,
    drawerOpen,
    react,
    clearReaction,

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

  const assistantLocation = location.pathname === analyticsLocation.pathname ? analyticsLocation : location;
  const routeKey = assistantLocation.pathname + assistantLocation.search;
  const activeCareerSlug = reaction?.careerSlug || routeScene.careerSlug || contextCareerSlug;
  const activeCareer = activeCareerSlug ? CAREER_ACCENTS[activeCareerSlug] : null;
  const coachPrompts = getPicoCoachPrompts(activeCareerSlug);

  const activeState = reaction?.state || coachAnswer?.answerState || routeScene.state;
  const activeTitle = reaction?.title || coachAnswer?.title || routeScene.title;

  const activeAction = reaction?.action || coachAnswer?.action || routeScene.actions?.[0];

  const tips = routeScene.tips || [];
  const currentTip = tips.length ? tips[tipIndex % tips.length] : null;
  const showToast = !minimized && !drawerOpen && Boolean(reaction?.openBubble)
    && !(assistantLocation === analyticsLocation && bubbleDismissedKey === routeKey)
    && bubbleDismissedKey !== String(reaction?.id);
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

  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [ideas, setIdeas] = useState(true);
  useEffect(() => {
    if (!drawerOpen) setIdeas(true);
  }, [drawerOpen]);
  const log = useRef(null);
  const input = useRef(null);
  const pet = usePetPosition(location.pathname === '/advisor/resources');
  const loadSuggestions = drawerOpen || !/^\/admin(?:\/|$)/.test(location.pathname);
  const api = usePicoApi({ location: assistantLocation, live: live && loadSuggestions, signedIn, setMessages, setWaiting, setIdeas, messages, waiting });
  const suggestions = live ? api.result?.shortcuts ?? [] : coachPrompts.filter(prompt => prompt.id !==
    (location.pathname.startsWith('/learning-map') ? 'salary-truth' : 'how-quizzes'));
  if (!live && location.pathname.startsWith('/jobs')) {
    suggestions[0] = { id: 'remote', ...mockReply('How can I find remote jobs?', coachPrompts) };
  }
  const [greeting, hint] = getGreeting(location.pathname, routeScene);
  const bubbleKey = showToast ? String(reaction.id) : routeKey;
  const bubbleText = live ? api.result?.bubble : hint;
  const showBubble = (showToast || bubbleText) && !drawerOpen && !minimized && bubbleDismissedKey !== bubbleKey;

  useEffect(() => {
    if (drawerOpen && log.current) log.current.scrollTop = messages.length ? log.current.scrollHeight : 0;
  }, [drawerOpen, messages, waiting, ideas]);

  function ask(prompt) {
    if (live) return api.ask(prompt);
    if (waiting) return;
    setMessages(prev => [...prev, { user: true, text: prompt.question }]);
    setWaiting(true);
    setIdeas(false);
    setCoachAnswer(null);
    react({ state: 'thinking', title: 'Checking the atlas…', openBubble: false, durationMs: 420 });
    thinkTimerRef.current = window.setTimeout(() => {
      setMessages(prev => [...prev, { text: prompt.answer, action: prompt.action }]);
      setWaiting(false);
      setCoachAnswer(prompt);
      react({ state: prompt.answerState || 'ai_coach', title: prompt.title, openBubble: false, durationMs: 4200 });
    }, 420);
  }

  function openChat() {
    setMinimized(false);
    setDrawerOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  }

  return (
    <div className="pico-dock pet" data-open={drawerOpen} data-mini={minimized}
      ref={pet.ref} style={drawerOpen ? undefined : pet.style} data-speech={showBubble ? pet.bubbleSide : undefined} aria-label="Pico interactive guide">
      {!minimized && <button type="button" className="pet-avatar" {...(drawerOpen ? {} : pet.handlers)}
        aria-expanded={drawerOpen} aria-controls={drawerOpen ? panelId : undefined}
        aria-label={drawerOpen ? 'Close Pico guide' : 'Open Pico guide'}
        onClick={event => {
          if (!drawerOpen && event.detail && pet.moved.current) return;
          if (drawerOpen) setDrawerOpen(false);
          else openChat();
        }}>
        <span ref={launcherRef} className="pico-launcher__mascot" data-scroll-dir={effectiveScrollDir}>
          <PicoSprite state={waiting ? 'thinking' : drawerOpen && draft ? 'ai_coach' : !reaction && effectiveScrollDir === 'down' ? 'lets_go_running' : activeState}
            size={144} careerSlug={activeCareerSlug} decorative interactive />
        </span>
      </button>}
      {!drawerOpen && (
        <div className="pet-tools">
          <button title="Ask Pico" onClick={openChat}><MessageCircleMore /> Chat</button>
          <button type="button" title={minimized ? 'Show Pico' : 'Hide Pico'}
            aria-label={minimized ? 'Show Pico' : 'Hide Pico'} onClick={() => setMinimized(!minimized)}>
            {minimized ? <Eye /> : <EyeOff />}
          </button>
        </div>
      )}
      {showBubble && (
        <div key={bubbleKey} className="pet-bubble" role="status">
          <button className="pet-read" onClick={openChat}>
            <strong><TrainFront size={16} aria-hidden="true" />{showToast ? activeTitle : greeting}</strong>
            <PicoBubble key={bubbleKey} text={showToast ? reaction.message : bubbleText} instant={showToast} />
          </button>
          {showToast && activeAction?.to && <Link to={activeAction.to} onClick={clearReaction}>{activeAction.label}</Link>}
          <button className="pet-dismiss" aria-label="Dismiss Pico message" onClick={() => {
            setBubbleDismissedKey(routeKey);
            if (showToast) clearReaction();
          }}><X size={14} /></button>
        </div>
      )}
      {drawerOpen && (
        <section id={panelId} className="pet-chat" aria-label="Pico interactive guide panel">
          <header>
            <span className="pet-ticket"><TrainFront /></span>
            <div><small>Pico{!live && ' · Preview'} {activeCareer && <span>{activeCareer.code} · {activeCareer.name}</span>}</small>
              <h2>{activeTitle}</h2></div>
            <button title="New chat" disabled={waiting} onClick={() => {
              api.reset(); setMessages([]); setDraft(''); setCoachAnswer(null); clearReaction(); setIdeas(true);
            }}><SquarePen /></button>
            <button aria-label="Close Pico panel" onClick={() => setDrawerOpen(false)}><X /></button>
          </header>
          <div className="pet-log" ref={log} aria-live="polite">
            {!messages.length && <>
              <p className="pet-welcome">{bubbleText || 'How can I help you?'}</p>
              {!live && currentTip && <div className="pet-tip"><Lightbulb size={16} /><span key={currentTip}>{currentTip}  {tips.length > 1 &&
                <button onClick={() => setTipIndex(i => i + 1)}>Next tip</button>}</span></div>}
            </>}
            {messages.map((item, index) => <div key={index} className={item.user ? 'pet-user' : 'pet-reply'}>
              {!item.user && <strong><TrainFront size={15} /> Pico</strong>}
              <p dir="auto">{item.text}</p>
              {item.action?.to && <button onClick={() => navigate(item.action.to)}>{item.action.label} <ArrowUpRight size={15}/></button>}
              {item.links?.map(link => <button key={link.to} onClick={() => navigate(link.to)}>{link.label} <ArrowUpRight size={15}/></button>)}
              {item.followUps?.map(chip => <button key={chip.prompt} disabled={waiting} onClick={() => ask(chip)}>{chip.label}</button>)}
              {item.retry && <button disabled={waiting} onClick={() => ask({ prompt: item.retry })}>Retry</button>}
            </div>)}
            {api.status && <p role="status">{api.status}</p>}
            {waiting ? <span role="status" className="pet-thinking">Pico is thinking <i className="pet-dots" aria-hidden="true"><b/><b/><b/></i></span> :
              ideas && <>
                {live && !api.result && <span role="status">Loading suggestions…</span>}
                {api.result?.error && <button onClick={api.retry}>Couldn’t load suggestions. Retry</button>}
                <div className="pet-ideas">
                  {suggestions.map(prompt => <button key={prompt.id} onClick={() => ask(prompt)}><span className="pet-stop" />{prompt.label || prompt.question}<ChevronRight size={16} /></button>)}
                </div>
                {!live && <details><summary>Try Pico reactions</summary>
                  {QUICK_MOOD_BUTTONS.map(mood => <button key={mood.state} onClick={() =>
                    react({state: mood.state, title: PICO_STATES[mood.state].label, openBubble: false, durationMs: 4200})}>{mood.label}</button>)}
                </details>}
              </>}
          </div>
          <form onSubmit={event => {
            event.preventDefault();
            if (!draft.trim() || waiting) return;
            ask(live ? { prompt: draft } : mockReply(draft.trim(), coachPrompts));
            setDraft('');
          }}>
            <button type="button" title="Suggestions" disabled={waiting} aria-expanded={ideas && !waiting} onClick={() => setIdeas(!ideas)}><Sparkles /></button>
            <input ref={input} dir="auto" aria-label="Ask Pico" placeholder="Ask Pico anything…" maxLength={2000}
              value={draft} onChange={event => setDraft(event.target.value)} />
            <button aria-label="Send message" disabled={waiting || !draft.trim()}><ArrowUp /></button>
          </form>
        </section>
      )}
    </div>
  );
}
