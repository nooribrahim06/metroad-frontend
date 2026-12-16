import { describeStationRecommendation } from '../learning-map/api';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BadgeCheck, Signpost } from 'lucide-react';
import { useMapProgress, useMapRecommendations, useLearningMap } from '../learning-map/hooks';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { supportsMapCapability } from '../../shared/auth/backendPolicy';

function ProgressCard() {
  const session = useAuthSession();
  const query = useMapProgress();
  const summary = query.data?.summary;
  return <section className="dashboard-card dashboard-progress" aria-labelledby="dashboard-progress-title"><h2 id="dashboard-progress-title"><BadgeCheck size={20} aria-hidden="true" />Your progress</h2>
    {!hasPermission(session, 'PROGRESS_TRACK_OWN') ? <p>Learning progress isn’t available for this account.</p> : query.isError ? <div role="alert"><p>Your progress couldn’t load.</p><button className="landing-text-link" onClick={() => query.refetch()}>Try again</button></div> : !summary ? <div className="landing-skeleton" role="status">Loading your progress…</div> : <><strong className="dashboard-progress-number">{summary.verificationPercent}<span>%</span></strong><p>{summary.verifiedStations} of {summary.totalQuizStations} quiz stations verified</p><div className="verification-track"><progress aria-label="Overall map verification" max="100" value={summary.verificationPercent} /></div><small>{!summary.totalQuizStations ? 'No quiz stations are available yet.' : !query.data.stations.length ? 'Your first station is a good place to start.' : 'Verified by your saved quiz results.'}</small><Link className="landing-text-link" to="/learning-map">View my progress <ArrowUpRight size={16} /></Link></>}
  </section>;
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
  const map = useLearningMap();
  const item = query.data && [...query.data.recommendations].sort((a, b) => a.rank - b.rank)[0];
  const known = map.data?.stations.find(station => station.id === item?.station.stationId);
  const lines = (known?.lineIds ?? []).map(id => map.data.lines.find(line => line.id === id)).filter(Boolean);
  const path = lines.find(line => line.stationIds.includes(known.id))?.slug;
  const target = known ? '/learning-map?' + new URLSearchParams({ ...(path ? { path } : {}), station: known.id }) : '/learning-map';
  return <section className="dashboard-card dashboard-station" aria-labelledby="dashboard-station-title"><h2 id="dashboard-station-title"><Signpost size={20} aria-hidden="true" />Recommended station</h2>
    {!available ? <><p>Personal station recommendations aren’t available for this account yet.</p><Link className="landing-text-link" to="/learning-map">Explore the map <ArrowUpRight size={16} /></Link></> : query.isPending ? <div className="landing-skeleton" role="status">Finding your next station…</div> : query.isError ? <div role="alert"><p>We couldn’t load your recommended station.</p><button className="landing-text-link" onClick={() => query.refetch()}>Try again</button></div> : !item ? <><p>No station is recommended yet. Explore your path and choose a skill you’re curious about.</p><Link className="landing-text-link" to="/learning-map">Explore learning map <ArrowUpRight size={16} /></Link></> : <><div className="dashboard-stop"><h3>{item.station.title}</h3><span className="dashboard-pill">{lines.map(line => line.name).join(' · ') || 'Learning path'}</span></div><p>{describeStationRecommendation(item)}</p>{known?.estimatedTimeMinutes > 0 && <small>{formatDuration(known.estimatedTimeMinutes)} · {known.difficulty}</small>}<Link className="landing-text-link" to={target}>{known ? 'Start station' : 'Explore recommended path'} <ArrowUpRight size={16} /></Link></>}
  </section>;
}

export function DashboardOverview() {
  return <div className="dashboard-overview"><ProgressCard /><StationRecommendation /></div>;
}
