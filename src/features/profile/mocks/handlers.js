import { delay, http, HttpResponse } from 'msw';

const PROFILE_PATH = '*/api/v1/users/me/profile';
const STORAGE_KEY = 'devatlas:mock-profile';
const EDITABLE_FIELDS = [
  'fullName', 'major', 'headline', 'bio', 'avatarUrl', 'experienceLevel',
  'yearsOfExperience', 'githubUrl', 'linkedinUrl', 'portfolioUrl',
];

function readProfile() {
  try {
    const serialized = globalThis.localStorage?.getItem(STORAGE_KEY);
    return serialized ? JSON.parse(serialized) : null;
  } catch {
    return null;
  }
}

function saveProfile(profile) {
  try {
    if (profile === null) globalThis.localStorage?.removeItem(STORAGE_KEY);
    else globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // The mock remains usable for this page session when storage is unavailable.
  }
}

function validationError(details) {
  return HttpResponse.json({
    error: { code: 'VALIDATION_ERROR', message: 'Invalid request body.', details },
  }, { status: 400 });
}

function validatePayload(body, { create = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return [{ path: 'body', message: 'Request body must be an object.' }];
  }
  const keys = Object.keys(body);
  const errors = [];
  const unsupported = keys.filter((key) => !EDITABLE_FIELDS.includes(key));
  unsupported.forEach((key) => errors.push({ path: `body.${key}`, message: 'Unsupported field.' }));
  if (create && (typeof body.fullName !== 'string' || !body.fullName.trim())) {
    errors.push({ path: 'body.fullName', message: 'Full name is required.' });
  }
  if (!create && keys.length === 0) {
    errors.push({ path: 'body', message: 'At least one editable field is required.' });
  }

  keys.filter((key) => EDITABLE_FIELDS.includes(key)).forEach((key) => {
    const value = body[key];
    if (value === null) {
      if (key === 'fullName') errors.push({ path: 'body.fullName', message: 'Full name cannot be blank.' });
      return;
    }
    if (key === 'yearsOfExperience') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 9999.9
        || Math.round(value * 10) !== value * 10) {
        errors.push({ path: `body.${key}`, message: 'Enter a number from 0 to 9999.9 with at most one decimal place.' });
      }
      return;
    }
    if (typeof value !== 'string' || !value.trim()) {
      errors.push({ path: `body.${key}`, message: key === 'fullName' ? 'Full name cannot be blank.' : 'Use null to clear this field.' });
      return;
    }
    if (key.endsWith('Url')) {
      try {
        const url = new URL(value.trim());
        if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) throw new Error('Invalid URL');
      } catch {
        errors.push({ path: `body.${key}`, message: 'Enter an absolute HTTP or HTTPS URL.' });
      }
    }
  });
  return errors;
}

function serverError(code, message, status) {
  return HttpResponse.json({ error: { code, message } }, { status });
}

export const profileHandlers = [
  http.get(PROFILE_PATH, async () => {
    await delay(180);
    return HttpResponse.json({ profile: readProfile() });
  }),
  http.post(PROFILE_PATH, async ({ request }) => {
    await delay(220);
    const body = await request.json();
    const errors = validatePayload(body, { create: true });
    if (errors.length) return validationError(errors);
    if (readProfile()) return serverError('PROFILE_ALREADY_EXISTS', 'A profile already exists.', 409);

    const profile = Object.fromEntries(EDITABLE_FIELDS.map((field) => [
      field,
      field === 'fullName' ? body.fullName.trim()
        : field === 'yearsOfExperience' ? (body[field] ?? null)
          : (body[field]?.trim() || null),
    ]));
    profile.profileId = globalThis.crypto?.randomUUID?.() ?? '8dd41096-51ad-4db4-9cf8-00ca1a08c3f9';
    profile.updatedAt = new Date().toISOString();
    saveProfile(profile);
    return HttpResponse.json({ profile }, { status: 201 });
  }),
  http.patch(PROFILE_PATH, async ({ request }) => {
    await delay(220);
    const body = await request.json();
    const errors = validatePayload(body);
    if (errors.length) return validationError(errors);
    const current = readProfile();
    if (!current) return serverError('PROFILE_NOT_FOUND', 'Profile not found.', 404);

    const profile = { ...current };
    Object.entries(body).forEach(([field, value]) => {
      profile[field] = value === null ? null
        : field === 'yearsOfExperience' ? value
          : value.trim();
    });
    profile.updatedAt = new Date().toISOString();
    saveProfile(profile);
    return HttpResponse.json({ profile });
  }),
  http.delete(PROFILE_PATH, async () => {
    await delay(180);
    saveProfile(null);
    return new HttpResponse(null, { status: 204 });
  }),
];

