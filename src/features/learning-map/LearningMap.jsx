import { useEffect, useId, useRef, useState } from 'react';
import {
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
  MapPin,
  Maximize2,
  Minimize2,
  Sparkles,
  Target,
  Video,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ErrorState, LoadingState, PageContainer } from '../../shared/components';
import { careerLines } from '../career-lines';
import { CareerRoutesDrawer } from './CareerRoutesDrawer';
import { LearningMapDialog } from './LearningMapDialog';
import { MetroOverview } from './MetroOverview';
import { useStationDetails } from './hooks';
import { PrerequisiteRoadmap } from './PrerequisiteRoadmap';
import { StationQuiz } from './StationQuiz';
import { StationSearch } from './StationSearch';
import { StationTopics } from './StationTopics';
import './learning-map.css';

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
    case 'guide':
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

function StationDetails({ stationId, stationLines, activeLine, onOpenLine, onSelectStation }) {
  const detail = useStationDetails(stationId);
  if (detail.isPending) return <LoadingState message="Loading station details…" />;
  if (!detail.data) return <ErrorState title="Station unavailable" message={detail.error.message} onRetry={detail.refetch} />;

  const { station, learningOutcomes, resources, topics, quiz } = detail.data;
  const relatedLines = station.lines.filter(({ lineId }) => lineId !== activeLine?.id);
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
      </div>

      {station.description && <p className="learning-map__station-desc">{station.description}</p>}
      {learningOutcomes.length > 0 && (
        <div className="learning-map__outcomes">
          <h3 className="learning-map__section-title">
            <Target size={15} aria-hidden="true" /> Learning outcomes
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

      <StationTopics topics={topics} />
      <PrerequisiteRoadmap stationId={stationId} stationTitle={station.title} onSelectStation={onSelectStation} />

      {relatedLines.length > 0 && (
        <div className="learning-map__serving-lines">
          <h3 className="learning-map__section-title">
            <GitBranch size={15} aria-hidden="true" />
            {activeLine ? 'Also on these paths' : 'Paths serving this station'}
          </h3>
          <ul className="learning-map__related" aria-label={activeLine ? 'Also on these paths' : 'Paths serving this station'}>
            {relatedLines.map((related) => {
              const line = stationLines.find(({ id }) => id === related.lineId);
              return (
                <li key={related.lineId}>
                  {line ? (
                    <button
                      type="button"
                      style={{ '--line-color': colorOf(related) }}
                      onClick={() => onOpenLine(line, stationId)}
                      aria-label={`View ${related.title} path`}
                    >
                      <span aria-hidden="true" />
                      {related.title}
                    </button>
                  ) : related.title}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <StationSources resources={resources} />
      <StationQuiz stationId={stationId} quiz={quiz} />
    </div>
  );
}

function StationDialog({ station, stationLines, onClose, onOpenLine, onSelectStation }) {
  const shared = station.lineIds.length > 1;
  const stationType = {
    start: 'Starting terminal',
    choice: 'Choice junction',
  }[station.kind] ?? (shared ? 'Interchange station' : 'Station details');
  return (
    <LearningMapDialog
      label="Station details"
      title={station.name}
      closeLabel="Close station card"
      eyebrow={<>{shared ? <GitBranch size={15} aria-hidden="true" /> : <MapPin size={15} aria-hidden="true" />}{stationType}</>}
      contentKey={station.id}
      onClose={onClose}
    >
      <StationDetails
        stationId={station.id}
        stationLines={stationLines}
        onOpenLine={onOpenLine}
        onSelectStation={onSelectStation}
      />
    </LearningMapDialog>
  );
}

function GuidedPath({ line, stationsById, linesByStation, stopIndex, expanded, onSelect, onOpenLine, onSelectStation, stopRef }) {
  const pathId = useId();
  return (
    <section className="learning-map__guide" aria-labelledby="guided-path" style={{ '--line-color': colorOf(line) }}>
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
            <li key={id} ref={current ? stopRef : undefined} data-current={current}>
              <button
                className="learning-map__step"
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
                  {station.lineIds.length > 1 && <small><GitBranch size={13} aria-hidden="true" /> Shared</small>}
                  <ChevronDown size={17} aria-hidden="true" />
                </span>
              </button>
              <div className="learning-map__step-details" id={detailsId} hidden={!open}>
                {open && (
                  <StationDetails
                    stationId={id}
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
  const { stations, lines } = map;
  const [searchParams, setSearchParams] = useSearchParams();
  const [selection, setSelection] = useState(null);
  const [stationOpen, setStationOpen] = useState(false);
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
  const atlasStation = stationsById.get(selection?.id)
    ?? stations.reduce((best, station) => station.lineIds.length > best.lineIds.length ? station : best);
  const stopIndex = activeLine && selection?.lineId === activeLine.id && activeLine.stationIds[selection.index] === selection.id
    ? selection.index
    : Math.max(0, activeLine?.stationIds.indexOf(selection?.id) ?? 0);
  const expanded = selection?.lineId !== activeLine?.id || selection?.expanded !== false;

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
    if (scrollRequest.current === 'step') stopRef.current?.scrollIntoView?.({ block: 'nearest' });
    if (scrollRequest.current === 'top') window.scrollTo({ top: 0 });
    scrollRequest.current = null;
  });

  function setPath(lineSlug) {
    const nextParams = new URLSearchParams(searchParams);
    if (lineSlug) nextParams.set('path', lineSlug);
    else nextParams.delete('path');
    setSearchParams(nextParams, { replace: true });
  }

  function openLine(line, stationId = line.stationIds[0]) {
    scrollRequest.current = stationId === line.stationIds[0] ? 'top' : 'step';
    setSelection({ id: stationId });
    setSelectedLineFilter(line.id);
    setStationOpen(false);
    setPath(line.slug);
  }

  function showAtlas() {
    scrollRequest.current = 'top';
    setSelectedLineFilter(null);
    setStationOpen(false);
    setPath(null);
  }

  function selectAtlasStation(id) {
    if (!stationsById.has(id)) return;
    setSelection({ id });
    setStationOpen(true);
    if (activeLine) setPath(null);
  }

  function selectStop(index, open, reveal = false) {
    if (reveal) scrollRequest.current = 'step';
    setSelection({ id: activeLine.stationIds[index], lineId: activeLine.id, index, expanded: open });
  }

  function jumpToStation(id) {
    const index = activeLine?.stationIds.indexOf(id) ?? -1;
    if (index < 0) selectAtlasStation(id);
    else selectStop(index, true, true);
  }

  function handleRouteSelect(lineId) {
    const line = lines.find((l) => l.id === lineId);
    if (activeLine) {
      if (line) openLine(line);
    } else {
      setSelectedLineFilter((prev) => (prev === lineId ? null : lineId));
    }
  }

  const currentLine = activeLine || lines.find((l) => l.id === selectedLineFilter);
  const currentLineColor = currentLine ? colorOf(currentLine) : undefined;

  return (
    <PageContainer className="learning-map__panel" data-atlas={!activeLine}>
      <header className="learning-map__toolbar">
        <div>
          {activeLine ? (
            <button className="learning-map__back" type="button" onClick={showAtlas}>
              <ChevronLeft size={17} aria-hidden="true" /> All paths
            </button>
          ) : null}
          <h1>{activeLine ? activeLine.name : <>Learning <em className="editorial">map</em></>}</h1>
          {!activeLine && <p className="learning-map__intro">Explore career paths and the skills that connect them.</p>}
        </div>
        <div className="learning-map__toolbar-actions">
          <StationSearch stations={stations} onSelect={(station) => jumpToStation(station.id)} />
          <button
            type="button"
            className="learning-map__fullscreen-toggle-btn"
            onClick={toggleFullscreen}
            aria-label="Full screen map"
            title="Expand map to full screen view"
          >
            <Maximize2 size={16} aria-hidden="true" />
            <span>Full screen</span>
          </button>
        </div>
      </header>

      <div
        ref={containerRef}
        className={`learning-map__workspace-wrapper ${isFullscreen ? 'is-fullscreen' : ''}`}
      >
        {isFullscreen && (
          <header className="learning-map__fs-bar" role="banner">
            <div className="learning-map__fs-brand">
              <span className="learning-map__fs-logo">
                <Compass size={20} aria-hidden="true" />
                <span>DevAtlas Metro</span>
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
                stopRef={stopRef}
              />
            ) : (
              <div className="learning-map__atlas">
                <MetroOverview
                  map={map}
                  stationsById={stationsById}
                  linesByStation={linesByStation}
                  selectedId={atlasStation.id}
                  colorOf={colorOf}
                  onSelect={selectAtlasStation}
                  onOpenStationCard={selectAtlasStation}
                  onOpenLine={openLine}
                  filterId={selectedLineFilter}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                />
                {stationOpen && (
                  <StationDialog
                    station={atlasStation}
                    stationLines={linesByStation.get(atlasStation.id)}
                    onClose={() => setStationOpen(false)}
                    onOpenLine={openLine}
                    onSelectStation={selectAtlasStation}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
