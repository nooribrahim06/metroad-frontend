import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Check, CircleCheck, Clock3, ExternalLink, Eye, Layers, Pencil, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { Curve } from 'recharts';
import { Button, EmptyState, ErrorState, LoadingState, Select } from '../../shared/components';
import { hasPermission } from '../../shared/auth/session';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { useLearningMap } from '../learning-map/hooks';
import { submitStationResource } from '../learning-map/api';
import { correctModerationResource, decideModerationResource, deleteModerationResource, getModerationResource, getResourceCatalog } from './advisorApi';
import './resource-catalog.css';

const types = ['article', 'course', 'documentation', 'book', 'video', 'exercise', 'tool', 'other'];
const defaults = { search: '', line: '', station: '', status: 'all', type: '', submitter: '', reviewer: '' };
const summaries = [
  ['all', 'Total resources', Layers],
  ['pending', 'Pending review', Clock3],
  ['approved', 'Approved', CircleCheck],
];
const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const dateLabel = value => value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : '—';
const option = value => ({ value, label: value[0].toUpperCase() + value.slice(1) });

// The API paginates before returning records. Aggregate all pages before computing totals or applying local filters.
async function loadCatalog(signal) {
  const fetchPage = page => getResourceCatalog({ status: 'all', page, limit: 50, signal });
  const first = await fetchPage(1);
  const rows = [...first.resources];
  for (let page = 2; page <= first.pagination.totalPages; page += 3) {
    const count = Math.min(3, first.pagination.totalPages - page + 1);
    const pages = await Promise.all(Array.from({ length: count }, (_, i) => fetchPage(page + i)));
    for (const result of pages) rows.push(...result.resources);
  }
  const catalog = new Map(rows.map(row => [row.resourceId, row]));
  if (catalog.size !== first.pagination.total) throw new Error('The catalog changed while loading. Refresh to get the latest resources.');
  return [...catalog.values()];
}

function SubmissionChart({ rows }) {
  const [inspected, setInspected] = useState(null);
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth()+1, 1));
    const count = rows.filter(row => {
      const stamp = Date.parse(row.submittedAt);
      return stamp >= start && stamp < end;
    }).length;
    return { count, label: start.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), year: start.getUTCFullYear() };
  });
  const peak = Math.max(1, ...months.map(month => month.count));
  const points = months.map(({ count }, i) => ({ x: (i + .5)*100/6, y: 78 - 62*count/peak }));
  const current = months[inspected ?? 5];
  return <section className="rc-chart" aria-label="Resource submissions by month">
    <h2>Resource submissions</h2>
    <div><strong>{current.count}</strong> {inspected === null ? 'this month' : current.label+' '+current.year}</div>
    <div className="rc-plot" onPointerLeave={() => setInspected(null)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="resource-glow" x2="0" y2="1"><stop stopColor="#ffbe81" stopOpacity=".38"/><stop offset="1" stopColor="#ff9182" stopOpacity=".01"/></linearGradient></defs>
        {[18,48,78].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} vectorEffect="non-scaling-stroke" stroke="#ffffff29" strokeDasharray="3 6"/>)}
        <Curve type="monotoneX" points={points} baseLine={94} fill="url(#resource-glow)" stroke="none"/>
        <Curve type="monotoneX" points={points} fill="none" stroke="#ffcc89" vectorEffect="non-scaling-stroke" strokeWidth={3}/>
      </svg>
      {months.map(({ label, year, count }, i) => <button key={label} aria-label={label+' '+year+', '+count+' submissions'}
        onFocus={() => setInspected(i)} onBlur={() => setInspected(null)} onPointerEnter={() => setInspected(i)} onClick={() => setInspected(i)}
        data-current={(inspected ?? 5) === i}><i style={{ top:'calc((100% - 1.4rem) * '+points[i].y/100+')' }}/>{label}</button>)}
    </div>
  </section>;
}

