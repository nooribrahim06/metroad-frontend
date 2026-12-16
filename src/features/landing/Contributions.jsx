import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowUpRight, BookOpen, CheckCircle2, Clock3, FileText, GraduationCap, MapPin, Video, XCircle } from 'lucide-react';
import { MapRequestError } from '../learning-map/MapAccess';
import { useResourceSubmissions } from '../learning-map/hooks';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { PicoSprite, usePico } from '../pico';

const STATUS_META = {
  approved: { label: 'Approved', Icon: CheckCircle2, picoState: 'celebrating', tip: 'Nice! Your approved resource is live for other learners.' },
  pending: { label: 'Pending', Icon: Clock3, picoState: 'thinking', tip: 'In the advisor queue — hang tight!' },
  rejected: { label: 'Rejected', Icon: XCircle, picoState: 'ai_coach', tip: 'Check the reviewer note — a fresher link can be resubmitted anytime.' },
};

function submissionTypeIcon(type) {
  switch (type) {
    case 'video': return Video;
    case 'course': return GraduationCap;
    case 'article':
    case 'documentation': return FileText;
    default: return BookOpen;
  }
}

function formatShortDate(iso) {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return null;
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(time);
}

export function Contributions() {
  const session = useAuthSession();
  const query = useResourceSubmissions();
  const { react } = usePico();
  const [statusFilter, setStatusFilter] = useState('all');
  if (!hasPermission(session, 'RESOURCE_SUBMISSION_VIEW_OWN')) return null;

  const allRows = query.data?.pages.flatMap(page => page.submissions) || [];
  const counts = allRows.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});
  const filteredRows = (statusFilter === 'all'
    ? allRows
    : allRows.filter(item => item.status === statusFilter)).slice(0, 3);

  function chooseFilter(nextStatus) {
    setStatusFilter(nextStatus);
    const meta = STATUS_META[nextStatus];
    if (meta) {
      react({
        state: meta.picoState,
        title: `${meta.label} submissions`,
        message: meta.tip,
        openBubble: false,
        durationMs: 3600,
      });
    }
  }

  return (
    <section className="journey-contributions" aria-labelledby="contributions-title">
      <div className="landing-section-heading">
        <div>
          <p className="eyebrow">Learning goes both ways</p>
          <h2 id="contributions-title">Your contributions</h2>
        </div>
        <Link className="landing-text-link dashboard-cta-link contributions-all-link" to="/learning-map/submissions">
          <span>All submissions</span>
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>

      {!query.isPending && !query.isError && allRows.length > 0 && (
        <div className="contributions-filters" role="group" aria-label="Filter submissions by status">
          <button
            type="button"
            className="contributions-filter-chip"
            aria-pressed={statusFilter === 'all'}
            onClick={() => chooseFilter('all')}
          >
            <span>All</span>
            <b>{allRows.length}</b>
          </button>
          {['approved', 'pending', 'rejected'].filter(key => counts[key] > 0).map(key => {
            const { label, Icon } = STATUS_META[key];
            return (
              <button
                key={key}
                type="button"
                className="contributions-filter-chip"
                data-status={key}
                aria-pressed={statusFilter === key}
                onClick={() => chooseFilter(key)}
              >
                <Icon size={12} aria-hidden="true" />
                <span>{label}</span>
                <b>{counts[key]}</b>
              </button>
            );
          })}
        </div>
      )}

      {query.isPending ? (
        <p role="status">Loading your submissions…</p>
      ) : query.isError ? (
        <MapRequestError error={query.error} onRetry={query.refetch} />
      ) : !allRows.length ? (
        <div className="contributions-empty">
          <PicoSprite state="ai_coach" size={62} decorative />
          <p className="landing-caption">Found a helpful resource? Suggest it from a station and track its review here.</p>
        </div>
      ) : (
        <ul className="journey-contribution-list">
          {filteredRows.map(item => {
            const statusInfo = STATUS_META[item.status] || STATUS_META.pending;
            const StatusIcon = statusInfo.Icon;
            const TypeIcon = submissionTypeIcon(item.resourceType);
            const dateLabel = formatShortDate(item.submittedAt);
            const stationHref = `/learning-map?${new URLSearchParams({ station: item.station.stationId })}`;

            return (
              <li key={item.resourceId} className="contribution-item" data-status={item.status}>
                <div className="contribution-item__main">
                  <span className="contribution-item__type-icon" aria-hidden="true">
                    <TypeIcon size={17} />
                  </span>
                  <div className="contribution-item__body">
                    <Link className="contribution-item__title" to={stationHref}>
                      <span>{item.title}</span>
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                    <div className="contribution-item__meta">
                      <span className="contribution-item__station">
                        <MapPin size={12} aria-hidden="true" />
                        {item.station.title}
                      </span>
                      <span className="contribution-item__kind">{item.resourceType}</span>
                      {dateLabel && <span className="contribution-item__date">{dateLabel}</span>}
                    </div>
                  </div>
                  <span className="contribution-status-pill" data-status={item.status}>
                    <StatusIcon size={13} aria-hidden="true" />
                    <span>{statusInfo.label}</span>
                  </span>
                </div>
                {item.rejectionReason && (
                  <p className="contribution-item__note">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{item.rejectionReason}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
