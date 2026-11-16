import { useState } from 'react';
import { ArrowUpRight, Info, Layers3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState, LoadingState, PageContainer, Select } from '../../shared/components';
import { apiConfig } from '../../shared/api/config';
import { CareerComparisonTable } from './components/CareerComparisonTable';
import { ExperienceComparisonChart } from './components/ExperienceComparisonChart';
import { SalaryChart } from './components/SalaryChart';
import { SalaryNavigation } from './components/SalaryPrimitives';
import { useCareerComparison } from './comparisonHooks';
import './salaries.css';
import './salary-comparison.css';

const filterOptions = {
  year: [
    { value: '2026', label: '2026' },
    { value: '2025', label: '2025' },
  ],
  country: [
    { value: '', label: 'All countries' },
    { value: 'EGY', label: 'Egypt' },
  ],
};

function ComparisonFilters({ filters, onApply }) {
  const [draft, setDraft] = useState(filters);
  return <form className="comparison-filters" onSubmit={(event) => { event.preventDefault(); onApply(draft); }}>
    <div className="comparison-filters__fields">
      <Select label="Survey year" value={draft.year} options={filterOptions.year}
        onChange={(year) => setDraft((current) => ({ ...current, year }))} />
      <Select label="Country" value={draft.country} options={filterOptions.country}
        onChange={(country) => setDraft((current) => ({ ...current, country }))} />
    </div>
    <button type="submit">Apply filters</button>
  </form>;
}

function ComparisonResults({ query }) {
  if (query.isPending) return <LoadingState message="Comparing salary distributions…" />;
  if (query.error) return <ErrorState title="The comparison could not be loaded" message={query.error.message} onRetry={() => query.refetch()} />;
  if (!query.data?.length) return null;

  const scope = query.filters.country ? 'Egypt' : 'All countries';
  return <>
    {apiConfig.useMocks && <aside className="salary-demo-notice comparison-preview-notice" aria-label="Sample data notice">
      <Info size={18} aria-hidden="true" /><p><strong>Sample data.</strong> These figures are illustrative, not verified results for the selected filters.</p>
    </aside>}
    <section className="comparison-results" aria-labelledby="comparison-title">
      <div className="comparison-results__heading">
        <div><p className="salary-eyebrow"><span /> CAREER COMPARISON / ANNUAL USD</p>
          <h2 id="comparison-title">Four careers, one shared scale.</h2>
          <p>Compare the median and available salary percentiles for each career group.</p></div>
        <div className="salary-scope"><span>{query.filters.year} survey</span><span>{scope}</span><span>USD / year</span></div>
      </div>
      <SalaryChart data={query.data} />
      {apiConfig.useMocks
        ? <aside className="comparison-experience-preview"><strong>Experience comparison preview.</strong> The local sample data has no separate experience breakdown for each career. This chart will use each role’s salary-by-experience response when the service is connected.</aside>
        : <ExperienceComparisonChart data={query.data} />}
      <CareerComparisonTable data={query.data} search={query.search} />
      <p className="comparison-context">Each career represents a different group of survey respondents. Differences in sample size and experience can affect the comparison; these figures are not individual salary predictions.</p>
    </section>
    <Link className="comparison-method-link" to={`/salaries/sources${query.search}`}>
      Read the survey methodology <ArrowUpRight size={18} aria-hidden="true" />
    </Link>
  </>;
}

export function CompareCareers() {
  const query = useCareerComparison();
  return <PageContainer className="salary-page salary-comparison-page">
    <SalaryNavigation search={query.search} />
    <header className="salary-header salary-header--compare">
      <div><p className="salary-eyebrow"><span /> COMPARE CAREERS / FOUR DIRECTIONS</p>
        <h1>Different paths.<br /><em>A wider perspective.</em></h1>
        <p className="salary-intro">Compare annual salary distributions across the four career paths using the same filters and scale.</p>
      </div>
      <div className="salary-compare-mark" aria-hidden="true"><span>01</span><span>02</span><span>03</span><span>04</span></div>
    </header>
    <ComparisonFilters key={JSON.stringify(query.filters)} filters={query.filters} onApply={query.applyFilters} />
    {query.isFetching && !query.isPending && <p role="status" className="comparison-refreshing">Updating comparison…</p>}
    <ComparisonResults query={query} />
    <div className="comparison-legend-note"><Layers3 size={16} aria-hidden="true" /><span>Bar colors identify the career path. The chart compares medians; the table shows P25, median, P75, and respondent count when provided.</span></div>
  </PageContainer>;
}
