import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Check, ChevronRight, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Button, EmptyState, ErrorState, LoadingState } from '../../shared/components';
import { useLearningMap } from '../learning-map/hooks';
import { replaceStationOutcomes } from './advisorApi';
import './learning-outcomes.css';

const maxOutcomeLength = 500;

function getSortedOutcomes(station) {
  return [...(station?.learningOutcomes ?? [])]
    .sort((a, b) => a.outcomeNumber - b.outcomeNumber)
    .map(item => item.outcomeText);
}

function outcomeCountLabel(count) {
  return `${count} ${count === 1 ? 'outcome' : 'outcomes'}`;
}

function OutcomeDialog({ station, target, outcomes, close, refresh }) {
  const { mode, index, value = '' } = target;
  const deleting = mode === 'delete';
  const editing = mode === 'edit';
  const dialog = useRef(null);
  const [text, setText] = useState(value);
  const [discard, setDiscard] = useState(false);

  const trimmed = text.trim();
  const changed = !deleting && text !== value;
  const otherOutcomes = editing ? outcomes.filter((_, i) => i !== index) : outcomes;
  const duplicate = !deleting && Boolean(trimmed) && otherOutcomes.some(item => item.trim() === trimmed);
  const tooLong = trimmed.length > maxOutcomeLength;
  const valid = Boolean(trimmed) && !tooLong && !duplicate;

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    if (!deleting) node.querySelector('textarea')?.focus();
    return () => node.close();
  }, [deleting]);

  const mutation = useMutation({
    mutationFn: () => {
      let next;
      if (deleting) next = outcomes.filter((_, i) => i !== index);
      else if (editing) next = outcomes.map((item, i) => (i === index ? trimmed : item));
      else next = [...outcomes, trimmed];
      return replaceStationOutcomes(station.id, next);
    },
    onSuccess: async () => {
      await refresh();
      close(deleting ? 'Outcome deleted.' : editing ? 'Outcome updated.' : 'Outcome added.');
    },
    onError: error => {
      if ([404, 409].includes(error.status)) return refresh();
    },
  });

  function cancel() {
    if (mutation.isPending) return;
    if (discard) setDiscard(false);
    else if (changed) setDiscard(true);
    else close();
  }

  return <dialog className="ao-dialog" ref={dialog} aria-labelledby="ao-title"
    onCancel={event => { event.preventDefault(); cancel(); }}
    onClick={event => { if (event.target === dialog.current) cancel(); }}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!discard && !mutation.isPending && (deleting || valid)) mutation.mutate();
    }}>
      <header>
        <div>
          <small>{station.title}</small>
          <h2 id="ao-title">{deleting ? 'Delete outcome?' : editing ? `Edit outcome ${index + 1}` : 'Add outcome'}</h2>
        </div>
        <button type="button" aria-label="Close outcome editor" disabled={mutation.isPending} onClick={cancel}><X size={20} /></button>
      </header>
      {deleting ? <p>“{value}” will be removed from this station’s learning outcomes.</p> :
        <fieldset disabled={mutation.isPending || discard}>
          <label>Learning outcome
            <textarea required rows={4} maxLength={maxOutcomeLength} placeholder="Describe what learners should be able to do…"
              value={text} onChange={event => setText(event.target.value)} />
          </label>
          <div className="ao-feedback" role="status">
            <span>{duplicate ? 'This outcome already exists for this station.' :
              !trimmed ? 'Enter a learning outcome.' :
                tooLong ? `Keep it within ${maxOutcomeLength} characters.` :
                  editing ? `Updating outcome ${index + 1}` : `Will be added as outcome ${outcomes.length + 1}`}</span>
            <small>{text.length}/{maxOutcomeLength}</small>
          </div>
        </fieldset>}
      {mutation.isError && <ErrorState title={deleting ? 'Delete failed' : 'Outcome was not saved'} message={mutation.error.message} error={mutation.error} />}
      {discard ? <footer key="discard">
        <strong>Discard your changes?</strong>
        <Button variant="secondary" onClick={cancel}>Keep editing</Button>
        <Button variant="danger" onClick={() => close()}>Discard</Button>
      </footer> :
        <footer key="save">
          <Button variant="secondary" disabled={mutation.isPending} onClick={cancel}>Cancel</Button>
          <Button type="submit" variant={deleting ? 'danger' : 'primary'} loading={mutation.isPending}
            disabled={!deleting && !valid}>{deleting ? 'Delete outcome' : 'Save outcome'}</Button>
        </footer>}
    </form>
  </dialog>;
}

