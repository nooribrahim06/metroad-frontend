import { useContext } from 'react';
import { NOOP_PICO, PicoContext } from './PicoContext';

export function usePico() {
  return useContext(PicoContext) ?? NOOP_PICO;
}
