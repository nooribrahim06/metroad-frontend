import { useEffect, useRef, useState } from 'react';
import { CAREER_ACCENTS, getPicoAssetUrls, PICO_STATES } from './picoCatalog';
import './pico.css';

export function PicoSprite({
  state = 'idle_hello',
  size = 128,
  careerSlug = null,
  interactive = false,
  decorative = false,
  alt,
  badge = null,
  className = '',
  onClick,
}) {
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const prevStateRef = useRef(null);
  const [burstKey, setBurstKey] = useState(0);
  const entry = PICO_STATES[state] || PICO_STATES.idle_hello;
  const assets = getPicoAssetUrls(entry.id, size);
  const career = careerSlug ? CAREER_ACCENTS[careerSlug] : null;
  const resolvedAlt = decorative ? '' : (alt || assets.alt);

  useEffect(() => {
    if (prevStateRef.current === null) {
      prevStateRef.current = entry.id;
      return;
    }
    if (prevStateRef.current === entry.id) return;
    prevStateRef.current = entry.id;
    const stage = stageRef.current;
    if (!stage || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof stage.animate !== 'function') return;
    stage.animate(
      [
        { transform: 'scale(0.94) translateY(5px)' },
        { transform: 'scale(1.03) translateY(-4px)', offset: 0.55 },
        { transform: 'scale(1) translateY(0)' },
      ],
      { duration: 360, easing: 'cubic-bezier(0.22, 1.28, 0.36, 1)' },
    );
  }, [entry.id]);

  function handlePointerMove(event) {
    if (!interactive || !wrapRef.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = wrapRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    wrapRef.current.style.setProperty('--pico-tx', `${(nx * 4).toFixed(2)}px`);
    wrapRef.current.style.setProperty('--pico-ty', `${(ny * 3).toFixed(2)}px`);
  }

  function handlePointerLeave() {
    if (!wrapRef.current) return;
    wrapRef.current.style.setProperty('--pico-tx', '0px');
    wrapRef.current.style.setProperty('--pico-ty', '0px');
  }

  function handleTrigger(event) {
    if (interactive) {
      setBurstKey((current) => current + 1);
      const stage = stageRef.current;
      if (stage && typeof stage.animate === 'function' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        stage.animate(
          [
            { transform: 'scale(1, 1) translateY(0)' },
            { transform: 'scale(1.07, 0.92) translateY(3px)', offset: 0.25 },
            { transform: 'scale(0.96, 1.06) translateY(-7px)', offset: 0.6 },
            { transform: 'scale(1, 1) translateY(0)' },
          ],
          { duration: 420, easing: 'cubic-bezier(0.22, 1.28, 0.36, 1)' },
        );
      }
    }
    onClick?.(event);
  }

  const style = {
    '--pico-size': `${size}px`,
    '--pico-accent': career?.color || 'var(--color-primary)',
    '--pico-accent-soft': career?.soft || 'var(--color-accent-soft)',
  };

  return (
    <span
      ref={wrapRef}
      className={`pico-sprite${interactive ? ' pico-sprite--interactive' : ''}${className ? ` ${className}` : ''}`}
      data-state={entry.id}
      data-tone={entry.moodTone}
      aria-hidden={decorative ? 'true' : undefined}
      style={style}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick || interactive ? handleTrigger : undefined}
    >
      <span className="pico-sprite__halo" aria-hidden="true" />
      <span ref={stageRef} className="pico-sprite__stage">
        <picture>
          <source srcSet={assets.webp} type="image/webp" />
          <img
            className="pico-sprite__img"
            src={assets.png}
            width={size}
            height={size}
            alt={resolvedAlt}
            decoding="async"
            draggable={false}
          />
        </picture>
      </span>
      {(entry.id === 'celebrating' || entry.id === 'victory' || burstKey > 0) && (
        <span key={`${entry.id}-${burstKey}`} className="pico-sprite__sparkles" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      {badge && (
        <span className="pico-sprite__badge" aria-hidden="true">
          {badge}
        </span>
      )}
    </span>
  );
}
