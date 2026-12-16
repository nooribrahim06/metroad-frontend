import { useEffect, useId, useRef } from 'react';
import './pico.css';

/**
 * Interactive Pico brand mark faithfully modeled on the DevAtlas conductor sparrow.
 * Pupils smoothly track the user's pointer across the viewport and blink periodically.
 */
export function PicoBrandMark({ size = 54, className = '', interactive = true }) {
  const svgRef = useRef(null);
  const uid = useId().replace(/:/g, '');
  const leftClipId = `pico-eye-l-${uid}`;
  const rightClipId = `pico-eye-r-${uid}`;
  const headGradId = `pico-head-g-${uid}`;
  const capGradId = `pico-cap-g-${uid}`;

  useEffect(() => {
    if (!interactive || typeof window === 'undefined') return undefined;
    const svg = svgRef.current;
    if (!svg) return undefined;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;

    let frameId = null;
    let pointerX = 0;
    let pointerY = 0;

    const resetGaze = () => {
      svg.style.setProperty('--pico-eye-x', '0px');
      svg.style.setProperty('--pico-eye-y', '0px');
      svg.style.setProperty('--pico-head-x', '0px');
      svg.style.setProperty('--pico-head-y', '0px');
      svg.style.setProperty('--pico-head-tilt', '0deg');
    };

    const updateGaze = () => {
      frameId = null;
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const eyeBridgeX = rect.left + rect.width * 0.5;
      const eyeBridgeY = rect.top + rect.height * 0.48;
      const dx = pointerX - eyeBridgeX;
      const dy = pointerY - eyeBridgeY;
      const distance = Math.hypot(dx, dy);

      if (distance < 1.5) {
        resetGaze();
        return;
      }

      const strength = Math.min(1, distance / 170);
      const nx = dx / distance;
      const ny = dy / distance;
      const maxEyeOffsetX = 1.65;
      const maxEyeOffsetY = 1.85;

      svg.style.setProperty('--pico-eye-x', `${(nx * maxEyeOffsetX * strength).toFixed(2)}px`);
      svg.style.setProperty('--pico-eye-y', `${(ny * maxEyeOffsetY * strength).toFixed(2)}px`);
      svg.style.setProperty('--pico-head-x', `${(nx * 0.65 * strength).toFixed(2)}px`);
      svg.style.setProperty('--pico-head-y', `${(ny * 0.45 * strength).toFixed(2)}px`);
      svg.style.setProperty('--pico-head-tilt', `${(nx * 3.4 * strength).toFixed(2)}deg`);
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
    <svg
      ref={svgRef}
      className={`pico-brand-mark ${className}`.trim()}
      viewBox="1 2 52 50"
      width={size}
      height={Math.round((size * 50) / 52)}
      fill="none"
      aria-hidden="true"
      data-testid="pico-brand-mark"
    >
      <defs>
        <linearGradient id={headGradId} x1="27" y1="12" x2="27" y2="39" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#b51f4c" />
          <stop offset="100%" stopColor="#94163b" />
        </linearGradient>
        <linearGradient id={capGradId} x1="27" y1="4" x2="27" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#651a32" />
          <stop offset="100%" stopColor="#461022" />
        </linearGradient>
        <clipPath id={leftClipId}>
          <ellipse cx="20.4" cy="25.6" rx="3.9" ry="4.5" transform="rotate(-7 20.4 25.6)" />
        </clipPath>
        <clipPath id={rightClipId}>
          <ellipse cx="33.6" cy="25.6" rx="3.9" ry="4.5" transform="rotate(7 33.6 25.6)" />
        </clipPath>
      </defs>

      {/* Cute waving left wing & tucked right wing matching Pico's hello pose */}
      <g className="pico-brand-mark__wing pico-brand-mark__wing--left">
        <path
          d="M12.5 38.2 C7.2 37.8 3.2 32.8 3.6 28.4 C4 26.2 6.8 25.8 8.6 27.7 C7.7 25.8 9.2 24.4 11.4 26.2 C12.4 27 14 31.2 14.2 35.8 Z"
          fill="#a41d46"
          stroke="#2d0914"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M12.6 37 C9.4 36.2 7.2 33 7.6 29.8 C9.8 29.5 12.2 32.2 12.8 35.4 Z"
          fill="#fde7dc"
        />
      </g>
      <path
        className="pico-brand-mark__wing pico-brand-mark__wing--right"
        d="M40.8 36.6 C45.2 38.4 48.2 42.6 46.8 46.4 C44.5 47.4 40.6 45.2 39.6 41.2 Z"
        fill="#a41d46"
        stroke="#2d0914"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />

      {/* Fluffy cream chest & burgundy conductor vest with silver reflector trim */}
      <path
        d="M13.5 44.5 C13.5 36.2 40.5 36.2 40.5 44.5 C40.5 49.4 34.8 51.2 27 51.2 C19.2 51.2 13.5 49.4 13.5 44.5 Z"
        fill="#fde7dc"
        stroke="#2d0914"
        strokeWidth="1.3"
      />
      <path
        d="M14.2 38.2 L23.4 39 L24.5 50.6 H16.4 C14.5 48.8 13.8 43.2 14.2 38.2 Z"
        fill="#a51d47"
        stroke="#2d0914"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M39.8 38.2 L30.6 39 L29.5 50.6 H37.6 C39.5 48.8 40.2 43.2 39.8 38.2 Z"
        fill="#a51d47"
        stroke="#2d0914"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Vest cream collar edge & silver reflector strips */}
      <path d="M15.6 38.6 L22.5 39.4 L23.5 50.2" stroke="#fae8df" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M38.4 38.6 L31.5 39.4 L30.5 50.2" stroke="#fae8df" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.4 45.4 L23.2 45.8" stroke="#e4ebf2" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M30.8 45.8 L39.6 45.4" stroke="#e4ebf2" strokeWidth="2.1" strokeLinecap="round" />
      <rect x="25.6" y="40.5" width="2.8" height="3.2" rx="0.8" fill="#d4dce6" stroke="#2d0914" strokeWidth="0.8" />

      {/* Expressive Pico head group with subtle gaze lean & tilt */}
      <g className="pico-brand-mark__head">
        {/* Sparrow head silhouette with pointed cheek feather tufts */}
        <path
          d="M11.6 25.2
             C12 15.2 19 12.2 27 12.2
             C35 12.2 42 15.2 42.4 25.2
             L45.2 27.1 L42.4 29.2
             L44.2 32.1 L40.5 32.8
             C38 37.8 32.8 39.8 27 39.8
             C21.2 39.8 16 37.8 13.5 32.8
             L9.8 32.1 L11.6 29.2
             L8.8 27.1 Z"
          fill={`url(#${headGradId})`}
          stroke="#2d0914"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />

        {/* Real Pico's cream lower cheek & chin plumage curving smoothly below eyes */}
        <path
          d="M10.4 31.8 L12.2 29.4
             C16.2 30.8 20.6 31.2 23.8 29.8
             Q27 28.4 30.2 29.8
             C33.4 31.2 37.8 30.8 41.8 29.4
             L43.6 31.8
             L40.3 32.6
             C37.8 37.4 32.6 39.5 27 39.5
             C21.4 39.5 16.2 37.4 13.7 32.6 Z"
          fill="#fde7dc"
        />
        {/* Re-stroke lower outer cheek contour so ink edge stays sharp */}
        <path
          d="M11.4 29.2 L9.8 32.1 L13.5 32.8 C16 37.8 21.2 39.8 27 39.8 C32.8 39.8 38 37.8 40.5 32.8 L44.2 32.1 L42.4 29.2"
          stroke="#2d0914"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Signature two tilted cream eyebrow dots on Pico's crimson forehead */}
        <ellipse cx="21.7" cy="19.6" rx="1.65" ry="1.05" transform="rotate(-18 21.7 19.6)" fill="#fde7dc" />
        <ellipse cx="32.3" cy="19.6" rx="1.65" ry="1.05" transform="rotate(18 32.3 19.6)" fill="#fde7dc" />

        {/* Soft subtle cheek warmth */}
        <ellipse className="pico-brand-mark__blush" cx="15.5" cy="31.5" rx="2.1" ry="1.15" fill="#f48aa4" opacity="0.48" />
        <ellipse className="pico-brand-mark__blush" cx="38.5" cy="31.5" rx="2.1" ry="1.15" fill="#f48aa4" opacity="0.48" />

        {/* Big glossy anime Pico eyes sitting directly against crimson feathers */}
        <g className="pico-brand-mark__eyes">
          {/* Smooth white almond scleras */}
          <ellipse cx="20.4" cy="25.6" rx="3.9" ry="4.5" transform="rotate(-7 20.4 25.6)" fill="#ffffff" />
          <ellipse cx="33.6" cy="25.6" rx="3.9" ry="4.5" transform="rotate(7 33.6 25.6)" fill="#ffffff" />

          {/* Cursor-following big glossy irises */}
          <g clipPath={`url(#${leftClipId})`}>
            <g className="pico-brand-mark__pupil">
              <ellipse cx="20.4" cy="25.7" rx="3.05" ry="3.55" fill="#1e060e" />
              <ellipse cx="20.4" cy="27.2" rx="2.05" ry="1.25" fill="#9c1b47" opacity="0.88" />
              <circle cx="21.6" cy="24.1" r="1.2" fill="#ffffff" />
              <circle cx="19.1" cy="27.1" r="0.5" fill="#ffffff" opacity="0.9" />
            </g>
          </g>

          <g clipPath={`url(#${rightClipId})`}>
            <g className="pico-brand-mark__pupil">
              <ellipse cx="33.6" cy="25.7" rx="3.05" ry="3.55" fill="#1e060e" />
              <ellipse cx="33.6" cy="27.2" rx="2.05" ry="1.25" fill="#9c1b47" opacity="0.88" />
              <circle cx="34.8" cy="24.1" r="1.2" fill="#ffffff" />
              <circle cx="32.3" cy="27.1" r="0.5" fill="#ffffff" opacity="0.9" />
            </g>
          </g>

          {/* Clean anime eye framing outline (upper lash stronger, no glasses frame look) */}
          <ellipse
            cx="20.4"
            cy="25.6"
            rx="3.9"
            ry="4.5"
            transform="rotate(-7 20.4 25.6)"
            stroke="#240812"
            strokeWidth="1.15"
          />
          <path d="M16.4 24.4 C17.4 20.8 22.8 20.7 24.3 24" stroke="#240812" strokeWidth="1.55" strokeLinecap="round" />

          <ellipse
            cx="33.6"
            cy="25.6"
            rx="3.9"
            ry="4.5"
            transform="rotate(7 33.6 25.6)"
            stroke="#240812"
            strokeWidth="1.15"
          />
          <path d="M29.7 24 C31.2 20.7 36.6 20.8 37.6 24.4" stroke="#240812" strokeWidth="1.55" strokeLinecap="round" />
        </g>

        {/* Happy smiling beak matching Pico's open coral smile + curved gold bill */}
        <path
          d="M23.9 29.8 Q27 36.3 30.1 29.8 Z"
          fill="#e76b78"
          stroke="#2d0914"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
        <path
          d="M22.7 29.4 Q27 25.3 31.3 29.4 Q27 31.1 22.7 29.4 Z"
          fill="#f8b63a"
          stroke="#2d0914"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />

        {/* Pico's slightly tilted conductor cap with Metro Train front emblem */}
        <g transform="rotate(-5 27 14)">
          <path
            d="M15.4 15.8 C15.8 5.2 38.2 5.2 38.6 15.8 Z"
            fill={`url(#${capGradId})`}
            stroke="#2d0914"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Metro train front badge inside cap */}
          <rect x="24.2" y="7.5" width="5.6" height="5.2" rx="1.6" fill="none" stroke="#fae8df" strokeWidth="1.3" />
          <path d="M25.4 9.5 H28.6" stroke="#fae8df" strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="25.6" cy="11.3" r="0.55" fill="#fae8df" />
          <circle cx="28.4" cy="11.3" r="0.55" fill="#fae8df" />
          <path d="M25.4 12.9 L24.2 14.3 M28.6 12.9 L29.8 14.3" stroke="#fae8df" strokeWidth="1.1" strokeLinecap="round" />

          {/* Light cream-bordered cap brim */}
          <path
            d="M12.6 16.5 C19.5 13.8 34.5 13.8 41.4 16.5 C34.5 18.4 19.5 18.4 12.6 16.5 Z"
            fill="#4e1326"
            stroke="#2d0914"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <path d="M13.6 16.7 C20 14.6 34 14.6 40.4 16.7" stroke="#fae8df" strokeWidth="1.1" strokeLinecap="round" opacity="0.92" />
        </g>

        {/* Signature sky-blue & crimson right-side headset earcup + raised mic antenna */}
        <path
          d="M36.8 11.4 C41.8 13.2 44.2 17 44.2 22.5"
          stroke="#2d0914"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M36.8 11.4 C41.8 13.2 44.2 17 44.2 22.5"
          stroke="#fae6db"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path d="M32.4 13.2 L38.6 15.8" stroke="#6fb8e8" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M45.8 23.8 L48.3 18.2" stroke="#2d0914" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M45.8 23.8 L48.3 18.2" stroke="#6c233a" strokeWidth="1.2" strokeLinecap="round" />
        <ellipse cx="43.5" cy="24.5" rx="3.4" ry="4.5" fill="#b9244f" stroke="#2d0914" strokeWidth="1.25" />
        <path d="M42.2 20.9 C40.5 22.4 40.5 26.6 42.2 28.1" stroke="#6fb8e8" strokeWidth="1.75" strokeLinecap="round" />
      </g>
    </svg>
  );
}
