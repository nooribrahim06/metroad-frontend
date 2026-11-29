import { Icon } from '@iconify/react';
import { Blocks, Cloud, CodeXml, Database } from 'lucide-react';
import { technologyIconName, technologyIconUrl } from './technologyIconRegistry';

const categoryIcons = {
  language: CodeXml,
  database: Database,
  framework: Blocks,
  platform: Cloud,
};

export function TechnologyIcon({ slug, name, category, className = '' }) {
  const icon = technologyIconName(slug, name);
  const localUrl = icon === 'local:play-framework' ? technologyIconUrl(slug, name) : null;
  const FallbackIcon = categoryIcons[category] || CodeXml;
  if (localUrl) return <img className={`technology-icon ${className}`.trim()} src={localUrl} alt="" aria-hidden="true" />;
  return icon
    ? (Array.isArray(icon)
      ? <span className={`technology-icon-pair ${className}`.trim()} aria-hidden="true">
        {icon.map((iconName) => <Icon key={iconName} className="technology-icon" icon={iconName} />)}
      </span>
      : <Icon className={`technology-icon ${className}`.trim()} icon={icon} aria-hidden="true" />)
    : <FallbackIcon className={`technology-icon technology-icon--fallback ${className}`.trim()} aria-hidden="true" />;
}
