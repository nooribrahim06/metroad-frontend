import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { getSalaryFilters, getSalaryInsights } from './api';

export function useSalaryInsights() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useQuery({ queryKey: ['salaries', 'filters'], queryFn: getSalaryFilters, staleTime: 300000 });
  const requestedYear = searchParams.get('year');
  const requestedGeography = searchParams.get('geography');
  const availableYears = filters.data?.years ?? [];
  const availableGeographies = filters.data?.geographies ?? [];
  const year = availableYears.includes(Number(requestedYear)) ? Number(requestedYear)
    : availableYears.includes(filters.data?.defaults?.year) ? filters.data.defaults.year : availableYears[0];
  const geography = availableGeographies.some((item) => item.value === requestedGeography) ? requestedGeography
    : availableGeographies.some((item) => item.value === filters.data?.defaults?.geography)
      ? filters.data.defaults.geography : availableGeographies[0]?.value;
  const ready = Boolean(year && geography);
  const insights = useQuery({
    queryKey: ['salaries', 'insights', year, geography],
    queryFn: ({ signal }) => getSalaryInsights({ year, geography, signal }),
    enabled: ready,
    staleTime: 300000,
  });

  function setFilter(name, value) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set(name, value);
      return next;
    });
  }

  return {
    filters: filters.data,
    data: ready ? insights.data : undefined,
    year,
    geography,
    setFilter,
    loading: filters.isPending || (ready && insights.isPending),
    refreshing: insights.isFetching && !insights.isPending,
    error: filters.error ?? (ready ? insights.error : null),
    noFilters: filters.isSuccess && !ready,
    correctedFilter: Boolean((requestedYear && Number(requestedYear) !== year)
      || (requestedGeography && requestedGeography !== geography)),
    retry: () => filters.isError ? filters.refetch() : insights.refetch(),
    search: searchParams.toString() ? `?${searchParams}` : '',
  };
}
