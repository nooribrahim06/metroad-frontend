import { Link, useLocation } from 'react-router-dom';
import { useAuthSession } from '../../shared/auth/useAuthSession';

export function MapAccessNotice({ action = 'use this feature' }) {
  const session = useAuthSession();
  const location = useLocation();
  const signInUrl = import.meta.env.VITE_AUTH_SIGN_IN_URL || `/sign-in?${new URLSearchParams({ returnTo: location.pathname + location.search })}`;
  return <p className="map-feedback">{session ? 'Your account does not have permission to ' : 'Sign in to '}{action}.
    {!session && signInUrl && <> <Link to={signInUrl}>Sign in</Link></>}
  </p>;
}

export function MapRequestError({ error, onRetry }) {
  const message = error?.status === 401 ? 'Your session has expired. Sign in again to continue.'
    : error?.status === 403 ? 'Your account does not have permission for this action.'
      : error?.status === 404 ? 'This feature or item is not available on the server yet.' : error?.message;
  return <div className="map-feedback map-feedback--error" role="alert">
    <p>{message || 'Something went wrong. Please try again.'}</p>
    {onRetry && error?.status !== 401 && error?.status !== 403 && <button type="button" onClick={onRetry}>Try again</button>}
  </div>;
}
