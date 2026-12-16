import { useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGuestCopyMotion } from './useGuestCopyMotion';
import { careerLines, getCareerLine } from '../career-lines';
import { PageContainer } from '../../shared/components';
import { useLearningMap } from '../learning-map/hooks';
import { MetroHero } from './MetroHero';
import { MapFeatureSection } from './MapFeatureSection';
import { SalariesFeatureSection } from './SalariesFeatureSection';
import { JobsPreviewSection } from './JobsPreviewSection';
import { JourneyAccountSection } from './JourneyAccountSection';
import { exhibits } from './exhibits';
import './transit.css';
import './landing.css';

const orderedCycle = ['frontend', 'backend', 'devops', 'ai'];

export function GuestLanding() {
  const rootRef = useRef(null);
  useGuestCopyMotion(rootRef);
  const [params, setParams] = useSearchParams();
  const career = getCareerLine(params.get('line')) || getCareerLine('frontend');
  const exhibit = exhibits[career.slug];
  const query = useLearningMap(career.learningLineSlug);
  const line = query.data?.lines.find((item) => item.slug === career.learningLineSlug);
  const stations = (line?.stationIds || [])
    .map((id) => query.data.stations.find((item) => item.id === id))
    .filter(Boolean);

  const sampleStation = stations.find((station) => station.id === exhibit.station);
  const selectedStation =
    stations.find((station) => station.id === params.get('station')) ||
    sampleStation ||
    stations[0];

  const returnTo = `/?${new URLSearchParams({
    line: career.slug,
    ...(selectedStation ? { station: selectedStation.id } : {}),
  })}`;
  const authQuery = new URLSearchParams({ returnTo });

  function selectCareer(slug) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('line', slug);
        next.delete('station');
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  function selectStation(stationId) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('line', career.slug);
        next.set('station', stationId);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  function cycleCareer() {
    const valid = orderedCycle.filter((slug) => careerLines.some((item) => item.slug === slug));
    const currentIndex = valid.indexOf(career.slug);
    const nextSlug = valid[(currentIndex + 1) % valid.length] || 'frontend';
    selectCareer(nextSlug);
  }

  return (
    <div ref={rootRef} className="guest-experience">
      <MetroHero career={career} onCycleCareer={cycleCareer} />
      <PageContainer className="transit-home guest-landing">
        <MapFeatureSection
          career={career}
          line={line}
          stations={stations}
          selectedStation={selectedStation}
          query={query}
          onSelectCareer={selectCareer}
          onSelectStation={selectStation}
        />
        <SalariesFeatureSection />
        <JobsPreviewSection authQuery={authQuery} />
        <JourneyAccountSection career={career} authQuery={authQuery} />
      </PageContainer>
    </div>
  );
}
