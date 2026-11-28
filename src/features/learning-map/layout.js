import ELK from 'elkjs/lib/elk.bundled.js';

const elk = new ELK();
const stationSize = { width: 144, height: 64 };
const layoutOptions = {
  'elk.algorithm': 'layered',
  'elk.direction': 'RIGHT',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.spacing.nodeNode': '56',
  'elk.layered.spacing.nodeNodeBetweenLayers': '42',
  'elk.layered.spacing.edgeEdgeBetweenLayers': '14',
};

export async function layoutLearningGraph(graph) {
  if (graph.nodes.length === 0) return graph;

  const layout = await elk.layout({
    id: 'learning-map',
    layoutOptions,
    children: graph.nodes.map(({ id }) => ({ id: `station:${id}`, ...stationSize })),
    edges: graph.edges.map(({ id, source, target }) => ({
      id: `segment:${id}`,
      sources: [`station:${source}`],
      targets: [`station:${target}`],
    })),
  });

  const stationsById = new Map(layout.children.map((node) => [node.id, node]));
  const segmentsById = new Map((layout.edges ?? []).map((edge) => [edge.id, edge]));

  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      const { x, y } = stationsById.get(`station:${node.id}`);
      return { ...node, ...stationSize, position: { x, y } };
    }),
    edges: graph.edges.map((edge) => {
      const { sections } = segmentsById.get(`segment:${edge.id}`);
      return {
        ...edge,
        paths: sections.map(({ startPoint, bendPoints = [], endPoint }) =>
          [startPoint, ...bendPoints, endPoint]),
      };
    }),
  };
}
