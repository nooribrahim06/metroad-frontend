import { delay, http, HttpResponse } from 'msw';

const SIGNATURE_PATH = '*/api/v1/uploads/cv/signature';
const EXTRACTIONS_PATH = '*/api/v1/cv-extractions';
const CURRENT_EXTRACTION_PATH = '*/api/v1/cv-extractions/current';
const APPLY_PATH = '*/api/v1/cv-extractions/:extractionId/apply';
const CLOUDINARY_UPLOAD_URL = 'https://api.cloudinary.com/v1_1/devatlas-mock/raw/upload';
const CV_STATE_KEY = 'devatlas:mock-cv-state';
const PROFILE_STORAGE_KEY = 'devatlas:mock-profile';

export const CV_MOCK_STATE_KEY = CV_STATE_KEY;
export const CV_MOCK_CLOUDINARY_URL = CLOUDINARY_UPLOAD_URL;

const FILE_EXTENSIONS = ['pdf', 'doc', 'docx'];
const COUNTRIES = [{ value: 'EGY', label: 'Egypt' }, { value: 'USA', label: 'United States' }, { value: 'GBR', label: 'United Kingdom' }, { value: 'CAN', label: 'Canada' }];
const CAREER_ROLES = [{ value: 1, label: 'Backend Developer' }, { value: 2, label: 'Frontend Developer' }, { value: 3, label: 'Full-stack Developer' }, { value: 4, label: 'Data Analyst' }, { value: 5, label: 'DevOps Engineer' }];
const TECHNOLOGIES = [
  { value: 1, label: 'JavaScript' }, { value: 2, label: 'TypeScript' }, { value: 3, label: 'React' },
  { value: 4, label: 'Node.js' }, { value: 5, label: 'Python' }, { value: 6, label: 'Java' },
  { value: 7, label: 'SQL' }, { value: 8, label: 'PostgreSQL' }, { value: 9, label: 'Docker' },
  { value: 10, label: 'Kubernetes' }, { value: 11, label: 'Git' }, { value: 12, label: 'AWS' },
];
const APPLY_FIELDS = [
  'fullName', 'countryCode', 'major', 'headline', 'bio', 'yearsOfExperience',
  'githubUrl', 'linkedinUrl', 'portfolioUrl', 'technologyIds', 'careerRoleIds',
];
const NULLABLE_TEXT_FIELDS = ['countryCode', 'major', 'headline', 'bio', 'githubUrl', 'linkedinUrl', 'portfolioUrl'];
const SAMPLE_SUGGESTION = {
  fullName: 'Nour Ibrahim', countryCode: 'EGY', major: 'Biomedical Engineering', headline: 'Backend Developer',
  bio: null, yearsOfExperience: 1, githubUrl: 'https://github.com/example', linkedinUrl: null, portfolioUrl: null,
  careerRoleIds: [1], technologyIds: [1, 4], unmatchedSkills: ['Example Skill'], unmatchedRoleTerms: [],
};

let fallbackState = { extraction: null, proof: null, lastUpload: null, pendingUpload: null, lastVersion: 0 };
let fallbackProfile = null;

function readState() {
  try {
    const serialized = globalThis.localStorage?.getItem(CV_STATE_KEY);
    if (serialized) return { extraction: null, proof: null, lastUpload: null, pendingUpload: null, lastVersion: 0, ...JSON.parse(serialized) };
    return { extraction: null, proof: null, lastUpload: null, pendingUpload: null, lastVersion: 0 };
  } catch {
    return { ...fallbackState };
  }
}

function saveState(state) {
  try {
    if (globalThis.localStorage) {
      globalThis.localStorage.setItem(CV_STATE_KEY, JSON.stringify(state));
      return;
    }
  } catch { /* Fall back to in-memory state when storage is unavailable. */ }
  fallbackState = { ...state };
}

function readProfile() {
  try {
    const serialized = globalThis.localStorage?.getItem(PROFILE_STORAGE_KEY);
    if (serialized !== null && serialized !== undefined) return JSON.parse(serialized);
    return fallbackProfile;
  } catch {
    return fallbackProfile;
  }
}

