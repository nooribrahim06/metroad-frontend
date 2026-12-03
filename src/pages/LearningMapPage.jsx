import { LearningMap } from '../features/learning-map/LearningMap';
import { useLearningMap } from '../features/learning-map/hooks';
import { EmptyState, ErrorState, LoadingState } from '../shared/components';

export default function LearningMapPage() {
  const map = useLearningMap();
  let content;
  if (map.isError && !map.data) {
    content = <ErrorState title="Learning map unavailable" message={map.error.message} onRetry={map.refetch} />;
  } else if (map.isPending) {
    content = <LoadingState message="Loading the learning map…" />;
  } else if (!map.data.stations.length) {
    content = <EmptyState title="No stations yet" />;
  } else {
    content = <LearningMap map={map.data} />;
  }

  return (
    <section className="learning-map" aria-label="Learning map">
      {!map.data?.stations.length && <h1 className="sr-only">Learning map</h1>}
      {content}
    </section>
  );
}
