import { createContext } from 'react';

export const NOOP_PICO = Object.freeze({
  reaction: null,
  careerSlug: null,
  pokeCount: 0,
  minimized: false,
  drawerOpen: false,
  react: () => {},
  clearReaction: () => {},
  setActiveCareer: () => {},
  poke: () => {},
  setMinimized: () => {},
  setDrawerOpen: () => {},
});

export const PicoContext = createContext(null);
