import './shared-components.css';

export function Badge({ tone = 'neutral', children, className = '', ...props }) {
  return <span {...props} className={`badge badge--${tone} ${className}`.trim()}>{children}</span>;
}
