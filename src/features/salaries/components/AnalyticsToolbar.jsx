import { useEffect, useRef, useState } from 'react';
import { CalendarDays, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { Select } from '../../../shared/components';

const fields = { country: 'Country', role: 'Career role', technology: 'Technology', orgSize: 'Organization size' };

function Controls({ filters, options, change }) {
  return <>
    <div className="ci-years" role="group" aria-label="Survey year">
      <CalendarDays size={17} aria-hidden="true" />
      {options.year.map(({ value, label }) => <button key={value} aria-pressed={filters.year === value}
        onClick={() => change('year', value === filters.year ? '' : value)}>{label}</button>)}
    </div>
    <div className="ci-selects">{Object.entries(fields).map(([key, label]) =>
      <Select key={key} label={label} value={filters[key]} options={options[key]} searchable fitViewport
        onChange={value => change(key, value)} />)}</div>
  </>;
}

export function AnalyticsToolbar({ filters, options, change }) {
  const dialog = useRef(null);
  const sentinel = useRef(null);
  const [stuck, setStuck] = useState(false);
  const active = Object.entries(filters).filter(([, value]) => value);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const header = document.querySelector('.site-header');
    const offset = header?.offsetHeight || 0;
    const observer = new IntersectionObserver(([entry]) => setStuck(entry.boundingClientRect.top < offset), { rootMargin: '-'+offset+'px 0px 0px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    const close = () => { if (!media.matches && dialog.current?.open) dialog.current.close(); };
    media.addEventListener?.('change', close);
    return () => media.removeEventListener?.('change', close);
  }, []);
  const controls = <Controls filters={filters} options={options} change={change} />;
  const reset = <button className="ci-reset" disabled={!active.length} onClick={() => change()}><RotateCcw size={15} /> Reset</button>;
  const chips = active.map(([key, value]) => {
    const label = options[key].find(option => option.value === value)?.label || value;
    return <button key={key} aria-label={'Remove ' + label} onClick={() => change(key, '')}>{label}<X size={14} /></button>;
  });
  return <>
    <div ref={sentinel} className="ci-sentinel" />
    <section aria-label="Cohort filters" className={'ci-toolbar' + (stuck ? ' is-stuck' : '')}>
      <div className="ci-controls">{controls}</div>
      <button className="ci-mobile-trigger" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}><SlidersHorizontal size={17} /> Filters ({active.length})</button>
      <div className="ci-chips">{chips}{reset}</div>
      <dialog className="ci-sheet" ref={dialog} aria-labelledby="ci-sheet-title" onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
        <div><header><h2 id="ci-sheet-title">Filter the cohort</h2><button aria-label="Close filters" onClick={() => dialog.current.close()}><X /></button></header>
        {controls}<div className="ci-chips">{chips}</div><footer>{reset}<button onClick={() => dialog.current.close()}>Done</button></footer></div>
      </dialog>
    </section>
  </>;
}
