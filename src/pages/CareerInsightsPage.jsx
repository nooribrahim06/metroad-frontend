import { useParams } from 'react-router-dom';
import { CareerInsights } from '../features/salaries';

export function CareerInsightsPage() {
  const { careerSlug } = useParams();
  return <CareerInsights careerSlug={careerSlug} />;
}