function saveProfile(profile) {
  try {
    if (globalThis.localStorage) {
      if (profile === null) globalThis.localStorage.removeItem(PROFILE_STORAGE_KEY);
      else globalThis.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      return;
    }
  } catch { /* Fall back to in-memory state when storage is unavailable. */ }
  fallbackProfile = profile;
}

function responseNoStore(data, status = 200) {
  return HttpResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

function errorResponse(status, code, message, details) {
  return HttpResponse.json({
    error: { code, message, ...(details !== undefined ? { details } : {}) },
  }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function validationError(details) {
  return errorResponse(400, 'VALIDATION_ERROR', 'Invalid request body.', details);
}

function publicExtraction(extraction) {
  if (!extraction) return null;
  const { readyAt: _readyAt, ...rest } = extraction;
  return rest;
}

function refreshExtractionState(state, sampleSuggestion = SAMPLE_SUGGESTION) {
  const extraction = state.extraction;
  if (!extraction) return false;
  const now = Date.now();
  let changed = false;
  if (extraction.status === 'processing' && extraction.readyAt && now >= extraction.readyAt) {
    extraction.status = 'ready';
    extraction.processingStatus = 'completed';
    extraction.suggestionStatus = 'pending';
    extraction.suggestedProfile = structuredClone(sampleSuggestion);
    extraction.expiresAt = new Date(now + 24 * 60 * 60 * 1000).toISOString();
    extraction.updatedAt = new Date(now).toISOString();
    changed = true;
  }
  if (extraction.status === 'ready' && extraction.expiresAt && now >= Date.parse(extraction.expiresAt)) {
    extraction.status = 'expired';
    extraction.suggestionStatus = 'expired';
    extraction.suggestedProfile = null;
    extraction.updatedAt = new Date(now).toISOString();
    changed = true;
  }
  return changed;
}

function isOpenExtraction(extraction) {
  return extraction?.status === 'processing' || extraction?.status === 'ready';
}

function experienceLevel(years) {
  if (years === 0) return 'beginner';
  if (years <= 2) return 'junior';
  if (years <= 5) return 'mid_level';
  if (years <= 9) return 'senior';
  return 'experienced';
}

function validateApplyBody(body, profile, catalog = { countries: COUNTRIES, careerRoles: CAREER_ROLES, technologies: TECHNOLOGIES }) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { details: [{ path: 'body', message: 'Request body must be an object.' }], selectionError: false };
  }
  const keys = Object.keys(body);
  const details = [];
  for (const key of keys) {
    if (!APPLY_FIELDS.includes(key)) details.push({ path: `body.${key}`, message: 'Unsupported field.' });
  }
  if (keys.filter((key) => APPLY_FIELDS.includes(key)).length === 0) {
    details.push({ path: 'body', message: 'At least one profile field is required.' });
  }
  const creating = !profile;
  if (creating && (typeof body.fullName !== 'string' || !body.fullName.trim())) {
    details.push({ path: 'body.fullName', message: 'Full name is required.' });
  }
  if (Object.hasOwn(body, 'fullName')) {
    if (typeof body.fullName !== 'string' || body.fullName.trim().length < 2 || body.fullName.trim().length > 100) {
      details.push({ path: 'body.fullName', message: 'Full name must be between 2 and 100 characters.' });
    }
  }
  for (const field of NULLABLE_TEXT_FIELDS) {
    if (!Object.hasOwn(body, field) || body[field] === null) continue;
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      details.push({ path: `body.${field}`, message: 'Use null to clear this field.' });
      continue;
    }
    const value = body[field].trim();
    if (field === 'major' && value.length > 150) details.push({ path: 'body.major', message: 'Major must be 150 characters or fewer.' });
    if (field === 'headline' && value.length > 160) details.push({ path: 'body.headline', message: 'Headline must be 160 characters or fewer.' });
    if (field === 'bio' && value.length > 500) details.push({ path: 'body.bio', message: 'About you must be 500 characters or fewer.' });
    if (field === 'countryCode' && value.length !== 3) details.push({ path: 'body.countryCode', message: 'Country code must be exactly 3 characters.' });
    if (field.endsWith('Url')) {
      if (value.length > 2048) details.push({ path: `body.${field}`, message: 'URL must be 2048 characters or fewer.' });
      else {
        try {
          const url = new URL(value);
          const host = url.hostname.toLowerCase();
          const hostAllowed = field === 'githubUrl'
            ? host === 'github.com' || host === 'www.github.com'
            : field === 'linkedinUrl' ? host === 'linkedin.com' || host.endsWith('.linkedin.com') : Boolean(host);
          if (url.protocol !== 'https:' || !hostAllowed) throw new Error('Invalid URL');
        } catch {
          details.push({ path: `body.${field}`, message: 'Enter a valid HTTPS URL.' });
        }
      }
    }
  }
  if (Object.hasOwn(body, 'yearsOfExperience')) {
    const value = body.yearsOfExperience;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 70) {
      details.push({ path: 'body.yearsOfExperience', message: 'Enter a whole number from 0 to 70.' });
    }
  }
  for (const field of ['technologyIds', 'careerRoleIds']) {
    if (!Object.hasOwn(body, field)) continue;
    const value = body[field];
    if (!Array.isArray(value) || value.some((id) => typeof id !== 'number' || !Number.isInteger(id) || id <= 0)
      || new Set(value).size !== value.length) {
      details.push({ path: `body.${field}`, message: 'Choose unique valid catalog IDs.' });
    } else if (field === 'careerRoleIds' && value.length > 10) {
      details.push({ path: 'body.careerRoleIds', message: 'Choose up to 10 career roles.' });
    }
  }
  if (details.length) return { details, selectionError: false };

  const countries = catalog.countries ?? COUNTRIES;
  const careerRoles = catalog.careerRoles ?? CAREER_ROLES;
  const technologies = catalog.technologies ?? TECHNOLOGIES;
  const selectionErrors = [];
  if (typeof body.countryCode === 'string' && body.countryCode.trim()) {
    const code = body.countryCode.trim().toUpperCase();
    if (!countries.some((country) => country.value === code)) {
      selectionErrors.push({ path: 'body.countryCode', message: 'Choose a valid country.' });
    }
  }
  if (Array.isArray(body.careerRoleIds) && body.careerRoleIds.some((id) => !careerRoles.some((role) => role.value === id))) {
    selectionErrors.push({ path: 'body.careerRoleIds', message: 'Choose valid career roles.' });
  }
  if (Array.isArray(body.technologyIds) && body.technologyIds.some((id) => !technologies.some((technology) => technology.value === id))) {
    selectionErrors.push({ path: 'body.technologyIds', message: 'Choose valid technologies.' });
  }
  return { details: selectionErrors, selectionError: selectionErrors.length > 0 };
}

