const STATION_QUIPS = {
  'ai-engineer-start': 'Teach silicon to overthink—responsibly.',
  'ml-engineer-start': 'Feed math to data until it predicts the future.',
  'backend-start': 'Where the real magic hides behind status 200.',
  'frontend-start': 'Make pixels behave across every screen size.',
  'mobile-start': 'Pocket-sized apps, zero thumb-gymnastics.',
  'qa-start': 'Break things on purpose before users do it by accident.',
  'devops-start': 'Automate everything so Friday deploys stay chill.',
  'cybersecurity-start': 'Think like a polite hacker, lock every door twice.',
  'data-analyst-start': 'Turn chaotic spreadsheets into “aha!” charts.',
  'data-engineer-start': 'Build data pipelines that never leak at 3 AM.',
  git: 'Time-travel for code—commit before you regret.',
  linux: 'Fear not the blinking cursor. Become the terminal.',
  'http-web': 'How browsers and servers gossip over the internet.',
  html: 'Skeletons of the web, held together with semantic pride.',
  css: 'Centering divs since 1996—now with actual superpowers.',
  javascript: 'Where [] + [] is "" and everything is an object.',
  typescript: 'JavaScript wearing a helmet and a safety harness.',
  python: 'Readable enough to look like pseudocode that actually runs.',
  nodejs: 'JavaScript escaped the browser and took over the server.',
  databases: 'Give your app a memory that survives a server nap.',
  sql: 'SELECT * FROM awesome_skills WHERE ready = true;',
  docker: '“Works on my machine” — now shipped inside a box.',
  kubernetes: 'Herding containers like a calm air-traffic controller.',
  'ci-cd': 'Push code, grab coffee, let robots run the checks.',
  cryptography: 'Turn secrets into math nobody can eavesdrop on.',
  rag: 'Give an LLM an open-book exam instead of letting it guess.',
  'agent-systems': 'Build AI coworkers that actually check their own work.',
};

const FALLBACK_QUIPS = {
  start: [
    'Fresh ticket, zero baggage—all aboard!',
    'Step onto the platform; the express train is boarding.',
    'Every senior dev started right at this turnstile.',
  ],
  interchange: [
    'Major transfer hub—unlocks multiple career lines at once.',
    'Switch tracks here and supercharge your map reach.',
    'One station, several lines—peak metro efficiency.',
  ],
  station: [
    'Next stop on the line—grab your ticket and hop on.',
    'A solid skill upgrade waiting at the next platform.',
    'Keep the momentum rolling down the track.',
  ],
};

const CATEGORY_MAP = new Map([
  ['frontend', 'build'],
  ['mobile', 'build'],
  ['backend', 'build'],
  ['qa-automation', 'build'],
  ['devops', 'infra'],
  ['cybersecurity', 'infra'],
  ['data-engineer', 'data'],
  ['data-analyst', 'data'],
  ['ml-engineer', 'data'],
  ['ai-engineer', 'data'],
]);

export const RECOMMENDATION_FILTERS = [
  { id: 'all', label: 'All stops' },
  { id: 'build', label: 'Build & Ship' },
  { id: 'infra', label: 'Infra & Guard' },
  { id: 'data', label: 'Data & AI' },
  { id: 'quick', label: 'Quick hops' },
];

/**
 * Returns playful conductor micro-copy, a ticket stamp, and a platform code
 * tailored to the recommended station.
 */
export function getStationFlavor(station, item, index) {
  const slug = station.stationId;
  const quipPool = FALLBACK_QUIPS[station.kind] ?? FALLBACK_QUIPS.station;
  const quip = STATION_QUIPS[slug] ?? quipPool[index % quipPool.length];

  let vibeTag = 'Next stop';
  let vibeTone = 'default';

  if (station.isTransferStation || (station.lineIds?.length ?? 0) > 1) {
    vibeTag = 'Hot transfer';
    vibeTone = 'transfer';
  } else if (station.kind === 'start') {
    vibeTag = 'All aboard';
    vibeTone = 'start';
  } else if (station.estimatedTimeMinutes > 0 && station.estimatedTimeMinutes <= 30) {
    vibeTag = 'Quick hop';
    vibeTone = 'quick';
  } else if (station.difficulty === 'advanced') {
    vibeTag = 'Boss level';
    vibeTone = 'boss';
  } else if (item.reasonCodes?.includes('PREREQUISITES_VERIFIED')) {
    vibeTag = 'Unlocked';
    vibeTone = 'unlocked';
  }

  return {
    quip,
    vibeTag,
    vibeTone,
    platformCode: `PLAT ${String(item.rank).padStart(2, '0')}`,
  };
}

/**
 * Checks whether a recommended station matches a recommendation filter pill.
 */
export function matchesRecommendationFilter(station, filterId) {
  if (filterId === 'all') return true;
  if (filterId === 'quick') {
    return station.estimatedTimeMinutes > 0 && station.estimatedTimeMinutes <= 45;
  }
  return (station.lineIds ?? []).some((lineId) => CATEGORY_MAP.get(lineId) === filterId);
}

/**
 * Formats estimated station duration into a compact pill label.
 */
export function formatMinutesCompact(minutes) {
  if (!minutes || typeof minutes !== 'number') return null;
  if (minutes >= 60) {
    const hrs = Math.round((minutes / 60) * 10) / 10;
    return `${hrs}h`;
  }
  return `${minutes}m`;
}
