import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Map as MapIcon, Compass, Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useStationPrerequisites } from './hooks';
import { LearningMapDialog } from './LearningMapDialog';
import {
  collectAncestors,
  collectDirectDependents,
  layoutPrerequisiteDag,
  layoutSingleNodeDag,
} from './prerequisiteLayout';
import { getStationIcon } from './stationIcons';

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 1.6;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getEdgeState(edge, highlight) {
  if (highlight) {
    if (highlight.ancestors.edgeKeys.has(edge.key)) return { tone: 'primary', muted: false, rank: 3 };
    if (highlight.dependents.edgeKeys.has(edge.key)) return { tone: 'gold', muted: false, rank: 2 };
    return { tone: 'ink', muted: true, rank: 0 };
  }
  return { tone: 'ink', muted: false, rank: 1 };
}

function getNodeState(node, highlight) {
  if (highlight) {
    if (highlight.ancestors.nodeIds.has(node.stationId)) return { tone: 'primary', muted: false };
    if (highlight.dependents.nodeIds.has(node.stationId)) return { tone: 'gold', muted: false };
    return { tone: 'ink', muted: true };
  }
  if (node.isTarget) {
    return { tone: 'primary', muted: false };
  }
  return { tone: 'ink', muted: false };
}

function RoadmapGraph({ graph, layout, onSelectStation }) {
  const markerPrefix = useId();
  const scrollRef = useRef(null);
  const panRef = useRef({ active: false, dragged: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });
  const suppressClickRef = useRef(false);
  const [zoom, setZoom] = useState(1);
  const [hoveredId, setHoveredId] = useState(null);
  const [isPanning, setIsPanning] = useState(false);

  const titles = useMemo(
    () => new Map(graph.nodes.map(({ stationId, title }) => [stationId, title])),
    [graph.nodes],
  );

  const dependencies = useMemo(() => {
    const map = new Map();
    for (const { sourceStationId, targetStationId } of graph.edges) {
      const list = map.get(targetStationId) ?? [];
      list.push(titles.get(sourceStationId));
      map.set(targetStationId, list);
    }
    return map;
  }, [graph.edges, titles]);

  const highlight = useMemo(() => {
    if (!hoveredId) return null;
    return {
      ancestors: collectAncestors(graph.edges, hoveredId),
      dependents: collectDirectDependents(graph.edges, hoveredId),
    };
  }, [graph.edges, hoveredId]);

  const orderedEdges = useMemo(() => {
    return layout.edges
      .map((edge) => ({ ...edge, state: getEdgeState(edge, highlight) }))
      .sort((a, b) => a.state.rank - b.state.rank);
  }, [layout.edges, highlight]);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll || !layout.width || !layout.height) return;

    const availW = scroll.clientWidth;
    const availH = scroll.clientHeight;
    if (!availW || !availH) {
      setZoom(1);
      return;
    }

    const fitWidth = (availW - 24) / layout.width;
    const initialZoom = clamp(Math.floor(Math.min(1, fitWidth, (availH - 24) / layout.height) * 100) / 100, 0.55, 1);
    setZoom(initialZoom);

    const frame = requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      const scaledHeight = layout.height * initialZoom;
      if (scaledHeight > el.clientHeight) {
        el.scrollTop = scaledHeight - el.clientHeight;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [layout]);

  function adjustZoom(delta) {
    setZoom((prev) => clamp(Math.round((prev + delta) * 100) / 100, MIN_ZOOM, MAX_ZOOM));
  }

  function handleFitAll() {
    const scroll = scrollRef.current;
    if (!scroll || !layout.width || !layout.height || !scroll.clientWidth || !scroll.clientHeight) {
      setZoom(1);
      return;
    }
    const fit = Math.min(
      (scroll.clientWidth - 24) / layout.width,
      (scroll.clientHeight - 24) / layout.height,
    );
    setZoom(clamp(Math.floor(fit * 100) / 100, MIN_ZOOM, 1.2));
  }

  function handleMouseDown(event) {
    if (event.button !== 0) return;
    const scroll = scrollRef.current;
    if (!scroll) return;
    suppressClickRef.current = false;
    panRef.current = {
      active: true,
      dragged: false,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: scroll.scrollLeft,
      scrollTop: scroll.scrollTop,
    };
  }

  function handleMouseMove(event) {
    const pan = panRef.current;
    const scroll = scrollRef.current;
    if (!pan.active || !scroll) return;
    const dx = event.clientX - pan.startX;
    const dy = event.clientY - pan.startY;
    if (!pan.dragged && Math.hypot(dx, dy) > 4) {
      pan.dragged = true;
      setIsPanning(true);
    }
    if (pan.dragged) {
      scroll.scrollLeft = pan.scrollLeft - dx;
      scroll.scrollTop = pan.scrollTop - dy;
    }
  }

  function handleMouseUp() {
    if (panRef.current.dragged) {
      suppressClickRef.current = true;
    }
    panRef.current.active = false;
    panRef.current.dragged = false;
    setIsPanning(false);
  }

  function handleNodeClick(stationId) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onSelectStation(stationId);
  }

  const scaledWidth = Math.round(layout.width * zoom);
  const scaledHeight = Math.round(layout.height * zoom);

  return (
    <div className="learning-map__dag-shell">
      <div className="learning-map__dag-topbar">
        <div className="learning-map__dag-legend" aria-label="Dependency legend">
          <span><i data-tone="primary" aria-hidden="true" /> Target &amp; traced path</span>
          <span><i data-tone="gold" aria-hidden="true" /> Unlocks next</span>
          <span><i data-tone="ink" aria-hidden="true" /> Prerequisite</span>
        </div>
        {graph.edges.length > 0 && (
          <div className="learning-map__dag-controls" role="toolbar" aria-label="Prerequisite graph zoom controls">
            <button
              type="button"
              className="learning-map__dag-zoom-btn"
              aria-label="Zoom out prerequisite map"
              onClick={() => adjustZoom(-0.15)}
              disabled={zoom <= MIN_ZOOM}
            >
              <ZoomOut size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="learning-map__dag-zoom-btn learning-map__dag-zoom-btn--level"
              aria-label={`Reset zoom from ${Math.round(zoom * 100)}% to 100%`}
              onClick={() => setZoom(1)}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="learning-map__dag-zoom-btn"
              aria-label="Zoom in prerequisite map"
              onClick={() => adjustZoom(0.15)}
              disabled={zoom >= MAX_ZOOM}
            >
              <ZoomIn size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="learning-map__dag-zoom-btn"
              aria-label="Fit prerequisite map to view"
              title="Fit entire map"
              onClick={handleFitAll}
            >
              <Maximize2 size={14} aria-hidden="true" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                className="learning-map__dag-zoom-btn"
                aria-label="Reset zoom to 100%"
                title="Reset 100%"
                onClick={() => setZoom(1)}
              >
                <RotateCcw size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      <div
        ref={scrollRef}
        className={`learning-map__roadmap-scroll ${isPanning ? 'is-panning' : ''}`}
        tabIndex={0}
        role="region"
        aria-label="Prerequisite roadmap"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {graph.edges.length === 0 && (
          <p className="learning-map__roadmap-empty">This station has no prerequisites.</p>
        )}
        <div
          className="learning-map__roadmap-sizer"
          style={{ width: scaledWidth, height: scaledHeight }}
        >
          <div
            className="learning-map__roadmap-canvas"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${zoom})`,
            }}
          >
            <svg viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden="true">
              <defs>
                {['ink', 'primary', 'gold'].map((tone) => (
                  <marker
                    key={tone}
                    id={`${markerPrefix}-arrow-${tone}`}
                    markerWidth="8"
                    markerHeight="8"
                    refX="6.5"
                    refY="4"
                    orient="auto"
                    markerUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 0 1 L 7 4 L 0 7 z"
                      className="learning-map__dag-arrowhead"
                      data-tone={tone}
                    />
                  </marker>
                ))}
              </defs>
              {orderedEdges.map((edge) => {
                const { tone, muted } = edge.state;
                return (
                  <path
                    key={edge.key}
                    className="learning-map__dag-edge"
                    data-tone={tone}
                    data-muted={muted}
                    d={edge.path}
                    markerEnd={`url(#${markerPrefix}-arrow-${tone})`}
                  />
                );
              })}
            </svg>

            {layout.nodes.map((node) => {
              const Icon = getStationIcon(node.stationId, node.kind);
              const { tone, muted } = getNodeState(node, highlight);
              const direct = dependencies.get(node.stationId);
              const description = direct?.length ? `Requires ${direct.join(', ')}` : undefined;
              const style = { left: node.x, top: node.y };

              const inner = (
                <>
                  <span className="learning-map__dag-circle" aria-hidden="true">
                    <Icon size={23} strokeWidth={1.85} />
                  </span>
                  <span className="learning-map__dag-label">
                    <strong>{node.title}</strong>
                    {node.isTarget && <small>Target station</small>}
                  </span>
                  <span className="learning-map__roadmap-lines" aria-hidden="true">
                    {node.lines.map(({ lineId, title, colorHex }) => (
                      <span key={lineId} title={title} style={{ '--line-color': colorHex }} />
                    ))}
                  </span>
                </>
              );

              return node.isTarget ? (
                <div
                  key={node.stationId}
                  className="learning-map__dag-node"
                  data-target="true"
                  data-tone={tone}
                  data-muted={muted}
                  style={style}
                  onMouseEnter={() => setHoveredId(node.stationId)}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  {inner}
                  {description && <span className="sr-only">{description}</span>}
                </div>
              ) : (
                <button
                  key={node.stationId}
                  type="button"
                  className="learning-map__dag-node"
                  data-tone={tone}
                  data-muted={muted}
                  aria-label={`Open ${node.title} station`}
                  aria-description={[description, ...node.lines.map(({ title }) => title)].filter(Boolean).join('. ') || undefined}
                  style={style}
                  onClick={() => handleNodeClick(node.stationId)}
                  onMouseEnter={() => setHoveredId(node.stationId)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(node.stationId)}
                  onBlur={() => setHoveredId(null)}
                >
                  {inner}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {graph.edges.length > 0 && (
        <p className="learning-map__dag-hint">
          Select a station to open it. Hover or focus to trace its path.
        </p>
      )}
    </div>
  );
}

function Prerequisites({ stationId, onSelectStation }) {
  const query = useStationPrerequisites(stationId);
  const graph = query.data;
  const hasEdges = Boolean(graph && graph.edges.length > 0);

  const dagLayout = useQuery({
    queryKey: ['prerequisite-dag-layout', stationId, graph],
    queryFn: () => layoutPrerequisiteDag(graph),
    enabled: hasEdges,
    staleTime: Infinity,
    retry: false,
  });

  if (query.isPending || (hasEdges && dagLayout.isPending)) {
    return <p role="status">Loading prerequisites…</p>;
  }
  if (!graph) {
    return (
      <>
        <p role="alert">{query.error.message}</p>
        <button type="button" className="learning-map__action-button" onClick={() => query.refetch()}>
          Reload prerequisites
        </button>
      </>
    );
  }
  if (hasEdges && dagLayout.isError) {
    return (
      <>
        <p role="alert">Could not arrange the prerequisite graph.</p>
        <button type="button" className="learning-map__action-button" onClick={() => dagLayout.refetch()}>
          Reload prerequisites
        </button>
      </>
    );
  }

  const layout = hasEdges ? dagLayout.data : layoutSingleNodeDag(graph);
  return <RoadmapGraph graph={graph} layout={layout} onSelectStation={onSelectStation} />;
}

export function PrerequisiteRoadmap({ stationId, stationTitle, onSelectStation }) {
  const [open, setOpen] = useState(false);

  function selectStation(id) {
    setOpen(false);
    onSelectStation(id);
  }

  return (
    <section className="learning-map__prerequisites" aria-label="Prerequisites">
      <button type="button" className="learning-map__map-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span className="learning-map__trigger-icon"><MapIcon size={18} aria-hidden="true" /></span>
        View prerequisite map
        <ArrowUpRight size={17} aria-hidden="true" />
      </button>
      {open && createPortal(
        <LearningMapDialog
          label="Prerequisite map"
          title="Prerequisite map"
          closeLabel="Close prerequisite map"
          eyebrow={<><Compass size={15} aria-hidden="true" /> {stationTitle}</>}
          variant="roadmap"
          onClose={() => setOpen(false)}
        >
          <Prerequisites stationId={stationId} onSelectStation={selectStation} />
        </LearningMapDialog>,
        document.body,
      )}
    </section>
  );
}
