import { useState } from 'react';
import { BarChart3, BriefcaseBusiness, Database, Layers3 } from 'lucide-react';
import { ErrorState, LoadingState, PageContainer, Select } from '../../shared/components';
import { CareerComparisonTable } from './components/CareerComparisonTable';
import { ExperienceComparisonChart } from './components/ExperienceComparisonChart';
import { SalaryChart } from './components/SalaryChart';
import { useCareerComparison } from './comparisonHooks';
import { useInsightFilters } from './insightFiltersHooks';
import { makeInsightFilterOptions } from './insightFiltersApi';
import { usePico } from '../pico';
import './salaries.css';
import './salary-comparison.css';

function ComparisonFilters({ filters, options, onApply }) {
  const [draft, setDraft] = useState(filters);
  return <form className="comparison-filters" onSubmit={(event) => { event.preventDefault(); onApply(draft); }}>
    <div className="comparison-filters__fields">
      <Select label="Survey year" value={draft.year} options={options.year}
        searchable onChange={(year) => setDraft((current) => ({ ...current, year }))} />
      <Select label="Country" value={draft.country} options={options.country}
        searchable onChange={(country) => setDraft((current) => ({ ...current, country }))} />
    </div>
    <div className="comparison-filters__actions">
      <button type="button" className="comparison-filters__reset" disabled={!draft.year && !draft.country}
        onClick={() => { const empty = { year: '', country: '' }; setDraft(empty); onApply(empty); }}>Reset</button>
      <button type="submit">Apply filters</button>
    </div>
  </form>;
}

function ComparisonResults({ query, filterData }) {
  if (query.isPending) return <LoadingState message="Comparing salary distributions…" />;
  if (query.error) return <ErrorState title="The comparison could not be loaded" message={query.error.message} error={query.error} onRetry={() => query.refetch()} />;
  if (!query.data?.length) return null;

  const scope = filterData.countries.find((country) => country.code === query.filters.country)?.name ?? 'All countries';
  return <>
    <section className="comparison-results" aria-labelledby="comparison-title">
      <div className="comparison-results__heading">
        <div><p className="salary-eyebrow"><span /> CAREER COMPARISON / ANNUAL USD</p>
          <h2 id="comparison-title">Four careers, one shared scale.</h2>
          <p>Compare the median and available salary percentiles for each career group.</p></div>
        <div className="salary-scope"><span>{query.filters.year || 'All years'} survey</span><span>{scope}</span><span>USD / year</span></div>
      </div>
      <div className="comparison-charts">
        <SalaryChart data={query.data} />
        <ExperienceComparisonChart data={query.data} />
      </div>
      <CareerComparisonTable data={query.data} search={query.search} />
      <p className="comparison-context">Each career represents a different group of survey respondents. Differences in sample size and experience can affect the comparison; these figures are not individual salary predictions.</p>
    </section>
  </>;
}

