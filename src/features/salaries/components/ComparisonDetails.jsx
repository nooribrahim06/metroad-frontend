import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function ComparisonDetails({ children }) {
  const [expanded, setExpanded] = useState(false);
  const generatedId = useId();
  const contentId = `comparison-details-${generatedId.replaceAll(':', '')}`;

  return <>
    <button type="button" className="comparison-details__toggle" aria-expanded={expanded} aria-controls={contentId}
      onClick={() => setExpanded((current) => !current)}>
      {expanded ? 'Hide details' : 'Show details'} <ChevronDown size={16} aria-hidden="true" />
    </button>
    <div id={contentId} className={`comparison-details${expanded ? ' is-expanded' : ''}`} aria-hidden={!expanded}>
      <div className="comparison-details__content">{children}</div>
    </div>
  </>;
}
