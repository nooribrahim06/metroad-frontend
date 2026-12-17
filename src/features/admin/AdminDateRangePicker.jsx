import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import './admin-date-range-picker.css';

const dateOnly = (date) => date.toISOString().slice(0, 10);
const todayUtc = () => dateOnly(new Date());
function formatDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00.000Z`));
}

export function AdminDateRangePicker({ from, to, onChange, minDate = '2000-01-01', maxDate = todayUtc(), presets = false, label = 'Date range' }) {
  const [open, setOpen] = useState(false);
  const [field, setField] = useState('from');
  const [month, setMonth] = useState(() => {
    const initial = from || to || todayUtc();
    const date = new Date(`${initial}T00:00:00.000Z`);
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  });
  const rootRef = useRef(null);
  const first = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1));
  const monthTitle = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
  const firstCell = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1 - first.getUTCDay()));
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(firstCell);
    date.setUTCDate(firstCell.getUTCDate() + index);
    return date;
  });
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 7 + index))));

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('pointerdown', onPointerDown); document.removeEventListener('keydown', onKeyDown); };
  }, [open]);

  function openFor(nextField) {
    setField(nextField);
    const value = nextField === 'from' ? from || maxDate : to || from || maxDate;
    if (value) {
      const date = new Date(`${value}T00:00:00.000Z`);
      setMonth(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)));
    }
    setOpen(true);
  }

  function chooseDate(date) {
    const value = dateOnly(date);
    if (field === 'from') { onChange(value, ''); setField('to'); return; }
    if (!from || value < from) { onChange(value, ''); setField('to'); return; }
    onChange(from, value);
    setOpen(false);
  }

  function choosePreset(daysBack) {
    const end = new Date(`${maxDate}T00:00:00.000Z`);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - daysBack + 1);
    onChange(dateOnly(start), dateOnly(end));
    setOpen(false);
  }

  const today = todayUtc();
  const monthValue = `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const minimumMonth = `${minDate.slice(0, 7)}-01`;
  const maximumMonth = `${maxDate.slice(0, 7)}-01`;
  const previousDisabled = monthValue <= minimumMonth;
  const nextDisabled = monthValue >= maximumMonth;

  return <div className="admin-date-range-picker" ref={rootRef}>
    <div className="admin-date-range-picker__fields" role="group" aria-label={label}>
      <button type="button" className={`admin-date-range-button${open && field === 'from' ? ' is-active' : ''}`} onClick={() => openFor('from')} aria-label="Choose start date" aria-expanded={open && field === 'from'}><span>From</span><strong>{from ? formatDate(from) : 'Start date'}</strong><CalendarDays size={17} aria-hidden="true" /></button>
      <span className="admin-date-range-picker__separator" aria-hidden="true">→</span>
      <button type="button" className={`admin-date-range-button${open && field === 'to' ? ' is-active' : ''}`} onClick={() => openFor('to')} aria-label="Choose end date" aria-expanded={open && field === 'to'}><span>To</span><strong>{to ? formatDate(to) : 'End date'}</strong><CalendarDays size={17} aria-hidden="true" /></button>
    </div>
    {!from && !to ? presets && <span className="admin-date-range-default">Default: rolling 30 days</span> : <button type="button" className="admin-date-range-clear" aria-label="Clear selected date range" title="Clear date range" onClick={() => { onChange('', ''); setField('from'); setOpen(false); }}>Clear range <X size={14} /></button>}
    {open && <div className="admin-date-calendar" role="dialog" aria-label={`Choose ${field === 'from' ? 'start' : 'end'} date`}>
      <div className="admin-date-calendar__topline"><strong>{field === 'from' ? 'Start date' : 'End date'}</strong><span>{from && to ? `${formatDate(from)} – ${formatDate(to)}` : 'Choose a date for this filter'}</span></div>
      {presets && <div className="admin-date-calendar__presets" aria-label="Quick date ranges">{[7, 30, 90].map((daysBack) => <button type="button" key={daysBack} onClick={() => choosePreset(daysBack)}>Last {daysBack} days</button>)}</div>}
      <div className="admin-date-calendar__month"><button type="button" onClick={() => setMonth((value) => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() - 1, 1)))} disabled={previousDisabled} aria-label="Previous month"><ChevronLeft size={18} /></button><strong>{monthTitle}</strong><button type="button" onClick={() => setMonth((value) => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 1)))} disabled={nextDisabled} aria-label="Next month"><ChevronRight size={18} /></button></div>
      <div className="admin-date-calendar__grid admin-date-calendar__weekdays" aria-hidden="true">{weekdays.map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
      <div className="admin-date-calendar__grid" role="grid" aria-label={monthTitle}>{days.map((date) => {
        const value = dateOnly(date);
        const inMonth = date.getUTCMonth() === first.getUTCMonth();
        const inRange = Boolean(from && to && value > from && value < to);
        const selected = value === from || value === to;
        const disabled = value < minDate || value > maxDate || (field === 'to' && from && (value < from || (Date.parse(`${value}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / 86400000 > 365));
        return <button type="button" role="gridcell" key={value} className={`admin-date-calendar__day${inMonth ? '' : ' is-outside'}${inRange ? ' is-in-range' : ''}${selected ? ' is-selected' : ''}${value === today ? ' is-today' : ''}`} disabled={disabled} onClick={() => chooseDate(date)} aria-label={new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)} aria-pressed={selected}>{date.getUTCDate()}</button>;
      })}</div>
      <div className="admin-date-calendar__footer"><span>UTC · up to 366 days</span><button type="button" disabled={today < minDate || today > maxDate} onClick={() => chooseDate(new Date(`${today}T00:00:00.000Z`))}>Today</button></div>
    </div>}
  </div>;
}