export function createCvExtractionHandlers({
  readProfile: readProfileImpl = readProfile,
  saveProfile: saveProfileImpl = saveProfile,
  catalog = { countries: COUNTRIES, careerRoles: CAREER_ROLES, technologies: TECHNOLOGIES },
  sampleSuggestion = SAMPLE_SUGGESTION,
} = {}) {
  return [
  http.post(SIGNATURE_PATH, async ({ request }) => {
    await delay(40);
    let body;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, 'INVALID_JSON', 'Request body must be valid JSON.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return validationError([{ path: 'body', message: 'Request body must be an object.' }]);
    }
    const errors = [];
    for (const key of Object.keys(body)) {
      if (key !== 'fileExtension') errors.push({ path: `body.${key}`, message: 'Unsupported field.' });
    }
    if (typeof body.fileExtension !== 'string' || !FILE_EXTENSIONS.includes(body.fileExtension)) {
      errors.push({ path: 'body.fileExtension', message: 'Choose pdf, doc, or docx.' });
    }
    if (errors.length) return validationError(errors);

    const state = readState();
    if (refreshExtractionState(state, sampleSuggestion)) saveState(state);
    if (isOpenExtraction(state.extraction)) {
      return errorResponse(409, 'CV_EXTRACTION_IN_PROGRESS', 'A CV extraction is already in progress.');
    }

    const unique = globalThis.crypto?.randomUUID?.() ?? `mock-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const publicId = `devatlas/users/mock/cv/${unique}.${body.fileExtension}`;
    const timestamp = Math.floor(Date.now() / 1000);
    state.pendingUpload = { publicId };
    saveState(state);
    return responseNoStore({
      uploadUrl: CLOUDINARY_UPLOAD_URL,
      cloudName: 'devatlas-mock',
      apiKey: 'mock-public-key',
      resourceType: 'raw',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      parameters: {
        allowed_formats: [body.fileExtension],
        overwrite: false,
        public_id: publicId,
        timestamp,
        type: 'authenticated',
        signature: 'd'.repeat(64),
      },
    });
  }),

  http.post(CLOUDINARY_UPLOAD_URL, async ({ request }) => {
    const state = readState();
    let parsedPublicId = null;
    try {
      const formData = await request.formData();
      const formPublicId = formData.get('public_id');
      parsedPublicId = formData.get('file') && typeof formPublicId === 'string' ? formPublicId : null;
    } catch {
      // Some test runtimes do not expose a compatible multipart parser; the
      // signed public ID saved by CV01 is sufficient for this local mock.
    }
    const publicId = parsedPublicId || state.pendingUpload?.publicId;
    if (typeof publicId !== 'string' || !publicId) {
      return HttpResponse.json({ error: { message: 'Missing file or upload parameters.' } }, { status: 400 });
    }
    const version = Math.max(Math.floor(Date.now() / 1000), (state.lastVersion ?? 0) + 1);
    const signature = 'c'.repeat(64);
    const uploaded = {
      public_id: publicId,
      version,
      signature,
      secure_url: `https://res.cloudinary.com/devatlas-mock/raw/authenticated/${encodeURIComponent(publicId)}`,
    };
    state.lastVersion = version;
    state.lastUpload = { publicId, version, signature };
    saveState(state);
    return HttpResponse.json(uploaded);
  }),

  http.post(EXTRACTIONS_PATH, async ({ request }) => {
    await delay(50);
    let body;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, 'INVALID_JSON', 'Request body must be valid JSON.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return validationError([{ path: 'body', message: 'Request body must be an object.' }]);
    }
    const errors = [];
    for (const key of Object.keys(body)) {
      if (!['publicId', 'version', 'signature'].includes(key)) errors.push({ path: `body.${key}`, message: 'Unsupported field.' });
    }
    if (typeof body.publicId !== 'string' || !body.publicId.trim() || body.publicId.trim().length > 500) {
      errors.push({ path: 'body.publicId', message: 'A valid public ID is required.' });
    }
    if (typeof body.version !== 'number' || !Number.isInteger(body.version) || body.version <= 0) {
      errors.push({ path: 'body.version', message: 'Version must be a positive integer.' });
    }
    if (typeof body.signature !== 'string' || !/^[0-9a-f]{40}$|^[0-9a-f]{64}$/i.test(body.signature)) {
      errors.push({ path: 'body.signature', message: 'Signature must be 40 or 64 hexadecimal characters.' });
    }
    if (errors.length) return validationError(errors);

    const state = readState();
    if (refreshExtractionState(state, sampleSuggestion)) saveState(state);
    const lastUpload = state.lastUpload;
    if (!lastUpload || body.publicId.trim() !== lastUpload.publicId
      || body.version !== lastUpload.version || body.signature !== lastUpload.signature) {
      return errorResponse(400, 'INVALID_CV_UPLOAD', 'The CV upload proof is invalid.');
    }

    const proof = { publicId: body.publicId.trim(), version: body.version, signature: body.signature };
    if (state.extraction && state.proof && state.proof.publicId === proof.publicId
      && state.proof.version === proof.version && state.proof.signature === proof.signature) {
      return responseNoStore({ extractionId: state.extraction.extractionId, accepted: true, queued: false }, 202);
    }
    if (isOpenExtraction(state.extraction)) {
      return errorResponse(409, 'CV_EXTRACTION_IN_PROGRESS', 'Another CV extraction is already in progress.');
    }

    const now = Date.now();
    const extractionId = globalThis.crypto?.randomUUID?.() ?? `cv-${now}`;
    state.extraction = {
      extractionId,
      status: 'processing',
      processingStatus: 'queued',
      suggestionStatus: null,
      suggestedProfile: null,
      error: null,
      expiresAt: null,
      appliedAt: null,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
      readyAt: now + 1400,
    };
    state.proof = proof;
    saveState(state);
    return responseNoStore({ extractionId, accepted: true, queued: true }, 202);
  }),

  http.get(CURRENT_EXTRACTION_PATH, async () => {
    await delay(30);
    const state = readState();
    if (refreshExtractionState(state, sampleSuggestion)) saveState(state);
    return responseNoStore({ extraction: publicExtraction(state.extraction) });
  }),

  http.post(APPLY_PATH, async ({ request, params }) => {
    await delay(60);
    const state = readState();
    if (refreshExtractionState(state, sampleSuggestion)) saveState(state);
    const extraction = state.extraction;
    const extractionId = typeof params.extractionId === 'string' ? decodeURIComponent(params.extractionId) : '';
    if (!extraction || extraction.extractionId !== extractionId) {
      return errorResponse(404, 'CV_EXTRACTION_NOT_FOUND', 'CV extraction not found.');
    }
    if (extraction.status === 'confirmed') {
      return errorResponse(409, 'CV_EXTRACTION_ALREADY_APPLIED', 'This CV extraction has already been applied.');
    }
    if (extraction.status === 'rejected') {
      return errorResponse(409, 'CV_EXTRACTION_REJECTED', 'This CV extraction was rejected.');
    }
    if (extraction.status === 'expired') {
      return errorResponse(409, 'CV_EXTRACTION_EXPIRED', 'This CV extraction has expired.');
    }
    if (extraction.status !== 'ready' || !extraction.suggestedProfile) {
      return errorResponse(409, 'CV_EXTRACTION_NOT_READY', 'This CV extraction is not ready to apply.');
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, 'INVALID_JSON', 'Request body must be valid JSON.');
    }
    const profile = readProfileImpl();
    const validation = validateApplyBody(body, profile, catalog);
    if (validation.details.length) {
      return validation.selectionError
        ? errorResponse(400, 'INVALID_PROFILE_SELECTION', 'A selected profile option is invalid.', validation.details)
        : validationError(validation.details);
    }

    const creating = !profile;
    const now = new Date().toISOString();
    const nextProfile = creating ? {
      profileId: globalThis.crypto?.randomUUID?.() ?? `profile-${Date.now()}`,
      fullName: body.fullName.trim(),
      countryCode: null,
      careerRoleIds: [],
      technologyIds: [],
      major: null,
      headline: null,
      bio: null,
      avatarUrl: null,
      experienceLevel: 'beginner',
      yearsOfExperience: 0,
      githubUrl: null,
      linkedinUrl: null,
      portfolioUrl: null,
      updatedAt: now,
    } : { ...profile, updatedAt: now };

    if (Object.hasOwn(body, 'fullName')) nextProfile.fullName = body.fullName.trim();
    for (const field of NULLABLE_TEXT_FIELDS) {
      if (!Object.hasOwn(body, field)) continue;
      if (body[field] === null) nextProfile[field] = null;
      else {
        const value = body[field].trim();
        nextProfile[field] = field === 'countryCode' ? value.toUpperCase() : value;
      }
    }
    if (Object.hasOwn(body, 'yearsOfExperience')) {
      nextProfile.yearsOfExperience = body.yearsOfExperience;
      nextProfile.experienceLevel = experienceLevel(body.yearsOfExperience);
    }
    if (Object.hasOwn(body, 'careerRoleIds')) nextProfile.careerRoleIds = [...body.careerRoleIds];
    if (Object.hasOwn(body, 'technologyIds')) nextProfile.technologyIds = [...body.technologyIds];
    saveProfileImpl(nextProfile);

    extraction.status = 'confirmed';
    extraction.processingStatus = 'completed';
    extraction.suggestionStatus = 'confirmed';
    extraction.suggestedProfile = null;
    extraction.error = null;
    extraction.appliedAt = now;
    extraction.updatedAt = now;
    saveState(state);

    return responseNoStore({ extractionId, status: 'confirmed', appliedAt: now, profile: nextProfile });
  }),
  ];
}

export const cvExtractionHandlers = createCvExtractionHandlers();
