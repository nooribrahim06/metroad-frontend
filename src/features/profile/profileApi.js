import { ApiError, apiClient } from '../../shared/api/client';

const PROFILE_PATH = '/v1/users/me/profile';

function readProfileResponse(data) {
  if (!data || !Object.hasOwn(data, 'profile')
    || (data.profile !== null && (typeof data.profile !== 'object' || Array.isArray(data.profile)))) {
    throw new ApiError('The profile service returned an unexpected response.', { code: 'INVALID_RESPONSE' });
  }
  return data.profile;
}

export async function getMyProfile({ signal } = {}) {
  return readProfileResponse(await apiClient(PROFILE_PATH, { signal }));
}

export async function createMyProfile(profile) {
  return readProfileResponse(await apiClient(PROFILE_PATH, { method: 'POST', body: profile }));
}

export async function updateMyProfile(changes) {
  return readProfileResponse(await apiClient(PROFILE_PATH, { method: 'PATCH', body: changes }));
}

export async function deleteMyProfile() {
  await apiClient(PROFILE_PATH, { method: 'DELETE' });
}

