import { useState, useSyncExternalStore } from 'react';
import { BriefcaseBusiness, CodeXml, Database, Layers, LayoutGrid, Monitor, BookOpen, List, RotateCcw } from 'lucide-react';
import './records.css';

const icons = { language: CodeXml, database: Database, framework: Layers, platform: Monitor, roleId: BriefcaseBusiness, resourceId: BookOpen };

export function RecordMark({ kind, item }) {
  const type = kind === 'techId' ? item.category : kind;
  const Icon = icons[type] || CodeXml;
  return <span aria-hidden="true" className={`record-mark mark-${type}`}>
    {kind === 'companyId' ? item.name?.slice(0, 2).toUpperCase() : <Icon size={18} />}
  </span>;
}

const smallScreen = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 760px)');
function subscribeToWidth(callback) {
  smallScreen?.addEventListener?.('change', callback);
  return () => smallScreen?.removeEventListener?.('change', callback);
}
const isSmall = () => Boolean(smallScreen?.matches);

export function RecordPanel({ title, count, busy, filtered, onReset, children }) {
  const narrow = useSyncExternalStore(subscribeToWidth, isSmall, () => false);
  const [preferredView, setCards] = useState(null);
  const cards = preferredView ?? narrow;
  return <section className={`admin-panel records ${cards ? 'is-grid' : ''}`} aria-label={title}>
    <div className="record-head">
      <h2>{title} <span aria-live="polite">{busy ? '…' : count ?? '—'}</span></h2>
      {filtered && <button className="admin-text-button" type="button" onClick={onReset}><RotateCcw size={14} /> Reset</button>}
      <div className="record-switch" role="group" aria-label="Display">
        <button type="button" aria-pressed={!cards} aria-label="Table view" title="Table view" onClick={() => setCards(false)}><List size={18} /></button>
        <button type="button" aria-pressed={cards} aria-label="Card view" title="Card view" onClick={() => setCards(true)}><LayoutGrid size={17} /></button>
      </div>
    </div>
    {children}
  </section>;
}

export function RunSummary({ runs }) {
  if (!runs.length) return null;
  const metrics = [['jobsInserted', 'Added'], ['jobsUpdated', 'Updated'], ['jobsClosed', 'Closed']];
  const totals = metrics.map(([key]) => runs.reduce((sum, run) => sum + (run[key] ?? 0), 0));
  const max = Math.max(1, ...totals);
  return <div className="run-summary">
    <strong>{runs.length} loaded {runs.length === 1 ? 'run' : 'runs'}</strong>
    {metrics.map(([key, label], i) => <div key={key}>{label} <b>{totals[i].toLocaleString()}</b>
      <span><i style={{ width: `${100 * totals[i] / max}%` }} /></span>
    </div>)}
  </div>;
}
