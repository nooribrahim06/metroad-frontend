import technologyCatalog from './technologyCatalog.json';

// Intentionally fictional UI development fixtures. These are NOT survey results.
export const salaryFilters = {
  years: [2026, 2025],
  geographies: [{ value: 'GLOBAL', label: 'Global' }],
  defaults: { year: 2026, geography: 'GLOBAL' },
};

// Illustrative options returned by GET /api/v1/insights/filters.
export const insightFilterOptions = {
  years: [2024, 2025, 2026],
  countries: [
    { code: 'EGY', name: 'Egypt' },
    { code: 'USA', name: 'United States' },
  ],
  roles: [
    { slug: 'backend', name: 'Backend Developer' },
    { slug: 'frontend', name: 'Frontend Developer' },
    { slug: 'devops', name: 'DevOps Engineer' },
    { slug: 'ai', name: 'AI / ML Engineer' },
  ],
  technologies: technologyCatalog,
  orgSizes: [{ id: 3, label: '20-99 employees' }],
};

const sampleRows = {
  2024: [
    ['backend', 78000, 11.8, 1050, 56000, 104000],
    ['frontend', 66000, 9.6, 580, 47000, 89000],
    ['devops', 85000, 12.3, 370, 61000, 116000],
    ['ai', 82000, 9.1, 240, 58000, 118000],
  ],
  2026: [
    ['backend', 84000, 12.4, 1200, 61000, 112000],
    ['frontend', 72000, 10.1, 640, 51000, 96000],
    ['devops', 92000, 13.2, 420, 67000, 126000],
    ['ai', 98000, 9.8, 360, 70000, 137000],
  ],
  2025: [
    ['backend', 81000, 12.1, 1100, 58000, 108000],
    ['frontend', 69000, 9.8, 600, 49000, 92000],
    ['devops', 88000, 12.7, 390, 63000, 120000],
    ['ai', null, null, 12, null, null],
  ],
};

export function makeSalaryResponse(year = 2026) {
  return {
    isDemo: true,
    surveyYear: Number(year),
    geography: 'GLOBAL',
    geographyLabel: 'Global',
    currency: 'USD',
    salaryPeriod: 'ANNUAL',
    importedAt: null,
    source: {
      name: 'DevAtlas illustrative dataset',
      url: null,
      note: 'Fictional figures for interface development. No survey measurements have been imported.',
    },
    observations: (sampleRows[year] ?? []).map(([careerSlug, medianSalaryUsd, meanProfessionalYears, respondentCount, p25, p75]) => ({
      careerSlug,
      status: medianSalaryUsd === null ? 'INSUFFICIENT_DATA' : 'AVAILABLE',
      medianSalaryUsd,
      p25,
      p75,
      meanProfessionalYears,
      respondentCount,
      salaryRespondentCount: respondentCount,
      experienceRespondentCount: respondentCount,
      reason: medianSalaryUsd === null ? 'This sample illustrates a group too small to publish a meaningful comparison.' : null,
    })),
  };
}
