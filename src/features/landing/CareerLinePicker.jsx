import { Check } from 'lucide-react';
import { careerLines } from '../career-lines';
import { exhibits } from './exhibits';

export function CareerLinePicker({ selected, onSelect }) {
  return (
    <div className="journey-lines" role="group" aria-label="Choose your career line">
      {careerLines.map(line => (
        <button
          key={line.slug}
          type="button"
          aria-pressed={selected === line.slug}
          style={{ '--chip-color': exhibits[line.slug].ink, '--chip-bg': exhibits[line.slug].tint }}
          onClick={() => onSelect(line.slug)}
        >
          <span className="journey-line-code" aria-hidden="true">{exhibits[line.slug].code}</span>
          {line.name}
          {selected === line.slug && <Check className="journey-line-check" size={16} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
