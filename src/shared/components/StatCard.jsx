import { Card } from './Card';

export function StatCard({ label, value, unit, supportingText, icon: Icon, status, className = '', ...props }) {
  return (
    <Card {...props} className={`stat-card ${className}`.trim()}>
      <dl className="stat-card__definition">
        <dt className="stat-card__label">
          {Icon && <Icon aria-hidden="true" size={20} />}
          {label}
        </dt>
        <dd className="stat-card__value">
          <span>{value}</span>
          {unit && <span className="stat-card__unit">{unit}</span>}
        </dd>
      </dl>
      {supportingText && <p className="stat-card__support">{supportingText}</p>}
      {status && <div className="stat-card__status">{status}</div>}
    </Card>
  );
}
