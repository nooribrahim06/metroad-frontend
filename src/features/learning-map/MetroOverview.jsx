import { useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  GitBranch,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ErrorState, LoadingState } from '../../shared/components';
import { positionMetroLabels } from './metroLabels';
import { getMetroLineBounds, layoutMetro } from './metroLayout';

const minZoom = 0.5;
const maxZoom = 2.2;

export function MetroOverview({
  map,
  stationsById,
  linesByStation,
  selectedId,
  colorOf,
  onOpenStation,
  onOpenLine,
  filterId = null,
  isFullscreen = false,
  onToggleFullscreen,
}) {
  const [allStations, setAllStations] = useState(false);
  const [view, setView] = useState({ zoom: 1 });
  const { zoom } = view;
  const scrollRef = useRef(null);
  const canvasRef = useRef(null);
  const [isPanning, setIsPanning] = useState(false);
  const panState = useRef({ isDown: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });

  const layout = useQuery({
    queryKey: ['metro-overview', map, allStations],
    queryFn: () => layoutMetro(map, allStations),
    staleTime: Infinity,
    retry: false,
  });

  const activeLine = map.lines.find((line) => line.id === filterId && line.stationIds.length > 0);
  const linesById = new Map(map.lines.map((line) => [line.id, line]));
  const filteredId = activeLine?.id;
  const selectedStop = activeLine?.stationIds.includes(selectedId) ? selectedId : undefined;
  const selectedStation = selectedId ? stationsById.get(selectedId) : null;
  const selectedLines = selectedStation ? (linesByStation.get(selectedStation.id) || []) : [];

  const baseWidth = layout.data?.automatic
    ? Math.max(400, layout.data.width * 0.72)
    : isFullscreen ? 1840 : 1560;
  const computedWidth = Math.round(baseWidth * zoom);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (!layout.data || !scroll) return;
    if (!activeLine) {
      setView((previous) => previous.lineId ? { zoom: 1, center: { x: 0, y: 0 } } : previous);
      return;
    }

    const bounds = getMetroLineBounds(layout.data, activeLine);
    if (!bounds) return;
    const scale = baseWidth / layout.data.width;
    // Leave room for station labels and the floating map controls.
    const fit = Math.min(
      (scroll.clientWidth - 144) / (Math.max(1, bounds.width) * scale),
      (scroll.clientHeight - 140) / (Math.max(1, bounds.height) * scale),
    );
    const autoFitMinZoom = 0.85;
    setView({
      lineId: activeLine.id,
      zoom: Math.max(autoFitMinZoom, Math.min(maxZoom, Math.floor(fit * 100) / 100)),
      center: { x: bounds.x / layout.data.width, y: bounds.y / layout.data.height },
    });
  }, [activeLine, baseWidth, isFullscreen, layout.data]);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const canvas = canvasRef.current;
    if (!view.center || !scroll || !canvas) return;
    scroll.scrollLeft = canvas.clientWidth * view.center.x - scroll.clientWidth / 2;
    scroll.scrollTop = canvas.clientHeight * view.center.y - scroll.clientHeight / 2;
  }, [view]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const updateLabels = () => positionMetroLabels(canvas);
    updateLabels();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(updateLabels) : null;
    observer?.observe(canvas);
    document.fonts?.addEventListener('loadingdone', updateLabels);
    return () => {
      observer?.disconnect();
      document.fonts?.removeEventListener('loadingdone', updateLabels);
    };
  }, [filteredId, isFullscreen, layout.data, selectedId, zoom]);

  function adjustZoom(delta) {
    setView((previous) => ({
      lineId: previous.lineId,
      zoom: Math.min(maxZoom, Math.max(minZoom, Math.round((previous.zoom + delta) * 100) / 100)),
    }));
  }

  function handleResetZoom() {
    setView((previous) => ({ lineId: previous.lineId, zoom: 1 }));
  }

  const handleMouseDown = (e) => {
    if (e.target.closest('button')) return;
    panState.current = {
      isDown: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: scrollRef.current?.scrollLeft || 0,
      scrollTop: scrollRef.current?.scrollTop || 0,
    };
    setIsPanning(true);
  };

  const handleMouseMove = (e) => {
    if (!panState.current.isDown || !scrollRef.current) return;
    const dx = e.clientX - panState.current.startX;
    const dy = e.clientY - panState.current.startY;
    scrollRef.current.scrollLeft = panState.current.scrollLeft - dx;
    scrollRef.current.scrollTop = panState.current.scrollTop - dy;
  };

  const handleMouseUp = () => {
    panState.current.isDown = false;
    setIsPanning(false);
  };

  return (
    <section className="learning-map__network" aria-label="Metro network">
      {layout.data && !layout.data.automatic && <p className="learning-map__swipe-hint">Drag or swipe across the map to explore all stations.</p>}
      <div className="learning-map__diagram">
        {/* Floating Map Controls */}
        <div className="learning-map__controls" role="toolbar" aria-label="Map view controls">
          <button
            type="button"
            className="learning-map__control-btn"
            aria-label="Zoom in map"
            title="Zoom in (+)"
            onClick={() => adjustZoom(0.2)}
            disabled={zoom >= maxZoom}
          >
            <ZoomIn size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="learning-map__control-btn learning-map__control-btn--zoom-level"
            aria-label={`Current zoom ${Math.round(zoom * 100)}%, click to reset to 100%`}
            title="Reset zoom (100%)"
            onClick={handleResetZoom}
          >
            <span>{Math.round(zoom * 100)}%</span>
          </button>
          <button
            type="button"
            className="learning-map__control-btn"
            aria-label="Zoom out map"
            title="Zoom out (-)"
            onClick={() => adjustZoom(-0.2)}
            disabled={zoom <= minZoom}
          >
            <ZoomOut size={18} aria-hidden="true" />
          </button>
          {onToggleFullscreen && (
            <>
              <div className="learning-map__control-divider" role="separator" />
              <button
                type="button"
                className="learning-map__control-btn learning-map__control-btn--fullscreen"
                aria-label={isFullscreen ? 'Exit full screen (Esc)' : 'Enter full screen map'}
                title={isFullscreen ? 'Exit full screen (Esc)' : 'Full screen map'}
                onClick={onToggleFullscreen}
              >
                {isFullscreen ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
              </button>
            </>
          )}
        </div>

        {layout.isPending ? <LoadingState message="Arranging the metro lines…" /> : layout.isError ? (
          <ErrorState title="Could not arrange the stations" onRetry={layout.refetch} />
        ) : (
          <div
            ref={scrollRef}
            className={`learning-map__map-scroll ${isPanning ? 'is-panning' : ''}`}
            data-full={layout.data.automatic === true}
            role="group"
            aria-label="Station map"
            tabIndex={0}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <div
              ref={canvasRef}
              className="learning-map__canvas"
              style={{
                '--map-ratio': `${layout.data.width} / ${layout.data.height}`,
                '--map-width': `${computedWidth}px`,
                '--map-zoom': zoom,
              }}
            >
              <svg viewBox={`0 0 ${layout.data.width} ${layout.data.height}`} aria-hidden="true">
                {layout.data.segments.map(({ path, lineIds }, index) =>
                  lineIds.map((id, lane) => (
                    <path
                      key={`${index}:${id}`}
                      className="learning-map__segment"
                      data-muted={Boolean(filteredId && id !== filteredId)}
                      d={path}
                      stroke={colorOf(linesById.get(id))}
                      transform={lineIds.length > 1 ? `translate(0 ${(lane - (lineIds.length - 1) / 2) * 5})` : undefined}
                    />
                  )))}
              </svg>
              {layout.data.points.map(({ id, x, y, labelAbove, kind }) => {
                const muted = Boolean(activeLine && !activeLine.stationIds.includes(id));
                const station = stationsById.get(id);
                if (!station) return null;
                const shared = station.isTransferStation;
                return (
                  <button
                    key={id}
                    type="button"
                    className="learning-map__map-station"
                    aria-pressed={selectedId === id}
                    title={station.name}
                    data-muted={muted}
                    data-shared={shared}
                    data-kind={kind}
                    data-verified={station.verified || undefined}
                    data-label-above={labelAbove}
                    style={{ left: `${x / layout.data.width * 100}%`, top: `${y / layout.data.height * 100}%` }}
                    onClick={() => onOpenStation(id)}
                  >
                    <span className="learning-map__station-dot" aria-hidden="true" />
                    <span className="learning-map__map-label">{station.name}</span>
                    {shared && <span className="sr-only">, shared station</span>}
                    {station.verified && <span className="sr-only">, verified</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Station Preview Bar with 'Open station' button */}
        {selectedStation && (
          <div className="learning-map__station-preview-bar" role="region" aria-label="Selected station summary">
            <div className="learning-map__preview-content">
              <div className="learning-map__preview-header">
                <span
                  className="learning-map__preview-bullet"
                  style={{ background: colorOf(selectedLines[0]) }}
                  aria-hidden="true"
                />
                <strong className="learning-map__preview-name">{selectedStation.name}</strong>
                {selectedStation.verified && <span className="map-verified"><CheckCircle2 size={14} aria-hidden="true" /> Verified{selectedStation.quizScorePercent != null ? ` · ${selectedStation.quizScorePercent}% best` : ''}</span>}
                {selectedStation.kind === 'start' && (
                  <span className="learning-map__step-badge learning-map__step-badge--start">Start</span>
                )}
                {selectedStation.kind === 'choice' && (
                  <span className="learning-map__preview-badge learning-map__preview-badge--choice">
                    <GitBranch size={13} aria-hidden="true" /> Choice junction
                  </span>
                )}
                {selectedStation.isTransferStation && (
                  <span className="learning-map__preview-badge">
                    <GitBranch size={13} aria-hidden="true" /> Interchange
                  </span>
                )}
              </div>
              <p className="learning-map__preview-meta">
                <span>
                  {selectedLines.length} {selectedLines.length === 1 ? 'line' : 'lines'}: {selectedLines.map((l) => l.name).join(' · ')}
                </span>
              </p>
            </div>
            <div className="learning-map__preview-actions">
              <button
                type="button"
                className="learning-map__open-station-btn"
                onClick={() => onOpenStation(selectedStation.id)}
                aria-label={`Open station ${selectedStation.name}`}
              >
                <span>Open station</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div className="learning-map__map-legend">
          <span><i aria-hidden="true" /> Station</span>
          <span><i data-shared="true" aria-hidden="true" /> Interchange</span>
          {map.stations.some(({ kind }) => kind === 'choice') && (
            <span><i data-choice="true" aria-hidden="true" /> Choice junction</span>
          )}
          <span><i data-selected="true" aria-hidden="true" /> Selected</span>
          {[...stationsById.values()].some(station => station.verified) && <span><i data-verified="true" aria-hidden="true" /> Quiz verified</span>}
          {activeLine ? (
            <button type="button" className="learning-map__open-guide" onClick={() => onOpenLine(activeLine, selectedStop)}>
              {activeLine.name} guided path <ChevronRight size={16} aria-hidden="true" />
            </button>
          ) : null}
          {(allStations || (layout.data && layout.data.points.length < map.stations.length)) && (
            <button className="learning-map__open-guide" type="button" onClick={() => setAllStations((full) => !full)}>
              {allStations ? 'Show overview' : `Show all ${map.stations.length} stations`}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
