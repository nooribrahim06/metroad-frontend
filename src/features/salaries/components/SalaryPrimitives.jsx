import { ArrowRight, ExternalLink, Info, Route } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { Badge, EmptyState, ErrorState, LoadingState, Select } from '../../../shared/components';
import { careerLines } from '../../career-lines';
import { safeSourceUrl } from '../format';

export function SalaryNavigation({ careerSlug = 'backend', search = '' }) {
  return <nav className="salary-navigation" aria-label="Career insights navigation">
    <NavLink to={`/salaries/${careerSlug}${search}`}>Career insights</NavLink>
    <NavLink to={`/salaries/compare${search}`}>Compare careers</NavLink>
    <NavLink to={`/salaries/sources${search}`}>Sources & methodology</NavLink>
  </nav>;
}

export function DatasetNotice({ data }) {
  if (!data?.isDemo) return null;
  return <aside className="salary-demo-notice" aria-label="Sample data notice">
    <Info size={18} aria-hidden="true" />
    <p><strong>Sample data.</strong> These figures are illustrative, not verified survey results or salary guidance.</p>
  </aside>;
}

export function SalaryFilters({ query, careerSlug, onCareerChange }) {
  if (!query.filters || query.noFilters) return null;
  return <div className="salary-filter-strip">
    <div className="salary-filters">
      {onCareerChange && <Select label="Career path" value={careerSlug} onChange={(event) => onCareerChange(event.target.value)}
        options={careerLines.map((career) => ({ value: career.slug, label: career.name }))} />}
      <Select label="Survey year" value={query.year ?? ''} onChange={(event) => query.setFilter('year', event.target.value)}
        options={query.filters.years.map((year) => ({ value: year, label: String(year) }))} />
      <Select label="Geography" value={query.geography ?? ''} onChange={(event) => query.setFilter('geography', event.target.value)}
        options={query.filters.geographies} helperText="Only supported groups are listed." />
    </div>
    <p className="salary-filter-note"><Route size={16} aria-hidden="true" /> A career is more than a number.</p>
  </div>;
}

export function SalaryRequestState({ query, children }) {
  if (query.loading) return <LoadingState message="Gathering career insights…" />;
  if (query.error) return <ErrorState title="We couldn't load these insights" message={query.error.message} onRetry={query.retry} />;
  if (query.noFilters) return <EmptyState title="No datasets available yet" explanation="Career insights will appear here when a supported dataset is published." />;
  if (!query.data || query.data.observations.length === 0) return <EmptyState title="No insights for this selection" explanation="There are no published observations for this year and geography. Try another available selection." />;
  return <>
    {query.correctedFilter && <p className="salary-selection-note" role="status">That filter isn't available. Showing the supported selection above.</p>}
    {query.refreshing && <p role="status" className="salary-selection-note">Refreshing insights…</p>}
    {children}
  </>;
}

export function ScopeLine({ data }) {
  if (!data) return null;
  return <div className="salary-scope">
    <span>{data.surveyYear}</span><span>{data.geographyLabel}</span><span>USD / year</span>
    {data.isDemo && <Badge tone="warning">Illustrative dataset</Badge>}
  </div>;
}

export function SourceNote({ data }) {
  const url = safeSourceUrl(data.source.url);
  const date = data.importedAt ? new Date(data.importedAt) : null;
  const validDate = date && Number.isFinite(date.getTime());
  return <div className="salary-source-note">
    <p>Source: {url ? <a href={url} target="_blank" rel="noreferrer">{data.source.name}<ExternalLink aria-hidden="true" size={14} /></a> : <strong>{data.source.name}</strong>}.
      {validDate && <> Updated {new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)}.</>}
    </p>
    <p>{data.isDemo ? 'No measured survey data is represented in this preview.' : 'Survey results describe respondents, not a guaranteed outcome for you. Roles may differ in geography and experience.'}</p>
  </div>;
}

export function CareerLineLinks({ selectedSlug, search = '' }) {
  return <div className="salary-career-directory" aria-label="Explore other career paths">
    {careerLines.map((career) => <Link className={`salary-career-link ${selectedSlug === career.slug ? 'is-selected' : ''}`}
      key={career.slug} to={`/salaries/${career.slug}${search}`} style={{ '--route-color': career.color }}
      aria-current={selectedSlug === career.slug ? 'page' : undefined}>
      <span className="salary-route-number">{career.number}</span>
      <span><strong>{career.name}</strong><span className="salary-career-link__subtitle">Explore this path</span></span>
      <ArrowRight size={18} aria-hidden="true" />
    </Link>)}
  </div>;
}
