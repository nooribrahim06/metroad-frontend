import { delay, http, HttpResponse } from 'msw';

const PROFILE_PATH = '*/api/v1/users/me/profile';
const OPTIONS_PATH = '*/api/v1/profile/options';
const SIGNATURE_PATH = '*/api/v1/uploads/avatar/signature';
const CLOUDINARY_UPLOAD_URL = 'https://api.cloudinary.com/v1_1/devatlas-mock/image/upload';
const STORAGE_KEY = 'devatlas:mock-profile';
const AVATAR_STORAGE_PREFIX = 'devatlas:mock-avatar:';
let lastMockAvatarVersion = 0;
const EDITABLE_FIELDS = [
  'fullName', 'countryCode', 'careerRoleIds', 'technologyIds', 'major', 'headline', 'bio', 'yearsOfExperience',
  'githubUrl', 'linkedinUrl', 'portfolioUrl', 'avatarUpload',
];
const COUNTRIES = [{ value: 'EGY', label: 'Egypt' }, { value: 'USA', label: 'United States' }, { value: 'GBR', label: 'United Kingdom' }, { value: 'CAN', label: 'Canada' }];
const CAREER_ROLES = [{ value: 1, label: 'Backend Developer' }, { value: 2, label: 'Frontend Developer' }, { value: 3, label: 'Full-stack Developer' }, { value: 4, label: 'Data Analyst' }, { value: 5, label: 'DevOps Engineer' }];
const TECHNOLOGIES = [
  { value: 1, label: 'JavaScript' }, { value: 2, label: 'TypeScript' }, { value: 3, label: 'React' },
  { value: 4, label: 'Node.js' }, { value: 5, label: 'Python' }, { value: 6, label: 'Java' },
  { value: 7, label: 'SQL' }, { value: 8, label: 'PostgreSQL' }, { value: 9, label: 'Docker' },
  { value: 10, label: 'Kubernetes' }, { value: 11, label: 'Git' }, { value: 12, label: 'AWS' },
];

function readProfile() {
  try {
    const serialized = globalThis.localStorage?.getItem(STORAGE_KEY);
    const profile = serialized ? JSON.parse(serialized) : null;
    if (profile?.avatarUrl?.includes('res.cloudinary.com/devatlas-mock/')) {
      profile.avatarUrl = '/mock-avatar.svg';
      saveProfile(profile);
    }
    return profile;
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

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '/mock-avatar.svg');
    reader.onerror = () => resolve('/mock-avatar.svg');
    reader.readAsDataURL(blob);
  });
}

async function createMockAvatarUrl(file) {
  if (!file) return '/mock-avatar.svg';
  if (typeof document === 'undefined' || typeof globalThis.createImageBitmap !== 'function') return blobToDataUrl(file);
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext('2d');
    const cropSize = Math.min(bitmap.width, bitmap.height);
    const cropX = (bitmap.width - cropSize) / 2;
    const cropY = (bitmap.height - cropSize) / 2;
    context.drawImage(bitmap, cropX, cropY, cropSize, cropSize, 0, 0, 512, 512);
    const compressed = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
    return await blobToDataUrl(compressed || file);
  } catch {
    return blobToDataUrl(file);
  } finally {
    bitmap?.close();
  }
}

