import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PicoContext } from './PicoContext';
import { CAREER_ACCENTS, PICO_POKES, PICO_STATES } from './picoCatalog';

const MINIMIZED_KEY = 'devatlas:pico-minimized';

function readMinimizedPreference() {
  try {
    return window.localStorage.getItem(MINIMIZED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function PicoProvider({ children }) {
  const [reaction, setReaction] = useState(null);
  const [careerSlug, setCareerSlug] = useState(null);
  const [pokeCount, setPokeCount] = useState(0);
  const [minimized, setMinimizedState] = useState(readMinimizedPreference);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const timerRef = useRef(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const clearReaction = useCallback(() => {
    clearTimer();
    setReaction(null);
  }, [clearTimer]);

  const react = useCallback((payload) => {
    if (!payload) return;
    clearTimer();
    const nextState = PICO_STATES[payload.state] ? payload.state : 'idle_hello';
    const nextCareer = payload.careerSlug && CAREER_ACCENTS[payload.careerSlug] ? payload.careerSlug : null;
    if (nextCareer) setCareerSlug(nextCareer);

    const id = Date.now() + Math.random();
    setReaction({
      id,
      state: nextState,
      title: payload.title || PICO_STATES[nextState].label,
      message: payload.message || '',
      careerSlug: nextCareer,
      action: payload.action || null,
      badge: payload.badge || null,
      openBubble: payload.openBubble !== false,
    });

    const durationMs = payload.sticky ? 0 : (payload.durationMs ?? 5500);
    if (durationMs > 0) {
      timerRef.current = window.setTimeout(() => {
        setReaction((current) => (current?.id === id ? null : current));
      }, durationMs);
    }
  }, [clearTimer]);

  const setActiveCareer = useCallback((slug) => {
    const next = slug && CAREER_ACCENTS[slug] ? slug : null;
    setCareerSlug(next);
    setReaction((current) => (current?.careerSlug && current.careerSlug !== next ? null : current));
  }, []);

  const poke = useCallback(() => {
    setPokeCount((count) => {
      const next = count + 1;
      const sample = PICO_POKES[(next - 1) % PICO_POKES.length];
      react({
        state: sample.state,
        title: sample.title,
        message: sample.message,
        durationMs: 4200,
      });
      return next;
    });
  }, [react]);

  const setMinimized = useCallback((value) => {
    setMinimizedState((prev) => {
      const next = typeof value === 'function' ? value(prev) : Boolean(value);
      try {
        window.localStorage.setItem(MINIMIZED_KEY, String(next));
      } catch {
        // Ignore storage unavailability in restricted contexts.
      }
      if (next) setDrawerOpen(false);
      return next;
    });
  }, []);

  const value = useMemo(() => ({
    reaction,
    careerSlug,
    pokeCount,
    minimized,
    drawerOpen,
    react,
    clearReaction,
    setActiveCareer,
    poke,
    setMinimized,
    setDrawerOpen,
  }), [reaction, careerSlug, pokeCount, minimized, drawerOpen, react, clearReaction, setActiveCareer, poke, setMinimized]);

  return <PicoContext.Provider value={value}>{children}</PicoContext.Provider>;
}
