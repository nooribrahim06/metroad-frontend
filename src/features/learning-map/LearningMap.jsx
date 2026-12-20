import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  GitBranch,
  GraduationCap,
  Minimize2,
  Sparkles,
  Target,
  Video,
} from 'lucide-react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { PageContainer } from '../../shared/components';
import { careerLines } from '../career-lines';
import { updateJourney } from '../landing/journeyProgress';
import { CareerRoutesDrawer } from './CareerRoutesDrawer';
import { MetroOverview } from './MetroOverview';
import { PrerequisiteRoadmap } from './PrerequisiteRoadmap';
import { StationQuiz } from './StationQuiz';
import { StationSearch } from './StationSearch';
import { ResourceSubmission } from './ResourceSubmission';
import { MapProgressSummary, MapRecommendations } from './MapPersonalPanel';
import { useMapProgress } from './hooks';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { supportsMapCapability } from '../../shared/auth/backendPolicy';
import { usePico } from '../pico';
import './learning-map.css';
import './map-personal.css';

function colorOf(line) {
  if (!line) return 'var(--color-primary)';
  if (line.colorHex) return line.colorHex;
  const career = careerLines.find(({ learningLineSlug }) => learningLineSlug === line.slug);
  return career?.color ?? 'var(--color-primary)';
}

