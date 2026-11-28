import linesRaw from './seed/01_lines.json';
import stationsRaw from './seed/02_stations.json';
import stopsRaw from './seed/03_line_stops.json';
import prerequisitesRaw from './seed/04_station_prerequisites.json';
import rolesRaw from './seed/05_line_career_roles.json';
import outcomesRaw from './seed/06_learning_outcomes.json';
import resourcesRaw from './seed/07_station_resources.json';
import questionsRaw from './seed/08_station_questions.json';
import topicsRaw from './seed/10_station_topics.json';

function groupBy(rows, field) {
  const groups = new Map();
  for (const row of rows) {
    const key = row[field];
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return groups;
}

// The dimension IDs and names come from the matching Salaries_Feature seed.
const rolesBySlug = new Map([
  ['ai-ml', [2, 'AI / ML']],
  ['backend', [5, 'Backend']],
  ['cybersecurity', [8, 'Cybersecurity']],
  ['data-engineer', [9, 'Data engineer']],
  ['data-or-business-analyst', [10, 'Data or business analyst']],
  ['developer-ai-apps-or-physical-ai', [17, 'Developer, AI apps or physical AI']],
  ['developer-mobile', [21, 'Developer, mobile']],
  ['developer-qa-or-test', [22, 'Developer, QA or test']],
  ['devops', [23, 'DevOps']],
  ['frontend', [28, 'Frontend']],
]);

const rolesByLine = groupBy(rolesRaw, 'line_id');
const stopsByLine = groupBy(stopsRaw, 'line_id');
const stopsByStation = groupBy(stopsRaw, 'station_id');
const outcomesByStation = groupBy(outcomesRaw, 'station_id');
const resourcesByStation = groupBy(resourcesRaw.filter(({ status }) => status === 'approved'), 'station_id');
const topicsByStation = groupBy(topicsRaw, 'station_id');
const stationsWithQuiz = new Set(questionsRaw.map(({ station_id }) => station_id));
const prerequisitesByStation = groupBy(prerequisitesRaw, 'station_id');

export const quizRules = { questionCount: 5, passRequiredCorrect: 4, passThresholdPercent: 80 };

const lines = linesRaw.map((line) => ({
  lineId: line.line_id,
  slug: line.slug,
  title: line.title,
  colorHex: line.color_hex,
  displayOrder: line.display_order,
  preferredLane: line.preferred_lane,
  careerRoles: (rolesByLine.get(line.line_id) ?? []).map(({ career_line_slug: slug }) => {
    const [roleId, name] = rolesBySlug.get(slug);
    return { roleId, slug, name };
  }),
  stops: (stopsByLine.get(line.line_id) ?? []).map((stop) => ({
    stationId: stop.station_id,
    position: stop.position,
    isMandatory: stop.is_mandatory,
  })).sort((a, b) => a.position - b.position),
})).sort((a, b) => a.displayOrder - b.displayOrder);

const lineById = new Map(lines.map((line) => [line.lineId, line]));
const descriptionById = new Map(stationsRaw.map((station) => [station.station_id, station.description]));

function compareCoordinates(a, b) {
  return a.gridColumn - b.gridColumn || a.gridRow - b.gridRow || a.stationId.localeCompare(b.stationId);
}

const stations = stationsRaw.map((station) => ({
  stationId: station.station_id,
  slug: station.slug,
  title: station.title,
  kind: station.kind,
  gridColumn: station.grid_column,
  gridRow: station.grid_row,
  difficulty: station.difficulty,
  estimatedTimeMinutes: station.estimated_time_minutes,
  lineIds: (stopsByStation.get(station.station_id) ?? []).map(({ line_id }) => line_id),
  hasTopics: topicsByStation.has(station.station_id),
  hasQuiz: stationsWithQuiz.has(station.station_id),
})).sort(compareCoordinates);

export const stationById = new Map(stations.map((station) => [station.stationId, station]));

export function mapFixture(lineSlug = null) {
  const line = lines.find(({ slug }) => slug === lineSlug);
  if (lineSlug !== null && !line) return null;

  const selectedLines = line ? [line] : lines;
  const selectedStations = line ? stations.filter(({ lineIds }) => lineIds.includes(line.lineId)) : stations;
  return {
    meta: { lineCount: selectedLines.length, stationCount: selectedStations.length, filteredByLine: lineSlug },
    lines: selectedLines,
    stations: selectedStations,
  };
}

function lineSummary(lineId) {
  const { slug, title, colorHex } = lineById.get(lineId);
  return { lineId, slug, title, colorHex };
}

export function stationFixture(stationId) {
  const summary = stationById.get(stationId);
  if (!summary) return null;

  const { lineIds: _lineIds, hasTopics: _hasTopics, hasQuiz, ...station } = summary;
  return {
    station: {
      ...station,
      description: descriptionById.get(stationId),
      lines: (stopsByStation.get(stationId) ?? []).map((stop) => ({
        ...lineSummary(stop.line_id), position: stop.position, isMandatory: stop.is_mandatory,
      })),
    },
    learningOutcomes: (outcomesByStation.get(stationId) ?? []).map((outcome) => ({
      outcomeNumber: outcome.outcome_number,
      outcomeText: outcome.outcome_text,
    })).sort((a, b) => a.outcomeNumber - b.outcomeNumber),
    resources: (resourcesByStation.get(stationId) ?? []).map((resource) => ({
      resourceId: resource.resource_id,
      title: resource.title,
      url: resource.url,
      resourceType: resource.resource_type,
      description: resource.description,
    })),
    topics: (topicsByStation.get(stationId) ?? []).map((topic) => ({
      topicId: topic.topic_id,
      parentTopicId: topic.parent_topic_id,
      slug: topic.slug,
      title: topic.title,
      nodeType: topic.node_type,
      displayOrder: topic.display_order,
      depth: topic.depth,
      sortPath: topic.sort_path,
      isLeaf: topic.is_leaf,
      resource: topic.resource_url && topic.resource_title && topic.resource_type ? {
        title: topic.resource_title,
        url: topic.resource_url,
        resourceType: topic.resource_type,
      } : null,
    })).sort((a, b) => a.sortPath.localeCompare(b.sortPath)),
    quiz: hasQuiz
      ? { available: true, ...quizRules }
      : { available: false, questionCount: 0, passRequiredCorrect: null, passThresholdPercent: null },
  };
}

export function prerequisiteFixture(targetStationId) {
  if (!stationById.has(targetStationId)) return null;

  const levels = new Map();
  const visiting = new Set();
  const edges = [];

  function levelOf(stationId) {
    if (levels.has(stationId)) return levels.get(stationId);
    if (visiting.has(stationId)) throw new Error('Cycle in the prerequisite seed data.');

    visiting.add(stationId);
    let level = 0;
    for (const { prerequisite_station_id: sourceStationId } of prerequisitesByStation.get(stationId) ?? []) {
      level = Math.max(level, 1 + levelOf(sourceStationId));
      edges.push({ source: sourceStationId, target: stationId });
    }
    visiting.delete(stationId);
    levels.set(stationId, level);
    return level;
  }

  const maxLevel = levelOf(targetStationId);
  const nodes = [...levels].map(([stationId, level]) => {
    const { slug, title, kind, difficulty, estimatedTimeMinutes, lineIds } = stationById.get(stationId);
    return {
      stationId, slug, title, kind, difficulty, estimatedTimeMinutes, level,
      isTarget: stationId === targetStationId,
      lines: lineIds.map(lineSummary),
    };
  }).sort((a, b) => a.level - b.level || compareCoordinates(stationById.get(a.stationId), stationById.get(b.stationId)));

  return { targetStationId, maxLevel, nodes, edges };
}
