import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import './shared-components.css';

export function Select({ id: suppliedId, label, value, defaultValue, options, onChange, helperText, error, disabled = false, name, className = '', searchable = false, fitViewport = false, ...props }) {
  const generatedId = useId();
  const id = suppliedId ?? `select-${generatedId}`;
  const [internalValue, setInternalValue] = useState(defaultValue ?? options[0]?.value);
  const currentValue = value === undefined ? internalValue : value;
  const enabled = options.map((option, index) => option.disabled ? -1 : index).filter((index) => index >= 0);
  const unavailable = disabled || !enabled.length;
  const describedBy = [props['aria-describedby'], helperText && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  const root = useRef(null);
  const trigger = useRef(null);
  const search = useRef({ text: '', time: 0 });
  const searchInput = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [filterText, setFilterText] = useState('');
  const [placement, setPlacement] = useState({});
  useEffect(() => {
    if (!open || !fitViewport) return;
    function measure() {
      const rect = trigger.current.getBoundingClientRect();
      const above = rect.top - 10;
      const below = window.innerHeight - rect.bottom - 10;
      const flip = below < 220 && above > below;
      setPlacement({
        top: flip ? 'auto' : 'calc(100% + 4px)',
        bottom: flip ? 'calc(100% + 4px)' : 'auto',
        maxHeight: Math.max(0, flip ? above : below),
      });
    }
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [fitViewport, open]);
  const selected = options.findIndex((option) => String(option.value) === String(currentValue));
  const visibleIndices = useMemo(() => options.map((option, index) => ({ option, index }))
    .filter(({ option }) => !searchable || !filterText || String(option.label).toLocaleLowerCase().includes(filterText.toLocaleLowerCase()))
    .map(({ index }) => index), [filterText, options, searchable]);

  useEffect(() => {
    if (open && searchable) searchInput.current?.focus();
  }, [open, searchable]);

  useEffect(() => {
    if (!open && filterText) setFilterText('');
  }, [filterText, open]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  useEffect(() => {
    if (open && fitViewport) {
      const item = document.getElementById(`${id}-option-${active}`);
      const menu = item?.parentElement;
      if (!menu) return;
      const offset = item.getBoundingClientRect().top - menu.getBoundingClientRect().top;
      if (offset < 0) menu.scrollTop += offset;
      else if (offset + item.offsetHeight > menu.clientHeight) menu.scrollTop += offset + item.offsetHeight - menu.clientHeight;
    } else if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active, id, fitViewport]);

  function choose(index) {
    if (unavailable || !options[index] || options[index].disabled) return;
    setOpen(false);
    setFilterText('');
    setInternalValue(options[index].value);
    onChange?.(options[index].value);
    trigger.current?.focus();
  }

  function moveActive(direction) {
    const candidates = visibleIndices.filter((index) => !options[index].disabled);
    if (!candidates.length) return;
    const position = candidates.indexOf(active);
    setActive(candidates[(position + direction + candidates.length) % candidates.length]);
  }

  function handleKeyDown(event) {
    if (unavailable) return;
    const { key } = event;
    if (key === 'Tab') { setOpen(false); return; }
    if (key === 'Escape') { event.preventDefault(); setOpen(false); return; }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(key)) {
      event.preventDefault();
      if (!options.length) return;
      if (!open) {
        const candidates = visibleIndices.filter((index) => !options[index].disabled);
        setActive(key === 'End' ? candidates.at(-1) : key === 'Home' ? candidates[0] : candidates.includes(selected) ? selected : candidates[0]);
        setOpen(true);
      } else if (key === 'Enter' || key === ' ') choose(active);
      else if (key === 'Home' || key === 'End') {
        const candidates = visibleIndices.filter((index) => !options[index].disabled);
        setActive(key === 'End' ? candidates.at(-1) : candidates[0]);
      } else moveActive(key === 'ArrowDown' ? 1 : -1);
    } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      const now = Date.now();
      const text = (now - search.current.time < 700 ? search.current.text : '') + key.toLowerCase();
      search.current = { text, time: now };
      const match = visibleIndices.find((index) => !options[index].disabled && String(options[index].label).toLowerCase().startsWith(text));
      if (match >= 0) { setActive(match); setOpen(true); }
    }
  }

  return <div ref={root} className={`select-field${open ? ' is-open' : ''}${error ? ' has-error' : ''} ${className}`.trim()}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button {...props} id={id} ref={trigger} type="button" className="select-field__trigger" role="combobox"
      aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? `${id}-list` : undefined}
      aria-labelledby={`${id}-label`} aria-describedby={describedBy} aria-invalid={error ? true : undefined}
      aria-activedescendant={open ? `${id}-option-${active}` : undefined} disabled={unavailable}
      onKeyDown={handleKeyDown} onClick={() => { setActive(enabled.includes(selected) ? selected : enabled[0]); setOpen(!open); }}>
      <span id={`${id}-label`} className="select-field__label">{label}</span>
      <span key={String(currentValue)} id={`${id}-value`} className="select-field__value">
        {options[selected]?.prefix}<span>{options[selected]?.label ?? 'Select an option'}</span>
      </span>
      <ChevronDown size={18} className="select-field__chevron" aria-hidden="true" />
    </button>
    {name && <input type="hidden" name={name} value={currentValue ?? ''} disabled={disabled} />}
    {error && <p id={`${id}-error`} className="select-field__error">{error}</p>}
    {helperText && <p id={`${id}-help`} className="select-field__help">{helperText}</p>}
    {open && <div className="select-field__menu-wrap" style={fitViewport ? placement : undefined}>
      {searchable && <div className="select-field__search-wrap"><input ref={searchInput} type="search" className="select-field__search"
        aria-label={`Search ${label.toLowerCase()}`} placeholder={`Search ${label.toLowerCase()}…`} value={filterText}
        onChange={(event) => { setFilterText(event.target.value); const next = options.findIndex((option) => !option.disabled && String(option.label).toLocaleLowerCase().includes(event.target.value.toLocaleLowerCase())); if (next >= 0) setActive(next); }}
        onKeyDown={(event) => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); moveActive(event.key === 'ArrowDown' ? 1 : -1); } else if (event.key === 'Enter' && visibleIndices.includes(active)) { event.preventDefault(); choose(active); } else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); setFilterText(''); trigger.current?.focus(); } }} />
      </div>}
      <ul id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} className="select-field__menu">
      {visibleIndices.map((index) => { const option = options[index]; return <li key={option.value} id={`${id}-option-${index}`} role="option"
        aria-selected={index === selected} aria-disabled={option.disabled || undefined}
        className={`select-field__option${index === active ? ' is-active' : ''}`}
        onPointerMove={() => { if (!option.disabled) setActive(index); }} onMouseDown={(event) => event.preventDefault()}
        onClick={() => choose(index)}>
        <span className="select-field__option-label">{option.prefix}{option.label}</span>{index === selected && <Check size={17} aria-hidden="true" />}
      </li>; })}
      {!visibleIndices.length && <li className="select-field__no-results">No matching options.</li>}
      </ul>
    </div>}
  </div>;
}
