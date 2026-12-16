import { getAuthSession } from '../../shared/auth/session';

function key(profile) {
  if (!profile) return null;
  const id = getAuthSession()?.userId ?? profile.userId ?? profile.profileId;
  return id == null ? null : 'devatlas:journey:v1:' + id;
}

const stationIds = (value) => Array.isArray(value)
  ? [...new Set(value.filter(id => typeof id === 'string'))]
  : [];

export function readJourney(profile) {
  let saved;
  try {
    const storageKey = key(profile);
    saved = storageKey ? JSON.parse(localStorage.getItem(storageKey)) : null;
  } catch {
    // An unavailable store is equivalent to a fresh journey.
  }
  const lastOpened = saved?.lastOpened;
  return {
    line: saved?.line,
    // Legacy browser quiz flags are intentionally discarded; progress comes from the API.
    passed: [],
    saved: stationIds(saved?.saved),
    lastOpenedLine: typeof saved?.lastOpenedLine === 'string' ? saved.lastOpenedLine : undefined,
    lastOpened: lastOpened && typeof lastOpened === 'object' && !Array.isArray(lastOpened)
      ? lastOpened : {},
  };
}

export function applyJourneyChanges(journey, changes) {
  const next = { ...journey };
  if (changes.line) next.line = changes.line;
  if (changes.bookmark) {
    const { id, save } = changes.bookmark;
    next.saved = save ? [...new Set([...next.saved, id])] : next.saved.filter(savedId => savedId !== id);
  }
  if (changes.opened) {
    const { line, id } = changes.opened;
    next.lastOpened = { ...next.lastOpened, [line]: id };
    next.lastOpenedLine = line;
  }
  return next;
}

export function updateJourney(profile, changes) {
  const storageKey = key(profile);
  if (!storageKey) return null;
  const next = applyJourneyChanges(readJourney(profile), changes);
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

