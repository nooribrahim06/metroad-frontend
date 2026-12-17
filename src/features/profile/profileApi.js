import { ApiError, apiClient } from '../../shared/api/client';
import { getAuthSession } from '../../shared/auth/session';

const withAccount = () => ({ authenticated: getAuthSession()?.source === 'backend' });

const PROFILE_PATH = '/v1/users/me/profile';
const PROFILE_OPTIONS_PATH = '/v1/profile/options';
const AVATAR_SIGNATURE_PATH = '/v1/uploads/avatar/signature';

function readProfileResponse(data) {
  if (!data || !Object.hasOwn(data, 'profile')
    || (data.profile !== null && (typeof data.profile !== 'object' || Array.isArray(data.profile)))) {
    throw new ApiError('The profile service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  }
  return data.profile;
}

export async function getMyProfile({ signal } = {}) {
  return readProfileResponse(await apiClient(PROFILE_PATH, { ...withAccount(), signal }));
}

export async function createMyProfile(profile) {
  return readProfileResponse(await apiClient(PROFILE_PATH, { ...withAccount(), method: 'POST', body: profile }));
}

export async function updateMyProfile(changes) {
  return readProfileResponse(await apiClient(PROFILE_PATH, { ...withAccount(), method: 'PATCH', body: changes }));
}

export async function deleteMyProfile(password) {
  await apiClient(PROFILE_PATH, { ...withAccount(), method: 'DELETE', body: { password } });
}

export async function getProfileOptions({ signal } = {}) {
  const data = await apiClient(PROFILE_OPTIONS_PATH, { signal });
  if (!data || !Array.isArray(data.countries) || !Array.isArray(data.careerRoles)
    || (data.technologies !== undefined && !Array.isArray(data.technologies))) {
    throw new ApiError('The profile options service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  }
  return { ...data, technologies: data.technologies ?? [] };
}

export async function getAvatarUploadConfig() {
  const upload = await apiClient(AVATAR_SIGNATURE_PATH, { ...withAccount(), method: 'POST' });
  if (!upload?.uploadUrl || !upload?.apiKey || !upload?.parameters) {
    throw new ApiError('The avatar upload service returned incomplete authorization data.', { code: 'INVALID_RESPONSE' });
  }
  return upload;
}

export async function uploadAvatarDirect(file, upload) {
  const body = new FormData();
  body.append('file', file);
  body.append('api_key', upload.apiKey);
  Object.entries(upload.parameters).forEach(([key, value]) => body.append(key, String(value)));
  let response;
  try {
    response = await fetch(upload.uploadUrl, { method: 'POST', body });
  } catch (cause) {
    throw new ApiError('Unable to upload your photo. Check your connection and try again.', { code: 'AVATAR_UPLOAD_FAILED', cause });
  }
  if (!response.ok) throw new ApiError('Cloudinary could not upload this photo. Please try another image.', { status: response.status, code: 'AVATAR_UPLOAD_FAILED' });
  const result = await response.json();
  if (!result?.public_id || !result?.version || !result?.signature || !result?.secure_url) {
    throw new ApiError('Cloudinary returned an incomplete upload result.', { code: 'INVALID_RESPONSE' });
  }
  return {
    confirmation: { publicId: result.public_id, version: result.version, signature: result.signature },
    previewUrl: result.secure_url,
  };
}

