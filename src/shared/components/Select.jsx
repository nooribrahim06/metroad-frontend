import { useId } from 'react';
import './shared-components.css';

export function Select({ id, label, options, value, onChange, disabled = false, error, helperText, className = '', ...props }) {
  const generatedId = useId();
  const selectId = id ?? `select-${generatedId}`;
  const describedBy = [
    props['aria-describedby'],
    helperText && `${selectId}-help`,
    error && `${selectId}-error`,
  ].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`field ${className}`.trim()}>
      <label htmlFor={selectId}>{label}</label>
      <select
        {...props}
        id={selectId}
        value={value}
        onChange={onChange}
        disabled={disabled}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {helperText && <p id={`${selectId}-help`} className="field__help">{helperText}</p>}
      {error && <p id={`${selectId}-error`} className="field__error">{error}</p>}
    </div>
  );
}
