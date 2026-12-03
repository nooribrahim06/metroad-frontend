import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/components';
import { careerLines } from '../../career-lines';
import { formatNumber, formatSalary, observationLabel, visibleSalary } from '../format';

export function ComparisonTable({ data, search = '' }) {
  return <div className="salary-table-scroll" role="region" aria-label="Career comparison data" tabIndex={0}>
    <table className="salary-table">
      <caption>{data.isDemo ? 'Sample data: ' : ''}Career comparison · {data.surveyYear} · {data.geographyLabel} · Annual USD compensation</caption>
      <thead><tr><th scope="col">Career path</th><th scope="col">Median annual pay</th><th scope="col">Mean professional experience</th><th scope="col">Respondents<br /><span>salary / experience</span></th><th scope="col">Data status</th></tr></thead>
      <tbody>{careerLines.map((career) => {
        const observation = data.observations.find((row) => row.careerSlug === career.slug);
        const status = observationLabel(observation);
        const available = observation?.status === 'AVAILABLE';
        return <tr key={career.slug} style={{ '--row-color': career.color }}>
          <th scope="row"><Link to={`/salaries/${career.slug}${search}`}><span className="salary-table-route" style={{ backgroundColor: career.color }} aria-hidden="true" />{career.name}</Link></th>
          <td className="salary-table-number">{available ? formatSalary(visibleSalary(observation)) : status}</td>
          <td>{available && observation.meanProfessionalYears !== null ? `${formatNumber(observation.meanProfessionalYears)} years` : status === 'Available' ? 'Unavailable' : status}</td>
          <td>{formatNumber(observation?.salaryRespondentCount)} / {formatNumber(observation?.experienceRespondentCount)}</td>
          <td><Badge tone={available ? 'success' : observation?.status === 'INSUFFICIENT_DATA' ? 'warning' : 'neutral'}>{status}</Badge></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
