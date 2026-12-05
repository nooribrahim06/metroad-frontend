import { useEffect, useState } from 'react';
import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react';
import { Button } from './Button';
import './shared-components.css';

function isRateLimitError(error) {
  return error?.status === 429 || error?.code === 'RATE_LIMIT_EXCEEDED' || error?.code === 'RATE_LIMITED';
}

function getRetryAfterSeconds(error) {
  const value = error?.retryAfterSeconds
    ?? error?.details?.retryAfterSeconds
    ?? error?.details?.error?.details?.retryAfterSeconds;
  return Number.isFinite(Number(value)) && Number(value) > 0 ? Math.ceil(Number(value)) : 60;
}

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function RateLimitState({ error, onRetry, compact = false }) {
  const retryAfterSeconds = getRetryAfterSeconds(error);
  const [secondsLeft, setSecondsLeft] = useState(retryAfterSeconds);

  useEffect(() => {
    const retryAt = Date.now() + retryAfterSeconds * 1000;
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [error, retryAfterSeconds]);

  return (
    <div className={`state state--error state--rate-limit${compact ? ' state--compact' : ''}`} role="alert" aria-live="polite">
      <AlertCircle aria-hidden="true" size={20} />
      <div className="state__content">
        <strong>Too many requests</strong>
        <p>Please wait before trying again. {secondsLeft > 0 ? `You can try again in ${formatCountdown(secondsLeft)}.` : 'You can try again now.'}</p>
        {onRetry && <Button variant="secondary" onClick={onRetry} disabled={secondsLeft > 0}>
          {secondsLeft > 0 ? `Try again in ${formatCountdown(secondsLeft)}` : 'Try again'}
        </Button>}
      </div>
    </div>
  );
}

export function RequestErrorMessage({ error, onRetry, compact = false }) {
  if (isRateLimitError(error)) return <RateLimitState error={error} onRetry={onRetry} compact={compact} />;
  return <div className={compact ? 'request-error request-error--compact' : 'request-error'} role="alert">
    <p>{error?.message || 'The request could not be completed. Please try again.'}</p>
    {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
  </div>;
}

export function LoadingState({ message = 'Loading content…' }) {
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <LoaderCircle className="state__spinner" aria-hidden="true" size={24} />
      <span>{message}</span>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, error, onRetry }) {
  if (isRateLimitError(error)) return <RateLimitState error={error} onRetry={onRetry} />;
  return (
    <div className="state state--error" role="alert">
      <AlertCircle aria-hidden="true" size={24} />
      <div className="state__content">
        <strong>{title}</strong>
        {message && <p>{message}</p>}
        {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
      </div>
    </div>
  );
}

export function EmptyState({ title, explanation, action }) {
  return (
    <div className="state">
      <Inbox aria-hidden="true" size={24} />
      <div className="state__content">
        <strong>{title}</strong>
        {explanation && <p>{explanation}</p>}
        {action && <div className="state__action">{action}</div>}
      </div>
    </div>
  );
}
