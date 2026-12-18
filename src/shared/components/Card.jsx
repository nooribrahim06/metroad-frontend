import './shared-components.css';

export function Card({ as: Element = 'div', elevated = false, className = '', children, ...props }) {
  return (
    <Element {...props} className={`card ${elevated ? 'card--elevated' : ''} ${className}`.trim()}>
      {children}
    </Element>
  );
}
