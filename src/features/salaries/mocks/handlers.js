import { comparisonFixture } from './comparisonFixture';
import { delay, http, HttpResponse } from 'msw';
import { insightFilterOptions, makeSalaryResponse, salaryFilters } from './fixtures';

const demoDistribution = {
  sampleSize: 184, currency: 'USD', period: 'year', p25: 12000, median: 18000, p75: 28000, suppressed: false,
};
const demoExperience = {
  currency: 'USD', period: 'year', groups: [
    { bracketId: 1, bracketLabel: '0-2', seniorityLabel: 'Junior', minYears: 0, maxYears: 2, sampleSize: 94, medianSalary: 10000, suppressed: false },
    { bracketId: 2, bracketLabel: '3-5', seniorityLabel: 'Mid', minYears: 3, maxYears: 5, sampleSize: 131, medianSalary: 17000, suppressed: false },
    { bracketId: 3, bracketLabel: '6-10', seniorityLabel: 'Senior', minYears: 6, maxYears: 10, sampleSize: 88, medianSalary: 24000, suppressed: false },
    { bracketId: 4, bracketLabel: '11+', seniorityLabel: 'Lead+', minYears: 11, maxYears: null, sampleSize: 14, medianSalary: null, suppressed: true },
  ],
};
const demoTrend = {
  currency: 'USD', period: 'year', years: [
    { year: 2024, sampleSize: 152, medianSalary: 14000, suppressed: false },
    { year: 2025, sampleSize: 168, medianSalary: 16000, suppressed: false },
    { year: 2026, sampleSize: 184, medianSalary: 18000, suppressed: false },
  ],
};
const demoTechnologies = {
  cohortSize: 651,
  technologies: [
    { techId: 47, techName: 'Python', slug: 'python', category: 'language', respondents: 285, denominator: 620, percentage: 46 },
    { techId: 61, techName: 'PostgreSQL', slug: 'postgresql', category: 'database', respondents: 242, denominator: 617, percentage: 39.2 },
    { techId: 23, techName: 'JavaScript', slug: 'javascript', category: 'language', respondents: 221, denominator: 620, percentage: 35.6 },
    { techId: 76, techName: 'Docker', slug: 'docker', category: 'platform', respondents: 198, denominator: 609, percentage: 32.5 },
    { techId: 88, techName: 'React', slug: 'react', category: 'framework', respondents: 174, denominator: 611, percentage: 28.5 },
  ],
};

export const salaryHandlers = [
  http.get('*/api/v1/insights/compare-careers', ({ request }) => HttpResponse.json(comparisonFixture(request))),
  http.get('*/api/v1/insights/filters', async () => {
    await delay(160);
    return HttpResponse.json(insightFilterOptions);
  }),
  http.get('*/api/v1/insights/salary-distribution', async ({ request }) => {
    await delay(220);
    const search = new URL(request.url).searchParams;
    const role = search.get('role');
    if (role) {
      const year = Number(search.get('year') ?? 2026);
      const observation = makeSalaryResponse(year).observations.find((row) => row.careerSlug === role);
      if (!observation) return HttpResponse.json({
        sampleSize: 0, currency: 'USD', period: 'year', p25: null, median: null, p75: null, suppressed: true,
      });
      return HttpResponse.json({
        sampleSize: observation.salaryRespondentCount,
        currency: 'USD', period: 'year',
        p25: observation.status === 'AVAILABLE' ? observation.p25 : null,
        median: observation.status === 'AVAILABLE' ? observation.medianSalaryUsd : null,
        p75: observation.status === 'AVAILABLE' ? observation.p75 : null,
        suppressed: observation.status !== 'AVAILABLE',
      });
    }
    return HttpResponse.json(demoDistribution);
  }),
  http.get('*/api/v1/insights/salary-by-experience', async () => {
    await delay(260);
    return HttpResponse.json(demoExperience);
  }),
  http.get('*/api/v1/insights/salary-trend', async () => {
    await delay(240);
    return HttpResponse.json(demoTrend);
  }),
  http.get('*/api/v1/insights/top-technologies', async () => {
    await delay(200);
    return HttpResponse.json(demoTechnologies);
  }),
  http.get('*/api/careers/insights/filters', async () => {
    await delay(180);
    return HttpResponse.json(salaryFilters);
  }),
  http.get('*/api/careers/insights', async ({ request }) => {
    await delay(280);
    const search = new URL(request.url).searchParams;
    const year = Number(search.get('year') ?? salaryFilters.defaults.year);
    const geography = search.get('geography') ?? salaryFilters.defaults.geography;
    if (!salaryFilters.years.includes(year) || !salaryFilters.geographies.some((entry) => entry.value === geography)) {
      return HttpResponse.json({ message: 'This year or geography is not available.' }, { status: 400 });
    }
    return HttpResponse.json(makeSalaryResponse(year));
  }),
];
