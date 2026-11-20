import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/components';
import { formatNumber, formatSalary } from '../format';

function displayMetric(value, suppressed) {
  if (suppressed) return 'Suppressed';
  return value === null ? 'Not provided' : formatSalary(value);
}

export function CareerComparisonTable({ data, search = '' }) {
  return <div className="salary-table-scroll comparison-table-scroll" role="region" aria-label="Career salary comparison data" tabIndex={0}>
    <table className="salary-table comparison-table">
      <caption>Career salary distributions · annual USD</caption>
      <thead><tr><th scope="col">Career path</th><th scope="col">25th percentile</th><th scope="col">Median</th><th scope="col">75th percentile</th><th scope="col">Respondents</th><th scope="col">Data status</th></tr></thead>
      <tbody>{data.map(({ career, distribution }) => {
        const status = distribution.suppressed ? 'Insufficient data'
          : distribution.median === null ? 'Unavailable' : 'Available';
        return <tr key={career.slug}>
          <th scope="row"><Link to={`/salaries/${career.slug}${search}`}><span className="salary-table-route" style={{ backgroundColor: career.color }} aria-hidden="true" />{career.name}</Link></th>
          <td className="salary-table-number">{displayMetric(distribution.p25, distribution.suppressed)}</td>
          <td className="salary-table-number">{displayMetric(distribution.median, distribution.suppressed)}</td>
          <td className="salary-table-number">{displayMetric(distribution.p75, distribution.suppressed)}</td>
          <td>{formatNumber(distribution.sampleSize)}</td>
          <td><Badge tone={distribution.suppressed ? 'warning' : status === 'Available' ? 'success' : 'neutral'}>{status}</Badge></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
