import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUp, ArrowDown } from 'lucide-react';
import { PageContainer } from '../../shared/components';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { supportsMapCapability } from '../../shared/auth/backendPolicy';
import { useLearningMap, useStationPrerequisites } from './hooks';
import { MapAccessNotice, MapRequestError } from './MapAccess';
import { saveMapLine, saveMapStation, archiveMapStation, restoreMapStation, replaceLineStops, replacePrerequisites, replaceLearningOutcomes, reorderStationResources, getQuizDraft, saveQuizQuestion, deleteQuizQuestion, publishStationQuiz } from './adminApi';
import './learning-map.css';
import './map-personal.css';

function useMapWrite(mutationFn, onSuccess) {
  const client = useQueryClient();
  return useMutation({ mutationFn, onSuccess: async data => {
    onSuccess?.(data);
    await Promise.all(['career-map', 'map-personal', 'map-admin', 'map-station-quiz', 'map-station-prerequisites'].map(key => client.invalidateQueries({ queryKey: [key] })));
  } });
}

function SaveState({ mutation }) {
  return <>{mutation.isError && <MapRequestError error={mutation.error} />}{mutation.isSuccess && <p className="map-admin-saved" role="status">Changes saved.</p>}</>;
}
function SaveButton({ mutation, children = 'Save changes', disabled = false }) {
  return <button type="submit" className="learning-map__action-button learning-map__action-button--primary" disabled={disabled || mutation.isPending}>{mutation.isPending ? 'Saving…' : children}</button>;
}
function MetadataForm({ line, station, type, onSaved, defaultOrder = 0 }) {
  const item = type === 'line' ? line : station;
  const mutation = useMapWrite(fields => type === 'line' ? saveMapLine(item?.id, fields) : saveMapStation(item?.id, fields), onSaved);
  const numericFields = type === 'line' ? ['displayOrder', 'preferredLane'] : ['gridColumn', 'gridRow', 'estimatedTimeMinutes'];
  function submit(event) {
    event.preventDefault();
    if (mutation.isPending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    Object.keys(fields).forEach(key => { fields[key] = numericFields.includes(key) ? Number(fields[key]) : fields[key].trim(); });
    mutation.mutate(fields);
  }
  return <section className="map-admin-section"><h2>{item ? 'Edit' : 'Create'} {type}</h2><form className="map-form" onSubmit={submit}>
    <fieldset disabled={mutation.isPending}>
      <div className="map-form-grid"><label>Title<input name="title" required maxLength={200} defaultValue={item?.title ?? ''} /></label><label>Slug<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={item?.slug ?? ''} /><small>Lowercase words separated by hyphens.</small></label></div>
      {type === 'line' ? <>
        <label>Line color<input type="color" name="colorHex" defaultValue={item?.colorHex ?? '#28644f'} /></label>
        <div className="map-form-grid"><label>Display order<input type="number" required min={0} step={1} name="displayOrder" defaultValue={item?.displayOrder ?? defaultOrder} /></label><label>Preferred lane<input type="number" required step={1} name="preferredLane" defaultValue={item?.preferredLane ?? 0} /></label></div>
      </> : <>
        <label>Description<textarea name="description" required rows={4} defaultValue={item?.description ?? ''} /></label>
        <div className="map-form-grid"><label>Station kind<select name="kind" defaultValue={item?.kind ?? 'station'}>{['station', 'start', 'interchange', 'choice'].map(value => <option key={value}>{value}</option>)}</select></label><label>Difficulty<select name="difficulty" defaultValue={item?.difficulty ?? 'beginner'}>{['beginner', 'intermediate', 'advanced'].map(value => <option key={value}>{value}</option>)}</select></label></div>
        <div className="map-form-grid"><label>Grid column<input type="number" step={1} name="gridColumn" required defaultValue={item?.gridColumn ?? 0} /></label><label>Grid row<input type="number" step={1} name="gridRow" required defaultValue={item?.gridRow ?? 0} /></label></div>
        <label>Estimated time (minutes)<input type="number" step={1} min={0} name="estimatedTimeMinutes" required defaultValue={item?.estimatedTimeMinutes ?? 0} /></label>
      </>}
    </fieldset><SaveState mutation={mutation} /><SaveButton mutation={mutation}>{item ? 'Save changes' : `Create ${type}`}</SaveButton>
  </form></section>;
}

function OrderedItems({ items, onChange, titleOf, extra }) {
  function move(index, offset) {
    const next = [...items];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  return <ol className="map-ordered-list">{items.map((item, index) => <li key={item.stationId ?? item.resourceId}>
    <span>{index + 1}. {titleOf(item)}</span>{extra?.(item, index)}
    <button type="button" aria-label={`Move ${titleOf(item)} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} aria-hidden="true" /></button>
    <button type="button" aria-label={`Move ${titleOf(item)} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} aria-hidden="true" /></button>
  </li>)}</ol>;
}

function LineStops({ line, map }) {
  const [stops, setStops] = useState(line.stops);
  const [addId, setAddId] = useState('');
  const mutation = useMapWrite(() => replaceLineStops(line.id, stops));
  const titleOf = stop => map.stations.find(station => station.id === stop.stationId)?.title ?? stop.stationId;
  return <section className="map-admin-section"><h2>Ordered line stops</h2><form className="map-form" onSubmit={event => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}><fieldset disabled={mutation.isPending}>
    <OrderedItems items={stops} onChange={setStops} titleOf={titleOf} extra={(stop, index) => <>
      <label className="map-checkbox"><input type="checkbox" checked={stop.isMandatory} onChange={event => setStops(stops.map((entry, i) => i === index ? { ...entry, isMandatory: event.target.checked } : entry))} /> Mandatory</label>
      <button type="button" aria-label={`Remove ${titleOf(stop)}`} onClick={() => setStops(stops.filter((_, i) => i !== index))}>Remove</button>
    </>} />
    <label>Add a station<select value={addId} onChange={event => setAddId(event.target.value)}><option value="">Choose station</option>{map.stations.filter(station => !stops.some(stop => stop.stationId === station.id)).map(station => <option value={station.id} key={station.id}>{station.title}</option>)}</select></label>
    <button type="button" className="learning-map__action-button" disabled={!addId} onClick={() => { setStops([...stops, { stationId: addId, isMandatory: true }]); setAddId(''); }}>Add stop</button>
    </fieldset><SaveState mutation={mutation} /><SaveButton mutation={mutation}>Save stop order</SaveButton></form></section>;
}

function PrerequisiteForm({ station, map, initialIds }) {
  const [ids, setIds] = useState(initialIds);
  const mutation = useMapWrite(() => replacePrerequisites(station.id, ids));
  return <form className="map-form" onSubmit={event => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}><p>Select direct prerequisites. The server checks for dependency cycles.</p>
    <fieldset disabled={mutation.isPending} className="map-station-checks">{map.stations.filter(item => item.id !== station.id).map(item => <label className="map-checkbox" key={item.id}><input type="checkbox" checked={ids.includes(item.id)} onChange={event => setIds(event.target.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} />{item.title}</label>)}</fieldset>
    <SaveState mutation={mutation} /><SaveButton mutation={mutation}>Save prerequisites</SaveButton>
  </form>;
}

function PrerequisiteEditor({ station, map }) {
  const query = useStationPrerequisites(station.id);
  return <section className="map-admin-section"><h2>Prerequisites</h2>{query.isError ? <MapRequestError error={query.error} onRetry={query.refetch} /> : !query.data ? <p role="status">Loading prerequisites…</p> : <PrerequisiteForm station={station} map={map} initialIds={query.data.edges.filter(edge => edge.targetStationId === station.id).map(edge => edge.sourceStationId)} />}</section>;
}

function OutcomesEditor({ station }) {
  const [text, setText] = useState(station.learningOutcomes.map(item => item.outcomeText).join('\n'));
  const mutation = useMapWrite(() => replaceLearningOutcomes(station.id, text.split('\n').map(line => line.trim()).filter(Boolean)));
  return <section className="map-admin-section"><h2>Learning outcomes</h2><form className="map-form" onSubmit={event => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
    <label>Outcomes, one per line<textarea rows={6} value={text} onChange={event => setText(event.target.value)} disabled={mutation.isPending} /></label><SaveState mutation={mutation} /><SaveButton mutation={mutation}>Save outcomes</SaveButton>
  </form></section>;
}

function ResourceOrder({ station }) {
  const [resources, setResources] = useState([...station.resources].sort((a, b) => a.displayOrder - b.displayOrder));
  const mutation = useMapWrite(() => reorderStationResources(station.id, resources.map(item => item.resourceId)));
  return <section className="map-admin-section"><h2>Approved resource order</h2><form className="map-form" onSubmit={event => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}><fieldset disabled={mutation.isPending}>
    {resources.length ? <OrderedItems items={resources} onChange={setResources} titleOf={item => item.title} /> : <p>No approved resources to reorder.</p>}
    </fieldset><SaveState mutation={mutation} /><SaveButton mutation={mutation} disabled={!resources.length}>Save resource order</SaveButton></form></section>;
}

function ArchiveStation({ station, onArchived }) {
  const [confirm, setConfirm] = useState(false);
  const mutation = useMapWrite(() => archiveMapStation(station.id), onArchived);
  return <section className="map-admin-section"><h2>Archive station</h2><p>Archiving hides this station from public and learner views. You can restore it using its ID: <strong>{station.id}</strong>.</p>
    {confirm ? <div className="map-actions"><button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate()}>Confirm archive {station.title}</button><button type="button" disabled={mutation.isPending} onClick={() => setConfirm(false)}>Cancel</button></div> : <button className="learning-map__action-button" type="button" onClick={() => setConfirm(true)}>Archive {station.title}</button>}
    <SaveState mutation={mutation} /></section>;
}

function RestoreStation() {
  const [id, setId] = useState('');
  const mutation = useMapWrite(() => restoreMapStation(id.trim()));
  return <section className="map-admin-section"><h2>Restore an archived station</h2><form className="map-form" onSubmit={event => { event.preventDefault(); if (!mutation.isPending && id.trim()) mutation.mutate(); }}><label>Archived station ID<input value={id} onChange={event => setId(event.target.value)} required /></label><SaveState mutation={mutation} /><SaveButton mutation={mutation}>Restore station</SaveButton></form></section>;
}

function QuestionForm({ stationId, question, onSaved }) {
  const [text, setText] = useState(question?.questionText ?? '');
  const [options, setOptions] = useState(question?.options.map(option => option.optionText) ?? ['', '', '', '']);
  const [correct, setCorrect] = useState(question?.correctOptionIndex ?? question?.options.find(option => option.isCorrect)?.optionIndex ?? 1);
  const mutation = useMapWrite(() => saveQuizQuestion(stationId, question?.questionId, { questionText: text.trim(), options: options.map((optionText, index) => ({ optionIndex: index + 1, optionText: optionText.trim() })), correctOptionIndex: Number(correct) }), onSaved);
  return <form className="map-form" onSubmit={event => { event.preventDefault(); if (!mutation.isPending && text.trim() && options.every(option => option.trim())) mutation.mutate(); }}><fieldset disabled={mutation.isPending}>
    <label>Question text<textarea required value={text} onChange={event => setText(event.target.value)} rows={3} /></label>
    {options.map((option, index) => <label key={index}>Option {index + 1}<input required value={option} onChange={event => setOptions(options.map((value, i) => i === index ? event.target.value : value))} /></label>)}
    <label>Correct option<select value={correct} onChange={event => setCorrect(Number(event.target.value))}>{options.map((_, index) => <option key={index} value={index + 1}>Option {index + 1}</option>)}</select></label>
    </fieldset><SaveState mutation={mutation} /><SaveButton mutation={mutation} disabled={!text.trim() || options.some(option => !option.trim())}>{question ? 'Save question' : 'Add question'}</SaveButton></form>;
}

function QuizEditor({ station }) {
  const session = useAuthSession();
  const canEdit = hasPermission(session, 'QUIZ_QUESTION_EDIT');
  const canCreate = hasPermission(session, 'QUIZ_QUESTION_CREATE');
  const canPublish = hasPermission(session, 'QUIZ_PUBLISH');
  const query = useQuery({ queryKey: ['map-admin', session.userId, 'quiz', station.id], queryFn: ({ signal }) => getQuizDraft(station.id, signal), enabled: canEdit, retry: false });
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const deletion = useMapWrite(id => deleteQuizQuestion(id), () => setDeleting(null));
  const publication = useMapWrite(() => publishStationQuiz(station.id));
  if (!canEdit) return <section className="map-admin-section"><h2>Station quiz</h2>
    <MapAccessNotice action="view existing quiz questions" />
    {canCreate && <QuestionForm stationId={station.id} />}
    {canPublish && <><button type="button" className="learning-map__action-button" disabled={publication.isPending} onClick={() => publication.mutate()}>{publication.isPending ? 'Publishing…' : 'Publish quiz'}</button><SaveState mutation={publication} /></>}
  </section>;
  if (query.isError) return <MapRequestError error={query.error} onRetry={query.refetch} />;
  if (!query.data) return <p role="status">Loading quiz draft…</p>;
  return <section className="map-admin-section"><h2>Station quiz <span className="map-status">{query.data.status}</span></h2><p>{query.data.questions.length} / 5 questions. Each question needs four options and exactly one correct answer.</p>
    <ol className="map-ordered-list">{query.data.questions.map(question => <li key={question.questionId}><span>{question.questionText}</span><button type="button" onClick={() => setEditing(question.questionId)}>Edit</button>{query.data.status === 'draft' && <button type="button" onClick={() => setDeleting(question.questionId)}>Delete</button>}</li>)}</ol>
    {deleting && <div className="map-actions"><p>Delete this draft question?</p><button type="button" disabled={deletion.isPending} onClick={() => deletion.mutate(deleting)}>Confirm delete question</button><button type="button" onClick={() => setDeleting(null)}>Cancel</button></div>}
    <SaveState mutation={deletion} />
    {editing !== null && <QuestionForm key={editing} stationId={station.id} question={query.data.questions.find(question => question.questionId === editing)} onSaved={() => setEditing(null)} />}
    <div className="map-actions">{canCreate && query.data.questions.length < 5 && <button type="button" onClick={() => setEditing('new')}>Create question</button>}{editing !== null && <button type="button" onClick={() => setEditing(null)}>Close question editor</button>}
      {canPublish && <button type="button" disabled={publication.isPending || query.data.questions.length !== 5} onClick={() => publication.mutate()}>{publication.isPending ? 'Publishing…' : 'Publish quiz'}</button>}</div><SaveState mutation={publication} />
  </section>;
}

export default function MapManagement() {
  const session = useAuthSession();
  const query = useLearningMap();
  const [tab, setTab] = useState('stations');
  const [stationId, setStationId] = useState('');
  const [lineId, setLineId] = useState('');
  const [notice, setNotice] = useState('');
  const canManage = hasPermission(session, 'LEARNING_MAP_MANAGE');
  const canPrerequisites = hasPermission(session, 'PREREQUISITE_MANAGE');
  const canOutcomes = hasPermission(session, 'LEARNING_OUTCOME_MANAGE');
  const canQuiz = ['QUIZ_QUESTION_EDIT', 'QUIZ_QUESTION_CREATE', 'QUIZ_PUBLISH'].some(permission => hasPermission(session, permission));
  const allowed = canManage || canPrerequisites || canOutcomes || canQuiz;
  const station = query.data?.stations.find(item => item.id === stationId);
  const line = query.data?.lines.find(item => item.id === lineId);
  return <PageContainer className="map-workspace"><Link className="map-back" to="/learning-map"><ArrowLeft size={16} aria-hidden="true" /> Learning map</Link>
    <header className="map-page-heading"><p className="learning-map__eyebrow">Map administration</p><h1>Manage the learning map</h1><p>Keep paths, station content, and quizzes up to date.</p></header>
    {!allowed ? <MapAccessNotice action="manage the learning map" /> : !supportsMapCapability('management', session) ? <p className="map-feedback">Map editing will be available soon. You can continue exploring the learning map.</p> : query.isError ? <MapRequestError error={query.error} onRetry={query.refetch} /> : !query.data ? <p role="status">Loading map…</p> : <>
      {notice && <p className="map-feedback" role="status">{notice}</p>}
      <nav className="map-admin-tabs" aria-label="Map management sections">{['stations', ...(canManage ? ['lines', 'restore'] : []), ...(canQuiz ? ['quizzes'] : [])].map(value => <button type="button" aria-pressed={tab === value} onClick={() => setTab(value)} key={value}>{value[0].toUpperCase() + value.slice(1)}</button>)}</nav>
      {(tab === 'stations' || tab === 'quizzes') && <div className="map-filter"><label htmlFor="managed-station">Station</label><select id="managed-station" value={stationId} onChange={event => setStationId(event.target.value)}><option value="">{tab === 'stations' && canManage ? 'Create a new station' : 'Select a station'}</option>{query.data.stations.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div>}
      {tab === 'stations' && <div key={station?.id ?? 'new'}>{canManage && <MetadataForm station={station} type="station" onSaved={data => { if (!station && data?.station?.stationId) { setStationId(data.station.stationId); setNotice('Station created. Add it to a line to include it in a guided path.'); } }} />}{station && <>
        {canPrerequisites && <PrerequisiteEditor station={station} map={query.data} />}{canOutcomes && <OutcomesEditor station={station} />}{canManage && <><ResourceOrder station={station} /><ArchiveStation station={station} onArchived={() => { setStationId(''); setNotice(`Station archived. Use ID ${station.id} to restore it.`); }} /></>}
      </>}</div>}
      {tab === 'lines' && canManage && <><div className="map-filter"><label htmlFor="managed-line">Line</label><select id="managed-line" value={lineId} onChange={event => setLineId(event.target.value)}><option value="">Create a new line</option>{query.data.lines.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div><div key={line?.id ?? 'new'}><MetadataForm line={line} type="line" defaultOrder={Math.max(0, ...query.data.lines.map(item => item.displayOrder)) + 1} onSaved={data => { if (!line && data?.line?.lineId) setLineId(data.line.lineId); }} />{line && <LineStops line={line} map={query.data} />}</div></>}
      {tab === 'restore' && canManage && <RestoreStation />}
      {tab === 'quizzes' && station && <QuizEditor key={station.id} station={station} />}
    </>}
  </PageContainer>;
}
