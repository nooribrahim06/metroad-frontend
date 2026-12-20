// Illustrative data for MSW only.
const tracks = [
  ['frontend', 'Frontend Developer', '#E8590C'],
  ['mobile', 'Mobile Developer', '#2F9E44'],
  ['qa-automation', 'QA Automation Engineer', '#F08C00'],
  ['backend', 'Backend Developer', '#1971C2'],
  ['devops', 'DevOps Engineer', '#C2255C'],
  ['cybersecurity', 'Cybersecurity Engineer', '#0B7285'],
  ['data-engineer', 'Data Engineer', '#6741D9'],
  ['data-analyst', 'Data Analyst', '#1098AD'],
  ['ml-engineer', 'Machine Learning Engineer', '#9C36B5'],
  ['ai-engineer', 'AI Engineer', '#7048E8'],
].map(([slug, title, colorHex]) => ({ slug, title, colorHex }));

function side(slug) {
  const index = tracks.findIndex(item => item.slug === slug);
  const skill = ['TypeScript', 'Kotlin', 'Selenium', 'SQL', 'Kubernetes', 'Linux', 'Spark', 'Excel', 'PyTorch', 'LangChain'][index];
  return {
    slug, salary: { sampleSize: 100, median: 60000 + index * 1000, surveyYears: [2025], suppressed: false },
    openJobs: 120 + index, remoteJobs: 50 + index, workModeKnown: 120, hiringCompanies: 40 + index,
    junior: { count: 10 + index, known: 100, percent: 10 + index },
    topSkills: [{ id: index + 1, name: skill, mentions: 48 }, { id: 20, name: 'Git', mentions: 32 }],
  };
}

export function comparisonFixture(request) {
  const params = new URL(request.url).searchParams;
  return { tracks, left: side(params.get('left')), right: side(params.get('right')),
    sharedSkillIds: [20], meta: { demo: true, currency: 'USD', period: 'year', minSalarySample: 20 } };
}
