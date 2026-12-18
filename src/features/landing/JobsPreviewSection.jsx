import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChartNoAxesColumn, LockKeyhole, RefreshCw } from 'lucide-react';
import { JobLogo } from './JobLogo';
import { formatWorkMode, getJobMarket, jobRecommendationsEnabled } from './jobRecommendationsApi';
import './jobs-preview.css';

const number = new Intl.NumberFormat('en-US');
const views = { workMode: 'Work mode', skills: 'Skills', source: 'Sources' };

function MarketChart({ total, facets }) {
  const [view, setView] = useState('workMode');
  const rows = [...facets[view]].sort((a, b) => b.count - a.count).slice(0, 3);
  return (
    <div className="market-chart">
      <div className="market-totals">
        <div><strong>{number.format(total)}</strong>Active jobs</div>
        <div><strong>{number.format(facets.skills.length)}</strong>Skills listed</div>
        <div><strong>{number.format(facets.source.length)}</strong>Job sources</div>
      </div>
      <div role="group" aria-label="Break down jobs by" className="market-switch">
        {Object.entries(views).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={key === view} onClick={() => setView(key)}>{label}</button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true" className="market-bars">
        {rows.map(row => {
          const label = view === 'workMode' ? formatWorkMode(row.value) : row.label;
          return (
            <div key={row.value} className="market-bar">
              <span title={label}>{label}</span>
              <span aria-hidden="true"><i style={{ transform: `scaleX(${row.count / total})` }} /></span>
              <b>{number.format(row.count)}</b>
            </div>
          );
        })}
        {!rows.length && <span>No breakdown available yet.</span>}
      </div>
    </div>
  );
}

function JobPreview({ job, authQuery }) {
  const destination = new URL(authQuery.get('returnTo') || '/', 'https://devatlas.local');
  destination.searchParams.set('job', job.id);
  const query = new URLSearchParams({ returnTo: '/' + destination.search });
  return (
    <li>
      <Link to={`/sign-in?${query}`} aria-label={`Sign in to view ${job.title} at ${job.companyName || 'this company'}`}>
        <JobLogo item={job} className="jobs-preview__job-avatar" />
        <div>
          <strong>{job.title}</strong>
          <span>{[job.companyName, job.workMode].filter(Boolean).join(' · ')}</span>
        </div>
        <LockKeyhole size={16} aria-hidden="true" />
      </Link>
    </li>
  );
}

export function JobsPreviewSection({ authQuery }) {
  const enabled = jobRecommendationsEnabled();
  const sample = import.meta.env.VITE_ENABLE_MOCKS === 'true';
  const market = useQuery({
    queryKey: ['guest-job-market', sample],
    queryFn: ({ signal }) => getJobMarket({ signal }),
    enabled,
    staleTime: 60_000,
    refetchInterval: 300_000,
    retry: false,
  });
  const data = market.data;
  return (
    <section id="landing-jobs" className="jobs-preview" aria-labelledby="landing-jobs-title">
      <div className="market-heading">
        <div>
          <p className="eyebrow">03 · Recommended jobs</p>
          <h2 id="landing-jobs-title">See where your <em className="editorial">skills lead.</em></h2>
        </div>
        {enabled && <Link className="landing-button" to={`/sign-in?${authQuery}`}>
          Sign in for job matches <ArrowUpRight size={17} aria-hidden="true" />
        </Link>}
      </div>
      {!enabled ? (
        <div>
          <p>Personal career matching isn’t available yet. Explore career insights to compare your options.</p>
          <Link className="landing-text-link" to="/salaries/analytics">Explore career insights <ArrowUpRight size={17} /></Link>
        </div>
      ) : !data ? (
        <div className="market-status" role="status">
          {market.isError ? <>Job listings are unavailable right now.
            <button type="button" onClick={() => market.refetch()}><RefreshCw size={16} />Try again</button>
          </> : 'Loading job market data…'}
        </div>
      ) : (
        <div className="market-board">
          <div className="market-panel">
            <div className="market-caption">
              <ChartNoAxesColumn size={19} aria-hidden="true" /> Job market
              <span>{sample ? 'Sample data' : market.isError ? 'Last available' : 'Active listings'}</span>
            </div>
            {data.total ? <MarketChart total={data.total} facets={data.facets} /> : <p>No active jobs right now.</p>}
          </div>
          <div className="market-listings">
            <h3>{sample ? 'Sample openings' : 'Latest openings'}</h3>
            <p>Sign in to view details and apply.</p>
            {data.total && data.items.length ? (
              <ul>{data.items.map(job => <JobPreview key={job.id} job={job} authQuery={authQuery} />)}</ul>
            ) : <p>Check back soon for new openings.</p>}
            {market.isError && <small>Refresh failed. Showing the last available results.</small>}
          </div>
        </div>
      )}
    </section>
  );
}