function readMockAvatar(version) {
  try {
    const key = `${AVATAR_STORAGE_PREFIX}${version}`;
    const image = globalThis.localStorage?.getItem(key);
    globalThis.localStorage?.removeItem(key);
    return image?.startsWith('data:image/') ? image : '/mock-avatar.svg';
  } catch {
    return '/mock-avatar.svg';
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
  if (typeof body.fullName === 'string' && (body.fullName.trim().length < 2 || body.fullName.trim().length > 100)) errors.push({ path: 'body.fullName', message: 'Full name must be between 2 and 100 characters.' });
  if (!create && keys.length === 0) {
    errors.push({ path: 'body', message: 'At least one editable field is required.' });
  }

  keys.filter((key) => EDITABLE_FIELDS.includes(key)).forEach((key) => {
    const value = body[key];
    if (value === null) {
      if (key === 'fullName') errors.push({ path: 'body.fullName', message: 'Full name cannot be blank.' });
      return;
    }
    if (key === 'avatarUpload') {
      if (typeof value !== 'object' || !value.publicId || !value.version || !value.signature) errors.push({ path: 'body.avatarUpload', message: 'Provide a valid uploaded avatar confirmation.' });
      return;
    }
    if (key === 'careerRoleIds') {
      if (!Array.isArray(value) || value.length > 10 || new Set(value).size !== value.length || value.some((id) => !CAREER_ROLES.some((role) => role.value === id))) errors.push({ path: 'body.careerRoleIds', message: 'Choose up to 10 valid career roles.' });
      return;
    }
    if (key === 'technologyIds') {
      if (!Array.isArray(value) || new Set(value).size !== value.length || value.some((id) => !TECHNOLOGIES.some((technology) => technology.value === id))) errors.push({ path: 'body.technologyIds', message: 'Choose valid technologies.' });
      return;
    }
    if (key === 'yearsOfExperience') {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 70) {
        errors.push({ path: `body.${key}`, message: 'Enter a whole number from 0 to 70.' });
      }
      return;
    }
    if (typeof value !== 'string' || !value.trim()) {
      errors.push({ path: `body.${key}`, message: key === 'fullName' ? 'Full name cannot be blank.' : 'Use null to clear this field.' });
      return;
    }
    if (key === 'countryCode' && !COUNTRIES.some((country) => country.value === value.trim())) errors.push({ path: `body.${key}`, message: 'Choose a valid country.' });
    if (key.endsWith('Url')) {
      try {
        const url = new URL(value.trim());
        const validHost = key === 'githubUrl' ? url.hostname === 'github.com'
          : key === 'linkedinUrl' ? url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com') : Boolean(url.hostname);
        if (url.protocol !== 'https:' || !validHost) throw new Error('Invalid URL');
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
  http.get(OPTIONS_PATH, async () => HttpResponse.json({ countries: COUNTRIES, careerRoles: CAREER_ROLES, technologies: TECHNOLOGIES })),
  http.post(SIGNATURE_PATH, async ({ request }) => {
    const body = await request.clone().json().catch(() => null);
    if (body?.parametersToSign) return HttpResponse.json({ signature: 'mock-widget-upload-signature' });
    return HttpResponse.json({
      uploadUrl: CLOUDINARY_UPLOAD_URL, cloudName: 'devatlas-mock', apiKey: 'mock-public-key', resourceType: 'image',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      parameters: { format: 'webp', invalidate: true, overwrite: true, public_id: 'devatlas/users/mock/avatar', timestamp: Math.floor(Date.now() / 1000), transformation: 'c_fill,g_auto,h_512,w_512', signature: 'mock-upload-signature' },
    });
  }),
  http.post(CLOUDINARY_UPLOAD_URL, async ({ request }) => {
    const version = Math.max(Math.floor(Date.now() / 1000), lastMockAvatarVersion + 1);
    lastMockAvatarVersion = version;
    const formData = await request.formData();
    const file = formData.get('file');
    const secureUrl = await createMockAvatarUrl(file instanceof Blob ? file : null);
    try { globalThis.localStorage?.setItem(`${AVATAR_STORAGE_PREFIX}${version}`, secureUrl); } catch { /* Use the default avatar if browser storage is unavailable. */ }
    return HttpResponse.json({ public_id: 'devatlas/users/mock/avatar', version, signature: 'mock-result-signature', secure_url: secureUrl });
  }),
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

    const profile = {
      fullName: body.fullName.trim(), countryCode: body.countryCode ?? null, careerRoleIds: body.careerRoleIds ?? [],
      technologyIds: body.technologyIds ?? [], major: body.major ?? null, headline: body.headline ?? null, bio: body.bio ?? null,
      yearsOfExperience: body.yearsOfExperience ?? 0,
      experienceLevel: experienceLevel(body.yearsOfExperience ?? 0),
      githubUrl: body.githubUrl ?? null, linkedinUrl: body.linkedinUrl ?? null, portfolioUrl: body.portfolioUrl ?? null,
      avatarUrl: body.avatarUpload ? readMockAvatar(body.avatarUpload.version) : null,
    };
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
      if (field === 'avatarUpload') profile.avatarUrl = value === null ? null : readMockAvatar(value.version);
      else if (field === 'yearsOfExperience') { profile.yearsOfExperience = value; profile.experienceLevel = experienceLevel(value); }
      else profile[field] = value === null ? null : Array.isArray(value) ? value : value.trim();
    });
    profile.updatedAt = new Date().toISOString();
    saveProfile(profile);
    return HttpResponse.json({ profile });
  }),
  http.delete(PROFILE_PATH, async ({ request }) => {
    await delay(180);
    const body = await request.json().catch(() => null);
    if (typeof body?.password !== 'string' || !body.password.trim()) {
      return validationError([{ path: 'body.password', message: 'Enter your password to confirm profile deletion.' }]);
    }
    saveProfile(null);
    return new HttpResponse(null, { status: 204 });
  }),
];

function experienceLevel(years) {
  if (years === 0) return 'beginner';
  if (years <= 2) return 'junior';
  if (years <= 5) return 'mid_level';
  if (years <= 9) return 'senior';
  return 'experienced';
}

