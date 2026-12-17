export const REVIEW_FIELDS = Object.freeze([
  'fullName', 'countryCode', 'major', 'headline', 'bio', 'yearsOfExperience',
  'githubUrl', 'linkedinUrl', 'portfolioUrl', 'technologyIds', 'careerRoleIds',
]);

const NULLABLE_TEXT_FIELDS = ['countryCode', 'major', 'headline', 'bio', 'githubUrl', 'linkedinUrl', 'portfolioUrl'];

function optionValueSet(options, key) {
  return new Set((options?.[key] ?? []).map((option) => option?.value));
}

function hasSuggestionValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

function arrayFrom(value) {
  return Array.isArray(value) ? value : [];
}

function validSelectedIds(existingIds, suggestedIds, validValues) {
  const selected = [];
  const seen = new Set();
  for (const id of [...arrayFrom(existingIds), ...arrayFrom(suggestedIds)]) {
    if (validValues.has(id) && !seen.has(id)) {
      seen.add(id);
      selected.push(id);
    }
  }
  return selected;
}

export function createReviewState(suggestedProfile, profile, options) {
  const suggested = suggestedProfile ?? {};
  const countryValues = optionValueSet(options, 'countries');
  const careerRoleValues = optionValueSet(options, 'careerRoles');
  const technologyValues = optionValueSet(options, 'technologies');
  const invalidSuggested = { countryCodes: [], careerRoleIds: [], technologyIds: [] };

  let countryCode = '';
  if (hasSuggestionValue(suggested.countryCode)) {
    const normalized = String(suggested.countryCode).trim().toUpperCase();
    if (countryValues.has(normalized)) countryCode = normalized;
    else invalidSuggested.countryCodes.push(normalized);
  }
  if (!countryCode && profile?.countryCode) {
    countryCode = String(profile.countryCode).trim().toUpperCase();
  }

  const values = {
    fullName: hasSuggestionValue(suggested.fullName)
      ? String(suggested.fullName)
      : profile?.fullName != null ? String(profile.fullName) : '',
    countryCode,
    major: hasSuggestionValue(suggested.major)
      ? String(suggested.major)
      : profile?.major != null ? String(profile.major) : '',
    headline: hasSuggestionValue(suggested.headline)
      ? String(suggested.headline)
      : profile?.headline != null ? String(profile.headline) : '',
    bio: hasSuggestionValue(suggested.bio)
      ? String(suggested.bio)
      : profile?.bio != null ? String(profile.bio) : '',
    yearsOfExperience: suggested.yearsOfExperience !== null && suggested.yearsOfExperience !== undefined
      ? String(suggested.yearsOfExperience)
      : profile?.yearsOfExperience !== null && profile?.yearsOfExperience !== undefined
        ? String(profile.yearsOfExperience)
        : '',
    githubUrl: hasSuggestionValue(suggested.githubUrl)
      ? String(suggested.githubUrl)
      : profile?.githubUrl != null ? String(profile.githubUrl) : '',
    linkedinUrl: hasSuggestionValue(suggested.linkedinUrl)
      ? String(suggested.linkedinUrl)
      : profile?.linkedinUrl != null ? String(profile.linkedinUrl) : '',
    portfolioUrl: hasSuggestionValue(suggested.portfolioUrl)
      ? String(suggested.portfolioUrl)
      : profile?.portfolioUrl != null ? String(profile.portfolioUrl) : '',
  };

  for (const id of arrayFrom(suggested.careerRoleIds)) {
    if (!careerRoleValues.has(id)) invalidSuggested.careerRoleIds.push(id);
  }
  for (const id of arrayFrom(suggested.technologyIds)) {
    if (!technologyValues.has(id)) invalidSuggested.technologyIds.push(id);
  }

  values.careerRoleIds = validSelectedIds(profile?.careerRoleIds, suggested.careerRoleIds, careerRoleValues);
  values.technologyIds = validSelectedIds(profile?.technologyIds, suggested.technologyIds, technologyValues);

  return {
    values,
    invalidSuggested,
    unmatchedSkills: arrayFrom(suggested.unmatchedSkills).filter((item) => typeof item === 'string' && item.trim()),
    unmatchedRoleTerms: arrayFrom(suggested.unmatchedRoleTerms).filter((item) => typeof item === 'string' && item.trim()),
  };
}

function validateUrl(value, field, errors) {
  const label = field === 'githubUrl' ? 'GitHub URL' : field === 'linkedinUrl' ? 'LinkedIn URL' : 'Portfolio URL';
  if (value.length > 2048) {
    errors[field] = `${label} must be 2048 characters or fewer.`;
    return;
  }
  if (!/^https:\/\//i.test(value)) {
    errors[field] = `${label} must use HTTPS.`;
    return;
  }
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    let hostAllowed = Boolean(host);
    if (field === 'githubUrl') hostAllowed = host === 'github.com' || host === 'www.github.com';
    if (field === 'linkedinUrl') hostAllowed = host === 'linkedin.com' || host.endsWith('.linkedin.com');
    if (url.protocol !== 'https:' || !hostAllowed) errors[field] = `Enter a valid ${label}.`;
  } catch {
    errors[field] = `Enter a valid ${label}.`;
  }
}

