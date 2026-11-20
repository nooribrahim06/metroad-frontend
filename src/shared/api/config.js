// VITE_* values are public browser configuration, never secrets.
export const apiConfig = Object.freeze({
  baseUrl: (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, ''),
});

export function apiUrl(path) {
  const endpoint = `${apiConfig.baseUrl}/${path.replace(/^\/+/, '')}`;
  return new URL(endpoint, window.location.origin).toString();
}
