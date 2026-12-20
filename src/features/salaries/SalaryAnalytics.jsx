import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Database, X } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState, PageContainer } from '../../shared/components';
import { useSalaryAnalytics } from './analyticsHooks';
import { useInsightFilters } from './insightFiltersHooks';
import { makeInsightFilterOptions } from './insightFiltersApi';
import { usePico } from '../pico';
import { getPicoAssetUrls } from '../pico/picoCatalog';
import { formatSalary } from './format';
import { AnalyticsToolbar } from './components/AnalyticsToolbar';
import { Distribution, Experience, Technologies, Trend } from './components/AnalyticsCharts';
import './salary-analytics.css';

const jokes = ['Wait, you guys get paid?', 'I asked for a raise. They raised my workload.', 'My salary expectations? Somewhere between P75 and a private island.'];

function Hero({ joke, setJoke, years, onTell }) {
  const last = useRef(null);
  useEffect(() => {
    if (!joke) return;
    const timer = setTimeout(() => setJoke(null), 5000);
    return () => clearTimeout(timer);
  }, [joke, setJoke]);
  function tellJoke() {
    onTell();
    const choices = jokes.filter(line => line !== last.current);
    last.current = choices[Math.floor(Math.random()*choices.length)];
    setJoke(last.current);
  }
  return <header className="ci-hero">
    <div className="ci-copy"><p className="ci-eyebrow">Career insights</p>
      <h1>Salary, with <em>context.</em></h1>
      <p className="ci-intro">Explore how developer pay changes with experience, technology and location.</p>
      <div className="ci-meta"><span><Database size={16}/> Developer survey</span>{years.length > 0 && <span><CalendarDays size={16}/>{Math.min(...years)}{years.length>1 && '–'+Math.max(...years)}</span>}</div>
    </div>
    <div className="ci-stage">
      <div className="ci-board" aria-hidden="true"><div className="ci-board-face"><div className="ci-board-rule"/><div className="ci-board-graphics">
        <div className="ci-donut"/><div className="ci-board-bars">{[32,55,44,76,97].map(h => <i key={h} style={{height:h+'%'}}/>)}</div>
      </div><div className="ci-board-lines"><i/><i/><i/></div></div></div>
      <button className="ci-pico" aria-label="Hear a joke from Pico" onClick={tellJoke}><img src={getPicoAssetUrls('pointing',512).webp} alt="" /></button>
      {joke && <div className="ci-joke"><span role="status">{joke}</span><button aria-label="Dismiss joke" onClick={() => setJoke(null)}><X size={16}/></button></div>}
    </div>
  </header>;
}

function Section({ query, title, kind, children }) {
  return <section className={'ci-panel ci-'+kind} aria-label={title} aria-busy={query.isFetching}>
    {query.error ? <ErrorState title={title+' could not be loaded'} error={query.error} message={query.error.message} onRetry={query.refetch} />
      : query.isPending ? <LoadingState message={'Loading '+title.toLowerCase()+'…'} />
      : !query.data ? <EmptyState title="No data available" explanation="Try a different cohort." />
      : children(query.data)}
    {query.isPlaceholderData && <div className="ci-updating" role="status">Updating {title.toLowerCase()}…</div>}
  </section>;
}

export function SalaryAnalytics() {
  const { filters, change, trend, distribution, experience, technologies } = useSalaryAnalytics();
  const catalog = useInsightFilters();
  const options = useMemo(() => catalog.data && makeInsightFilterOptions(catalog.data), [catalog.data]);
  const years = catalog.data?.years ?? [];
  const [joke, setJoke] = useState(null);
  const { react, minimized, drawerOpen, reaction, clearReaction } = usePico();
  const current = JSON.stringify(filters);
  const announced = useRef(current);
  const cooldown = useRef(0);
  const median = distribution.data?.suppressed || distribution.isPlaceholderData || distribution.error ? null : distribution.data?.median;
  const settling = [distribution, experience, technologies, trend].some(query => query.isFetching || query.isError);
  useEffect(() => {
    if (announced.current === current || settling) return;
    if (joke || minimized || drawerOpen || reaction || !Number.isFinite(median) || Date.now() < cooldown.current) {
      announced.current = current;
      return;
    }
    const timer = setTimeout(() => {
      announced.current = current;
      cooldown.current = Date.now()+60_000;
      react({ state: 'progress_dashboard', title: 'Cohort median', message: 'Half of this cohort earned '+formatSalary(median)+' or less per year.', durationMs: 4500 });
    }, 750);
    return () => clearTimeout(timer);
  }, [current, settling, joke, minimized, drawerOpen, reaction, median, react]);

  function toggle(key, value) { change(key, value === filters[key] ? '' : value); }
  return <PageContainer className="salary-analytics-page">
    <Hero years={years} joke={joke} setJoke={setJoke} onTell={() => {
      if (reaction?.title === 'Cohort median') clearReaction();
    }} />
    {catalog.error ? <ErrorState title="Filter options could not be loaded" error={catalog.error} message={catalog.error.message} onRetry={catalog.refetch}/>
      : options ? <AnalyticsToolbar filters={filters} options={options} change={change}/> : <LoadingState message="Loading cohort filters…" />}
    <div className="ci-panels">
      <Section query={trend} title="Salary trend" kind="trend">{data => <Trend data={data} years={years} selected={filters.year} choose={value => toggle('year',value)} />}</Section>
      <Section query={distribution} title="Salary distribution" kind="distribution">{data => <Distribution data={data} />}</Section>
      <Section query={experience} title="Salary by experience" kind="experience-panel">{data => <Experience data={data} median={median} />}</Section>
      <Section query={technologies} title="Technology explorer" kind="technologies">{data => <Technologies data={data} selected={filters.technology} choose={value => toggle('technology',value)} />}</Section>
    </div>
    <p className="ci-footnote">Survey statistics describe groups of respondents. Individual salaries vary. Small samples are suppressed to protect respondents.</p>
  </PageContainer>;
}
