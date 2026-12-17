import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowUpRight, BriefcaseBusiness, Check, CircleX, Globe2, MapPin, Plus, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getJobDetails, getJobFilters, getJobs } from './jobsApi';
import { Badge, Button, Card, EmptyState, LoadingState, PageContainer, Select } from '../../shared/components';
import './jobs.css';

const FILTER_GROUPS = [
  ['skills', 'Skills'], ['role', 'Career line'], ['country', 'Eligible country'],
  ['workMode', 'Work mode'], ['employmentType', 'Employment type'], ['seniority', 'Seniority'],
  ['source', 'Source'], ['domain', 'Category'],
];
const LIST_ONLY = new Set(['sort', 'limit', 'cursor']);
const DEFAULT_SORT = 'newest';
const SORT_OPTIONS = [{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }];
const POSTED_OPTIONS = [{ value: '', label: 'Any time' }, ...[1, 3, 7, 14, 30].map((days) => ({ value: String(days), label: `Last ${days} days` }))];
const jobsCache = new Map();
const scrollCache = new Map();

function parseSelections(params) {
  const selections = {};
  FILTER_GROUPS.forEach(([key]) => { selections[key] = (params.get(key) || '').split(',').filter(Boolean); });
  for (const key of ['q', 'skillMode', 'worldwide', 'disclosed', 'minSalary', 'maxSalary', 'days']) selections[key] = params.get(key) || '';
  selections.skillMode ||= 'any';
  selections.sort = params.get('sort') || DEFAULT_SORT;
  return selections;
}

function activeFilterCount(params) {
  let count = 0;
  FILTER_GROUPS.forEach(([key]) => { count += (params.get(key) || '').split(',').filter(Boolean).length; });
  ['worldwide', 'disclosed', 'minSalary', 'maxSalary', 'days', 'q'].forEach((key) => { if (params.has(key)) count += 1; });
  return count;
}

function cleanParams(value) {
  const next = new URLSearchParams();
  const q = value.q?.trim();
  if (q) next.set('q', q.slice(0, 120));
  FILTER_GROUPS.forEach(([key]) => {
    const values = [...new Set(value[key] || [])].slice(0, 20);
    if (values.length) next.set(key, values.join(','));
  });
  if ((value.skills || []).length > 1 && value.skillMode === 'all') next.set('skillMode', 'all');
  ['worldwide', 'disclosed'].forEach((key) => { if (value[key]) next.set(key, 'true'); });
  ['minSalary', 'maxSalary'].forEach((key) => { if (value[key] !== '' && value[key] != null) next.set(key, value[key]); });
  if (value.days) next.set('days', value.days);
  if (value.sort && value.sort !== DEFAULT_SORT) next.set('sort', value.sort);
  return next;
}

function displayEnum(value) {
  return String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function facetLabel(group, option) {
  if (group === 'domain') return ({ TECHNICAL: 'Technical', UNKNOWN: 'Technical + unclassified', NON_TECHNICAL: 'Non-technical' })[option.value] || option.label;
  if (group === 'workMode') return ({ REMOTE: 'Remote', HYBRID: 'Hybrid', ON_SITE: 'On-site' })[option.value] || option.label;
  return option.label || displayEnum(option.value);
}

function formatSalary(job) {
  if (job.salaryMin == null && job.salaryMax == null) return 'Salary not disclosed';
  const currency = job.salaryCurrency ? `${job.salaryCurrency} ` : '';
  const format = (amount) => {
    if (amount == null) return null;
    try { return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(Number(amount)); }
    catch { return amount; }
  };
  const min = format(job.salaryMin);
  const max = format(job.salaryMax);
  const range = min && max ? `${currency}${min} – ${currency}${max}` : `${min ? `${currency}${min}+` : `Up to ${currency}${max}`}`;
  return `${range}${job.salaryPeriod ? ` / ${displayEnum(job.salaryPeriod)}` : ''}`;
}

function postedLabel(date) {
  if (!date) return 'Recently listed';
  const age = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86400000));
  if (!Number.isFinite(age)) return 'Recently listed';
  if (age === 0) return 'Today';
  if (age === 1) return 'Yesterday';
  return `${age} days ago`;
}

function retrySeconds(retryAfter, now = Date.now()) {
  if (!retryAfter) return 0;
  const seconds = Number(retryAfter);
  const delay = Number.isFinite(seconds) ? seconds * 1000 : new Date(retryAfter).getTime() - now;
  return Number.isFinite(delay) ? Math.max(0, Math.ceil(delay / 1000)) : 0;
}

