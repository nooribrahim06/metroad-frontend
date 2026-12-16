import { useEffect, useId, useRef } from 'react';
import './pico.css';

const BRAND_MASK_WEBP = '/assets/pico_auth/pico_brand_mask.webp';
const BRAND_MASK_PNG = '/assets/pico_auth/pico_brand_mask.png';

/**
 * Interactive Pico brand mark combining the studio-illustrated DevAtlas
 * waving sparrow with smooth cursor-tracking pupils and periodic blinking.
 */
export function PicoBrandMark({ size = 54, className = '', interactive = true }) {
  const markRef = useRef(null);
  const uid = useId().replace(/:/g, '');
  const leftClipId = `pico-brand-eye-l-${uid}`;
  const rightClipId = `pico-brand-eye-r-${uid}`;

  useEffect(() => {
    if (!interactive || typeof window === 'undefined') return undefined;
    const node = markRef.current;
    if (!node) return undefined;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;

    let frameId = null;
    let pointerX = 0;
    let pointerY = 0;

    const resetGaze = () => {
      node.style.setProperty('--pico-eye-x', '0px');
      node.style.setProperty('--pico-eye-y', '0px');
      node.style.setProperty('--pico-head-x', '0px');
      node.style.setProperty('--pico-head-y', '0px');
      node.style.setProperty('--pico-head-tilt', '0deg');
    };

    const updateGaze = () => {
      frameId = null;
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const eyeBridgeX = rect.left + rect.width * 0.5;
      const eyeBridgeY = rect.top + rect.height * 0.42;
      const dx = pointerX - eyeBridgeX;
      const dy = pointerY - eyeBridgeY;
      const distance = Math.hypot(dx, dy);

      if (distance < 1.5) {
        resetGaze();
        return;
      }

      const strength = Math.min(1, distance / 190);
      const nx = dx / distance;
      const ny = dy / distance;
      const maxEyeOffsetX = 1.65;
      const maxEyeOffsetY = 1.85;

      node.style.setProperty('--pico-eye-x', `${(nx * maxEyeOffsetX * strength).toFixed(2)}px`);
      node.style.setProperty('--pico-eye-y', `${(ny * maxEyeOffsetY * strength).toFixed(2)}px`);
      node.style.setProperty('--pico-head-x', `${(nx * 0.85 * strength).toFixed(2)}px`);
      node.style.setProperty('--pico-head-y', `${(ny * 0.55 * strength).toFixed(2)}px`);
      node.style.setProperty('--pico-head-tilt', `${(nx * 3.4 * strength).toFixed(2)}deg`);
    };

    const handlePointerMove = (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (frameId === null) {
        frameId = window.requestAnimationFrame(updateGaze);
      }
    };

    const handleReset = () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
      resetGaze();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handleReset);
    window.addEventListener('blur', handleReset);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handleReset);
      window.removeEventListener('blur', handleReset);
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [interactive]);

  return (
    <span
      ref={markRef}
      className={`pico-brand-mark ${className}`.trim()}
      style={{ '--pico-brand-size': `${size}px` }}
      aria-hidden="true"
      data-testid="pico-brand-mark"
    >
      <span className="pico-brand-mark__stage">
        <svg className="pico-brand-mark__eyes-svg" viewBox="0 0 512 512" fill="none">
          <defs>
            <clipPath id={leftClipId}>
              <ellipse cx="200.5" cy="160" rx="18" ry="21" transform="rotate(-5 200.5 160)" />
            </clipPath>
            <clipPath id={rightClipId}>
              <ellipse cx="284.5" cy="171.5" rx="22" ry="23" transform="rotate(6 284.5 171.5)" />
            </clipPath>
          </defs>

          <g className="pico-brand-mark__eyes">
            {/* White scleras */}
            <ellipse cx="200.5" cy="160" rx="18" ry="21" transform="rotate(-5 200.5 160)" fill="#fffdfc" />
            <ellipse cx="284.5" cy="171.5" rx="22" ry="23" transform="rotate(6 284.5 171.5)" fill="#fffdfc" />

            {/* Left cursor-tracking glossy pupil */}
            <g clipPath={`url(#${leftClipId})`}>
              <g className="pico-brand-mark__pupil">
                <ellipse cx="202.5" cy="161.5" rx="13" ry="15" fill="#210610" />
                <ellipse cx="202.5" cy="168.5" rx="9" ry="5.5" fill="#a21c48" />
                <circle cx="196.5" cy="154" r="5" fill="#ffffff" />
                <circle cx="208" cy="168" r="2.1" fill="#ffffff" opacity="0.92" />
              </g>
            </g>

            {/* Right cursor-tracking glossy pupil */}
            <g clipPath={`url(#${rightClipId})`}>
              <g className="pico-brand-mark__pupil">
                <ellipse cx="283.5" cy="172.5" rx="16" ry="17.5" fill="#210610" />
                <ellipse cx="283.5" cy="180.5" rx="11" ry="6.5" fill="#a21c48" />
                <circle cx="276" cy="164" r="5.8" fill="#ffffff" />
                <circle cx="290" cy="180" r="2.4" fill="#ffffff" opacity="0.92" />
              </g>
            </g>
          </g>
        </svg>

        <picture className="pico-brand-mark__pic">
          <source srcSet={BRAND_MASK_WEBP} type="image/webp" />
          <img
            className="pico-brand-mark__img"
            src={BRAND_MASK_PNG}
            alt=""
            width={size}
            height={size}
            decoding="async"
            draggable={false}
          />
        </picture>
      </span>
    </span>
  );
}
