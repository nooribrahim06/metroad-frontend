import { SavedJobButton } from '../jobs/SavedJobButton';
import { useSavedJobStatuses } from '../jobs/savedJobsHooks';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, BriefcaseBusiness, Check, ExternalLink, X } from 'lucide-react';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { RequestErrorMessage } from '../../shared/components';
import {
  formatMatchExplanation,
  formatWorkMode,
  getJobDetail,
  getJobRecommendations,
  jobRecommendationsEnabled,
  safeApplicationUrl,
} from './jobRecommendationsApi';
import { JobLogo } from './JobLogo';

const MAX_ITEMS = 3;

function workModeTone(workMode) {
  const normalized = typeof workMode === 'string' ? workMode.trim().toUpperCase() : '';
  if (normalized === 'REMOTE') return 'remote';
  if (normalized === 'HYBRID') return 'hybrid';
  if (normalized === 'ONSITE' || normalized === 'ON_SITE') return 'onsite';
  return 'default';
}

function JobDetailDialog({ item, opener, onClose }) {
  const session = useAuthSession();
  const dialog = useRef(null);
  const close = useRef(null);
  const detailQuery = useQuery({
    queryKey: ['job-detail', session?.userId, item.id],
    queryFn: ({ signal }) => getJobDetail(item.id, { signal }),
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    const node = dialog.current;
    if (!node) return undefined;
    if (node.showModal && !node.open) node.showModal();
    else if (!node.showModal) node.setAttribute('open', '');
    close.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      opener?.focus();
    };
  }, [opener]);

  const detail = detailQuery.data ? { ...item, ...detailQuery.data } : item;
  const workModeLabel = formatWorkMode(detail.workMode);
  const sourceLabel = detail.sourceName || detail.source;
  const metaParts = [
    detail.companyName,
    detail.eligibility || detail.location || detail.countryName,
    workModeLabel,
  ].filter(Boolean);
  const explanation = formatMatchExplanation(item);
  const matchedSkills = Array.isArray(item.matchedSkills) ? item.matchedSkills : [];
  const allSkills = detailQuery.data?.skills?.length ? detailQuery.data.skills : (item.skills ?? []);
  const otherSkills = allSkills.filter((skill) => !matchedSkills.includes(skill));
  const roles = detailQuery.data?.roles?.length ? detailQuery.data.roles : (item.roles ?? []);
  const jobUrl = safeApplicationUrl(detail.jobUrl ?? detail.sourceUrl ?? detail.url ?? detail.applicationUrl);

  return (
    <dialog
      ref={dialog}
      className="job-detail-dialog"
      aria-labelledby="job-detail-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="job-detail-content">
        <button ref={close} type="button" className="job-detail-close" aria-label="Close recommendation" onClick={onClose}>
          <X size={22} />
        </button>
        <div className="job-detail-head">
          <JobLogo item={detailQuery.data ?? item} fallbackItem={item} className="job-detail-logo" />
          <div>
            <p className="eyebrow">{sourceLabel ? `Via ${sourceLabel}` : 'Recommended job'}</p>
            <h2 id="job-detail-title">{detail.title}</h2>
          </div>
        </div>
        {metaParts.length > 0 && <p className="landing-caption">{metaParts.join(' · ')}</p>}
        {explanation && <p className="job-detail-match">{explanation}</p>}

        {detailQuery.isPending && <div className="landing-skeleton" role="status">Loading job details…</div>}
        {detailQuery.isError && (
          <div className="job-detail-status">
            <RequestErrorMessage error={detailQuery.error} compact onRetry={() => detailQuery.refetch()} />
          </div>
        )}

        {matchedSkills.length > 0 && (
          <section>
            <h3>Matched skills</h3>
            <ul className="job-skill-tags">
              {matchedSkills.map((skill) => <li key={skill}><Check size={14} aria-hidden="true" />{skill}</li>)}
            </ul>
          </section>
        )}

        {otherSkills.length > 0 && (
          <section>
            <h3>Listed skills</h3>
            <ul className="job-skill-tags job-skill-tags--next">
              {otherSkills.map((skill) => <li key={skill}>{skill}</li>)}
            </ul>
          </section>
        )}

        {roles.length > 0 && (
          <section>
            <h3>Roles</h3>
            <ul className="job-skill-tags job-skill-tags--next">
              {roles.map((role) => <li key={role}>{role}</li>)}
            </ul>
          </section>
        )}

        {jobUrl && (
          <div className="job-detail-actions">
            {session ? (
              <a className="landing-button" href={jobUrl} target="_blank" rel="noopener noreferrer">
                {sourceLabel ? `View job on ${sourceLabel}` : 'View job'}
                <ExternalLink size={16} aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <Link className="landing-button" to="/sign-in">
                Sign in to view job <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}

function renderRecommendationsBody({ enabled, query, openerRefs, onSelect }) {
  if (!enabled) {
    return <p>Career recommendations will be available soon. Keep exploring the skills that interest you.</p>;
  }
  if (query.isPending) {
    return (
      <div className="job-rec-skeleton" role="status" aria-label="Loading recommended jobs">
        <span className="job-rec-skeleton__row" aria-hidden="true" />
        <span className="job-rec-skeleton__row" aria-hidden="true" />
        <span className="job-rec-skeleton__row" aria-hidden="true" />
        <span className="sr-only">Loading recommended jobs…</span>
      </div>
    );
  }
  if (query.isError) {
    const status = query.error?.status;
    if (status === 401) {
      return (
        <>
          <p>Sign in to see job recommendations for your profile.</p>
          <Link className="landing-text-link dashboard-cta-link" to="/sign-in">
            Sign in <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </>
      );
    }
    if (status === 429) {
      return <RequestErrorMessage error={query.error} compact onRetry={() => query.refetch()} />;
    }
    if (status === 400) {
      return (
        <div role="alert">
          <p>We couldn’t load job recommendations due to an invalid request.</p>
          <button type="button" className="landing-text-link" onClick={() => query.refetch()}>Try again</button>
        </div>
      );
    }
    return (
      <div role="alert">
        <p>We couldn’t load your recommended jobs right now.</p>
        <button type="button" className="landing-text-link" onClick={() => query.refetch()}>Try again</button>
      </div>
    );
  }
  if (query.data?.status === 'NEEDS_PROFILE') {
    return (
      <>
        <p>Add skills or a career role to get recommendations.</p>
        <Link className="landing-text-link dashboard-cta-link" to="/profile">
          Edit profile <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </>
    );
  }
  const items = query.data?.status === 'OK' ? query.data.items.slice(0, MAX_ITEMS) : [];
  if (query.data?.status === 'NO_MATCHES' || items.length === 0) {
    return (
      <>
        <p>No matching jobs right now.</p>
        <Link className="landing-text-link dashboard-cta-link" to="/salaries/compare">
          Explore careers <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </>
    );
  }

  return <JobList items={items} onUnavailable={() => query.refetch()} openerRefs={openerRefs} onSelect={onSelect} />;
}

function JobList({ items, openerRefs, onSelect, onUnavailable }) {
  const savedStatus = useSavedJobStatuses(items);
  const [mode, setMode] = useState(null);
  const modes = [...new Set(items.map(item => formatWorkMode(item.workMode)).filter(Boolean))];
  const active = modes.includes(mode) ? mode : null;
  const byMode = value => items.filter(item => !value || formatWorkMode(item.workMode) === value);

  return (
    <>
      {modes.length > 0 && (
        <div className="contributions-filters job-rec-filters" role="group" aria-label="Filter jobs by work mode">
          {[null, ...modes].map(value => (
            <button
              key={value ?? 'all'}
              type="button"
              className="contributions-filter-chip"
              aria-pressed={active === value}
              onClick={() => setMode(value)}
            >
              {value ?? 'All'} <b>{byMode(value).length}</b>
            </button>
          ))}
        </div>
      )}
      <ul className="job-rec-list" aria-label="Recommended jobs">
        {byMode(active).map((item) => {
          const workModeLabel = formatWorkMode(item.workMode);
          const modeTone = workModeTone(item.workMode);
          return (
            <li key={item.id} className="job-rec-item" data-mode={modeTone}>
              <div className="job-rec-item__main">
                <JobLogo item={item} />
                <div className="job-rec-item__body">
                  <h3 className="job-rec-item__heading">
                    <button
                      ref={(node) => {
                        if (node) openerRefs.current.set(item.id, node);
                        else openerRefs.current.delete(item.id);
                      }}
                      type="button"
                      className="job-rec-item__trigger"
                      aria-label={`View details for ${item.title}`}
                      onClick={() => onSelect(item.id)}
                    >
                      <span title={item.title}>{item.title}</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </h3>
                </div>
                <div className="dashboard-job__actions">
                  <SavedJobButton
                    jobId={item.id}
                    saved={savedStatus.savedIds.includes(String(item.id))}
                    statusLoading={savedStatus.isPending}
                    onUnavailable={onUnavailable}
                  />
                {workModeLabel && (
                  <span className="job-rec-mode" data-mode={modeTone}>
                    {workModeLabel}
                  </span>
                )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function JobRecommendations() {
  const session = useAuthSession();
  const enabled = jobRecommendationsEnabled();
  const query = useQuery({
    queryKey: ['job-recommendations', session?.userId, MAX_ITEMS],
    queryFn: ({ signal }) => getJobRecommendations({ limit: MAX_ITEMS, signal }),
    enabled: Boolean(session) && enabled,
    retry: false,
    staleTime: 60_000,
  });
  const [params, setParams] = useSearchParams();
  const requested = params.get('job');
  const returnJobId = enabled && /^[1-9]\d{0,18}$/.test(requested ?? '') ? requested : null;
  const [selectedId, setSelectedId] = useState(null);
  const openerRefs = useRef(new Map());

  useEffect(() => {
    setSelectedId(null);
  }, [session?.userId]);

  if (!session) return null;

  const selectedItem = query.data?.items?.find(item => item.id === (returnJobId ?? selectedId))
    ?? (returnJobId ? { id: returnJobId, title: 'Job details' } : null);

  function closeDetails() {
    setSelectedId(null);
    if (returnJobId) {
      const next = new URLSearchParams(params);
      next.delete('job');
      setParams(next, { replace: true, preventScrollReset: true });
    }
  }

  return (
    <section className="dashboard-card dashboard-job" aria-labelledby="job-recommendation-title">
      <div className="job-rec-head">
        <div>
          <div className="dashboard-card-label">
            <BriefcaseBusiness size={18} aria-hidden="true" />
            <span>Recommended for you</span>
          </div>
          <h2 id="job-recommendation-title">Recommended jobs</h2>
        </div>
        {import.meta.env.VITE_ENABLE_MOCKS === 'true' && query.data?.status === 'OK' && (
          <span className="dashboard-pill">Sample listings</span>
        )}
      </div>

      {renderRecommendationsBody({ enabled, query, openerRefs, onSelect: setSelectedId })}

      {selectedItem && (
        <JobDetailDialog
          key={selectedItem.id}
          item={selectedItem}
          opener={openerRefs.current.get(selectedItem.id) ?? null}
          onClose={closeDetails}
        />
      )}
    </section>
  );
}