function StationOutcomes({ station }) {
  const client = useQueryClient();
  const [target, setTarget] = useState(null);
  const [notice, setNotice] = useState('');
  const outcomes = useMemo(() => getSortedOutcomes(station), [station]);
  const refresh = () => client.invalidateQueries({ queryKey: ['career-map'] });

  const moveMutation = useMutation({
    mutationFn: ({ index, offset }) => {
      const next = [...outcomes];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return replaceStationOutcomes(station.id, next);
    },
    onSuccess: async () => {
      await refresh();
      setNotice('Order updated.');
    },
    onError: error => {
      if ([404, 409].includes(error.status)) return refresh();
    },
  });

  const busy = moveMutation.isPending;

  return <section className="ao-content" aria-label="Station learning outcomes">
    <header>
      <div><small>Station outcomes</small><h2>{station.title}</h2></div>
      <span>{outcomeCountLabel(outcomes.length)}</span>
    </header>
    <div className="ao-controls">
      <span role="status" data-muted={station.archived || undefined}>
        {station.archived ? 'Archived station' : notice}
      </span>
      {!station.archived && <Button leadingIcon={Plus} disabled={busy} onClick={() => { moveMutation.reset(); setTarget({ mode: 'add' }); }}>Add outcome</Button>}
    </div>
    {moveMutation.isError && <ErrorState title="Order was not updated" message={moveMutation.error.message} error={moveMutation.error} />}
    {!outcomes.length ? <EmptyState title="No outcomes yet" explanation="Add the first learning outcome for this station." /> :
      <ol className="ao-list">
        {outcomes.map((text, index) => <li key={`${index + 1}-${text}`}>
          <strong>{String(index + 1).padStart(2, '0')}</strong>
          <p>{text}</p>
          {!station.archived && <div className="ao-item-actions">
            <button type="button" aria-label={`Move outcome ${index + 1} up`} title="Move up"
              disabled={index === 0 || busy} onClick={() => moveMutation.mutate({ index, offset: -1 })}><ArrowUp size={16} /></button>
            <button type="button" aria-label={`Move outcome ${index + 1} down`} title="Move down"
              disabled={index === outcomes.length - 1 || busy} onClick={() => moveMutation.mutate({ index, offset: 1 })}><ArrowDown size={16} /></button>
            <button type="button" aria-label={`Edit outcome ${index + 1}`} disabled={busy}
              onClick={() => { moveMutation.reset(); setTarget({ mode: 'edit', index, value: text }); }}><Pencil size={16} /> Edit</button>
            <button type="button" aria-label={`Delete outcome ${index + 1}`}
              title={outcomes.length === 1 ? 'At least one outcome is required' : 'Delete outcome'}
              disabled={outcomes.length <= 1 || busy}
              onClick={() => { moveMutation.reset(); setTarget({ mode: 'delete', index, value: text }); }}><Trash2 size={17} /></button>
          </div>}
        </li>)}
      </ol>}
    {target && <OutcomeDialog station={station} target={target} outcomes={outcomes} refresh={refresh}
      close={message => { setNotice(message ?? ''); setTarget(null); }} />}
  </section>;
}

export function AdvisorLearningOutcomes() {
  const map = useLearningMap();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const stations = map.data?.stations ?? [];
  const visible = stations.filter(station => station.title.toLowerCase().includes(search.trim().toLowerCase()));
  const current = visible.find(station => station.id === selected) ?? visible[0];
  const paths = new Map(map.data?.lines.map(line => [line.id, line.title]));

  return <section className="advisor-page ao-page">
    <header className="advisor-page-heading">
      <p className="learning-map__eyebrow">Advisor portal</p>
      <h1>Learning outcomes</h1>
      <p>Choose a station to review, edit, and order its learning outcomes.</p>
    </header>
    {map.isPending ? <LoadingState message="Loading stations…" /> :
      map.isError ? <ErrorState title="Stations unavailable" message={map.error.message} error={map.error} onRetry={() => map.refetch()} /> :
      <div className="ao-layout">
        <aside aria-label="Station directory">
          <h2>Stations <span>{visible.length}</span></h2>
          <label className="ao-search"><Search size={18} />
            <input type="search" aria-label="Search stations" placeholder="Search stations…" value={search}
              onChange={event => setSearch(event.target.value)} />
          </label>
          <div className="ao-stations">
            {visible.map(station => {
              const pathLabel = station.lineIds.map(id => paths.get(id)).filter(Boolean).join(' · ');
              const count = station.learningOutcomes?.length ?? 0;
              const subtitle = [station.archived ? 'Archived' : null, pathLabel, outcomeCountLabel(count)].filter(Boolean).join(' · ');
              return <button key={station.id} type="button" aria-pressed={current?.id === station.id} onClick={() => setSelected(station.id)}>
                <MapPin size={17} />
                <span>{station.title}<small>{subtitle}</small></span>
                {current?.id === station.id ? <Check size={17} /> : <ChevronRight size={16} />}
              </button>;
            })}
          </div>
        </aside>
        {current ? <StationOutcomes key={current.id} station={current} /> : <div className="ao-empty">
          <h2>{stations.length ? 'No matching stations' : 'No stations available'}</h2>
          {search && <Button variant="secondary" onClick={() => setSearch('')}>Clear search</Button>}
        </div>}
      </div>}
  </section>;
}
