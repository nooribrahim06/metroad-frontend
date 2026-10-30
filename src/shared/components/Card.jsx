import './shared-components.css';

export function Card({ elevated = false, className = '', children, ...props }) {
  return (
    <div {...props} className={`card ${elevated ? 'card--elevated' : ''} ${className}`.trim()}>
      {children}
    </div>
  );
}
