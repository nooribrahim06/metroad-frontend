// UI capabilities aligned with DevAtlas-api main (4b34ccd).
// The backend still enforces the current database role on every protected action.
const roleCapabilities = {
  learner: ['RESOURCE_SUBMIT', 'RESOURCE_SUBMISSION_VIEW_OWN'],
  advisor: ['LEARNING_OUTCOME_MANAGE', 'QUIZ_QUESTION_EDIT', 'RESOURCE_REVIEW_QUEUE_VIEW', 'RESOURCE_REVIEW_DECIDE'],
  administrator: ['LEARNING_MAP_MANAGE', 'PREREQUISITE_MANAGE', 'LEARNING_OUTCOME_MANAGE', 'QUIZ_QUESTION_CREATE', 'QUIZ_QUESTION_EDIT', 'QUIZ_PUBLISH', 'RESOURCE_REVIEW_QUEUE_VIEW', 'RESOURCE_REVIEW_DECIDE'],
  recruiter: [],
};

export function getBackendMapCapabilities(role) {
  // Quiz submission, progress, and station recommendations accept every signed-in role.
  return Object.hasOwn(roleCapabilities, role) ? ['QUIZ_SUBMIT', 'PROGRESS_TRACK_OWN', 'RECOMMENDATION_VIEW_OWN', ...roleCapabilities[role]] : [];
}

export function supportsMapCapability(feature, session) {
  if (session?.source !== 'backend') return true;
  const flags = { recommendations: import.meta.env.VITE_MAP_RECOMMENDATIONS_ENABLED, management: import.meta.env.VITE_MAP_MANAGEMENT_ENABLED, reviewQueue: import.meta.env.VITE_MAP_REVIEW_QUEUE_ENABLED };
  if (!Object.hasOwn(flags, feature)) return false;
  return feature === 'management' ? flags[feature] === 'true' : flags[feature] !== 'false';
}
