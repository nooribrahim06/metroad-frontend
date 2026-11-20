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
  technologies: [
    { id: 47, name: 'Python' },
    { id: 61, name: 'PostgreSQL' },
    { id: 23, name: 'JavaScript' },
    { id: 76, name: 'Docker' },
    { id: 88, name: 'React' },
  ],
  orgSizes: [{ id: 3, label: '20-99 employees' }],
};

const sampleRows = {
  2026: [
    ['backend', 84000, 12.4, 1200],
    ['frontend', 72000, 10.1, 640],
    ['devops', 92000, 13.2, 420],
    ['ai', 98000, 9.8, 360],
  ],
  2025: [
    ['backend', 81000, 12.1, 1100],
    ['frontend', 69000, 9.8, 600],
    ['devops', 88000, 12.7, 390],
    ['ai', null, null, 12],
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
    observations: (sampleRows[year] ?? []).map(([careerSlug, medianSalaryUsd, meanProfessionalYears, respondentCount]) => ({
      careerSlug,
      status: medianSalaryUsd === null ? 'INSUFFICIENT_DATA' : 'AVAILABLE',
      medianSalaryUsd,
      meanProfessionalYears,
      respondentCount,
      salaryRespondentCount: respondentCount,
      experienceRespondentCount: respondentCount,
      reason: medianSalaryUsd === null ? 'This sample illustrates a group too small to publish a meaningful comparison.' : null,
    })),
  };
}
