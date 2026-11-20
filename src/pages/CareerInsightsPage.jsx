import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { getCareerLine } from '../features/career-lines';
import { CareerInsights } from '../features/salaries';

export function CareerInsightsPage() {
  const { careerSlug } = useParams();
  const [searchParams] = useSearchParams();
  const career = getCareerLine(careerSlug);
  if (!career) return <CareerInsights careerSlug={careerSlug} />;

  const nextParams = new URLSearchParams(searchParams);
  if (!nextParams.get('role')) nextParams.set('role', career.slug);
  return <Navigate replace to={`/salaries/analytics?${nextParams.toString()}`} />;
}
