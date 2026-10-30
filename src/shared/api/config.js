// VITE_* values are public browser configuration, never secrets.
const mockSetting = import.meta.env.VITE_ENABLE_MOCKS;

export const apiConfig = Object.freeze({
  baseUrl: (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, ''),
  useMocks: mockSetting === 'true' || (import.meta.env.DEV && mockSetting !== 'false'),
});

export function apiUrl(path) {
  const endpoint = `${apiConfig.baseUrl}/${path.replace(/^\/+/, '')}`;
  return new URL(endpoint, window.location.origin).toString();
}
