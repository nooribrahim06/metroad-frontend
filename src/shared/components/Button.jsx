import { LoaderCircle } from 'lucide-react';
import './shared-components.css';

export function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  leadingIcon: LeadingIcon,
  trailingIcon: TrailingIcon,
  children,
  type = 'button',
  className = '',
  ...props
}) {
  return (
    <button
      {...props}
      className={`button button--${variant} ${className}`.trim()}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      <span className="button__icon-slot" aria-hidden="true">
        {loading ? <LoaderCircle className="button__spinner" size={20} /> : LeadingIcon ? <LeadingIcon size={20} /> : null}
      </span>
      <span>{children}</span>
      <span className="button__icon-slot button__icon-slot--trailing" aria-hidden="true">
        {TrailingIcon ? <TrailingIcon size={20} /> : null}
      </span>
    </button>
  );
}
