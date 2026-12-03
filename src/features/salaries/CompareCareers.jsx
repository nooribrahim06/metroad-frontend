import { ArrowUpRight } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { LoadingState, PageContainer } from '../../shared/components';
import { useSalaryInsights } from './hooks';
import { ComparisonTable } from './components/ComparisonTable';
import { DatasetNotice, SalaryFilters, SalaryNavigation, SalaryRequestState, ScopeLine, SourceNote } from './components/SalaryPrimitives';
import './salaries.css';

// Keep the chart library out of the initial homepage download.
const SalaryChart = lazy(() => import('./components/SalaryChart').then((module) => ({ default: module.SalaryChart })));

export function CompareCareers() {
  const query = useSalaryInsights();
  const [metric, setMetric] = useState('pay');
  return <PageContainer className="salary-page">
    <SalaryNavigation search={query.search} />
    <header className="salary-header salary-header--compare">
      <div className="intro-reveal">
        <p className="salary-eyebrow"><span /> COMPARE CAREERS / FOUR DIRECTIONS</p>
        <h1><span className="intro-reveal__line">Different paths.</span><br /><em className="intro-reveal__line">A wider perspective.</em></h1>
        <p className="salary-intro">Compare career-level compensation and experience in one consistent view. Let context guide the comparison.</p>
      </div>
      <div className="salary-compare-mark" aria-hidden="true"><span>01</span><span>02</span><span>03</span><span>04</span></div>
    </header>
    <SalaryFilters query={query} />
    <SalaryRequestState query={query}>
      {query.data && <>
        <DatasetNotice data={query.data} />
        <section className="salary-comparison-panel" aria-labelledby="comparison-title">
          <div className="salary-section-heading"><h2 id="comparison-title">Four careers, side by side</h2><ScopeLine data={query.data} /></div>
          <Suspense fallback={<LoadingState message="Preparing the comparison chart…" />}>
            <SalaryChart data={query.data} metric={metric} onMetricChange={setMetric} />
          </Suspense>
          <ComparisonTable data={query.data} search={query.search} />
          <SourceNote data={query.data} />
        </section>
        <aside className="salary-comparison-footnote"><div><h3>Comparison needs context.</h3><p>These are different respondent groups. Country mix, experience, and sample sizes can differ between roles. Higher medians do not establish that one path pays more for otherwise comparable individuals.</p></div>
          <Link to={`/salaries/sources${query.search}`}>How to read the data <ArrowUpRight size={18} aria-hidden="true" /></Link></aside>
      </>}
    </SalaryRequestState>
  </PageContainer>;
}
