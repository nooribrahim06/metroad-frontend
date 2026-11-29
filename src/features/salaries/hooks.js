import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useInsightFilters } from './insightFiltersHooks';
import { getSalaryAnalytics } from './analyticsApi';

function mapCareerInsight(data, careerSlug, year, geography, geographyLabel) {
  const { distribution } = data;
  const sampleSize = distribution.sampleSize;
  const status = sampleSize === 0 ? 'UNAVAILABLE'
    : distribution.suppressed ? 'INSUFFICIENT_DATA' : 'AVAILABLE';
  const isDemo = import.meta.env.MODE === 'test'
    || (import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true');
  return {
    surveyYear: year,
    geography,
    geographyLabel,
    currency: distribution.currency,
    salaryPeriod: distribution.period === 'year' ? 'ANNUAL' : distribution.period,
    isDemo,
    importedAt: null,
    source: {
      name: isDemo ? 'DevAtlas illustrative dataset' : 'Survey respondents',
      url: null,
    },
    observations: [{
      careerSlug,
      status,
      medianSalaryUsd: status === 'AVAILABLE' ? distribution.median : null,
      p25: status === 'AVAILABLE' ? distribution.p25 : null,
      p75: status === 'AVAILABLE' ? distribution.p75 : null,
      respondentCount: sampleSize,
      salaryRespondentCount: sampleSize,
      reason: status === 'INSUFFICIENT_DATA' ? 'Fewer than 20 respondents are available for this selection.' : null,
    }],
  };
}

export function useSalaryInsights(careerSlug) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filterQuery = useInsightFilters();
  const filters = filterQuery.data;
  const years = filters?.years ?? [];
  const geographies = [
    { value: 'GLOBAL', label: 'Global' },
    ...(filters?.countries ?? []).map(({ code, name }) => ({ value: code, label: name })),
  ];
  const requestedYear = searchParams.get('year');
  const requestedGeography = searchParams.get('geography');
  const year = years.includes(Number(requestedYear)) ? Number(requestedYear) : years.at(-1);
  const geography = geographies.some(({ value }) => value === requestedGeography)
    ? requestedGeography : 'GLOBAL';
  const geographyLabel = geographies.find(({ value }) => value === geography)?.label ?? 'Global';
  const ready = Boolean(filters && year && careerSlug);
  const query = useQuery({
    queryKey: ['salary-career-insight', careerSlug, year, geography],
    queryFn: async ({ signal }) => {
      const analytics = await getSalaryAnalytics({
        year: String(year),
        country: geography === 'GLOBAL' ? '' : geography,
        role: careerSlug,
        technology: '',
        orgSize: '',
      }, { signal });
      return mapCareerInsight(analytics, careerSlug, year, geography, geographyLabel);
    },
    enabled: ready,
    staleTime: 60_000,
  });

  function setFilter(name, value) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set(name, value);
      return next;
    });
  }

  return {
    filters: filters ? { years, geographies } : undefined,
    data: ready ? query.data : undefined,
    year,
    geography,
    setFilter,
    loading: filterQuery.isPending || (ready && query.isPending),
    refreshing: query.isFetching && !query.isPending,
    error: filterQuery.error ?? (ready ? query.error : null),
    noFilters: filterQuery.isSuccess && !ready,
    correctedFilter: Boolean((requestedYear && Number(requestedYear) !== year)
      || (requestedGeography && requestedGeography !== geography)),
    retry: () => filterQuery.isError ? filterQuery.refetch() : query.refetch(),
    search: searchParams.toString() ? `?${searchParams}` : '',
  };
}
