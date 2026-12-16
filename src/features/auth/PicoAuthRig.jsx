import { useEffect, useId, useRef } from 'react';
import gsap from 'gsap';

const PICO_AUTH_IMAGES = {
  greeting: {
    webp: '/assets/pico_character_states/01_idle_hello/SQUARE_WEBP/01_idle_hello_square_512x512.webp',
    png: '/assets/pico_character_states/01_idle_hello/SQUARE_PNG/01_idle_hello_square_512x512.png',
    offsetX: '0%',
  },
  neutralMask: {
    webp: '/assets/pico_auth/pico_neutral_mask.webp',
    png: '/assets/pico_auth/pico_neutral_mask.png',
    offsetX: '0%',
  },
  eyesClosed: {
    webp: '/assets/pico_auth/pico_eyes_closed.webp',
    png: '/assets/pico_auth/pico_eyes_closed.png',
    offsetX: '0%',
  },
  peekMask: {
    webp: '/assets/pico_auth/pico_peek_mask.webp',
    png: '/assets/pico_auth/pico_peek_mask.png',
    offsetX: '0%',
  },
  loading: {
    webp: '/assets/pico_auth/pico_loading_watch.webp',
    png: '/assets/pico_auth/pico_loading_watch.png',
    offsetX: '0%',
  },
  verifyContract: {
    webp: '/assets/pico_auth/pico_verify_contract.webp',
    png: '/assets/pico_auth/pico_verify_contract.png',
    offsetX: '0%',
  },
  resetKey: {
    webp: '/assets/pico_auth/pico_reset_key.webp',
    png: '/assets/pico_auth/pico_reset_key.png',
    offsetX: '0%',
  },
  idle: {
    webp: '/assets/pico_auth/pico_idle_yawn.webp',
    png: '/assets/pico_auth/pico_idle_yawn.png',
    offsetX: '0%',
  },
  error: {
    webp: '/assets/pico_character_states/08_disappointed/SQUARE_WEBP/08_disappointed_square_512x512.webp',
    png: '/assets/pico_character_states/08_disappointed/SQUARE_PNG/08_disappointed_square_512x512.png',
    offsetX: '0%',
  },
  success: {
    webp: '/assets/pico_character_states/06_celebrating/SQUARE_WEBP/06_celebrating_square_512x512.webp',
    png: '/assets/pico_character_states/06_celebrating/SQUARE_PNG/06_celebrating_square_512x512.png',
    offsetX: '0%',
  },
};

function resolveSpriteKey(mood) {
  switch (mood) {
    case 'greeting':
      return 'greeting';
    case 'eyes_closed':
    case 'covering_eyes':
      return 'eyesClosed';
    case 'peeking':
      return 'peekMask';
    case 'loading':
      return 'loading';
    case 'verify_contract':
      return 'verifyContract';
    case 'reset_key':
      return 'resetKey';
    case 'idle':
      return 'idle';
    case 'error':
      return 'error';
    case 'success':
      return 'success';
    case 'cursor':
    case 'typing_email':
    default:
      return 'neutralMask';
  }
}

/**
 * Interactive Pico mascot combining the studio-illustrated DevAtlas Pico
 * artwork with GSAP-driven eye tracking, natural blinking, and state motion.
 *
 * Interactive states:
 *   greeting | cursor | typing_email | eyes_closed | peeking | error | loading | success | idle
 */
