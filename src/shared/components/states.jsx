import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react';
import { Button } from './Button';
import './shared-components.css';

export function LoadingState({ message = 'Loading content…' }) {
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <LoaderCircle className="state__spinner" aria-hidden="true" size={24} />
      <span>{message}</span>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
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
