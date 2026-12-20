import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BarChart3, Layers } from 'lucide-react';
import { careerLines } from '../career-lines';
import { PicoSprite } from '../pico';
import { exhibits } from './exhibits';
import { getSalaryAnalytics } from '../salaries/analyticsApi';
import { useInsightFilters } from '../salaries/insightFiltersHooks';
import './salaries-feature.css';

function formatUsd(value) {
  if (value == null) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

function landingRoleOptions(roles = []) {
  const options = [{ slug: '', label: 'All roles' }];
  const remaining = new Map(roles.map((role) => [role.slug, role.name]));
  for (const line of careerLines) {
    const slug = [line.slug, line.learningLineSlug].find((key) => remaining.has(key));
    if (!slug) continue;
    options.push({ slug, label: line.name });
    remaining.delete(line.slug);
    remaining.delete(line.learningLineSlug);
  }
  return [...options, ...Array.from(remaining, ([slug, label]) => ({ slug, label }))].slice(0, 5);
}

export function SalariesFeatureSection() {
  const [role, setRole] = useState('');
  const [selectedBracketId, setSelectedBracketId] = useState('all');
  const sectionRef = useRef(null);
  const [enabled, setEnabled] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (enabled) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setEnabled(true);
    }, { rootMargin: '600px 0px' });
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [enabled]);

  const filtersQuery = useInsightFilters({ enabled });
  const roleOptions = landingRoleOptions(filtersQuery.data?.roles);

  const query = useQuery({
    enabled,
    queryKey: ['landing-insights', role || 'all'],
    queryFn: ({ signal }) => getSalaryAnalytics(role ? { role } : {}, { signal }),
    retry: false,
    staleTime: 60000,
  });

  const distribution = query.data?.distribution;
  const groups = query.data?.experience?.groups || [];
  const activeGroup = groups.find((item) => String(item.bracketId) === String(selectedBracketId));
  const technologies = (query.data?.technologies?.technologies || []).slice(0, 4);
  const sample = import.meta.env.VITE_ENABLE_MOCKS === 'true';

  const median = activeGroup ? activeGroup.medianSalary : distribution?.median;
  const isSuppressedView = (activeGroup ?? distribution)?.suppressed || !Number.isFinite(median);
  const activeHeadlineSalary = isSuppressedView ? 'Not available' : formatUsd(median);

  const bracketUnit = activeGroup?.bracketLabel?.includes('year') ? activeGroup.bracketLabel : `${activeGroup?.bracketLabel} yrs`;
  const headlineSubtitle = activeGroup
    ? activeGroup.suppressed
      ? `Too few responses for ${bracketUnit} in this cohort.`
      : `Median compensation for ${activeGroup.seniorityLabel || bracketUnit} (${bracketUnit}) · ${activeGroup.sampleSize} responses`
    : distribution?.sampleSize === 0
      ? 'No salary responses are available yet.'
      : distribution?.suppressed
      ? 'There are too few responses to publish this salary.'
      : `Median annual compensation across ${distribution?.sampleSize ?? 0} responses`;

  const p25 = distribution?.p25;
  const p75 = distribution?.p75;
  // Keep one scale per role, including bracket medians outside the middle 50%.
  const bracketMedians = groups.filter(group => !group.suppressed && Number.isFinite(group.medianSalary))
    .map(group => group.medianSalary);
  const low = Math.min(p25, ...bracketMedians);
  const high = Math.max(p75, ...bracketMedians);
  const position = value => high === low ? '50%' : `${100 * (value - low) / (high - low)}%`;
  const normalizedRole = role === 'ml-engineer' ? 'ai' : role;
  const activeExhibit = exhibits[normalizedRole] || null;

  return (
    <section
      ref={sectionRef}
      id="landing-salaries"
      className="salaries-feature"
      aria-labelledby="landing-salaries-title"
      style={activeExhibit ? { '--salary-ink': activeExhibit.ink, '--salary-tint': activeExhibit.tint } : undefined}
    >
      <div className="salaries-feature__layout">
        <div className="salaries-feature__copy" data-landing-copy>
          <p className="eyebrow">02 · Salaries & Market Insights</p>
          <h2 id="landing-salaries-title">
            Understand the work <em className="editorial">Compare the numbers.</em>
          </h2>
          <p>
            Switch between tech paths and experience brackets to explore real salary distributions and the tools developers use most.
          </p>

          <div className="salaries-feature__filters" data-landing-motion>
            <div>
              <span className="salaries-feature__filter-label">Choose role</span>
              <div className="salaries-feature__pills" role="group" aria-label="Filter salary insights by role">
                {roleOptions.map((option) => (
                  <button
                    key={option.slug || 'all'}
                    type="button"
                    aria-pressed={role === option.slug}
                    onClick={() => {
                      setRole(option.slug);
                      setSelectedBracketId('all');
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {filtersQuery.isPending && <p role="status" className="landing-caption">Loading available roles…</p>}
              {filtersQuery.isError && <div role="status" className="landing-caption">
                Role filters couldn’t load. You can still view all roles.{' '}
                <button type="button" className="landing-text-link" onClick={() => filtersQuery.refetch()}>Retry role filters</button>
              </div>}
              {filtersQuery.isSuccess && filtersQuery.data.roles.length === 0 && (
                <p className="landing-caption">No role filters are available yet.</p>
              )}
            </div>

            {groups.length > 0 && (
              <div>
                <span className="salaries-feature__filter-label">Experience level</span>
                <div className="salaries-feature__pills" role="group" aria-label="Filter salary insights by experience">
                  <button
                    type="button"
                    aria-pressed={selectedBracketId === 'all'}
                    onClick={() => setSelectedBracketId('all')}
                  >
                    All levels
                  </button>
                  {groups.map((group) => (
                    <button
                      key={group.bracketId}
                      type="button"
                      aria-pressed={String(selectedBracketId) === String(group.bracketId)}
                      onClick={() => setSelectedBracketId(String(group.bracketId))}
                    >
                      {group.seniorityLabel || `${group.bracketLabel} yrs`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="salaries-feature__links">
            <Link className="landing-button" to="/salaries/analytics">
              <BarChart3 size={17} aria-hidden="true" /> Explore salary analytics
            </Link>
            <Link className="landing-text-link" to="/salaries/compare">
              Compare all careers <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="salaries-feature__card">
          <div className="salaries-feature__card-top">
            <span className="landing-kicker">
              {sample ? 'Sample salary data' : 'Salary distribution'} · USD / year
            </span>
            <span className="salaries-feature__role-tag">
              {roleOptions.find((item) => item.slug === role)?.label || 'All roles'}
            </span>
          </div>

          {query.isPending ? (
            <p className="salaries-feature__state" role="status">
              Loading salary insights…
            </p>
          ) : query.isError ? (
            <div className="salaries-feature__state" role="alert">
              <p>Salary insights couldn’t load.</p>
              <button type="button" className="landing-text-link" onClick={() => query.refetch()}>
                Try again
              </button>
            </div>
          ) : (
            <>
              <strong
                key={`${role}:${selectedBracketId}:${activeHeadlineSalary}`}
                className="salaries-feature__figure numeric"
              >
                {activeHeadlineSalary}
              </strong>
              <p className="salaries-feature__subtitle">{headlineSubtitle}</p>

              <div className="salaries-feature__pico-note" aria-hidden="true">
                <PicoSprite
                  state={isSuppressedView ? 'thinking' : 'progress_dashboard'}
                  size={40}
                  careerSlug={normalizedRole || undefined}
                  interactive
                  decorative
                />
                <span>
                  {isSuppressedView
                    ? 'Rare cohort alert — DevAtlas hides tiny samples instead of guessing!'
                    : activeGroup
                      ? 'The dot shows this level’s median. The colored band covers the middle 50% across all levels.'
                      : 'Tap roles or brackets on the left to watch the salary pulse move!'}
                </span>
              </div>

              {!distribution?.suppressed && Number.isFinite(p25) && Number.isFinite(p75) && p25 <= p75 && <div className="salaries-feature__range-box">
                <div className="salaries-feature__track" aria-hidden="true">
                  <span className="salaries-feature__fill" style={{ left: position(p25), right: `calc(100% - ${position(p75)})` }} />
                  {!isSuppressedView && <span
                    className="salaries-feature__marker"
                    style={{ left: position(median) }}
                  />}
                </div>
                <div className="salaries-feature__percentiles">
                  <span>
                    25th percentile
                    <b className="numeric">{distribution?.suppressed ? '—' : formatUsd(p25)}</b>
                  </span>
                  <span>
                    75th percentile
                    <b className="numeric">{distribution?.suppressed ? '—' : formatUsd(p75)}</b>
                  </span>
                </div>
              </div>}

              {technologies.length > 0 && (
                <div className="salaries-feature__tech">
                  <span className="salaries-feature__tech-title">
                    <Layers size={14} aria-hidden="true" /> Top tools in this cohort
                  </span>
                  <ul>
                    {technologies.map((tech) => (
                      <li key={tech.techId}>
                        <div className="salaries-feature__tech-row">
                          <span>{tech.techName}</span>
                          <small className="numeric">{Math.round(tech.percentage)}%</small>
                        </div>
                        <div className="salaries-feature__tech-bar" aria-hidden="true">
                          <span style={{ width: `${Math.min(100, tech.percentage)}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          <small className="salaries-feature__footnote">
            {sample
              ? 'Illustrative data for exploring the interface.'
              : 'Group statistics are not individual salary predictions.'}
          </small>
        </div>
      </div>
    </section>
  );
}
