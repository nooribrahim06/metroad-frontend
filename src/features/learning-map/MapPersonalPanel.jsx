import { Link } from 'react-router-dom';
import { ArrowUpRight, BadgeCheck, Compass } from 'lucide-react';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { supportsMapCapability } from '../../shared/auth/backendPolicy';
import { useMapProgress, useMapRecommendations } from './hooks';
import { MapRequestError } from './MapAccess';

const reasons = {
  MATCHES_CAREER_INTEREST: 'Matches your career interests',
  PREREQUISITES_VERIFIED: 'Prerequisites verified',
  NEXT_ON_LINE: 'Next on your path',
  FOUNDATIONAL_STATION: 'Build a strong foundation',
  CONTINUE_CURRENT_LINE: 'Continue your current path',
};

export function MapProgressSummary() {
  const session = useAuthSession();
  const progress = useMapProgress();
  if (!hasPermission(session, 'PROGRESS_TRACK_OWN')) return null;
  if (progress.isError) return <MapRequestError error={progress.error} onRetry={progress.refetch} />;
  if (!progress.data) return <p role="status" className="map-feedback">Loading your progress…</p>;
  const { verifiedStations, totalQuizStations, verificationPercent } = progress.data.summary;
  return <section className="map-progress" aria-label="Your map progress">
    <BadgeCheck size={24} aria-hidden="true" />
    <div><strong>{verifiedStations} / {totalQuizStations} stations verified</strong><p>Pass a station quiz to verify your knowledge.</p></div>
    <div className="map-progress__meter"><span>{verificationPercent}%</span><progress aria-label="Map verification" value={verificationPercent} max={100} /></div>
  </section>;
}

export function MapRecommendations({ onSelectStation }) {
  const session = useAuthSession();
  const query = useMapRecommendations(5);
  if (!hasPermission(session, 'RECOMMENDATION_VIEW_OWN') || !supportsMapCapability('recommendations', session)) return null;
  return <section className="map-recommendations" aria-label="Recommended stations">
    <div className="map-section-heading"><h2><Compass size={19} aria-hidden="true" /> Your next stations</h2><p>Suggested from your progress and interests.</p></div>
    {query.isError ? <MapRequestError error={query.error} onRetry={query.refetch} /> : !query.data ? <p role="status">Finding your next stations…</p>
      : !query.data.recommendations.length ? <p>No unlocked stations to recommend right now. Explore the map or check back as new stations are added.</p>
        : <ol className="map-recommendations__list">{query.data.recommendations.map(({ rank, station, reasonCodes, recommendedResources }) => {
          const target = `/learning-map?${new URLSearchParams({ station: station.stationId })}`;
          return <li key={station.stationId}>
            <span className="map-recommendations__rank">{rank}</span>
            <div><h3>{onSelectStation ? <button type="button" onClick={() => onSelectStation(station.stationId)}>{station.title} <ArrowUpRight size={15} aria-hidden="true" /></button> : <Link to={target}>{station.title}</Link>}</h3>
              <ul className="map-reasons">{reasonCodes.filter(code => reasons[code]).map(code => <li key={code}>{reasons[code]}</li>)}</ul>
              {recommendedResources.length > 0 && <a className="map-resource-preview" href={recommendedResources[0].url} target="_blank" rel="noopener noreferrer">{recommendedResources[0].title}<span className="sr-only"> (opens in a new tab)</span></a>}
            </div>
          </li>;
        })}</ol>}
  </section>;
}
