import { useEffect, useRef } from 'react';

// A decorative echo of the learning map, using its four career colors and skills.
const routes = [
  { slug: 'frontend', color: '#17655c', duration: '23s', path: 'M-80 680H180Q210 680 230 660L400 490Q420 470 450 470H840Q870 470 890 450L1100 230Q1120 210 1150 210H1510', stops: [[120, 680, 'HTML'], [450, 470, 'CSS'], [840, 470, 'JavaScript'], [1150, 210, 'React']] },
  { slug: 'backend', color: '#83233e', duration: '27s', path: 'M-60 80H200Q230 80 250 100L480 330Q500 350 530 350H1080Q1110 350 1130 370L1380 620H1510', stops: [[190, 80, 'HTTP'], [530, 350, 'Databases'], [1080, 350, 'SQL'], [1380, 620, 'APIs']] },
  { slug: 'devops', color: '#904026', duration: '25s', path: 'M80 980V800Q80 770 110 770H420Q450 770 470 750L750 470Q770 450 800 450H1250Q1280 450 1280 420V-50', stops: [[80, 800, 'Linux'], [420, 770, 'Docker'], [800, 450, 'CI/CD'], [1280, 120, 'Deploy']] },
  { slug: 'ai', color: '#48477d', duration: '29s', path: 'M350-80V120Q350 150 380 150H710Q740 150 740 180V580Q740 610 770 610H1510', stops: [[350, 70, 'Python'], [650, 150, 'Training'], [740, 530, 'Evaluation'], [1120, 610, 'Models']] },
];

export function HeroMetroBackdrop({ career }) {
  const svg = useRef(null);
  useEffect(() => {
    const element = svg.current;
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let visible = typeof IntersectionObserver === 'undefined';
    const sync = () => {
      const animate = visible && !document.hidden && !media?.matches;
      element.dataset.animate = String(animate);
      if (animate) element.unpauseAnimations?.();
      else element.pauseAnimations?.();
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      sync();
    });
    observer?.observe(element);
    media?.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer?.disconnect();
      media?.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      element.pauseAnimations?.();
    };
  }, []);

  return <div className="metro-hero__backdrop" aria-hidden="true">
    <svg ref={svg} className="metro-hero__backdrop-map" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false" data-animate="false">
      {routes.map(route => <g key={route.slug} className="metro-hero__backdrop-route" data-active={route.slug === career} style={{ color: route.color }}>
        <path d={route.path} stroke="currentColor" strokeWidth="2" />
        {route.stops.map(([x, y, name]) => <g key={name}>
          <circle cx={x} cy={y} r="5.5" fill="var(--color-page)" stroke="currentColor" strokeWidth="2" />
          <text x={x + 13} y={y - 13} fill="currentColor" className="metro-hero__backdrop-label">{name}</text>
        </g>)}
        <g className="metro-hero__backdrop-signal">
          <circle r="12" fill="currentColor" opacity=".12" />
          <circle r="4" fill="currentColor" />
          <animateMotion dur={route.duration} repeatCount="indefinite" path={route.path} />
        </g>
      </g>)}
      {[[740, 350], [740, 470], [1280, 610]].map(([x, y]) => <g key={`${x}:${y}`} className="metro-hero__backdrop-interchange">
        <circle cx={x} cy={y} r="10" fill="var(--color-page)" stroke="var(--color-text-muted)" strokeWidth="1.5" />
        <circle cx={x} cy={y} r="4" fill="var(--color-text-muted)" />
      </g>)}
    </svg>
  </div>;
}
