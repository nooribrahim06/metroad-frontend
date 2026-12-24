import { useEffect, useRef, useState } from 'react';

export function usePetPosition(preferLeft = false) {
  const ref = useRef(null);
  const drag = useRef(null);
  const moved = useRef(false);
  const [viewport, setViewport] = useState(window.innerWidth);
  useEffect(() => {
    const resize = () => setViewport(window.innerWidth);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const [position, setPosition] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pico-position')); } catch { return null; }
  });
  function place(x, y, save) {
    const right = Math.max(12, Math.min(innerWidth - ref.current.offsetWidth - 12, x));
    const bottom = Math.max(12, Math.min(innerHeight - ref.current.offsetHeight - 12, y));
    const next = { right, bottom };
    setPosition(next);
    if (save) {
      try { localStorage.setItem('pico-position', JSON.stringify(next)); } catch { /* session only */ }
    }
  }
  function move(event, end) {
    const start = drag.current;
    if (!start) return;
    const dx = start.x - event.clientX;
    const dy = start.y - event.clientY;
    if (end) drag.current = null;
    if (!moved.current && Math.hypot(dx, dy) < 5) return;
    moved.current = true;
    place(start.right + dx, start.bottom + dy, end);
  }
  const dock = position ?? (preferLeft && viewport > 850 ? { right: viewport - 168, bottom: 48 } : null);
  return {
    ref, moved,
    bubbleSide: Math.min(dock?.right ?? 12, viewport - 156) > viewport / 2 - 72 ? 'right' : 'left',
    style: dock ? { '--pet-right': dock.right + 'px', '--pet-bottom': dock.bottom + 'px' } : {},
    handlers: {
      onPointerDown(event) {
        moved.current = false;
        if (event.button !== 0 || event.isPrimary === false) return;
        const box = ref.current.getBoundingClientRect();
        drag.current = { right: innerWidth - box.right, bottom: innerHeight - box.bottom, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      },
      onPointerMove: event => move(event, false),
      onPointerUp: event => move(event, true),
      onPointerCancel: () => { drag.current = null; },
    },
  };
}

export function mockReply(question, prompts) {
  const routes = [
    [/salary|salaries|pay/i, '/salaries/analytics', 'Salary analytics', 'Compare salaries by role and location. Start with the country you want to work in.'],
    [/job|remote|hire/i, '/jobs', 'Explore jobs', 'Try searching by a skill you use, then choose Remote under work mode.'],
    [/map|learn|study/i, '/learning-map', 'Career map', 'Choose a career line and open its first station to see the learning resources.'],
  ];
  const match = routes.find(([pattern]) => pattern.test(question));
  if (!match) return { ...prompts[0], question };
  const [, to, title, answer] = match;
  return { question, title, answer, action: { to, label: title } };
}
