import { useEffect } from 'react';
import './guest-copy-motion.css';

// Scrub heading motion with scroll position; keep controls and data stable.
export function useGuestCopyMotion(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;

    const groups = [...root.querySelectorAll('[data-landing-copy], [data-landing-motion]')];
    const headings = [...root.querySelectorAll('[data-landing-copy] > h1, [data-landing-copy] > h2')];
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const headingAnimations = headings.map((heading) => {
      if (typeof heading.animate !== 'function') return null;
      heading.dataset.headingScroll = 'true';
      const animation = heading.animate([
        { transform: 'translateY(36px)', opacity: 0.35 },
        { transform: 'translate(0, 0)', opacity: 1, offset: 0.5 },
        { transform: 'translateY(-28px)', opacity: 0.45 },
      ], { duration: 1000, fill: 'both', easing: 'linear' });
      animation.pause();
      return animation;
    });
    const updateHeadings = () => {
      frame = 0;
      // Subtract the animation's translation so its own movement cannot feed
      // back into the next scroll measurement. Read before writing any values.
      const positions = headings.map((heading) => {
        const rect = heading.getBoundingClientRect();
        const transform = getComputedStyle(heading).transform;
        const shift = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
        const top = rect.top - shift;
        return Math.max(0, Math.min(1, (innerHeight - 40 - top) / (innerHeight - 128 + heading.offsetHeight)));
      });
      headingAnimations.forEach((animation, index) => {
        if (!animation) return;
        // The midpoint is the neutral, fully readable reduced-motion state.
        animation.currentTime = media?.matches ? 500 : positions[index] * 1000;
      });
    };
    const scheduleHeadings = () => {
      if (!frame) frame = requestAnimationFrame(updateHeadings);
    };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        target.dataset.motionInView = String(isIntersecting);
        if (!isIntersecting) return;
        target.dataset.copyMotion = 'visible';
      });
    }, { threshold: 0, rootMargin: '-88px 0px -40px 0px' });

    const revealAll = () => {
      scheduleHeadings();
      if (!media?.matches) return;
      groups.forEach((group) => { group.dataset.copyMotion = 'visible'; });
    };
    const revealFocused = (event) => {
      const group = event.target.closest('[data-landing-copy], [data-landing-motion]');
      if (group) {
        group.dataset.copyMotion = 'visible';
      }
    };

    groups.forEach((group) => {
      group.dataset.copyMotion = media?.matches ? 'visible' : 'pending';
      observer.observe(group);
    });
    updateHeadings();
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleHeadings);
    if (resizeObserver) {
      groups.forEach((group) => resizeObserver.observe(group));
    }
    window.addEventListener('scroll', scheduleHeadings, { passive: true });
    window.addEventListener('resize', scheduleHeadings);
    media?.addEventListener('change', revealAll);
    root.addEventListener('focusin', revealFocused);
    return () => {
      observer.disconnect();
      resizeObserver?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleHeadings);
      window.removeEventListener('resize', scheduleHeadings);
      headingAnimations.forEach((animation) => animation?.cancel());
      media?.removeEventListener('change', revealAll);
      root.removeEventListener('focusin', revealFocused);
      groups.forEach((group) => {
        delete group.dataset.copyMotion;
        delete group.dataset.motionInView;
      });
      headings.forEach((heading) => { delete heading.dataset.headingScroll; });
    };
  }, [rootRef]);
}