export function PicoAuthRig({
  mood = 'greeting',
  emailProgress = 0,
  boopTick = 0,
  swapTick = 0,
  mirrored = false,
  size = 250,
  onBoop,
  className = '',
}) {
  const stageRef = useRef(null);
  const rigBodyRef = useRef(null);
  const shadowRef = useRef(null);
  const leftPupilRef = useRef(null);
  const rightPupilRef = useRef(null);
  const leftLidRef = useRef(null);
  const rightLidRef = useRef(null);
  const yawnBubbleRef = useRef(null);
  const confettiRef = useRef(null);
  const verifySparkleRef = useRef(null);
  const keySparkleRef = useRef(null);

  const moodRef = useRef(mood);
  moodRef.current = mood;
  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;

  const uid = useId().replace(/:/g, '');
  const leftEyeClip = `pico-photo-eye-l-${uid}`;
  const rightEyeClip = `pico-photo-eye-r-${uid}`;

  const isTestEnv = import.meta.env.MODE === 'test';
  const reducedMotion =
    isTestEnv ||
    (typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));

  const spriteKey = resolveSpriteKey(mood);
  const sprite = PICO_AUTH_IMAGES[spriteKey];
  const hasLeftDynamicEye = spriteKey === 'neutralMask';
  const hasRightDynamicEye = spriteKey === 'neutralMask' || spriteKey === 'peekMask';

  // Preload all state sprites once so mood swaps are instantaneous with zero flicker
  useEffect(() => {
    if (isTestEnv || typeof window === 'undefined' || typeof window.Image !== 'function') return;
    Object.values(PICO_AUTH_IMAGES).forEach(({ png, webp }) => {
      const img = new window.Image();
      img.src = webp || png;
    });
  }, [isTestEnv]);

  const gazeQuickRef = useRef(null);

  useEffect(() => {
    if (isTestEnv) return undefined;
    const ctx = gsap.context(() => {
      gazeQuickRef.current = {
        lx: gsap.quickTo(leftPupilRef.current, 'x', { duration: 0.18, ease: 'power3.out' }),
        ly: gsap.quickTo(leftPupilRef.current, 'y', { duration: 0.18, ease: 'power3.out' }),
        rx: gsap.quickTo(rightPupilRef.current, 'x', { duration: 0.18, ease: 'power3.out' }),
        ry: gsap.quickTo(rightPupilRef.current, 'y', { duration: 0.18, ease: 'power3.out' }),
        bx: gsap.quickTo(rigBodyRef.current, 'x', { duration: 0.35, ease: 'power3.out' }),
        by: gsap.quickTo(rigBodyRef.current, 'y', { duration: 0.35, ease: 'power3.out' }),
        br: gsap.quickTo(rigBodyRef.current, 'rotation', { duration: 0.38, ease: 'power3.out' }),
      };
    }, stageRef);

    return () => ctx.revert();
  }, [isTestEnv]);

  // Viewport pointer gaze tracking (pupils + subtle lean)
  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') return undefined;

    let rafId = null;
    let pointerX = 0;
    let pointerY = 0;

    const resetGaze = () => {
      const q = gazeQuickRef.current;
      if (!q) return;
      q.lx(0);
      q.ly(0);
      q.rx(0);
      q.ry(0);
      q.bx(0);
      q.by(0);
      q.br(0);
    };

    const updateGaze = () => {
      rafId = null;
      const activeMood = moodRef.current;
      if (activeMood !== 'cursor' && activeMood !== 'greeting' && activeMood !== 'peeking') return;
      const el = stageRef.current;
      const q = gazeQuickRef.current;
      if (!el || !q) return;

      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const centerX = rect.left + rect.width * 0.5;
      const centerY = rect.top + rect.height * 0.38;
      const dx = pointerX - centerX;
      const dy = pointerY - centerY;
      const dist = Math.hypot(dx, dy);

      if (dist < 2) {
        resetGaze();
        return;
      }

      const strength = Math.min(1, dist / 260);
      const nx = dx / dist;
      const ny = dy / dist;

      if (activeMood === 'peeking') {
        const dir = mirroredRef.current ? -1 : 1;
        q.rx(dir * Math.max(2.0, Math.abs(nx) * 6.5 * strength));
        q.ry(ny * 5.0 * strength);
        q.br(dir * (3.2 + Math.abs(nx) * 1.6 * strength));
        return;
      }

      q.lx(nx * 6.2 * strength);
      q.ly(ny * 6.2 * strength);
      q.rx(nx * 7.2 * strength);
      q.ry(ny * 6.8 * strength);
      q.bx(nx * 3.0 * strength);
      q.by(ny * 1.8 * strength);
      q.br(nx * 2.4 * strength);
    };

    const onMove = (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateGaze);
      }
    };

    const onLeave = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (moodRef.current === 'cursor' || moodRef.current === 'greeting') {
        resetGaze();
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  // Periodic natural blink on dynamic eye sockets
  useEffect(() => {
    if (reducedMotion) return undefined;
    let cancelled = false;
    let timerId = null;

    const scheduleBlink = () => {
      const delay = 2500 + Math.random() * 2400;
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const activeMood = moodRef.current;
        if (activeMood === 'cursor' || activeMood === 'typing_email') {
          gsap.timeline()
            .to([leftLidRef.current, rightLidRef.current], {
              scaleY: 1,
              duration: 0.07,
              ease: 'power2.in',
              transformOrigin: '50% 0%',
            })
            .to([leftLidRef.current, rightLidRef.current], {
              scaleY: 0,
              duration: 0.1,
              ease: 'power2.out',
              transformOrigin: '50% 0%',
            });
        } else if (activeMood === 'peeking') {
          gsap.timeline()
            .to(rightLidRef.current, {
              scaleY: 1,
              duration: 0.07,
              ease: 'power2.in',
              transformOrigin: '50% 0%',
            })
            .to(rightLidRef.current, {
              scaleY: 0,
              duration: 0.1,
              ease: 'power2.out',
              transformOrigin: '50% 0%',
            });
        }
        scheduleBlink();
      }, delay);
    };

    scheduleBlink();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [reducedMotion]);

  // Email-typing eye scan (looks toward whichever side the form is on)
  useEffect(() => {
    if (mood !== 'typing_email') return;
    const q = gazeQuickRef.current;
    if (!q) return;

    const dir = mirrored ? -1 : 1;
    const clamped = Math.max(0, Math.min(1, emailProgress));
    const eyeX = dir * (2.2 + clamped * 5.0);
    const eyeY = 3.2;
    q.lx(eyeX);
    q.rx(eyeX * 1.08);
    q.ly(eyeY);
    q.ry(eyeY);
    q.bx(dir * 3);
    q.by(2);
    q.br(dir * (2.2 + clamped * 1.6));
  }, [mood, emailProgress, mirrored]);

  // Master state GSAP animations
  useEffect(() => {
    if (isTestEnv) return undefined;
    const ctx = gsap.context(() => {
      gsap.killTweensOf([
        rigBodyRef.current,
        shadowRef.current,
        leftLidRef.current,
        rightLidRef.current,
        yawnBubbleRef.current,
        confettiRef.current,
        verifySparkleRef.current,
        keySparkleRef.current,
      ]);

      const dur = reducedMotion ? 0.01 : 0.28;
      gsap.set([yawnBubbleRef.current, confettiRef.current, verifySparkleRef.current, keySparkleRef.current], { autoAlpha: 0 });
      gsap.set([leftLidRef.current, rightLidRef.current], { scaleY: 0, transformOrigin: '50% 0%' });

      const resetPose = () => {
        gsap.to(rigBodyRef.current, {
          x: 0,
          y: 0,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          duration: dur,
          ease: 'power2.out',
          transformOrigin: '50% 88%',
        });
        gsap.to(shadowRef.current, { scaleX: 1, opacity: 0.2, duration: dur });
      };

      if (mood === 'greeting') {
        resetPose();
        if (!reducedMotion) {
          gsap.timeline({ repeat: -1 })
            .to(rigBodyRef.current, { y: -6, rotation: -2.2, duration: 0.6, ease: 'sine.inOut' })
            .to(rigBodyRef.current, { y: 0, rotation: 1.4, duration: 0.6, ease: 'sine.inOut' });
          gsap.to(shadowRef.current, {
            scaleX: 0.9,
            opacity: 0.14,
            duration: 0.6,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        }
        return;
      }

      if (mood === 'cursor') {
        resetPose();
        if (!reducedMotion) {
          gsap.to(rigBodyRef.current, {
            y: -2.5,
            scaleY: 1.01,
            duration: 1.8,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            transformOrigin: '50% 90%',
          });
        }
        return;
      }

      if (mood === 'typing_email') {
        const dir = mirrored ? -1 : 1;
        gsap.to(rigBodyRef.current, {
          x: dir * 3,
          y: 2,
          rotation: dir * 2.5,
          scaleY: 0.985,
          duration: dur,
          transformOrigin: '50% 90%',
        });
        gsap.to(shadowRef.current, { scaleX: 1.02, opacity: 0.22, duration: dur });
        return;
      }

      if (mood === 'eyes_closed' || mood === 'covering_eyes') {
        gsap.to(rigBodyRef.current, {
          x: 0,
          y: 2,
          rotation: mirrored ? 1.5 : -1.5,
          scaleX: 1,
          scaleY: 0.99,
          duration: dur,
          transformOrigin: '50% 90%',
        });
        if (!reducedMotion) {
          gsap.to(rigBodyRef.current, {
            y: -1,
            duration: 1.7,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            delay: dur,
          });
        }
        return;
      }

      if (mood === 'peeking') {
        const dir = mirrored ? -1 : 1;
        gsap.to(rigBodyRef.current, {
          x: dir * 4,
          y: 0,
          rotation: dir * 3.5,
          scaleX: 1.01,
          scaleY: 1.01,
          duration: dur,
          ease: 'back.out(1.6)',
          transformOrigin: '50% 90%',
        });
        const q = gazeQuickRef.current;
        if (q) {
          q.rx(dir * 5.6);
          q.ry(2.0);
        }
        return;
      }

      if (mood === 'error') {
        resetPose();
        if (!reducedMotion) {
          gsap.timeline()
            .to(rigBodyRef.current, { x: -7, rotation: -4, duration: 0.08, ease: 'power2.out' })
            .to(rigBodyRef.current, { x: 7, rotation: 4, duration: 0.1, ease: 'power2.inOut' })
            .to(rigBodyRef.current, { x: -5, rotation: -3, duration: 0.1, ease: 'power2.inOut' })
            .to(rigBodyRef.current, { x: 4, rotation: 2.5, duration: 0.09, ease: 'power2.inOut' })
            .to(rigBodyRef.current, { x: 0, rotation: 0, duration: 0.14, ease: 'power2.out' });
        }
        return;
      }

      if (mood === 'loading') {
        resetPose();
        if (!reducedMotion) {
          gsap.timeline({ repeat: -1 })
            .to(rigBodyRef.current, { y: -3, rotation: -1.2, duration: 0.38, ease: 'sine.inOut' })
            .to(rigBodyRef.current, { y: 0, rotation: 1.2, duration: 0.38, ease: 'sine.inOut' });
        }
        return;
      }

      if (mood === 'verify_contract') {
        resetPose();
        gsap.set(verifySparkleRef.current, { autoAlpha: 1, scale: 0.9, transformOrigin: '28% 54%' });
        if (!reducedMotion) {
          gsap.timeline({ repeat: -1 })
            .to(rigBodyRef.current, { y: -5, rotation: -2.4, scaleY: 1.018, duration: 0.9, ease: 'sine.inOut', transformOrigin: '50% 90%' })
            .to(rigBodyRef.current, { y: 1, rotation: 1.9, scaleY: 0.992, duration: 0.9, ease: 'sine.inOut' });
          gsap.to(shadowRef.current, {
            scaleX: 0.9,
            opacity: 0.14,
            duration: 0.9,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
          gsap.timeline({ repeat: -1 })
            .to(verifySparkleRef.current, { y: -6, scale: 1.08, rotation: 6, duration: 1.0, ease: 'sine.inOut' })
            .to(verifySparkleRef.current, { y: 2, scale: 0.92, rotation: -4, duration: 1.0, ease: 'sine.inOut' });
        }
        return;
      }

      if (mood === 'reset_key') {
        resetPose();
        gsap.set(keySparkleRef.current, { autoAlpha: 1, scale: 0.9, transformOrigin: '80% 34%' });
        if (!reducedMotion) {
          gsap.timeline({ repeat: -1 })
            .to(rigBodyRef.current, { y: -6, rotation: 2.3, scaleY: 1.02, duration: 0.85, ease: 'sine.inOut', transformOrigin: '50% 90%' })
            .to(rigBodyRef.current, { y: 1, rotation: -1.8, scaleY: 0.99, duration: 0.85, ease: 'sine.inOut' });
          gsap.to(shadowRef.current, {
            scaleX: 0.89,
            opacity: 0.14,
            duration: 0.85,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
          gsap.timeline({ repeat: -1 })
            .to(keySparkleRef.current, { y: -5, scale: 1.12, rotation: -8, duration: 0.9, ease: 'sine.inOut' })
            .to(keySparkleRef.current, { y: 2, scale: 0.9, rotation: 6, duration: 0.9, ease: 'sine.inOut' });
        }
        return;
      }

      if (mood === 'success') {
        resetPose();
        gsap.set(confettiRef.current, { autoAlpha: 1, scale: 0.6, transformOrigin: '50% 50%' });
        if (!reducedMotion) {
          gsap.to(confettiRef.current, { scale: 1.12, autoAlpha: 1, duration: 0.4, ease: 'back.out(1.8)' });
          gsap.timeline({ repeat: -1 })
            .to(rigBodyRef.current, { y: -14, scaleY: 1.03, rotation: -3, duration: 0.25, ease: 'power2.out' })
            .to(rigBodyRef.current, { y: 0, scaleY: 0.96, rotation: 3, duration: 0.25, ease: 'bounce.out' })
            .to(rigBodyRef.current, { y: -11, scaleY: 1.02, rotation: 3, duration: 0.23, ease: 'power2.out' })
            .to(rigBodyRef.current, { y: 0, scaleY: 1, rotation: 0, duration: 0.25, ease: 'bounce.out' });
          gsap.to(shadowRef.current, {
            scaleX: 0.72,
            opacity: 0.1,
            duration: 0.25,
            repeat: -1,
            yoyo: true,
            ease: 'power2.out',
          });
        }
        return;
      }

      if (mood === 'idle') {
        gsap.to(rigBodyRef.current, {
          x: 0,
          y: 3,
          rotation: -2.5,
          scaleY: 0.985,
          duration: 0.45,
          transformOrigin: '50% 90%',
        });
        if (!reducedMotion) {
          gsap.to(rigBodyRef.current, {
            rotation: 1.5,
            duration: 1.8,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
            delay: 0.4,
          });
          gsap.timeline({ repeat: -1 })
            .fromTo(
              yawnBubbleRef.current,
              { autoAlpha: 0, y: 10, scale: 0.65 },
              { autoAlpha: 1, y: -10, scale: 1.05, duration: 1.5, ease: 'power1.out' },
            )
            .to(yawnBubbleRef.current, { autoAlpha: 0, y: -24, duration: 0.6, ease: 'power1.in' });
        }
      }
    }, stageRef);

    return () => ctx.revert();
  }, [mood, mirrored, reducedMotion, isTestEnv]);

  // Playful glide hop when mirroring between Sign in and Create account
  useEffect(() => {
    if (!swapTick || reducedMotion) return;
    const dir = mirrored ? 1 : -1;
    const ctx = gsap.context(() => {
      gsap.timeline()
        .to(rigBodyRef.current, { scaleX: 1.05, scaleY: 0.93, y: 4, rotation: dir * 6, duration: 0.12, ease: 'power2.out', transformOrigin: '50% 90%' })
        .to(rigBodyRef.current, { scaleX: 0.97, scaleY: 1.05, y: -12, rotation: -dir * 5, duration: 0.2, ease: 'power2.out' })
        .to(rigBodyRef.current, { scaleX: 1, scaleY: 1, y: 0, rotation: 0, duration: 0.26, ease: 'bounce.out' });
    }, stageRef);
    return () => ctx.revert();
  }, [swapTick, mirrored, reducedMotion]);

  // Playful boop squash & bounce
  useEffect(() => {
    if (!boopTick || reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.timeline()
        .to(rigBodyRef.current, { scaleX: 1.06, scaleY: 0.92, y: 5, duration: 0.1, ease: 'power2.out', transformOrigin: '50% 90%' })
        .to(rigBodyRef.current, { scaleX: 0.96, scaleY: 1.06, y: -11, duration: 0.16, ease: 'back.out(2)' })
        .to(rigBodyRef.current, { scaleX: 1, scaleY: 1, y: 0, duration: 0.22, ease: 'bounce.out' });
    }, stageRef);
    return () => ctx.revert();
  }, [boopTick, reducedMotion]);

  return (
    <button
      ref={stageRef}
      type="button"
      className={`pico-auth-rig ${className}`.trim()}
      onClick={onBoop}
      aria-label="Interactive Pico mascot"
      data-pico-mood={mood}
      style={{ '--pico-rig-size': `${size}px` }}
    >
      <span ref={shadowRef} className="pico-auth-rig__shadow" aria-hidden="true" />

      <span ref={rigBodyRef} className="pico-auth-rig__stage">
        {/* Dynamic SVG Eyes & Ambient FX layer positioned underneath eye-socket cutouts */}
        <svg
          className="pico-auth-rig__fx"
          viewBox="0 0 512 512"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={leftEyeClip}>
              <ellipse cx="199.5" cy="160" rx="18" ry="21" transform="rotate(-5 199.5 160)" />
            </clipPath>
            <clipPath id={rightEyeClip}>
              <ellipse cx="282.5" cy="171" rx="22" ry="23" transform="rotate(6 282.5 171)" />
            </clipPath>
          </defs>

          {/* Left dynamic eye socket (visible on cursor & typing_email) */}
          <g style={{ display: hasLeftDynamicEye ? 'inline' : 'none' }}>
            <ellipse cx="199.5" cy="160" rx="18" ry="21" transform="rotate(-5 199.5 160)" fill="#fffdfc" />
            <g clipPath={`url(#${leftEyeClip})`}>
              <g ref={leftPupilRef}>
                <ellipse cx="201.5" cy="161.5" rx="13" ry="15" fill="#210610" />
                <ellipse cx="201.5" cy="168.5" rx="9" ry="5.5" fill="#a21c48" />
                <circle cx="195.5" cy="154" r="5" fill="#ffffff" />
                <circle cx="207" cy="168" r="2.1" fill="#ffffff" opacity="0.92" />
              </g>
              <rect ref={leftLidRef} x="178" y="134" width="44" height="52" fill="#a51f44" />
            </g>
          </g>

          {/* Right dynamic eye socket (visible on cursor, typing_email, and peeking) */}
          <g style={{ display: hasRightDynamicEye ? 'inline' : 'none' }}>
            <ellipse cx="282.5" cy="171" rx="22" ry="23" transform="rotate(6 282.5 171)" fill="#fffdfc" />
            <g clipPath={`url(#${rightEyeClip})`}>
              <g ref={rightPupilRef}>
                <ellipse cx="281.5" cy="172" rx="16" ry="17.5" fill="#210610" />
                <ellipse cx="281.5" cy="180" rx="11" ry="6.5" fill="#a21c48" />
                <circle cx="274" cy="163.5" r="5.8" fill="#ffffff" />
                <circle cx="288" cy="179.5" r="2.4" fill="#ffffff" opacity="0.92" />
              </g>
              <rect ref={rightLidRef} x="256" y="144" width="52" height="56" fill="#a51f44" />
            </g>
          </g>

          {/* Sleepy Zzz bubbles for idle state */}
          <g ref={yawnBubbleRef} opacity="0">
            <text x="372" y="134" fill="#8b4d60" fontSize="34" fontWeight="800" fontFamily="var(--font-sans)">Z</text>
            <text x="404" y="102" fill="#a32143" fontSize="26" fontWeight="800" fontFamily="var(--font-sans)">z</text>
          </g>

          {/* Extra celebratory sparkles around 06_celebrating */}
          <g ref={confettiRef} opacity="0">
            <circle cx="96" cy="112" r="7" fill="#f8b63a" />
            <circle cx="422" cy="108" r="7" fill="#68b6e6" />
            <path d="M84 196l7 13 14 2-10 10 3 14-14-7-14 7 3-14-10-10 14-2z" fill="#f8b63a" />
            <path d="M428 190l6 11 12 2-9 8 2 12-11-6-11 6 2-12-9-8 12-2z" fill="#b9244f" />
          </g>

          {/* Inspection sparkles & stamp glints for verify_contract */}
          <g ref={verifySparkleRef} opacity="0">
            <path d="M72 178l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" fill="#f8b63a" />
            <path d="M168 192l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#287354" />
            <circle cx="116" cy="364" r="5" fill="#f8b63a" opacity="0.85" />
          </g>

          {/* Golden key sparkles for reset_key */}
          <g ref={keySparkleRef} opacity="0">
            <path d="M438 110l5 10 10 5-10 5-5 10-5-10-10-5 10-5z" fill="#f8b63a" />
            <path d="M388 86l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="#68b6e6" />
            <circle cx="94" cy="166" r="5" fill="#f8b63a" opacity="0.85" />
          </g>
        </svg>

        {/* Official / Nano Banana studio-illustrated Pico layer */}
        <picture
          className="pico-auth-rig__pic"
          style={{ transform: `translateX(${sprite.offsetX})` }}
        >
          <source srcSet={sprite.webp} type="image/webp" />
          <img
            className="pico-auth-rig__img"
            src={sprite.png}
            alt=""
            width={512}
            height={512}
            decoding="async"
            draggable={false}
          />
        </picture>
      </span>
    </button>
  );
}
