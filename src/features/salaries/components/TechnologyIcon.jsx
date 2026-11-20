import { technologyIconUrl } from './technologyIconRegistry';

export function TechnologyIcon({ slug, name, className = '' }) {
  const src = technologyIconUrl(slug, name);
  return src
    ? <img className={`technology-icon ${className}`.trim()} src={src} alt="" aria-hidden="true" />
    : <span className={`technology-icon technology-icon--fallback ${className}`.trim()} aria-hidden="true">{String(name || '?').trim().slice(0, 1).toUpperCase()}</span>;
}