export function validateReviewForm(values, { options } = {}) {
  const errors = {};
  const fullName = String(values.fullName ?? '').trim();
  if (!fullName) errors.fullName = 'Full name is required.';
  else if (fullName.length < 2 || fullName.length > 100) errors.fullName = 'Enter your name (2–100 characters).';

  const major = String(values.major ?? '').trim();
  if (major.length > 150) errors.major = 'Major must be 150 characters or fewer.';
  const headline = String(values.headline ?? '').trim();
  if (headline.length > 160) errors.headline = 'Headline must be 160 characters or fewer.';
  const bio = String(values.bio ?? '').trim();
  if (bio.length > 500) errors.bio = 'About you must be 500 characters or fewer.';

  const years = String(values.yearsOfExperience ?? '').trim();
  if (years && (!/^\d+$/.test(years) || Number(years) > 70)) {
    errors.yearsOfExperience = 'Enter a whole number from 0 to 70.';
  }

  for (const field of ['githubUrl', 'linkedinUrl', 'portfolioUrl']) {
    const value = String(values[field] ?? '').trim();
    if (value) validateUrl(value, field, errors);
  }

  const countryCode = String(values.countryCode ?? '').trim().toUpperCase();
  if (countryCode && !optionValueSet(options, 'countries').has(countryCode)) {
    errors.countryCode = 'Choose a valid country.';
  }

  const roleIds = arrayFrom(values.careerRoleIds);
  const roleValues = optionValueSet(options, 'careerRoles');
  if (roleIds.length > 10) errors.careerRoleIds = 'Choose up to 10 career roles.';
  else if (new Set(roleIds).size !== roleIds.length
    || roleIds.some((id) => !Number.isInteger(id) || id <= 0 || !roleValues.has(id))) {
    errors.careerRoleIds = 'Choose valid career roles.';
  }

  const technologyIds = arrayFrom(values.technologyIds);
  const technologyValues = optionValueSet(options, 'technologies');
  if (new Set(technologyIds).size !== technologyIds.length
    || technologyIds.some((id) => !Number.isInteger(id) || id <= 0 || !technologyValues.has(id))) {
    errors.technologyIds = 'Choose valid technologies.';
  }
  return errors;
}

function sameIdSet(left, right) {
  const a = arrayFrom(left);
  const b = arrayFrom(right);
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

export function buildApplyPayload(values, { profile, options } = {}) {
  const payload = {};
  const creating = !profile;
  const existing = profile ?? {};

  const fullName = String(values.fullName ?? '').trim();
  if (creating || fullName !== existing.fullName) payload.fullName = fullName;

  for (const field of NULLABLE_TEXT_FIELDS) {
    const trimmed = String(values[field] ?? '').trim();
    const finalValue = field === 'countryCode' && trimmed ? trimmed.toUpperCase() : trimmed || null;
    if (creating) {
      if (finalValue !== null) payload[field] = finalValue;
    } else {
      const current = existing[field] ?? null;
      if (finalValue !== current) payload[field] = finalValue;
    }
  }

  const rawYears = String(values.yearsOfExperience ?? '').trim();
  const years = rawYears === '' ? 0 : Number(rawYears);
  if (creating) {
    if (rawYears !== '') payload.yearsOfExperience = years;
  } else if (years !== existing.yearsOfExperience) {
    payload.yearsOfExperience = years;
  }

  const roleValues = optionValueSet(options, 'careerRoles');
  const technologyValues = optionValueSet(options, 'technologies');
  const finalRoles = [...new Set(arrayFrom(values.careerRoleIds).filter((id) => roleValues.has(id)))];
  const finalTechnologies = [...new Set(arrayFrom(values.technologyIds).filter((id) => technologyValues.has(id)))];

  if (creating) {
    payload.careerRoleIds = finalRoles;
    payload.technologyIds = finalTechnologies;
  } else {
    if (!sameIdSet(finalRoles, existing.careerRoleIds)) payload.careerRoleIds = finalRoles;
    if (!sameIdSet(finalTechnologies, existing.technologyIds)) payload.technologyIds = finalTechnologies;
  }

  // CV04 requires at least one allowed field. If the user reviewed everything
  // and kept the existing profile unchanged, confirm with the existing name so
  // the extraction can still be applied without altering any values.
  if (!creating && Object.keys(payload).length === 0) {
    payload.fullName = existing.fullName;
  }
  return payload;
}

export function backendFieldErrors(error) {
  const details = error?.details;
  if (!Array.isArray(details)) return { fieldErrors: {}, generalMessage: '' };
  const fieldErrors = {};
  const general = [];
  for (const detail of details) {
    const path = String(detail?.path ?? '').replace(/^(body|params)\./, '');
    const key = path.split(/[.[]/)[0];
    const message = typeof detail?.message === 'string' ? detail.message : '';
    if (!message) continue;
    if (REVIEW_FIELDS.includes(key)) fieldErrors[key] = message;
    else general.push(message);
  }
  return { fieldErrors, generalMessage: general.join(' ') };
}