export function CompareCareers() {
  const query = useCareerComparison();
  const filterQuery = useInsightFilters();
  const { react } = usePico();
  const filterOptions = filterQuery.data ? makeInsightFilterOptions(filterQuery.data) : null;

  function applyComparisonFilters(nextFilters) {
    query.applyFilters(nextFilters);
    const hasFilter = Boolean(nextFilters.year || nextFilters.country);
    react({
      state: hasFilter ? 'progress_dashboard' : 'ai_coach',
      title: hasFilter ? 'Comparison updated' : 'Filters reset',
      message: hasFilter
        ? `Showing side-by-side numbers${nextFilters.year ? ` for ${nextFilters.year}` : ''}${nextFilters.country ? ` (${nextFilters.country})` : ''}.`
        : 'Comparing all available survey years and countries.',
      openBubble: false,
      durationMs: 3800,
    });
  }
  return <PageContainer className="salary-page salary-comparison-page">
    <header className="comparison-hero">
      <svg className="comparison-hero__metro" viewBox="0 0 420 220" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="metroBody" x1="52" y1="95" x2="371" y2="176" gradientUnits="userSpaceOnUse"><stop stopColor="#fff" stopOpacity=".98"/><stop offset=".7" stopColor="#fffafd" stopOpacity=".96"/><stop offset="1" stopColor="#f0dce3" stopOpacity=".96"/></linearGradient>
          <linearGradient id="metroGlass" x1="78" y1="99" x2="351" y2="131" gradientUnits="userSpaceOnUse"><stop stopColor="#3d2633" stopOpacity=".92"/><stop offset=".56" stopColor="#74435a" stopOpacity=".88"/><stop offset="1" stopColor="#382330" stopOpacity=".94"/></linearGradient>
          <linearGradient id="metroWindshield" x1="316" y1="101" x2="365" y2="147" gradientUnits="userSpaceOnUse"><stop stopColor="#382330"/><stop offset="1" stopColor="#704159"/></linearGradient>
        </defs>
        {/* A clean side profile with the undercarriage, wheels and rails connected. */}
        <path d="M50 198H370M67 207H353" stroke="#8d2949" strokeOpacity=".22" strokeWidth="2" strokeLinecap="round" />
        <path d="M62 158V119C62 100 77 85 96 85H302C325 85 345 101 352 122L368 157C372 168 364 178 352 178H77C68 178 62 170 62 158Z" fill="url(#metroBody)" stroke="#8d2949" strokeOpacity=".42" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M80 115C81 102 91 93 104 93H297C315 93 329 104 334 120L339 135H78L80 115Z" fill="url(#metroGlass)" stroke="#fff" strokeOpacity=".85" strokeWidth="2" />
        <path d="M338 119C345 122 350 128 353 136L362 158C364 163 361 168 355 168H339V119Z" fill="url(#metroWindshield)" stroke="#fff" strokeOpacity=".82" strokeWidth="2" />
        <path d="M347 142 359 146M348 149 362 153" stroke="#fff" strokeOpacity=".2" strokeWidth="1.5" />
        <path d="M143 95V135M201 95V135M259 95V135" stroke="#fff" strokeOpacity=".55" strokeWidth="2" />
        <path d="M151 138V167M267 138V167" stroke="#8d2949" strokeOpacity=".3" strokeWidth="1.7" />
        <path d="M75 144H341V169H76C70 169 67 165 69 159L75 144Z" fill="#a32143" fillOpacity=".46" />
        <path d="M78 147H341" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" />
        <path d="M177 143V148M235 143V148" stroke="#fff" strokeOpacity=".82" strokeWidth="2" strokeLinecap="round" />
        <path d="M83 158H99M322 158H338" stroke="#fff" strokeOpacity=".94" strokeWidth="3" strokeLinecap="round" />
        <path d="M103 178H326" stroke="#8d2949" strokeOpacity=".46" strokeWidth="3" />
        <path d="M114 179C114 174 118 170 123 170H140C145 170 149 174 149 179M281 179C281 174 285 170 290 170H307C312 170 316 174 316 179" fill="#f7edf1" stroke="#8d2949" strokeOpacity=".38" strokeWidth="2" />
        <circle cx="131" cy="187" r="10" fill="#5a3445" fillOpacity=".74" stroke="#fff" strokeOpacity=".82" strokeWidth="2" />
        <circle cx="299" cy="187" r="10" fill="#5a3445" fillOpacity=".74" stroke="#fff" strokeOpacity=".82" strokeWidth="2" />
        <circle cx="131" cy="187" r="3" fill="#fff" fillOpacity=".76" />
        <circle cx="299" cy="187" r="3" fill="#fff" fillOpacity=".76" />
      </svg>
      <div className="comparison-hero__copy">
        <p className="salary-eyebrow"><span /> COMPARE CAREERS</p>
        <h1>Compare careers, <em>clearly.</em></h1>
        <p className="comparison-hero__description"><span>Explore how pay and experience differ across</span><span className="comparison-hero__description-lower">four career paths, side by side.</span></p>
        <div className="comparison-hero__context">
          <span><BriefcaseBusiness size={16} aria-hidden="true" /> Four career paths</span>
          <span><BarChart3 size={16} aria-hidden="true" /> One shared scale</span>
          <span><Database size={16} aria-hidden="true" /> Survey-based data</span>
        </div>
      </div>
      <div className="comparison-hero__visual" aria-label="The four career paths being compared">
        <div className="comparison-hero__card">
          <div className="comparison-hero__card-heading"><span className="comparison-hero__icon"><Layers3 size={20} aria-hidden="true" /></span><div><small>CAREER COMPARISON</small><strong>Four paths. One view.</strong></div></div>
          <div className="comparison-hero__roles" aria-hidden="true">
            <span>Backend</span><span>Frontend</span><span>DevOps</span><span>AI / ML</span>
          </div>
        </div>
      </div>
    </header>
    {filterQuery.error ? <ErrorState title="Filter options could not be loaded" message={filterQuery.error.message} error={filterQuery.error} onRetry={() => filterQuery.refetch()} /> : <>
      {filterQuery.isPending && <LoadingState message="Loading available filters…" />}
      {filterOptions && <ComparisonFilters key={JSON.stringify(query.filters)} filters={query.filters} options={filterOptions} onApply={applyComparisonFilters} />}
      {query.isFetching && !query.isPending && <p role="status" className="comparison-refreshing">Updating comparison…</p>}
      {filterQuery.data && <ComparisonResults query={query} filterData={filterQuery.data} />}
    </>}
  </PageContainer>;
}
