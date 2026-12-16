import { describeStationRecommendation } from '../learning-map/api';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BadgeCheck, Clock3, Compass, Signpost, Sparkles } from 'lucide-react';
import { useMapProgress, useMapRecommendations, useLearningMap } from '../learning-map/hooks';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { supportsMapCapability } from '../../shared/auth/backendPolicy';
import { PicoSprite, usePico } from '../pico';

function getProgressRank(percent) {
  if (percent >= 100) return { label: 'Track Champion', line: 'Every quiz station verified — unstoppable!' };
  if (percent >= 50) return { label: 'Cruising Speed', line: 'Over halfway! You’re flying down the line.' };
  if (percent > 0) return { label: 'Rolling Out', line: 'Nice momentum! Keep stacking verified stops.' };
  return { label: 'First Ticket', line: 'Pass your first station quiz to light up the board!' };
}

function ProgressCard() {
  const session = useAuthSession();
  const query = useMapProgress();
  const { react } = usePico();
  const summary = query.data?.summary;
  const percent = summary?.verificationPercent ?? 0;
  const rank = getProgressRank(percent);
  const picoState = percent >= 100
    ? 'victory'
    : summary?.verifiedStations > 0
      ? 'progress_dashboard'
      : 'lets_go_running';

  function handleProgressTap() {
    react({
      state: picoState,
      title: rank.label,
      message: rank.line,
      durationMs: 4200,
    });
  }

  return (
    <section className="dashboard-card dashboard-progress" aria-labelledby="dashboard-progress-title">
      <div className="dashboard-progress__head">
        <h2 id="dashboard-progress-title">
          <BadgeCheck size={20} aria-hidden="true" />
          <span>Your progress</span>
        </h2>
        {summary && <span className="dashboard-rank-pill"><Sparkles size={12} aria-hidden="true" /> {rank.label}</span>}
      </div>
      {!hasPermission(session, 'PROGRESS_TRACK_OWN') ? (
        <p>Learning progress isn’t available for this account.</p>
      ) : query.isError ? (
        <div role="alert">
          <p>Your progress couldn’t load.</p>
          <button className="landing-text-link" onClick={() => query.refetch()}>Try again</button>
        </div>
      ) : !summary ? (
        <div className="landing-skeleton" role="status">Loading your progress…</div>
      ) : (
        <>
          <div className="dashboard-progress__top">
            <div className="dashboard-progress__stat">
              <strong className="dashboard-progress-number">{summary.verificationPercent}<span>%</span></strong>
              <p>{summary.verifiedStations} of {summary.totalQuizStations} quiz stations verified</p>
            </div>
            <PicoSprite
              state={picoState}
              size={82}
              interactive
              decorative
              onClick={handleProgressTap}
            />
          </div>
          <div className="verification-track">
            <progress aria-label="Overall map verification" max="100" value={summary.verificationPercent} />
          </div>
          <small>
            {!summary.totalQuizStations
              ? 'No quiz stations are available yet.'
              : !query.data.stations.length
                ? 'Your first station is a good place to start.'
                : rank.line}
          </small>
          <Link className="landing-text-link dashboard-cta-link" to="/learning-map">
            <span>View my progress</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </>
      )}
    </section>
  );
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours && `${hours} hr`, remainder && `${remainder} min`].filter(Boolean).join(' ');
}

function StationRecommendation() {
  const session = useAuthSession();
  const available = hasPermission(session, 'RECOMMENDATION_VIEW_OWN') && supportsMapCapability('recommendations', session);
  const query = useMapRecommendations();
  const map = useLearningMap(undefined, { enabled: available });
  const item = query.data && [...query.data.recommendations].sort((a, b) => a.rank - b.rank)[0];
  const known = map.data?.stations.find(station => station.id === item?.station.stationId);
  const lines = (known?.lineIds ?? []).map(id => map.data.lines.find(line => line.id === id)).filter(Boolean);
  const path = lines.find(line => line.stationIds.includes(known.id))?.slug;
  const target = known ? '/learning-map?' + new URLSearchParams({ ...(path ? { path } : {}), station: known.id }) : '/learning-map';

  return (
    <section className="dashboard-card dashboard-station" aria-labelledby="dashboard-station-title">
      <div className="dashboard-card-label">
        <Compass size={16} aria-hidden="true" />
        <span>Next recommended stop</span>
      </div>
      <h2 id="dashboard-station-title"><Signpost size={20} aria-hidden="true" />Recommended station</h2>
      {!available ? (
        <>
          <p>Personal station recommendations aren’t available for this account yet.</p>
          <Link className="landing-text-link dashboard-cta-link" to="/learning-map">
            <span>Explore the map</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </>
      ) : query.isPending ? (
        <div className="landing-skeleton" role="status">Finding your next station…</div>
      ) : query.isError ? (
        <div role="alert">
          <p>We couldn’t load your recommended station.</p>
          <button className="landing-text-link" onClick={() => query.refetch()}>Try again</button>
        </div>
      ) : !item ? (
        <>
          <p>No station is recommended yet. Explore your path and choose a skill you’re curious about.</p>
          <Link className="landing-text-link dashboard-cta-link" to="/learning-map">
            <span>Explore learning map</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </>
      ) : (
        <>
          <div className="dashboard-stop">
            <h3>{item.station.title}</h3>
            <span className="dashboard-pill">{lines.map(line => line.name).join(' · ') || 'Learning path'}</span>
          </div>
          <p>{describeStationRecommendation(item)}</p>
          {known?.estimatedTimeMinutes > 0 && (
            <div className="dashboard-meta-pills">
              <span className="dashboard-meta-pill"><Clock3 size={12} aria-hidden="true" /> {formatDuration(known.estimatedTimeMinutes)}</span>
              {known.difficulty && <span className="dashboard-meta-pill">{known.difficulty}</span>}
            </div>
          )}
          <Link className="landing-text-link dashboard-cta-link dashboard-cta-link--solid" to={target}>
            <span>{known ? 'Start station' : 'Explore recommended path'}</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </>
      )}
    </section>
  );
}

export function DashboardOverview() {
  return (
    <div className="dashboard-overview">
      <ProgressCard />
      <StationRecommendation />
    </div>
  );
}
