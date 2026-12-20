import { useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { Button, Card, ErrorState, Select } from '../../shared/components';
import { useLearningMap } from '../learning-map/hooks';
import { replaceStationOutcomes } from './advisorApi';

export { AdvisorResourceCatalog } from './ResourceCatalog';

function PageHeading({ eyebrow = 'Advisor workspace', title, description }) {
  return <header className="advisor-page-heading"><p className="learning-map__eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></header>;
}

export { AdvisorQuizManagement } from './QuizManagement';

export function AdvisorLearningOutcomes() {
  const map = useLearningMap(); const client = useQueryClient(); const [stationId, setStationId] = useState(''); const station = map.data?.stations.find(item => item.id === stationId); const [outcomes, setOutcomes] = useState(null); const outcomeRefs = useRef({});
  const stationOptions = [{ value: '', label: 'Select a station' }, ...(map.data?.stations ?? []).map(item => ({ value: item.id, label: item.title }))];
  const stationSelectDisabled = map.isPending || map.isError || !map.data?.stations?.length;
  const stationHelperText = map.isPending ? 'Loading stations…' : !map.isError && !map.data?.stations?.length ? 'No stations available.' : undefined;
  const current = useMemo(() => station?.learningOutcomes?.map(item => item.outcomeText) ?? [], [station]);
  const dirty = outcomes !== null;
  const mutation = useMutation({ mutationFn: () => replaceStationOutcomes(stationId, outcomes.map(value => value.trim())), onSuccess: async () => { setOutcomes(null); await client.invalidateQueries({ queryKey: ['career-map'] }); } });
  function choose(id) { setStationId(id); setOutcomes(null); }
  function update(index, value) { setOutcomes(previous => [...(previous ?? current)].map((item, i) => i === index ? value : item)); }
  function move(index, offset) { const next = [...(outcomes ?? current)]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; setOutcomes(next); }
  const values = outcomes ?? current; const valid = values.length > 0 && values.every(value => value.trim() && value.trim().length <= 500) && new Set(values.map(value => value.trim())).size === values.length;
  return <section className="advisor-page"><PageHeading title="Learning outcomes" description="Set the ordered learning goals learners should achieve at each station." />
    <Card className="advisor-toolbar advisor-station-picker"><Select label="Choose a station" value={stationId} searchable disabled={stationSelectDisabled} helperText={stationHelperText} options={stationOptions} onChange={choose} /></Card>
    {map.isError && <ErrorState title="Stations unavailable" message={map.error.message} error={map.error} onRetry={map.refetch} />}{station && <Card className="advisor-content-card"><div className="advisor-content-heading"><div><h2>{station.title}</h2><p>At least one outcome is required. Each can contain up to 500 characters.</p></div></div><ol className="advisor-outcomes-list">{values.map((value, index) => <li key={index}><label><span>Outcome {index + 1}</span><textarea ref={node => { if (node) outcomeRefs.current[index] = node; else delete outcomeRefs.current[index]; }} value={value} maxLength={500} onChange={event => update(index, event.target.value)} rows={2} /></label><div className="advisor-actions"><Button variant="secondary" leadingIcon={ArrowUp} aria-label={`Move outcome ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)} /><Button variant="secondary" leadingIcon={ArrowDown} aria-label={`Move outcome ${index + 1} down`} disabled={index === values.length - 1} onClick={() => move(index, 1)} /><Button variant="secondary" leadingIcon={X} aria-label={`Remove outcome ${index + 1}`} disabled={values.length === 1} onClick={() => setOutcomes(values.filter((_, i) => i !== index))} /></div><small>{value.length}/500</small></li>)}</ol><div className="advisor-actions"><Button variant="secondary" onClick={() => { const next = [...values, '']; const newIndex = next.length - 1; setOutcomes(next); requestAnimationFrame(() => outcomeRefs.current[newIndex]?.focus()); }}>Add outcome</Button><Button loading={mutation.isPending} disabled={!dirty || !valid} onClick={() => mutation.mutate()}>Save outcomes</Button></div>{mutation.isError && <ErrorState title="Outcomes were not saved" message={mutation.error.message} error={mutation.error} />}{mutation.isSuccess && <p role="status" className="advisor-saved">Outcomes saved.</p>}</Card>}
  </section>;
}