function JobCard({ job }) {
  const location = useLocation();
  const skills = Array.isArray(job.skills) ? job.skills : [];
  const mode = job.workMode ? displayEnum(job.workMode) : null;
  return <Card as="article" className="job-card">
    <div className="job-card__top">
      <div className="job-card__logo">{job.companyLogoUrl ? <img src={job.companyLogoUrl} alt="" onError={(event) => { event.currentTarget.hidden = true; }} /> : (job.companyName || '?').trim().slice(0, 1).toUpperCase()}</div>
      <div className="job-card__heading"><p>{job.companyName || 'Company'}</p><h2><Link to={`/jobs/${encodeURIComponent(job.id)}`} state={{ from: `${location.pathname}${location.search}` }}>{job.title}</Link></h2></div>
      <span className="job-card__posted">{postedLabel(job.postedAt)}</span>
    </div>
    <div className="job-card__meta">
      {job.locationText && <span><MapPin size={15} aria-hidden="true" />{job.locationText}</span>}
      {mode && <Badge className="job-card__tag">{mode}</Badge>}
      {job.remoteScope === 'RESTRICTED' && <Badge className="job-card__tag job-card__tag--muted">Location restricted</Badge>}
    </div>
    <p className={`job-card__salary${job.salaryMin == null && job.salaryMax == null ? ' is-muted' : ''}`}>{formatSalary(job)}</p>
    {job.salaryIsEstimated && <p className="job-card__estimate">Estimated from currency conversion{job.salaryFxDate ? ` · rate dated ${job.salaryFxDate}` : ''}</p>}
    {skills.length > 0 && <div className="job-card__skills" aria-label="Skills mentioned">{skills.slice(0, 3).map((skill) => <Badge key={skill} className="job-card__skill">{skill}</Badge>)}{skills.length > 3 && <Badge className="job-card__more">+{skills.length - 3}</Badge>}</div>}
    <div className="job-card__foot"><span>{job.sourceName || displayEnum(job.source)}</span><Link to={`/jobs/${encodeURIComponent(job.id)}`} state={{ from: `${location.pathname}${location.search}` }} aria-label={`View ${job.title} at ${job.companyName}`}>View role <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
  </Card>;
}

function FacetGroup({ facetKey, title, options = [], selected = [], onApplySelection }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(selected);
  const visible = options.filter((item) => `${item.label} ${item.value}`.toLowerCase().includes(query.toLowerCase())).slice(0, 80);
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);
  const openDialog = () => { setDraft(selected); setQuery(''); setOpen(true); };
  const toggleDraft = (option) => setDraft((current) => current.includes(option) ? current.filter((item) => item !== option) : [...current, option]);
  return <div className="jobs-facet">
    <button className={`jobs-facet__trigger${selected.length ? ' is-selected' : ''}`} type="button" onClick={openDialog}><span className="jobs-facet__label">{title}</span>{selected.length > 0 && <span className="jobs-facet__selected">{selected.length}</span>}<span className="jobs-facet__open-icon" aria-hidden="true"><Plus size={14} strokeWidth={2.2} /></span></button>
    {open && createPortal(<div className="jobs-choice-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="jobs-choice-dialog" role="dialog" aria-modal="true" aria-labelledby={`jobs-choice-title-${facetKey}`}>
        <header className="jobs-choice-head"><div><span className="eyebrow">Filter options</span><h2 id={`jobs-choice-title-${facetKey}`}>Choose {title.toLowerCase()}</h2><p>Select the {title.toLowerCase()} that match the roles you want.</p></div><button className="jobs-choice-close" type="button" aria-label="Close selection" onClick={() => setOpen(false)}><X size={20} /></button></header>
        <label className="jobs-choice-search"><Search size={19} aria-hidden="true" /><input autoFocus aria-label={`Search ${title}`} placeholder={`Search ${title.toLowerCase()}`} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <div className="jobs-choice-body"><div className="jobs-choice-options" aria-label={title}>
          {facetKey === 'domain' && <button className="jobs-choice-option jobs-choice-all" type="button" onClick={() => setDraft(options.map((option) => option.value))}><span className="jobs-choice-option__mark"><Check size={17} /></span><span><strong>All categories</strong><small>Include every job category</small></span></button>}
          {visible.map((option) => {
            const checked = draft.includes(option.value);
            return <button className={`jobs-choice-option${checked ? ' is-selected' : ''}`} type="button" aria-pressed={checked} key={`${facetKey}:${option.value}`} onClick={() => toggleDraft(option.value)}>
              <span className="jobs-choice-option__mark">{checked ? <Check size={17} /> : <span className="jobs-choice-option__add">+</span>}</span>
              <span className="jobs-choice-option__text"><strong>{facetLabel(facetKey, option)}</strong><small>{title.replace(/s$/, '')}</small></span>
              <span className="jobs-choice-option__count">{option.count}</span>
            </button>;
          })}
          {options.length === 0 && <p className="jobs-facet__empty">Options will appear when connected.</p>}
          {options.length > 0 && visible.length === 0 && <p className="jobs-facet__empty">No options match that search.</p>}
        </div><aside className="jobs-choice-selected"><div className="jobs-choice-selected__head"><strong>Selected</strong><b>{draft.length}/{Math.max(options.length, 1)}</b></div>{draft.length ? <div className="jobs-choice-tags">{draft.map((value) => { const option = options.find((item) => item.value === value); return <button type="button" key={value} onClick={() => toggleDraft(value)}>{option ? facetLabel(facetKey, option) : displayEnum(value)} <X size={14} aria-hidden="true" /></button>; })}</div> : <p>No options selected yet.</p>}</aside></div>
        <footer className="jobs-choice-footer"><span>Choose one or more options.</span><div><Button variant="secondary" type="button" onClick={() => setOpen(false)}>Cancel</Button><Button type="button" onClick={() => { onApplySelection(facetKey, draft); setOpen(false); }}>Save selection</Button></div></footer>
      </section>
    </div>, document.body)}
  </div>;
}

