import { getAuthSession, setAuthSession } from '../shared/auth/session';

const storageKey = 'devatlas:map-preview-role';
const learner = ['QUIZ_SUBMIT', 'PROGRESS_TRACK_OWN', 'RECOMMENDATION_VIEW_OWN', 'RESOURCE_SUBMIT', 'RESOURCE_SUBMISSION_VIEW_OWN'];
const advisor = ['RESOURCE_REVIEW_QUEUE_VIEW', 'RESOURCE_REVIEW_DECIDE'];
// These are mock personas for local previews, not a production authorization policy.
const permissions = {
  guest: [],
  learner,
  advisor,
  administrator: [...learner, ...advisor, 'LEARNING_MAP_MANAGE', 'PREREQUISITE_MANAGE', 'LEARNING_OUTCOME_MANAGE', 'QUIZ_QUESTION_CREATE', 'QUIZ_QUESTION_EDIT', 'QUIZ_PUBLISH'],
};

export function selectPreviewRole(role) {
  if (!Object.hasOwn(permissions, role)) return;
  try { sessionStorage.setItem(storageKey, role); } catch { /* Preview still works without storage. */ }
  setAuthSession(role === 'guest' ? null : { userId: `preview-${role}`, accessToken: `local-preview-${role}`, permissions: permissions[role] });
}

export function getPreviewRole() {
  const session = getAuthSession();
  return Object.keys(permissions).find(role => session?.userId === `preview-${role}`) ?? 'guest';
}

export function initializeMapPreview() {
  let role = 'learner';
  try { role = sessionStorage.getItem(storageKey) ?? role; } catch { /* Default to the learner preview. */ }
  selectPreviewRole(Object.hasOwn(permissions, role) ? role : 'learner');
}
