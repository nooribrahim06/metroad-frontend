import './shared-components.css';

export function PageContainer({ className = '', children, ...props }) {
  return <div {...props} className={`page-container ${className}`.trim()}>{children}</div>;
}
