import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Compass } from 'lucide-react';
import { useStationPrerequisites } from './hooks';
import { LearningMapDialog } from './LearningMapDialog';

const nodeWidth = 168;
const nodeHeight = 80;
const columnStride = 212;
const rowStride = 98;
const padding = 14;

function RoadmapGraph({ graph, onSelectStation }) {
  const arrowId = useId();
  const columns = new Map();
  for (const node of graph.nodes) {
    const column = columns.get(node.level) ?? [];
    column.push(node);
    columns.set(node.level, column);
  }

  const rows = Math.max(...Array.from(columns.values(), (column) => column.length));
  const width = padding * 2 + graph.maxLevel * columnStride + nodeWidth;
  const height = padding * 2 + (rows - 1) * rowStride + nodeHeight;
  const positions = new Map();
  const titles = new Map(graph.nodes.map(({ stationId, title }) => [stationId, title]));
  const dependencies = new Map();

  for (const [level, nodes] of columns) {
    nodes.forEach((node, row) => {
      positions.set(node.stationId, {
        x: padding + level * columnStride,
        y: padding + (row + (rows - nodes.length) / 2) * rowStride,
      });
    });
  }

  for (const { sourceStationId, targetStationId } of graph.edges) {
    const direct = dependencies.get(targetStationId) ?? [];
    direct.push(titles.get(sourceStationId));
    dependencies.set(targetStationId, direct);
  }

  return (
    <div className="learning-map__roadmap-scroll" tabIndex={0} role="region" aria-label="Prerequisite roadmap">
      {graph.edges.length === 0 && <p className="learning-map__roadmap-empty">This station has no prerequisites.</p>}
      <div className="learning-map__roadmap-canvas" style={{ width, height }}>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <defs>
            <marker id={arrowId} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M 0 0 L 6 3.5 L 0 7 Z" fill="currentColor" />
            </marker>
          </defs>
          {graph.edges.map(({ sourceStationId, targetStationId }) => {
            const source = positions.get(sourceStationId);
            const target = positions.get(targetStationId);
            const start = source.x + nodeWidth;
            const end = target.x - 3;
            const middle = (start + end) / 2;
            const fromY = source.y + nodeHeight / 2;
            const toY = target.y + nodeHeight / 2;

            return (
              <path
                key={JSON.stringify([sourceStationId, targetStationId])}
                d={`M ${start} ${fromY} C ${middle} ${fromY} ${middle} ${toY} ${end} ${toY}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                markerEnd={`url(#${arrowId})`}
              />
            );
          })}
        </svg>
        {graph.nodes.map((node) => {
          const { x, y } = positions.get(node.stationId);
          const style = { left: x, top: y, width: nodeWidth, height: nodeHeight };
          const direct = dependencies.get(node.stationId);
          const description = direct?.length ? `Requires ${direct.join(', ')}` : undefined;
          const content = (
            <>
              <strong>{node.title}</strong>
              {node.isTarget && <small>Target station</small>}
              <span className="learning-map__roadmap-lines">
                {node.lines.map(({ lineId, title, colorHex }) => (
                  <span key={lineId} title={title} style={{ '--line-color': colorHex }} aria-hidden="true" />
                ))}
              </span>
            </>
          );
          return node.isTarget ? (
            <div key={node.stationId} className="learning-map__roadmap-node" data-target="true" style={style}>
              {content}
              {description && <span className="sr-only">{description}</span>}
            </div>
          ) : (
            <button
              key={node.stationId}
              type="button"
              className="learning-map__roadmap-node"
              aria-label={`Open ${node.title} station`}
              aria-description={[description, ...node.lines.map(({ title }) => title)].filter(Boolean).join('. ') || undefined}
              style={style}
              onClick={() => onSelectStation(node.stationId)}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Prerequisites({ stationId, onSelectStation }) {
  const query = useStationPrerequisites(stationId);

  if (query.isPending) return <p role="status">Loading prerequisites…</p>;
  if (!query.data) return (
    <>
      <p role="alert">{query.error.message}</p>
      <button type="button" className="learning-map__action-button" onClick={() => query.refetch()}>Reload prerequisites</button>
    </>
  );
  return <RoadmapGraph graph={query.data} onSelectStation={onSelectStation} />;
}

export function PrerequisiteRoadmap({ stationId, stationTitle, onSelectStation }) {
  const [open, setOpen] = useState(false);

  function selectStation(id) {
    setOpen(false);
    onSelectStation(id);
  }

  return (
    <section className="learning-map__prerequisites" aria-label="Prerequisites">
      <h3 className="learning-map__section-title"><Compass size={15} aria-hidden="true" /> Prerequisites</h3>
      <button type="button" className="learning-map__action-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        View prerequisite map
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