function formatDuration(minutes) {
  if (!minutes || typeof minutes !== 'number') return null;
  if (minutes >= 60) {
    const hours = Math.round((minutes / 60) * 10) / 10;
    return `${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
  }
  return `${minutes} mins`;
}

function resourceIcon(type) {
  switch (type) {
    case 'video':
      return <Video size={15} aria-hidden="true" />;
    case 'course':
      return <GraduationCap size={15} aria-hidden="true" />;
    case 'article':
    case 'documentation':
      return <FileText size={15} aria-hidden="true" />;
    default:
      return <BookOpen size={15} aria-hidden="true" />;
  }
}

function StationSources({ resources }) {
  if (!resources.length) return <p className="learning-map__empty-sources">No sources listed for this station yet.</p>;

  return (
    <div className="learning-map__resources-section">
      <h3 className="learning-map__section-title">
        <BookOpen size={15} aria-hidden="true" />
        Curated resources
      </h3>
      <ul className="learning-map__source-list" aria-label="Station sources">
        {resources.map(({ resourceId, title, url, resourceType, description }) => (
          <li key={resourceId}>
            <a href={url} target="_blank" rel="noopener noreferrer" className="learning-map__resource-link">
              <div className="learning-map__resource-head">
                <div className="learning-map__resource-icon">{resourceIcon(resourceType)}</div>
                <div className="learning-map__resource-info">
                  <span className="learning-map__resource-title">{title}</span>
                  <span className="learning-map__resource-type">{resourceType}</span>
                </div>
                <ArrowUpRight size={15} aria-hidden="true" className="learning-map__resource-arrow" />
                <span className="sr-only"> (opens in a new tab)</span>
              </div>
              {description && <p className="learning-map__resource-desc">{description}</p>}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StationDetails({ station, stationLines, activeLine, onOpenLine, onSelectStation }) {
  const { id: stationId, learningOutcomes, resources, quiz, prerequisiteCount } = station;
  const relatedLines = stationLines.filter(({ id }) => id !== activeLine.id);
  const durationText = formatDuration(station.estimatedTimeMinutes);

  return (
    <div className="learning-map__station-content">
      <div className="learning-map__meta-badges">
        {station.kind === 'start' && (
          <span className="learning-map__meta-tag learning-map__meta-tag--terminal">
            <Sparkles size={13} aria-hidden="true" /> Starting terminal
          </span>
        )}
        {station.kind === 'choice' && (
          <span className="learning-map__meta-tag learning-map__meta-tag--choice">
            <GitBranch size={13} aria-hidden="true" /> Choice junction
          </span>
        )}
        {station.difficulty && (
          <span className="learning-map__meta-tag learning-map__meta-tag--difficulty" data-difficulty={station.difficulty}>
            {station.difficulty}
          </span>
        )}
        {durationText && (
          <span className="learning-map__meta-tag learning-map__meta-tag--duration">
            <Clock size={13} aria-hidden="true" /> {durationText}
          </span>
        )}
        {prerequisiteCount > 0 && (
          <PrerequisiteRoadmap stationId={stationId} stationTitle={station.title} onSelectStation={onSelectStation} />
        )}
      </div>

      {station.description && <p className="learning-map__station-desc">{station.description}</p>}
      {learningOutcomes.length > 0 && (
        <div className="learning-map__outcomes">
          <h3 className="learning-map__section-title">
            <Target size={15} aria-hidden="true" /> What you’ll learn
          </h3>
          <ul className="learning-map__outcomes-list">
            {[...learningOutcomes].sort((a, b) => a.outcomeNumber - b.outcomeNumber).map(({ outcomeNumber, outcomeText }) => (
              <li key={outcomeNumber}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>{outcomeText}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {relatedLines.length > 0 && (
        <div className="learning-map__serving-lines">
          <h3 className="learning-map__section-title">
            <GitBranch size={15} aria-hidden="true" />
            Also on these paths
          </h3>
          <ul className="learning-map__related" aria-label="Also on these paths">
            {relatedLines.map((line) => (
              <li key={line.id}>
                <button
                  type="button"
                  style={{ '--line-color': colorOf(line) }}
                  onClick={() => onOpenLine(line, stationId)}
                  aria-label={`View ${line.name} path`}
                >
                  <span aria-hidden="true" />
                  {line.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <StationSources resources={resources} />
      <ResourceSubmission stationId={stationId} stationTitle={station.title} />
      {station.verified && <p className="map-verified"><CheckCircle2 size={16} aria-hidden="true" /> Verified by quiz</p>}
      {station.quizScorePercent != null && <p>Best quiz score: {station.quizScorePercent}%</p>}
      <StationQuiz stationId={stationId} stationTitle={station.title} quiz={quiz} />
    </div>
  );
}

function GuidedPath({ line, stationsById, linesByStation, stopIndex, expanded, onSelect, onOpenLine, onSelectStation, onBackToMap, stopRef }) {
  const pathId = useId();
  return (
    <section className="learning-map__guide" aria-labelledby="guided-path" style={{ '--line-color': colorOf(line) }}>
      <div className="learning-map__guide-toolbar">
        <button
          className="learning-map__action-button learning-map__action-button--primary learning-map__back"
          type="button"
          onClick={onBackToMap}
        >
          <ArrowLeft size={17} aria-hidden="true" /> Back to map
        </button>
      </div>
      <div className="learning-map__guide-heading">
        <h2 id="guided-path">Guided path</h2>
        <div className="learning-map__stop-controls" role="group" aria-label={`Navigate ${line.name} stops`}>
          <button type="button" aria-label="Previous stop" disabled={stopIndex === 0} onClick={() => onSelect(stopIndex - 1, true, true)}>
            <ChevronLeft size={17} aria-hidden="true" />
          </button>
          <span>{stopIndex + 1} / {line.stationIds.length}</span>
          <button type="button" aria-label="Next stop" disabled={stopIndex === line.stationIds.length - 1} onClick={() => onSelect(stopIndex + 1, true, true)}>
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      <ol className="learning-map__steps">
        {line.stops.map(({ stationId: id, isMandatory }, index) => {
          const station = stationsById.get(id);
          if (!station) return null;
          const stationLines = linesByStation.get(id) || [];
          const current = index === stopIndex;
          const open = current && expanded;
          const detailsId = `${pathId}-stop-${index}`;
          return (
            <li key={id} data-current={current}>
              <button
                ref={current ? stopRef : undefined}
                className="learning-map__step"
                data-verified={station.verified || undefined}
                type="button"
                aria-expanded={open}
                aria-controls={detailsId}
                onClick={() => onSelect(index, !open)}
              >
                <span className="learning-map__step-number" aria-hidden="true">{index + 1}</span>
                <span className="learning-map__step-title">
                  <strong>{station.name}</strong>
                  {station.kind === 'start' && <span className="learning-map__step-badge learning-map__step-badge--start">Start</span>}
                  {station.kind === 'choice' && <span className="learning-map__step-badge learning-map__step-badge--choice">Choice</span>}
                  {!isMandatory && <span className="learning-map__step-badge learning-map__step-badge--opt">Optional</span>}
                  {station.isTransferStation && <small><GitBranch size={13} aria-hidden="true" /> Shared</small>}
                  <ChevronDown size={17} aria-hidden="true" />
                </span>
              </button>
              <div className="learning-map__step-details" id={detailsId} hidden={!open}>
                {open && (
                  <StationDetails
                    station={station}
                    stationLines={stationLines}
                    activeLine={line}
                    onOpenLine={onOpenLine}
                    onSelectStation={onSelectStation}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function LearningMap({ map }) {
  const session = useAuthSession();
  const progress = useMapProgress();
  const canTrack = hasPermission(session, 'PROGRESS_TRACK_OWN');
  const lines = map.lines;
  const stations = useMemo(() => {
    const progressById = new Map((canTrack ? progress.data?.stations ?? [] : []).map(row => [row.stationId, row]));
    return map.stations.map(station => ({ ...station, verified: progressById.get(station.id)?.verified ?? false, quizScorePercent: progressById.get(station.id)?.quizScorePercent ?? null }));
  }, [map.stations, progress.data, canTrack]);
  const profile = useOutletContext()?.profile;
  const [searchParams, setSearchParams] = useSearchParams();
  const [selection, setSelection] = useState(null);
  const [selectedLineFilter, setSelectedLineFilter] = useState(null);
  const scrollRequest = useRef(null);
  const stopRef = useRef(null);
  const stationsById = new Map(stations.map((station) => [station.id, station]));
  const linesById = new Map(lines.map((line) => [line.id, line]));
  const linesByStation = new Map(stations.map(({ id, lineIds }) =>
    [id, lineIds.map((lineId) => linesById.get(lineId)).filter(Boolean)]));

  const path = searchParams.get('path');
  const pathSlug = path === 'ai-data' ? 'ml-engineer' : path;
  const activeLine = lines.find(({ slug, stationIds }) => slug === pathSlug && stationIds.length > 0)
    ?? lines.find(({ id, stationIds }) => id === path && stationIds.length > 0);
  const currentLine = activeLine ?? linesById.get(selectedLineFilter);
  const atlasStation = stationsById.get(selection?.id)
    ?? stations.reduce((best, station) => station.lineIds.length > best.lineIds.length ? station : best);
  const stationParam = searchParams.get('station');
  const standaloneStation = stationsById.get(stationParam);
  const standaloneLine = standaloneStation && !activeLine?.stationIds.includes(stationParam) ? lines.find(line => line.stationIds.includes(stationParam)) : null;
  const linkedIndex = activeLine?.stationIds.indexOf(stationParam) ?? -1;
  const stopIndex = Math.max(0, linkedIndex);
  const stationId = activeLine?.stationIds[stopIndex];
  const activeLineId = activeLine?.id;
  const activeCareer = careerLines.find(career => career.learningLineSlug === activeLine?.slug)?.slug;
  const expanded = selection?.lineId !== activeLineId || selection?.id !== stationId || selection?.expanded !== false;
  const { react, setActiveCareer } = usePico();

  useEffect(() => {
    const lineForAccent = activeCareer
      ?? careerLines.find((career) => career.learningLineSlug === currentLine?.slug)?.slug
      ?? null;
    setActiveCareer(lineForAccent);
  }, [activeCareer, currentLine?.slug, setActiveCareer]);

  const containerRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  function toggleFullscreen() {
    if (!isFullscreen) {
      if (containerRef.current?.requestFullscreen) {
        containerRef.current.requestFullscreen().catch(() => {
          setIsFullscreen(true);
        });
      } else {
        setIsFullscreen(true);
      }
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  }

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    const request = scrollRequest.current;
    if (request?.type === 'station') {
      if (activeLine?.id !== request.lineId || !stopRef.current) return;
      stopRef.current.focus({ preventScroll: true });
      stopRef.current.scrollIntoView?.({ block: 'start' });
    }
    if (request?.type === 'step') stopRef.current?.scrollIntoView?.({ block: 'nearest' });
    if (request?.type === 'top') window.scrollTo({ top: 0 });
    scrollRequest.current = null;
  });

  // External links from a ticket or the dashboard should reveal the exact stop.
  useEffect(() => {
    if (linkedIndex < 0 || selection?.id === stationParam) return;
    const reveal = requestAnimationFrame(() => {
      stopRef.current?.focus({ preventScroll: true });
      stopRef.current?.scrollIntoView?.({ block: 'start' });
    });
    return () => cancelAnimationFrame(reveal);
  }, [activeLineId, linkedIndex, selection?.id, stationParam]);

  useEffect(() => {
    if (profile && activeCareer && stationId) {
      updateJourney(profile, { opened: { line: activeCareer, id: stationId } });
    }
  }, [profile, activeCareer, stationId]);

  useEffect(() => {
    if (!standaloneLine) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('path', standaloneLine.slug);
    setSearchParams(nextParams, { replace: true });
  }, [standaloneLine, searchParams, setSearchParams]);

  function setPath(lineSlug, stopId) {
    const nextParams = new URLSearchParams(searchParams);
    if (stopId) nextParams.set('station', stopId);
    else nextParams.delete('station');
    if (lineSlug) nextParams.set('path', lineSlug);
    else nextParams.delete('path');
    setSearchParams(nextParams, { replace: true });
  }

  function openLine(line, stopId) {
    scrollRequest.current = stopId ? { type: 'station', lineId: line.id } : { type: 'top' };
    setSelection({ id: stopId ?? line.stationIds[0] });
    setSelectedLineFilter(line.id);
    if (path !== line.slug || stationParam !== (stopId ?? null)) setPath(line.slug, stopId);
    const careerSlug = careerLines.find((career) => career.learningLineSlug === line.slug)?.slug ?? null;
    const stopName = stopId ? stationsById.get(stopId)?.name : null;
    react({
      state: stopName ? 'lets_go_running' : 'pointing',
      careerSlug,
      title: stopName ? `Stop: ${stopName}` : `${line.name} line`,
      message: stopName
        ? 'Study the learning outcomes and resources, then verify with the quiz.'
        : `Exploring ${line.stationIds.length} stops along the ${line.name} route.`,
      openBubble: false,
      durationMs: 4200,
    });
  }

  function showAtlas() {
    scrollRequest.current = { type: 'top' };
    setSelectedLineFilter(null);
    setPath(null);
  }

  function selectStop(index, open, reveal = false) {
    const stopId = activeLine.stationIds[index];
    if (reveal) scrollRequest.current = { type: 'step' };
    setSelection({ id: stopId, lineId: activeLine.id, expanded: open });
    if (stationParam !== stopId) setPath(activeLine.slug, stopId);
  }

  function jumpToStation(id) {
    const line = currentLine?.stationIds.includes(id)
      ? currentLine
      : lines.find(({ stationIds }) => stationIds.includes(id));
    if (line) openLine(line, id);
    else if (stationsById.has(id)) { setSelection({ id }); setPath(null, id); }
  }

  function handleRouteSelect(lineId) {
    const line = lines.find((l) => l.id === lineId);
    if (activeLine) {
      if (line) openLine(line);
      return;
    }
    const nextFilter = selectedLineFilter === lineId ? null : lineId;
    setSelectedLineFilter(nextFilter);
    if (nextFilter && line?.stationIds.length && !line.stationIds.includes(atlasStation.id)) {
      setSelection({ id: line.stationIds[0] });
    }
    if (nextFilter && line) {
      const careerSlug = careerLines.find((career) => career.learningLineSlug === line.slug)?.slug ?? null;
      react({
        state: 'pointing',
        careerSlug,
        title: `Filtering ${line.name}`,
        message: 'Click any highlighted station to inspect prerequisites and resources.',
        openBubble: false,
        durationMs: 3600,
      });
    }
  }

  const currentLineColor = currentLine ? colorOf(currentLine) : undefined;

  return (
    <PageContainer className="learning-map__panel" data-atlas={!activeLine}>
      <header className="learning-map__toolbar">
        <div>
          <h1>{activeLine ? activeLine.name : <>Learning <em className="editorial">map</em></>}</h1>
          {!activeLine && <p className="learning-map__intro">Explore career paths and the skills that connect them.</p>}
        </div>
        <StationSearch stations={stations} onSelect={(station) => jumpToStation(station.id)} />
      </header>

      <nav className="map-personal-nav" aria-label="Map tools">
        {hasPermission(session, 'RESOURCE_SUBMISSION_VIEW_OWN') && <Link to="/learning-map/submissions">My submissions</Link>}
        {hasPermission(session, 'RESOURCE_REVIEW_QUEUE_VIEW') && supportsMapCapability('reviewQueue', session) && <Link to="/advisor/resources">Review resources</Link>}
        {supportsMapCapability('management', session) && ['LEARNING_MAP_MANAGE', 'PREREQUISITE_MANAGE', 'LEARNING_OUTCOME_MANAGE', 'QUIZ_QUESTION_CREATE', 'QUIZ_QUESTION_EDIT', 'QUIZ_PUBLISH'].some(permission => hasPermission(session, permission)) && <Link to="/learning-map/manage">Manage map</Link>}
      </nav>
      <MapProgressSummary />
      {stationParam && !standaloneStation && <p className="map-feedback" role="status">This station is unavailable or has been archived. Choose another station from the map.</p>}

      <div
        ref={containerRef}
        className={`learning-map__workspace-wrapper ${isFullscreen ? 'is-fullscreen' : ''}`}
      >
        {isFullscreen && (
          <header className="learning-map__fs-bar" role="banner">
            <div className="learning-map__fs-brand">
              <span className="learning-map__fs-logo">
                <Compass size={20} aria-hidden="true" />
                <span>Metroad Metro</span>
              </span>
              <div
                className="learning-map__fs-line-tag"
                style={currentLineColor ? { '--route-color': currentLineColor } : undefined}
              >
                <span className="learning-map__fs-line-bullet" aria-hidden="true" />
                <span>
                  {currentLine
                    ? `${currentLine.name} (${currentLine.stationIds.length} stops)`
                    : `All routes (${stations.length} stations)`}
                </span>
              </div>
            </div>
            <div className="learning-map__fs-search">
              <StationSearch stations={stations} onSelect={(station) => jumpToStation(station.id)} />
            </div>
            <div className="learning-map__fs-actions">
              <button
                type="button"
                className="learning-map__fs-exit-btn"
                onClick={toggleFullscreen}
                aria-label="Exit full screen (Esc)"
              >
                <Minimize2 size={16} aria-hidden="true" />
                <span>Exit full screen</span>
                <kbd aria-hidden="true">Esc</kbd>
              </button>
            </div>
          </header>
        )}

        <div className="learning-map__workspace">
          <CareerRoutesDrawer
            lines={lines}
            selectedLineId={selectedLineFilter}
            activeLineId={activeLine?.id}
            onSelectLine={handleRouteSelect}
            onOpenGuidedPath={openLine}
            onShowAllLines={showAtlas}
          />

          <div className="learning-map__content-area">
            {activeLine ? (
              <GuidedPath
                line={activeLine}
                stationsById={stationsById}
                linesByStation={linesByStation}
                stopIndex={stopIndex}
                expanded={expanded}
                onSelect={selectStop}
                onOpenLine={openLine}
                onSelectStation={jumpToStation}
                onBackToMap={showAtlas}
                stopRef={stopRef}
              />
            ) : standaloneLine ? (
              <p role="status">Opening station…</p>
            ) : standaloneStation ? (
              <section className="learning-map__guide" aria-label="Station details">
                <button type="button" className="learning-map__action-button" onClick={showAtlas}><ArrowLeft size={16} aria-hidden="true" /> Back to map</button>
                <h2>{standaloneStation.title}</h2>
                <StationDetails station={standaloneStation} stationLines={linesByStation.get(standaloneStation.id) ?? []} activeLine={{ id: null }} onOpenLine={openLine} onSelectStation={jumpToStation} />
              </section>
            ) : (
              <div className="learning-map__atlas">
                <MetroOverview
                  map={map}
                  stationsById={stationsById}
                  linesByStation={linesByStation}
                  selectedId={atlasStation.id}
                  colorOf={colorOf}
                  onOpenStation={jumpToStation}
                  onOpenLine={openLine}
                  filterId={selectedLineFilter}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                />
              </div>
            )}
          </div>
        </div>
      </div>
      <MapRecommendations onSelectStation={jumpToStation} />
    </PageContainer>
  );
}
