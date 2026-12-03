export function layOutPath({ nodes, edges }, line) {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const pathNodes = line.stationIds.map((id, index) => {
    const node = nodesById.get(id);
    return { ...node, position: { x: index * 186, y: 0 } };
  });

  const pathEdges = edges.filter((edge) => edge.lineId === line.id).map((edge, index) => {
    const source = pathNodes[index];
    const target = pathNodes[index + 1];
    return {
      ...edge,
      paths: [[
        { x: source.position.x + source.width, y: source.height / 2 },
        { x: target.position.x, y: target.height / 2 },
      ]],
    };
  });

  return { nodes: pathNodes, edges: pathEdges };
}
