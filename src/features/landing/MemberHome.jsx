import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { PageContainer } from '../../shared/components';
import { getCareerLine } from '../career-lines';
import { useLearningMap } from '../learning-map/hooks';
import { DashboardOverview } from './DashboardOverview';
import { applyJourneyChanges, readJourney, updateJourney } from './journeyProgress';
import { exhibits } from './exhibits';
import { MemberDeparture } from './MemberDeparture';
import { JobRecommendations } from './JobRecommendations';
import { usePico } from '../pico';
import { CareerLinePicker } from './CareerLinePicker';
import { JourneyStart } from './JourneyStart';
import { SampleJourney } from './SampleJourney';
import { LiveJourney } from './LiveJourney';
import { Contributions } from './Contributions';
import { useRouteStations } from './useRouteStations';
import './dashboard.css';
import './member-home.css';
import '../learning-map/learning-map.css';
import '../learning-map/map-personal.css';
import './member-home-refresh.css';
import './member-motion.css';

const LINE_VIBES = {
  frontend: 'Pixels, motion & interfaces people actually love using.',
  backend: 'APIs, databases & the engine room behind every click.',
  devops: 'Pipelines, containers & shipping releases without drama.',
  ai: 'Models, patterns & teaching software how to reason.',
};

export default function MemberHome({ profile, preview = false }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [journey, setJourney] = useState(() => readJourney(profile));
  const [newAccount, setNewAccount] = useState(false);
  const [previewStarted, setPreviewStarted] = useState(false);
  const [lineDraft, setLineDraft] = useState(null);
  const dashboardHeading = useRef(null);
  const moveFocus = useRef(false);
  const choosingFirstLine = preview ? newAccount && !previewStarted : !getCareerLine(journey.line);
  const lastExplored = journey.lastOpenedLine ?? Object.keys(journey.lastOpened).at(-1);
  const suggestedLine = getCareerLine(params.get('line')) ?? getCareerLine(lastExplored);
  const selectedLine = choosingFirstLine ? lineDraft ?? suggestedLine?.slug : journey.line ?? suggestedLine?.slug;
  const career = getCareerLine(selectedLine) ?? getCareerLine('frontend');
  const exhibit = exhibits[career.slug];
  const { react, setActiveCareer } = usePico();
  const mapQuery = useLearningMap(career.learningLineSlug);
  const { stations: routeStations } = useRouteStations(mapQuery.data, career.learningLineSlug);
  const resume = routeStations.find(station => station.id === journey.lastOpened[career.slug]);
  const start = resume || routeStations[0];
  const ticketStation = !preview && career.slug === params.get('line') ? params.get('station') : null;
  const ticketStop = routeStations.find(station => station.id === ticketStation)?.name;

  useEffect(() => {
    setActiveCareer(career.slug);
  }, [career.slug, setActiveCareer]);

  useEffect(() => {
    if (!choosingFirstLine && moveFocus.current) {
      dashboardHeading.current?.focus();
      moveFocus.current = false;
    }
  }, [choosingFirstLine]);

  function changeJourney(changes) {
    const saved = preview ? null : updateJourney(profile, changes);
    setJourney(previous => saved ?? applyJourneyChanges(previous, changes));
    if (changes.line) {
      const nextCareer = getCareerLine(changes.line);
      if (nextCareer) {
        react({
          state: 'pointing',
          careerSlug: nextCareer.slug,
          title: `Switched to ${nextCareer.name}`,
          message: nextCareer.description,
          durationMs: 3600,
        });
      }
    }
  }

  function beginJourney() {
    react({
      state: 'lets_go_running',
      careerSlug: career.slug,
      title: `All aboard ${career.name}!`,
      message: ticketStop ? `Starting right at ${ticketStop}.` : 'Your station board is ready.',
      durationMs: 4200,
    });
    changeJourney({ line: career.slug, ...(ticketStop ? { opened: { line: career.slug, id: ticketStation } } : {}) });
    if (ticketStop) {
      const stop = new URLSearchParams({ path: career.learningLineSlug, station: ticketStation });
      navigate('/learning-map?' + stop);
      return;
    }
    moveFocus.current = true;
    if (preview) setPreviewStarted(true);
  }

  function selectTrack(lineSlug) {
    if (choosingFirstLine) {
      setLineDraft(lineSlug);
      const nextCareer = getCareerLine(lineSlug);
      if (nextCareer) {
        react({
          state: 'pointing',
          careerSlug: nextCareer.slug,
          title: `${nextCareer.name} preview`,
          message: LINE_VIBES[nextCareer.slug] || nextCareer.description,
          openBubble: false,
          durationMs: 3600,
        });
      }
      return;
    }
    changeJourney({ line: lineSlug });
  }

  const boardProps = {
    career,
    journey,
    onOpen: id => changeJourney({ opened: { line: career.slug, id } }),
    onBookmark: (id, save) => changeJourney({ bookmark: { id, save } }),
    onPass: () => {},
  };
  const displayName = profile?.fullName?.trim().split(/\s+/)[0] || 'traveler';

  return (
    <PageContainer className="transit-home member-home member-home--v2" style={{ '--journey-ink': exhibit.ink, '--journey-tint': exhibit.tint }}>
      <MemberDeparture
        career={career}
        displayName={displayName}
        choosingFirstLine={choosingFirstLine}
        start={start}
        firstStop={ticketStop || routeStations[0]?.name}
        resume={resume}
        preview={preview}
        newAccount={newAccount}
        headingRef={dashboardHeading}
        onOpen={id => changeJourney({ opened: { line: career.slug, id } })}
        onPreviewChange={value => {
          setNewAccount(value === 'new');
          setPreviewStarted(false);
          setLineDraft(null);
        }}
      />
      {!preview && !choosingFirstLine && <DashboardOverview />}
      <div className="journey-path-heading">
        <div className="journey-path-heading__copy">
          <p className="journey-path-kicker"><Sparkles size={14} aria-hidden="true" /> Switch tracks anytime</p>
          <h2>{choosingFirstLine ? 'Choose your direction.' : 'Your route, your next stop.'}</h2>
          <p className="journey-path-vibe" key={career.slug}>{LINE_VIBES[career.slug] || career.description}</p>
        </div>
        <div className="journey-path-controls">
          <CareerLinePicker selected={career.slug} onSelect={selectTrack} />
        </div>
      </div>
      {choosingFirstLine ? (
        <JourneyStart key={career.slug} career={career} ticketStop={ticketStop} stops={preview ? exhibit.stationIds.map((id, index) => ({ id, name: exhibit.stops[index] })) : routeStations}
          loading={!preview && mapQuery.isPending}
          failed={!preview && !mapQuery.data && mapQuery.isError && mapQuery.error?.code !== 'LINE_NOT_FOUND'}
          onRetry={() => mapQuery.refetch()} onStart={beginJourney} />
      ) : preview ? (
        <SampleJourney key={career.slug + newAccount} newAccount={newAccount} {...boardProps} />
      ) : (
        <LiveJourney key={career.slug} query={mapQuery} steps={routeStations} {...boardProps} />
      )}
      {!preview && choosingFirstLine && <DashboardOverview />}
      {!preview && <div className="member-outlook"><JobRecommendations /><Contributions /></div>}
      {preview && <footer className="journey-footer"><Link className="text-route" to={`/?line=${career.slug}`}>Back to DevAtlas</Link></footer>}
    </PageContainer>
  );
}