function FilterControls({ value, setValue, facets, reset, isMobile = false, onClose }) {
  const [salaryDraft, setSalaryDraft] = useState({ minSalary: value.minSalary, maxSalary: value.maxSalary });
  const [salaryError, setSalaryError] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreDraft, setMoreDraft] = useState({ worldwide: Boolean(value.worldwide), disclosed: Boolean(value.disclosed), minSalary: value.minSalary, maxSalary: value.maxSalary, days: value.days });
  useEffect(() => {
    setSalaryDraft({ minSalary: value.minSalary, maxSalary: value.maxSalary });
    setSalaryError('');
  }, [value.minSalary, value.maxSalary]);
  useEffect(() => {
    if (!moreOpen) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') setMoreOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);
  const openMoreFilters = () => {
    setMoreDraft({ worldwide: Boolean(value.worldwide), disclosed: Boolean(value.disclosed), minSalary: value.minSalary, maxSalary: value.maxSalary, days: value.days });
    setSalaryError('');
    setMoreOpen(true);
  };
  const saveMoreFilters = () => {
    const { minSalary, maxSalary } = moreDraft;
    const amountPattern = /^\d{1,12}(?:\.\d{1,2})?$/;
    if ([minSalary, maxSalary].some((amount) => amount !== '' && !amountPattern.test(amount))) {
      setSalaryError('Use up to 12 digits and 2 decimal places.');
      return;
    }
    if (minSalary !== '' && maxSalary !== '' && Number(minSalary) > Number(maxSalary)) {
      setSalaryError('Minimum salary cannot exceed maximum salary.');
      return;
    }
    setValue({ ...value, ...moreDraft, workMode: moreDraft.worldwide ? [] : value.workMode });
    setSalaryError('');
    setMoreOpen(false);
  };
  const applyFacetSelection = (key, values) => {
    const next = { ...value, [key]: values };
    if (key === 'skills' && values.length < 2) next.skillMode = 'any';
    if (key === 'workMode' && values.length && value.worldwide) next.worldwide = false;
    setValue(next);
  };
  const applyMobileFilters = () => {
    const amountPattern = /^\d{1,12}(?:\.\d{1,2})?$/;
    const { minSalary, maxSalary } = salaryDraft;
    if ([minSalary, maxSalary].some((amount) => amount !== '' && !amountPattern.test(amount))) {
      setSalaryError('Use up to 12 digits and 2 decimal places.');
      return;
    }
    if (minSalary !== '' && maxSalary !== '' && Number(minSalary) > Number(maxSalary)) {
      setSalaryError('Minimum salary cannot exceed maximum salary.');
      return;
    }
    onClose?.({ ...value, minSalary, maxSalary });
  };
  const facetCount = facets?.total;
  return <>
    <div className="jobs-filter__head"><div className="jobs-filter__title"><span className="jobs-filter__icon"><SlidersHorizontal size={17} aria-hidden="true" /></span><div><span className="eyebrow">Tune your search</span><h2>Filters</h2></div></div><button className="jobs-reset" type="button" onClick={reset}><RotateCcw size={14} aria-hidden="true" /> Reset</button></div>
    <div className="jobs-filter__inner">
      {FILTER_GROUPS.map(([key, title]) => <FacetGroup key={key} facetKey={key} title={title} options={facets?.options?.[key] || []} selected={value[key] || []} onApplySelection={applyFacetSelection} />)}
      {(value.skills || []).length > 1 && <div className="jobs-mode"><span>Match skills</span><div role="group" aria-label="Skill matching"><button type="button" className={value.skillMode !== 'all' ? 'is-active' : ''} onClick={() => setValue({ ...value, skillMode: 'any' })}>Any</button><button type="button" className={value.skillMode === 'all' ? 'is-active' : ''} onClick={() => setValue({ ...value, skillMode: 'all' })}>All</button></div></div>}
      <div className="jobs-facet jobs-facet--extra"><button className="jobs-facet__trigger" type="button" onClick={openMoreFilters}><span className="jobs-facet__label">More filters</span><span className="jobs-facet__open-icon" aria-hidden="true"><Plus size={14} strokeWidth={2.2} /></span></button></div>
    </div>
    {moreOpen && createPortal(<div className="jobs-choice-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMoreOpen(false); }}>
      <section className="jobs-choice-dialog jobs-more-dialog" role="dialog" aria-modal="true" aria-labelledby="jobs-more-title">
        <header className="jobs-choice-head"><div><span className="eyebrow">Additional filters</span><h2 id="jobs-more-title">More filters</h2><p>Set salary, remote eligibility, and posting date.</p></div><button className="jobs-choice-close" type="button" aria-label="Close filters" onClick={() => setMoreOpen(false)}><X size={20} /></button></header>
        <div className="jobs-choice-body jobs-more-body"><div className="jobs-more-controls">
          <button className={`jobs-toggle${moreDraft.worldwide ? ' is-active' : ''}`} type="button" aria-pressed={moreDraft.worldwide} onClick={() => setMoreDraft({ ...moreDraft, worldwide: !moreDraft.worldwide })}><Globe2 size={16} aria-hidden="true" /> Worldwide remote</button>
          <button className={`jobs-toggle${moreDraft.disclosed ? ' is-active' : ''}`} type="button" aria-pressed={moreDraft.disclosed} onClick={() => setMoreDraft({ ...moreDraft, disclosed: !moreDraft.disclosed })}><span className="jobs-toggle__indicator" aria-hidden="true">{moreDraft.disclosed && <Check size={12} />}</span> Salary disclosed</button>
          <div className="jobs-more-salary"><label className="jobs-field"><span>Minimum annual USD</span><input inputMode="decimal" aria-invalid={salaryError ? 'true' : undefined} value={moreDraft.minSalary} placeholder="Any" onChange={(event) => { setMoreDraft({ ...moreDraft, minSalary: event.target.value }); setSalaryError(''); }} /></label><label className="jobs-field"><span>Maximum annual USD</span><input inputMode="decimal" aria-invalid={salaryError ? 'true' : undefined} value={moreDraft.maxSalary} placeholder="Any" onChange={(event) => { setMoreDraft({ ...moreDraft, maxSalary: event.target.value }); setSalaryError(''); }} /></label></div>
          {salaryError && <p className="jobs-salary-error" role="alert">{salaryError}</p>}
          <Select className="jobs-posted-select" label="Posted within" value={moreDraft.days} options={POSTED_OPTIONS} onChange={(days) => setMoreDraft({ ...moreDraft, days })} />
        </div><aside className="jobs-choice-selected"><div className="jobs-choice-selected__head"><strong>Selected</strong><b>{[moreDraft.worldwide && 'Worldwide remote', moreDraft.disclosed && 'Salary disclosed', moreDraft.minSalary && 'Minimum salary', moreDraft.maxSalary && 'Maximum salary', moreDraft.days && 'Posting date'].filter(Boolean).length}</b></div><div className="jobs-choice-tags">{moreDraft.worldwide && <span>Worldwide remote</span>}{moreDraft.disclosed && <span>Salary disclosed</span>}{moreDraft.minSalary && <span>Min USD: {moreDraft.minSalary}</span>}{moreDraft.maxSalary && <span>Max USD: {moreDraft.maxSalary}</span>}{moreDraft.days && <span>Last {moreDraft.days} days</span>}{![moreDraft.worldwide, moreDraft.disclosed, moreDraft.minSalary, moreDraft.maxSalary, moreDraft.days].some(Boolean) && <p>No additional filters selected.</p>}</div></aside></div>
        <footer className="jobs-choice-footer"><span>Changes apply to your job results.</span><div><Button variant="secondary" type="button" onClick={() => setMoreOpen(false)}>Cancel</Button><Button type="button" onClick={saveMoreFilters}>Save selection</Button></div></footer>
      </section>
    </div>, document.body)}
    {isMobile && <div className="jobs-filter__actions"><Button className="jobs-filter__apply" type="button" onClick={applyMobileFilters}>{facetCount == null ? 'Apply filters' : `Show ${facetCount} jobs`}</Button></div>}
  </>;
}

function FilterChips({ params, facets, onRemove, onReset }) {
  const chips = [];
  FILTER_GROUPS.forEach(([key]) => (params.get(key) || '').split(',').filter(Boolean).forEach((value) => {
    const option = facets?.options?.[key]?.find((item) => item.value === value);
    chips.push({ key: `${key}:${value}`, label: option ? facetLabel(key, option) : displayEnum(value), remove: () => onRemove(key, value) });
  }));
  [['q', 'Search'], ['minSalary', 'Min USD'], ['maxSalary', 'Max USD'], ['days', 'Days']].forEach(([key, label]) => { if (params.has(key)) chips.push({ key, label: `${label}: ${params.get(key)}`, remove: () => onRemove(key) }); });
  if (params.has('worldwide')) chips.push({ key: 'worldwide', label: 'Worldwide remote', remove: () => onRemove('worldwide') });
  if (params.has('disclosed')) chips.push({ key: 'disclosed', label: 'Salary disclosed', remove: () => onRemove('disclosed') });
  return chips.length ? <div className="jobs-chips" aria-label="Active filters">{chips.map((chip) => <button type="button" key={chip.key} onClick={chip.remove}>{chip.label}<X size={13} aria-hidden="true" /></button>)}<button className="jobs-chips__clear" type="button" onClick={onReset}>Clear all</button></div> : null;
}

export function JobsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [facets, setFacets] = useState(null);
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [facetError, setFacetError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [mobileDraftFacets, setMobileDraftFacets] = useState(null);
  const [retryClock, setRetryClock] = useState(Date.now());
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = useMemo(() => parseSelections(searchParams), [searchParams]);
  const [draft, setDraft] = useState(current);
  const [searchInput, setSearchInput] = useState(current.q);
  const contentKey = searchParams.toString();
  const initialContentKey = useRef(contentKey);
  const contentKeyRef = useRef(contentKey);
  contentKeyRef.current = contentKey;
  const aliveRequest = useRef(0);
  const searchTimer = useRef(null);
  const loadMoreController = useRef(null);
  const mainResults = useRef(null);
  const mobileFilterTrigger = useRef(null);
  const filterDialog = useRef(null);

  useEffect(() => { setDraft(current); setSearchInput(current.q); }, [current]);
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    filterDialog.current?.querySelector('button')?.focus();
    function handleKeys(event) {
      if (event.key === 'Escape') { event.preventDefault(); setMobileOpen(false); mobileFilterTrigger.current?.focus(); }
      if (event.key !== 'Tab') return;
      const controls = [...(filterDialog.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled])') || [])];
      if (!controls.length) return;
      const first = controls[0]; const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    window.addEventListener('keydown', handleKeys);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', handleKeys); };
  }, [mobileOpen]);
  useEffect(() => {
    if (!mobileOpen) { setMobileDraftFacets(null); return undefined; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getJobFilters(cleanParams(draft), { signal: controller.signal })
        .then((response) => { if (!controller.signal.aborted) setMobileDraftFacets(response); })
        .catch(() => { if (!controller.signal.aborted) setMobileDraftFacets(null); });
    }, 240);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [mobileOpen, draft]);
  useEffect(() => {
    if (error?.status !== 429 || retrySeconds(error.retryAfter) < 1) return undefined;
    const interval = setInterval(() => setRetryClock(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [error]);
  const commit = useCallback((value, replace = false) => { setSearchParams(cleanParams(value), { replace }); }, [setSearchParams]);
  const reset = () => { clearTimeout(searchTimer.current); setSearchInput(''); setDraft(parseSelections(new URLSearchParams())); commit(parseSelections(new URLSearchParams())); };
  const removeChip = (key, value) => {
    const updated = parseSelections(searchParams);
    if (value) updated[key] = updated[key].filter((item) => item !== value);
    else if (FILTER_GROUPS.some(([filter]) => filter === key)) updated[key] = [];
    else if (key === 'q') updated.q = '';
    else if (key === 'worldwide' || key === 'disclosed') updated[key] = '';
    else updated[key] = '';
    if (key === 'skills' && updated.skills.length < 2) updated.skillMode = 'any';
    commit(updated);
  };

  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      if (searchInput !== current.q) commit({ ...current, q: searchInput.trim().slice(0, 120) }, true);
    }, 320);
    return () => clearTimeout(searchTimer.current);
  }, [searchInput, current, commit]);

  useEffect(() => {
    const requestId = ++aliveRequest.current;
    const controller = new AbortController();
    const cacheKey = `jobs:${contentKey}`;
    const cached = jobsCache.get(cacheKey);
    if (cached) { setItems(cached.items); setNextCursor(cached.nextCursor); setFacets(cached.facets); setLoading(false); }
    else setLoading(true);
    setError(null); setFacetError(false);
    const listParams = new URLSearchParams(contentKey);
    const facetParams = new URLSearchParams(contentKey);
    LIST_ONLY.forEach((key) => facetParams.delete(key));
    Promise.allSettled([getJobs(listParams, { signal: controller.signal }), getJobFilters(facetParams, { signal: controller.signal })]).then(([listResult, facetResult]) => {
      if (requestId !== aliveRequest.current) return;
      if (listResult.status === 'fulfilled') {
        const response = listResult.value || {};
        const resultItems = Array.isArray(response.items) ? response.items : [];
        setItems(resultItems); setNextCursor(response.nextCursor || null);
        jobsCache.set(cacheKey, { items: resultItems, nextCursor: response.nextCursor || null, facets: facetResult.status === 'fulfilled' ? facetResult.value : cached?.facets || null });
      } else if (listResult.reason?.code !== 'ABORTED') setError(listResult.reason);
      if (facetResult.status === 'fulfilled') { setFacets(facetResult.value); setFacetError(false); }
      else if (facetResult.reason?.code !== 'ABORTED') setFacetError(true);
      setLoading(false);
    });
    return () => { controller.abort(); loadMoreController.current?.abort(); };
  }, [contentKey, retryCount]);

  useEffect(() => {
    const cached = scrollCache.get(initialContentKey.current);
    if (cached == null) return undefined;
    const frame = window.requestAnimationFrame(() => window.scrollTo({ top: cached, behavior: 'instant' }));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  useEffect(() => () => { scrollCache.set(contentKey, window.scrollY); }, [contentKey]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    const requestKey = contentKey;
    const controller = new AbortController();
    loadMoreController.current = controller;
    const params = new URLSearchParams(searchParams); params.set('cursor', nextCursor);
    try {
      const response = await getJobs(params, { signal: controller.signal });
      if (controller.signal.aborted || requestKey !== contentKeyRef.current) return;
      setItems((previous) => {
        if (requestKey !== contentKeyRef.current) return previous;
        const known = new Set(previous.map((item) => String(item.id)));
        const merged = [...previous, ...(response.items || []).filter((item) => !known.has(String(item.id)))];
        jobsCache.set(`jobs:${contentKey}`, { items: merged, nextCursor: response.nextCursor || null, facets });
        return merged;
      });
      setNextCursor(response.nextCursor || null);
    } catch (cause) { if (cause?.code !== 'ABORTED' && requestKey === contentKeyRef.current) setError(cause); }
    finally { if (loadMoreController.current === controller) { loadMoreController.current = null; setLoadingMore(false); } }
  }

  function changeSort(sort) { commit({ ...current, sort }); }
  function onSearchSubmit(event) { event.preventDefault(); clearTimeout(searchTimer.current); commit({ ...current, q: searchInput.trim().slice(0, 120) }); }
  function getErrorMessage(cause) {
    if (cause?.status === 400) return 'Some search values were not accepted. Clear a filter or reset your search.';
    if (cause?.status === 429) { const remaining = retrySeconds(cause.retryAfter, retryClock); return remaining > 0 ? `Too many requests. You can retry in ${remaining} seconds.` : 'Too many requests right now. Please wait a moment and retry.'; }
    if (cause?.status === 404) return 'This job is no longer available.';
    return 'Jobs could not be loaded. Check your connection and try again.';
  }

  return <PageContainer className="jobs-page page-enter">
    <header className="jobs-hero"><div className="jobs-hero__eyebrow"><span className="jobs-hero__mark"><BriefcaseBusiness size={16} aria-hidden="true" /></span> Open roles, clearer direction</div><h1>Find work that <em className="editorial">fits.</em></h1><p>Explore roles from across the map. Search by skill, place, or the work you want to do.</p>
      {import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true' && import.meta.env.VITE_MOCK_DATA === 'fixture' && <p className="jobs-fixture-note"><Badge tone="information">Preview data</Badge><span>Local sample listings for interface review; these are not live openings.</span></p>}
      <form className="jobs-search" role="search" onSubmit={onSearchSubmit}><Search size={20} aria-hidden="true" /><label className="sr-only" htmlFor="jobs-query">Search jobs</label><input id="jobs-query" value={searchInput} maxLength={120} onChange={(event) => setSearchInput(event.target.value)} placeholder="Job title, company, or keyword" /><button className="jobs-search__clear" type="button" aria-label="Clear search" onClick={() => { setSearchInput(''); commit({ ...current, q: '' }); }} disabled={!searchInput}><CircleX size={18} /></button><Button type="submit" className="jobs-search__submit">Search</Button></form>
      <div className="jobs-metro" aria-hidden="true"><span /><i /><span /></div>
    </header>
    <Card as="section" className="jobs-filter jobs-filter--desktop"><FilterControls value={current} setValue={commit} facets={facets} reset={reset} /></Card>
    <div className="jobs-layout">
      <section className="jobs-results" aria-label="Job results" ref={mainResults}>
        <div className="jobs-toolbar"><div className="jobs-toolbar__summary"><span className="eyebrow">The job board</span><h2 aria-live="polite" aria-atomic="true">{facets?.total ?? (loading ? 'Finding roles…' : items.length)} <span>{facets?.total === 1 ? 'role' : 'roles'}</span></h2></div><div className="jobs-toolbar__controls"><button className="jobs-mobile-filter" ref={mobileFilterTrigger} type="button" onClick={() => { setDraft(parseSelections(searchParams)); setMobileOpen(true); }}><SlidersHorizontal size={16} aria-hidden="true" /> Filters {activeFilterCount(searchParams) > 0 && <b>{activeFilterCount(searchParams)}</b>}</button><Select className="jobs-sort-select" label="Sort" value={current.sort} options={SORT_OPTIONS} onChange={changeSort} aria-label="Sort jobs" /></div></div>
        <FilterChips params={searchParams} facets={facets} onRemove={removeChip} onReset={reset} />
        {facetError && <div className="jobs-inline-note" role="status">Filter counts are temporarily unavailable. Job results are still usable.</div>}
        {error && <div className="jobs-error" role="alert"><p>{getErrorMessage(error)}</p><Button variant="secondary" disabled={retrySeconds(error.retryAfter, retryClock) > 0} onClick={() => { setError(null); setRetryCount((count) => count + 1); }}>Retry</Button></div>}
        {loading && items.length === 0 && <div className="jobs-list" aria-label="Loading jobs">{[1, 2, 3].map((index) => <div className="job-skeleton" key={index}><span /><div><i /><b /><small /></div><em /></div>)}</div>}
        {!loading && !error && items.length === 0 && <div className="jobs-empty"><EmptyState title="No jobs match these filters" explanation="Remove a selection or reset your search to see more roles." action={<Button variant="secondary" onClick={reset}>Reset filters</Button>} /></div>}
        {items.length > 0 && <div className={`jobs-list${loading ? ' is-updating' : ''}`} aria-busy={loading}>{items.map((job) => <JobCard key={String(job.id)} job={job} />)}</div>}
        {nextCursor && <Button variant="secondary" className="jobs-load-more" type="button" onClick={loadMore} loading={loadingMore}>Load more roles</Button>}
        {error && items.length > 0 && <Button variant="secondary" className="jobs-load-more" type="button" disabled={retrySeconds(error.retryAfter, retryClock) > 0} onClick={() => { setError(null); setRetryCount((count) => count + 1); }}>Retry</Button>}
      </section>
    </div>
    {mobileOpen && <div className="jobs-sheet-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setMobileOpen(false); mobileFilterTrigger.current?.focus(); } }}><section className="jobs-filter jobs-sheet" ref={filterDialog} role="dialog" aria-modal="true" aria-label="Job filters"><button className="jobs-sheet__close" type="button" aria-label="Close filters" onClick={() => { setMobileOpen(false); mobileFilterTrigger.current?.focus(); }}><X /></button><FilterControls value={draft} setValue={setDraft} facets={mobileDraftFacets || (facets ? { ...facets, total: null } : null)} reset={() => setDraft(parseSelections(new URLSearchParams()))} isMobile onClose={(appliedDraft) => { commit(appliedDraft); setMobileOpen(false); mobileFilterTrigger.current?.focus(); }} /></section></div>}
  </PageContainer>;
}

export function JobDetailsPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [retryClock, setRetryClock] = useState(Date.now());
  const backTo = location.state?.from || '/jobs';
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setJob(null); setError(null);
    getJobDetails(jobId, { signal: controller.signal }).then(setJob).catch((cause) => { if (cause?.code !== 'ABORTED') setError(cause); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [jobId, attempt]);
  useEffect(() => {
    if (error?.status !== 429 || retrySeconds(error.retryAfter) < 1) return undefined;
    const interval = setInterval(() => setRetryClock(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [error]);
  const safeUrl = (raw) => { try { const url = new URL(raw); return ['http:', 'https:'].includes(url.protocol) ? url.href : null; } catch { return null; } };
  const applyUrl = job && safeUrl(job.applyUrl);
  const website = job?.companyWebsite && safeUrl(job.companyWebsite);
  return <PageContainer className="job-detail page-enter">
    <button className="job-detail__back" type="button" onClick={() => navigate(backTo)}><ArrowLeft size={17} aria-hidden="true" /> Back to jobs</button>
    {loading && <div className="job-detail__loading"><LoadingState message="Loading job details…" /></div>}
    {error && <div className="jobs-empty">{error.status === 404 ? <EmptyState title="This role is no longer available" explanation="The listing may have expired or been removed." /> : <EmptyState title="Could not load this role" explanation={error.status === 429 && retrySeconds(error.retryAfter, retryClock) > 0 ? `Please wait ${retrySeconds(error.retryAfter, retryClock)} seconds before retrying.` : 'Check your connection and try again.'} action={<Button variant="secondary" disabled={retrySeconds(error.retryAfter, retryClock) > 0} onClick={() => { setError(null); setLoading(true); setAttempt((value) => value + 1); }}>Retry</Button>} />}</div>}
    {job && <Card as="article" className="job-detail__content"><header className="job-detail__hero"><div className="job-card__logo">{job.companyLogoUrl ? <img src={job.companyLogoUrl} alt="" /> : (job.companyName || '?').slice(0, 1).toUpperCase()}</div><div><p className="eyebrow">{job.companyName} · {job.sourceName || displayEnum(job.source)}</p><h1>{job.title}</h1><div className="job-detail__meta">{job.locationText && <span><MapPin size={15} />{job.locationText}</span>}{job.workMode && <Badge className="job-card__tag">{displayEnum(job.workMode)}</Badge>}{job.remoteEligibilityText && <span><Globe2 size={15} />{job.remoteEligibilityText}</span>}</div><p className="job-detail__salary">{formatSalary(job)}</p>{job.salaryIsEstimated && <small className="job-detail__estimate">Estimated using an exchange rate{job.salaryFxDate ? ` dated ${job.salaryFxDate}` : ''}{job.salaryFxRate ? ` (${job.salaryFxRate})` : ''}.</small>}</div></header>
      <div className="job-detail__actions">{applyUrl ? <a className="job-detail__apply button button--primary" href={applyUrl} target="_blank" rel="noopener noreferrer">{job.source === 'himalayas' ? 'View application' : 'Apply on company site'} <span className="button__icon-slot button__icon-slot--trailing"><ArrowUpRight size={16} /></span></a> : <p>Application link unavailable.</p>}{website && <a href={website} target="_blank" rel="noopener noreferrer">Company website <ArrowUpRight size={14} /></a>}</div>
      <div className="job-detail__columns"><section><h2>About the role</h2><div className="job-detail__description">{job.descriptionText || 'No description was provided for this listing.'}</div></section><aside><h2>Role details</h2><dl>{[['Employment', job.employmentType], ['Seniority', job.seniority], ['Category', displayEnum(job.domain)], ['Posted', postedLabel(job.postedAt)]].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>{Array.isArray(job.skills) && job.skills.length > 0 && <><h2>Skills mentioned</h2><div className="job-detail__skills">{job.skills.map((skill) => <span key={skill}>{skill}</span>)}</div></>}{Array.isArray(job.countries) && job.countries.length > 0 && <><h2>Eligibility</h2><p>{job.countries.join(', ')}{job.remoteScope === 'WORLDWIDE' && ' · Worldwide remote'}</p></>}</aside></div>
    </Card>}
  </PageContainer>;
}
