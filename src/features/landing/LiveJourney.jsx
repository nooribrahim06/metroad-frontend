import { useMapProgress, useMapRecommendations } from '../learning-map/hooks';
import { MapAccessNotice } from '../learning-map/MapAccess';
import { fixtureMocksEnabled } from '../../mocks/config';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { JourneyBoard } from './JourneyBoard';

export function LiveJourney({ career, query, steps, ...props }) {
  const session = useAuthSession();
  const progress = useMapProgress();
  const recommendations = useMapRecommendations();
  if (query.isPending) return <div className="journey-message" role="status">Loading your learning route…</div>;
  if (query.error?.code === 'LINE_NOT_FOUND') return <p className="journey-message" role="status">This line is not available in the current map. Choose another line to explore.</p>;
  if (!query.data) return (
    <div className="journey-message">
      <p role="alert">Your learning route couldn’t load.</p>
      <button type="button" className="transit-btn" onClick={() => query.refetch()}>Try again</button>
    </div>
  );
  if (!steps.length) return <p className="journey-message" role="status">This line has no stations yet. Choose another line to explore.</p>;

  if (!hasPermission(session, 'PROGRESS_TRACK_OWN')) return <><MapAccessNotice action="track your progress" /><JourneyBoard career={career} steps={steps} {...props} journey={{ ...props.journey, passed: [] }} progressUnavailable /></>;
  const verified = new Set((progress.data?.stations || []).filter(row => row.verified).map(row => row.stationId));
  const routeIds = new Set(steps.map(station => station.id));
  const recommendedId = recommendations.data?.recommendations.find(item => routeIds.has(item.station.stationId))?.station.stationId;
  const quizzes = steps.filter(item => item.hasQuiz);
  const complete = !fixtureMocksEnabled && quizzes.length > 0 && quizzes.every(item => verified.has(item.id));

  return (
    <>
      {complete && <p className="journey-complete" role="status">You’ve verified every quiz station on this path. Explore another line whenever you’re ready.</p>}
      <JourneyBoard
        hideSummary
        progressUnavailable={!progress.data}
        career={career}
        steps={steps}
        {...props}
        journey={{ ...props.journey, passed: [...verified] }}
        recommendedId={recommendedId}
      />
    </>
  );
}
