import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useGuestCopyMotion } from './useGuestCopyMotion';
import { careerLines, getCareerLine } from '../career-lines';
import { PageContainer } from '../../shared/components';
import { useLearningMap } from '../learning-map/hooks';
import { usePico } from '../pico';
import { MetroHero } from './MetroHero';
import { MapFeatureSection } from './MapFeatureSection';
import { SalariesFeatureSection } from './SalariesFeatureSection';
import { JobsPreviewSection } from './JobsPreviewSection';
import { JourneyAccountSection } from './JourneyAccountSection';
import { exhibits } from './exhibits';
import { useRouteStations } from './useRouteStations';
import './guest-refresh.css';

const orderedCycle = ['frontend', 'backend', 'devops', 'ai'];

export default function GuestLanding() {
  const rootRef = useRef(null);
  useGuestCopyMotion(rootRef);
  const [params, setParams] = useSearchParams();
  const career = getCareerLine(params.get('line')) || getCareerLine('frontend');
  const exhibit = exhibits[career.slug];
  const query = useLearningMap(career.learningLineSlug);
  const { react, setActiveCareer } = usePico();
  const { line, stations } = useRouteStations(query.data, career.learningLineSlug);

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

  useEffect(() => {
    setActiveCareer(career.slug);
  }, [career.slug, setActiveCareer]);

  function selectCareer(slug) {
    const nextCareer = getCareerLine(slug);
    if (nextCareer) {
      react({
        state: 'pointing',
        careerSlug: nextCareer.slug,
        title: `Switched to ${nextCareer.name} line`,
        message: nextCareer.description,
        action: { label: `Explore ${nextCareer.name} map`, to: `/learning-map?path=${nextCareer.learningLineSlug}` },
        durationMs: 4200,
      });
    }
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
    const station = stations.find((item) => item.id === stationId);
    if (station) {
      react({
        state: 'lets_go_running',
        careerSlug: career.slug,
        title: `Next stop: ${station.name}`,
        message: 'Check the preview details or jump straight into resources & quiz.',
        action: { label: 'Open station', to: `/learning-map?path=${career.learningLineSlug}&station=${station.id}` },
        durationMs: 4200,
      });
    }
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
      <MetroHero career={career} onCycleCareer={cycleCareer} onSelectCareer={selectCareer} />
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
