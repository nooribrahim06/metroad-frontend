// UI capabilities derived from DevAtlas-api origin/map (2d9bf35).
// The backend still enforces the current database role on every protected action.
const roleCapabilities = {
  learner: ['RESOURCE_SUBMIT', 'RESOURCE_SUBMISSION_VIEW_OWN', 'RECOMMENDATION_VIEW_OWN'],
  advisor: ['LEARNING_OUTCOME_MANAGE', 'QUIZ_QUESTION_EDIT', 'RESOURCE_REVIEW_QUEUE_VIEW', 'RESOURCE_REVIEW_DECIDE'],
  administrator: ['LEARNING_MAP_MANAGE', 'PREREQUISITE_MANAGE', 'LEARNING_OUTCOME_MANAGE', 'QUIZ_QUESTION_CREATE', 'QUIZ_QUESTION_EDIT', 'QUIZ_PUBLISH', 'RESOURCE_REVIEW_QUEUE_VIEW', 'RESOURCE_REVIEW_DECIDE'],
  recruiter: [],
};

export function getBackendMapCapabilities(role) {
  // These two routes require authentication only in the supplied map branch.
  return Object.hasOwn(roleCapabilities, role) ? ['QUIZ_SUBMIT', 'PROGRESS_TRACK_OWN', ...roleCapabilities[role]] : [];
}

export function supportsMapCapability(feature, session) {
  if (session?.source !== 'backend') return true;
  const flags = { recommendations: import.meta.env.VITE_MAP_RECOMMENDATIONS_ENABLED, management: import.meta.env.VITE_MAP_MANAGEMENT_ENABLED, reviewQueue: import.meta.env.VITE_MAP_REVIEW_QUEUE_ENABLED };
  return flags[feature] === 'true';
}
