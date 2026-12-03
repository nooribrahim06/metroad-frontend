export function buildLearningGraph({ stations, lines }) {
  const edges = lines.flatMap((line) =>
    line.stationIds.slice(1).map((target, index) => ({
      id: `${line.id}:${index}`,
      source: line.stationIds[index],
      target,
      lineId: line.id,
    })),
  );

  return { nodes: stations, edges, lines };
}