function ResourceDialog({ action, resourceId, stations, onClose }) {
  const dialog = useRef(null);
  const client = useQueryClient();
  const [mode, setMode] = useState(action);
  const creating = action === 'add';
  const detail = useQuery({
    queryKey: ['advisor','resource',resourceId],
    queryFn: ({ signal }) => getModerationResource(resourceId, { signal }),
    enabled: !creating, retry: false,
  });
  const item = detail.data;
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ['advisor','resources'] }),
    client.invalidateQueries({ queryKey: ['career-map'] }),
    client.invalidateQueries({ queryKey: ['map-personal'] }),
  ]);
  const mutation = useMutation({
    mutationFn: fields => {
      switch (mode) {
        case 'add': return submitStationResource(fields.station, fields);
        case 'edit': return correctModerationResource(resourceId, fields);
        case 'delete': return deleteModerationResource(resourceId);
        case 'reject': return decideModerationResource(resourceId, 'rejected', fields.reason);
        case 'view': return decideModerationResource(resourceId, 'approved');
        default: throw new Error('Unknown resource action.');
      }
    },
    onSuccess: async () => {
      await refresh();
      if (resourceId) client.invalidateQueries({ queryKey: ['advisor','resource',resourceId], refetchType:'none' });
      onClose();
    },
    onError: error => {
      if (error.status === 409 || error.status === 404) {
        client.invalidateQueries({ queryKey: ['advisor','resources'] });
        if (resourceId) detail.refetch();
      }
    },
  });
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const busy = mutation.isPending;
  const heading = { view:'Resource details', edit:'Edit resource', add:'Add resource', delete:'Delete resource?', reject:'Reject resource' };
  function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (fields.title) {
      fields.title = fields.title.trim();
      fields.description = fields.description.trim() || null;
    }
    mutation.mutate(fields);
  }
  return <dialog ref={dialog} className="rc-drawer" aria-labelledby="resource-heading"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => { if (event.target === dialog.current && !busy) onClose(); }}>
    <div>
      <header><h2 id="resource-heading">{heading[mode]}</h2><button disabled={busy} aria-label="Close resource details" onClick={onClose}><X size={19}/></button></header>
      {!creating && detail.isPending && <LoadingState message="Loading resource details…" />}
      {detail.isError && !creating && <ErrorState title="Resource unavailable" message={detail.error.message} onRetry={() => detail.refetch()} />}
      {(creating || (item && !detail.isError)) && <fieldset disabled={busy}>
        {item && <><h3>{item.title}</h3><p>{item.station.title}{item.station.archived && ' · Archived'} · {item.status}</p></>}
        {mode === 'view' && <>
          <a href={/^https?:\/\//i.test(item.url) ? item.url : undefined} target="_blank" rel="noreferrer">{item.url} <ExternalLink size={15}/></a>
          <p>{item.description}</p>
          <p>Submitted by {item.submittedBy?.displayName || 'Learner'} · {dateLabel(item.submittedAt)}</p>
          {item.reviewedAt && <p>Reviewed by {item.reviewedBy?.displayName || 'Advisor'} · {dateLabel(item.reviewedAt)}</p>}
          {item.provenance && <p>{[item.provenance.sourceRoadmap,item.provenance.sourceTopicSlug,item.provenance.selectionMethod].filter(Boolean).join(' · ')}</p>}
          {item.rejectionReason && <p>{item.rejectionReason}</p>}
          <div className="advisor-actions">
            {item.status === 'pending' && <><Button leadingIcon={Check} onClick={() => mutation.mutate({})}>Approve</Button><Button variant="secondary" onClick={() => setMode('reject')}>Reject</Button></>}
            {item.status !== 'rejected' && <Button variant="secondary" onClick={() => setMode('edit')}>Edit</Button>}
            <Button variant="secondary" onClick={() => setMode('delete')}>Delete</Button>
          </div>
        </>}
        {mode === 'edit' && item.status === 'rejected' ? <p>Rejected resources cannot be edited.</p> :
          mode !== 'view' && <form className="advisor-form" onSubmit={submit}>
            {mode === 'delete' ? <p>This permanently removes “{item.title}” from the catalog.</p> :
              mode === 'reject' ? <label>Reason for rejection<textarea name="reason" required minLength={10} maxLength={500} rows={4}/></label> : <>
                {creating && <label>Station<select name="station" required defaultValue=""><option value="">Choose a station</option>{stations.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label>}
                <label>Title<input name="title" required minLength={3} maxLength={200} defaultValue={item?.title}/></label>
                <label>URL<input name="url" type="url" required pattern="https://.*" placeholder="https://…" maxLength={2048} defaultValue={item?.url}/></label>
                <label>Resource type<select name="resourceType" defaultValue={item?.resourceType || 'documentation'}>{types.map(type => <option key={type}>{type}</option>)}</select></label>
                <label>Description<textarea name="description" maxLength={1000} defaultValue={item?.description ?? ''} rows={5}/></label>
              </>}
            <div className="advisor-actions"><Button type="submit" loading={busy} variant={['delete','reject'].includes(mode) ? 'danger' : 'primary'}>
              {{ delete:'Confirm delete', reject:'Confirm rejection', edit:'Save changes', add:'Submit for review' }[mode]}</Button>
              <Button variant="secondary" onClick={onClose}>Cancel</Button></div>
          </form>}
        {mutation.isError && <ErrorState title="Could not update resources" message={mutation.error.message} error={mutation.error}/>}
      </fieldset>}
    </div>
  </dialog>;
}

function ResourceName({ item, open }) {
  const url = URL.canParse?.(item.url) ? new URL(item.url) : null;
  const domain = url?.hostname.replace(/^www\./,'') || item.resourceType;
  const [failed, setFailed] = useState(false);
  return <button className="rc-name" onClick={open} title={item.title}>
    <span aria-hidden="true">{!failed && url?.protocol === 'https:' ?
      <img src={url.origin+'/favicon.ico'} referrerPolicy="no-referrer" alt="" loading="lazy" onError={() => setFailed(true)}/> :
      domain?.slice(0,1).toUpperCase()}</span>
    <span><strong>{item.title}</strong><small>{domain}</small></span>
  </button>;
}

export function AdvisorResourceCatalog() {
  const session = useAuthSession();
  const map = useLearningMap();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState(defaults);
  const [advanced, setAdvanced] = useState(false);
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const query = useQuery({
    queryKey:['advisor','resources','catalog',session?.userId],
    queryFn: ({ signal }) => loadCatalog(signal),
    staleTime: 30000, retry: 1,
  });
  const resources = query.data ?? [];
  const stations = map.data?.stations ?? [];
  const lines = map.data?.lines ?? [];
  const line = lines.find(entry => entry.id === filters.line);
  const eligible = useMemo(() => (map.data?.stations ?? []).filter(station =>
    !line || station.lineIds.includes(line.id) || line.stationIds.includes(station.id)), [line, map.data]);
  const filtered = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    const stationIds = new Set(eligible.map(station => station.id));
    const matches = (query.data ?? []).filter(item =>
      (filters.status === 'all' || filters.status === item.status) &&
      (!filters.station || filters.station === item.station.stationId) &&
      (!filters.line || stationIds.has(item.station.stationId)) &&
      (!filters.type || filters.type === item.resourceType) &&
      (!filters.submitter.trim() || filters.submitter.trim() === item.submittedBy?.userId) &&
      (!filters.reviewer.trim() || filters.reviewer.trim() === item.reviewedBy?.userId) &&
      (!search || [item.title,item.url,item.description].some(value => value?.toLowerCase().includes(search))));
    if (sort) matches.sort((a,b) => sort.direction * String(a[sort.key]).localeCompare(String(b[sort.key])));
    return matches;
  }, [filters, query.data, eligible, sort]);
  const pages = Math.max(1, Math.ceil(filtered.length/limit));
  const current = Math.min(page,pages);
  const start = (current-1)*limit;
  const resourceId = params.get('resource');
  const action = resourceId ? (['edit','delete'].includes(params.get('action')) ? params.get('action') : 'view') :
    params.get('action') === 'add' && hasPermission(session,'RESOURCE_SUBMIT') ? 'add' : null;
  function open(id, mode) {
    const next = new URLSearchParams(params);
    if (id) next.set('resource',id); else next.delete('resource');
    if (mode) next.set('action',mode); else next.delete('action');
    setParams(next, { replace:true, preventScrollReset:true });
  }
  function update(key,value) {
    setFilters(previous => ({ ...previous, [key]:value, ...(key === 'line' ? { station:'' } : {}) }));
    setPage(1);
  }
  function sortBy(key) {
    setSort({ key, direction:sort?.key === key ? -sort.direction : key === 'submittedAt' ? -1 : 1 });
    setPage(1);
  }
  const controls = [
    ['line','Career path','All paths',lines.map(s => ({ value:s.id, label:s.title }))],
    ['station','Station','All stations',eligible.map(s => ({ value:s.id, label:s.title }))],
    ['status','Status','All statuses',['pending','approved','rejected'].map(option)],
    ['type','Type','All types',types.map(option)],
  ];
  const active = Object.keys(defaults).filter(key => filters[key] !== defaults[key]);
  return <section className="advisor-page rc-page">
    <header className="rc-heading"><div className="advisor-page-heading">
      <p className="learning-map__eyebrow">Advisor portal</p><h1>Resource management</h1>
      <p>Review and manage learning resources across stations.</p></div>
      {hasPermission(session,'RESOURCE_SUBMIT') && <Button leadingIcon={Plus} disabled={!stations.length} onClick={() => open(null,'add')}>Add resource</Button>}
    </header>
    {query.data && <div className="rc-overview">
      <SubmissionChart rows={resources}/>
      <div className="rc-summary">{summaries.map(([status,label,Icon]) =>
        <button key={status} data-status={status} aria-pressed={filters.status===status}
          onClick={() => update('status',filters.status===status ? 'all' : status)}>
          <Icon size={22}/>{label}<strong>{status==='all' ? resources.length : resources.filter(row=>row.status===status).length}</strong>
        </button>)}</div>
    </div>}
    <div className="rc-filters">
      <div className="rc-search"><Search size={17}/><input type="search" aria-label="Search resources" placeholder="Search resources…" maxLength={200} value={filters.search} onChange={e=>update('search',e.target.value)}/></div>
      {controls.map(([key,label,all,options]) => <Select key={key} label={label} searchable={key==='station'||key==='line'}
        options={[{value:defaults[key],label:all},...options]} value={filters[key]} onChange={value=>update(key,value)}/>)}
      <button className="rc-more" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}><SlidersHorizontal size={16}/>More filters</button>
      {advanced && <div className="rc-extra">{['submitter','reviewer'].map(key =>
        <label key={key}>{option(key).label} ID<input placeholder="User UUID" value={filters[key]} onChange={e=>update(key,e.target.value)}/></label>)}</div>}
      {active.length>0 && <div className="rc-active">{active.map(key => <button key={key} onClick={()=>update(key,defaults[key])}>
        {controls.find(([field])=>field===key)?.[3].find(o=>o.value===filters[key])?.label || filters[key]} <X size={14}/></button>)}
        <button onClick={()=>{setFilters(defaults);setPage(1);}}>Reset filters</button></div>}
    </div>
    {map.isError && <ErrorState title="Stations unavailable" message={map.error.message} onRetry={()=>map.refetch()}/>}
    {query.isPending && <LoadingState message="Loading resource catalog…"/>}
    {query.isError && <ErrorState title="Resource catalog unavailable" message={query.error.message} onRetry={()=>query.refetch()}/>}
    {query.data && !filtered.length && <EmptyState title="No resources found" explanation="Try changing the search or filters."/>}
    {filtered.length>0 && <div className="advisor-resource-list rc-table">
      <table><thead><tr>{[['title','Resource'],['station','Station'],['status','Status'],['submittedAt','Submitted'],['actions','Actions']].map(([key,label]) =>
        <th key={key} scope="col" aria-sort={sort?.key===key ? sort.direction===1 ? 'ascending':'descending' : undefined}>
          {['title','status','submittedAt'].includes(key) ? <button onClick={()=>sortBy(key)}>{label}{sort?.key===key && (sort.direction===1 ? <ArrowUp size={15}/> : <ArrowDown size={15}/>)}</button> : label}
        </th>)}</tr></thead>
        <tbody>{filtered.slice(start,start+limit).map(item => <tr className="advisor-resource-row" key={item.resourceId}>
          <td><ResourceName item={item} open={()=>open(item.resourceId)}/></td>
          <td>{item.station.title}{item.station.archived && ' (Archived)'}</td>
          <td><span className="rc-status" data-status={item.status}>{item.status}</span></td>
          <td><time dateTime={item.submittedAt}>{dateLabel(item.submittedAt)}</time></td>
          <td><div className="rc-actions">{[['view',Eye],['edit',Pencil],['delete',Trash2]].map(([mode,Icon]) => {
            const blocked = mode==='edit' && item.status==='rejected';
            return <button key={mode} title={blocked?'Rejected resources cannot be edited':option(mode).label}
              disabled={blocked} aria-label={option(mode).label+' '+item.title} onClick={()=>open(item.resourceId,mode)}><Icon size={17}/></button>;
          })}</div></td>
        </tr>)}</tbody>
      </table>
      <footer><span>{start+1}–{Math.min(start+limit,filtered.length)} of {filtered.length} resources</span>
        <select aria-label="Resources per page" value={limit} onChange={event=>{setLimit(Number(event.target.value));setPage(1);}}>
          {[10,25,50].map(n=><option value={n} key={n}>{n} per page</option>)}</select>
        <button disabled={current===1} onClick={()=>setPage(current-1)}>Previous</button>
        {Array.from({length:pages},(_,i)=>i+1).filter(n=>n===1||n===pages||Math.abs(n-current)<=1).map((n,i,visible)=>
          <span key={n}>{i>0 && n-visible[i-1]>1 && ' … '}<button aria-current={n===current?'page':undefined} onClick={()=>setPage(n)}>{n}</button></span>)}
        <button disabled={current===pages} onClick={()=>setPage(current+1)}>Next</button>
      </footer>
    </div>}
    {action && <ResourceDialog key={resourceId+action} resourceId={resourceId} action={action} stations={stations} onClose={()=>open(null)}/>}
  </section>;
}
