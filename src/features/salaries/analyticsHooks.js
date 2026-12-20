import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { getDistribution, getExperience, getTechnologies, getTrend } from './analyticsApi';

const keys = ['year', 'country', 'role', 'technology', 'orgSize'];

function useSection(name, params, fetchSection) {
  return useQuery({
    queryKey: ['career-insights', name, params],
    queryFn: ({ signal }) => fetchSection(params, signal),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useSalaryAnalytics() {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(keys.map(key => [key, params.get(key) ?? '']));
  const { year, technology, ...shared } = filters;
  const distribution = useSection('distribution', filters, getDistribution);
  const experience = useSection('experience', filters, getExperience);
  const trend = useSection('trend', { ...shared, technology }, getTrend);
  const technologies = useSection('technologies', { ...shared, year, limit: 10 }, getTechnologies);

  function change(key, value) {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (!key) keys.forEach(item => next.delete(item));
      else if (value) next.set(key, String(value));
      else next.delete(key);
      return next;
    }, { preventScrollReset: true });
  }
  return { filters, change, distribution, experience, trend, technologies };
}
