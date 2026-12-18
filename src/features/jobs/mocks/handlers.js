import { delay, http, HttpResponse } from 'msw';
import { getAuthSession } from '../../../shared/auth/session';

const seed = [
  { title: 'Desenvolvedor(a) Front End Sênior', companyName: 'Clicksign', source: 'himalayas', sourceName: 'Himalayas', workMode: 'REMOTE', remoteScope: 'RESTRICTED', locationText: 'Brazil', seniority: 'Senior', employmentType: 'Full Time', domain: 'TECHNICAL', salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: 'ANNUAL', salaryAnnualUsdMin: null, salaryAnnualUsdMax: null, skills: ['Git', 'GitHub Actions', 'Go', 'JavaScript', 'TypeScript'], roles: ['Frontend'], countries: ['Brazil'], filter: { skills: ['git', 'typescript', 'javascript'], role: ['frontend'], country: ['BR'], workMode: ['REMOTE'], employmentType: ['Full Time'], seniority: ['Senior'], source: ['himalayas'], domain: ['TECHNICAL'] }, descriptionText: 'Build clear, reliable experiences for teams working with digital signatures. Work closely with design and platform engineering, improve accessibility, and help shape the frontend architecture.', remoteEligibilityText: 'Remote within Brazil', companyWebsite: 'https://www.clicksign.com', applyUrl: 'https://www.clicksign.com/careers' },
  { title: 'Backend Engineer, Python', companyName: 'Northstar Labs', source: 'himalayas', sourceName: 'Himalayas', workMode: 'REMOTE', remoteScope: 'WORLDWIDE', locationText: 'Worldwide', seniority: 'Mid-level', employmentType: 'Full Time', domain: 'TECHNICAL', salaryMin: '85000', salaryMax: '115000', salaryCurrency: 'USD', salaryPeriod: 'ANNUAL', salaryAnnualUsdMin: '85000', salaryAnnualUsdMax: '115000', skills: ['Python', 'PostgreSQL', 'Docker', 'AWS'], roles: ['Backend'], countries: [], filter: { skills: ['python', 'postgresql', 'docker'], role: ['backend'], country: [], workMode: ['REMOTE'], employmentType: ['Full Time'], seniority: ['Mid-level'], source: ['himalayas'], domain: ['TECHNICAL'] }, descriptionText: 'Help build dependable APIs and data services used by a distributed product team. You will improve service observability and take part in thoughtful design reviews.', remoteEligibilityText: 'Worldwide remote', companyWebsite: 'https://example.com', applyUrl: 'https://example.com/careers/backend-engineer' },
  { title: 'Product Designer, Developer Tools', companyName: 'Maple Works', source: 'jobicy', sourceName: 'Jobicy', workMode: 'HYBRID', remoteScope: 'RESTRICTED', locationText: 'Toronto, Canada', seniority: 'Mid-level', employmentType: 'Full Time', domain: 'NON_TECHNICAL', salaryMin: '95000', salaryMax: '125000', salaryCurrency: 'CAD', salaryPeriod: 'ANNUAL', salaryAnnualUsdMin: '70000', salaryAnnualUsdMax: '92000', skills: ['Figma', 'Design Systems', 'Prototyping'], roles: ['Design'], countries: ['Canada'], filter: { skills: ['figma', 'design-systems'], role: ['design'], country: ['CA'], workMode: ['HYBRID'], employmentType: ['Full Time'], seniority: ['Mid-level'], source: ['jobicy'], domain: ['NON_TECHNICAL'] }, descriptionText: 'Make complex developer workflows easier to understand. Pair with engineering and research to improve information architecture, prototyping, and product quality.', remoteEligibilityText: 'Hybrid in Toronto', companyWebsite: 'https://example.com', applyUrl: 'https://example.com/jobs/product-designer' },
  { title: 'DevOps Engineer', companyName: 'Cloudline', source: 'himalayas', sourceName: 'Himalayas', workMode: 'REMOTE', remoteScope: 'RESTRICTED', locationText: 'Germany', seniority: 'Senior', employmentType: 'Contract', domain: 'TECHNICAL', salaryMin: '6500', salaryMax: '8500', salaryCurrency: 'EUR', salaryPeriod: 'MONTHLY', salaryAnnualUsdMin: '86000', salaryAnnualUsdMax: '112000', skills: ['Kubernetes', 'Terraform', 'AWS', 'Linux'], roles: ['DevOps'], countries: ['Germany'], filter: { skills: ['kubernetes', 'terraform', 'aws'], role: ['devops'], country: ['DE'], workMode: ['REMOTE'], employmentType: ['Contract'], seniority: ['Senior'], source: ['himalayas'], domain: ['TECHNICAL'] }, descriptionText: 'Improve the infrastructure behind a growing cloud platform. Help teams ship with confidence through reliable automation, monitoring, and secure cloud foundations.', remoteEligibilityText: 'Remote within Europe', companyWebsite: 'https://example.com', applyUrl: 'https://example.com/jobs/devops' },
  { title: 'Data Analyst', companyName: 'Brightfield', source: 'jobicy', sourceName: 'Jobicy', workMode: 'ON_SITE', remoteScope: null, locationText: 'London, United Kingdom', seniority: 'Junior', employmentType: 'Full Time', domain: 'UNKNOWN', salaryMin: null, salaryMax: '42000', salaryCurrency: 'GBP', salaryPeriod: 'ANNUAL', salaryAnnualUsdMin: null, salaryAnnualUsdMax: '53000', skills: ['SQL', 'Python', 'Tableau'], roles: ['Data'], countries: ['United Kingdom'], filter: { skills: ['sql', 'python'], role: ['data'], country: ['GB'], workMode: ['ON_SITE'], employmentType: ['Full Time'], seniority: ['Junior'], source: ['jobicy'], domain: ['UNKNOWN'] }, descriptionText: 'Support product and operations teams with clear analysis, useful reporting, and careful data validation. Share findings in a way that helps teams make informed decisions.', remoteEligibilityText: null, companyWebsite: 'https://example.com', applyUrl: 'https://example.com/jobs/data-analyst' },
  { title: 'Frontend Engineer, Design Systems', companyName: 'Orbit Health', source: 'himalayas', sourceName: 'Himalayas', workMode: 'REMOTE', remoteScope: 'RESTRICTED', locationText: 'France', seniority: 'Senior', employmentType: 'Full Time', domain: 'TECHNICAL', salaryMin: '72000', salaryMax: '92000', salaryCurrency: 'EUR', salaryPeriod: 'ANNUAL', salaryAnnualUsdMin: '78000', salaryAnnualUsdMax: '100000', salaryIsEstimated: true, salaryFxRate: '1.100000000000', salaryFxDate: '2026-12-16', skills: ['React', 'TypeScript', 'Accessibility', 'Storybook'], roles: ['Frontend'], countries: ['France'], filter: { skills: ['react', 'typescript', 'accessibility'], role: ['frontend'], country: ['FR'], workMode: ['REMOTE'], employmentType: ['Full Time'], seniority: ['Senior'], source: ['himalayas'], domain: ['TECHNICAL'] }, descriptionText: 'Create accessible shared components and help product teams use them consistently. Collaborate with design and engineering on patterns that scale across the application.', remoteEligibilityText: 'Remote within France', companyWebsite: 'https://example.com', applyUrl: 'https://example.com/jobs/design-systems' },
  { title: 'Technical Writer', companyName: 'Open Bridge', source: 'jobicy', sourceName: 'Jobicy', workMode: 'REMOTE', remoteScope: 'WORLDWIDE', locationText: 'Worldwide', seniority: 'Mid-level', employmentType: 'Part Time', domain: 'NON_TECHNICAL', salaryMin: '40', salaryMax: '60', salaryCurrency: 'USD', salaryPeriod: 'HOURLY', salaryAnnualUsdMin: '41600', salaryAnnualUsdMax: '62400', skills: ['Documentation', 'Git', 'Developer Education'], roles: ['Writing'], countries: [], filter: { skills: ['documentation', 'git'], role: ['writing'], country: [], workMode: ['REMOTE'], employmentType: ['Part Time'], seniority: ['Mid-level'], source: ['jobicy'], domain: ['NON_TECHNICAL'] }, descriptionText: 'Turn technical concepts into useful guides, tutorials, and API references. Work with engineers to keep documentation accurate and approachable.', remoteEligibilityText: 'Worldwide remote', companyWebsite: 'https://example.com', applyUrl: 'https://example.com/jobs/writer' },
  { title: 'Machine Learning Engineer', companyName: 'Signal Orchard', source: 'himalayas', sourceName: 'Himalayas', workMode: 'HYBRID', remoteScope: 'RESTRICTED', locationText: 'Berlin, Germany', seniority: 'Senior', employmentType: 'Full Time', domain: 'TECHNICAL', salaryMin: '90000', salaryMax: '120000', salaryCurrency: 'EUR', salaryPeriod: 'ANNUAL', salaryAnnualUsdMin: '98000', salaryAnnualUsdMax: '132000', skills: ['Python', 'PyTorch', 'Machine Learning', 'SQL'], roles: ['AI / ML'], countries: ['Germany'], filter: { skills: ['python', 'pytorch', 'machine-learning'], role: ['ai-ml'], country: ['DE'], workMode: ['HYBRID'], employmentType: ['Full Time'], seniority: ['Senior'], source: ['himalayas'], domain: ['TECHNICAL'] }, descriptionText: 'Work with a small applied research team to bring machine learning capabilities into production. Focus on evaluation, data quality, and practical model delivery.', remoteEligibilityText: 'Hybrid in Berlin', companyWebsite: 'https://example.com', applyUrl: 'https://example.com/jobs/ml-engineer' },
];

const moreTitles = [
  ['React Developer', 'Lumen Studio'], ['Platform Engineer', 'Redwood Systems'], ['UX Researcher', 'Common Ground'],
  ['Full Stack Developer', 'Paperplane'], ['QA Automation Engineer', 'Evergreen Apps'], ['Product Manager', 'Slate & Co.'],
  ['Cloud Security Engineer', 'Harbor Tech'], ['Data Engineer', 'Sundial Data'], ['Content Designer', 'Kindred Digital'],
  ['Mobile Engineer, iOS', 'Pocket North'], ['Site Reliability Engineer', 'Signal House'], ['Customer Success Engineer', 'Launchpad'],
  ['Software Engineer, APIs', 'Juniper Labs'], ['People Operations Partner', 'Fieldnote'], ['Analytics Engineer', 'Clearwater'],
  ['Engineering Manager', 'Assembly Cloud'], ['Security Engineer', 'Mosaic Networks'],
  ['Visual Designer', 'Sunday Studio'], ['Cloud Platform Developer', 'Pinecone Systems'], ['Research Analyst', 'Metric Grove'],
];
const previewJobs = [...seed];
moreTitles.forEach(([title, company], index) => {
  const source = seed[(index + 1) % seed.length];
  previewJobs.push({ ...source, title, companyName: company, id: String(79 + index), skills: [...source.skills], roles: [...source.roles], countries: [...source.countries], filter: { ...source.filter, skills: [...source.filter.skills], role: [...source.filter.role], country: [...source.filter.country] } });
});
previewJobs.forEach((job, index) => {
  job.id ||= String(71 + index);
  job.postedAt = new Date(Date.UTC(2026, 11, 16 - (index % 15), 8, 20 - (index % 20))).toISOString();
  job.expiresAt = '2027-02-14T08:23:52Z';
  job.companyLogoUrl = null;
});

const facetLabels = {
  skills: { git: 'Git', typescript: 'TypeScript', javascript: 'JavaScript', python: 'Python', postgresql: 'PostgreSQL', docker: 'Docker', figma: 'Figma', 'design-systems': 'Design systems', kubernetes: 'Kubernetes', terraform: 'Terraform', aws: 'AWS', linux: 'Linux', sql: 'SQL', react: 'React', accessibility: 'Accessibility', storybook: 'Storybook', documentation: 'Documentation', pytorch: 'PyTorch', 'machine-learning': 'Machine learning' },
  role: { frontend: 'Frontend', backend: 'Backend', design: 'Design', devops: 'DevOps', data: 'Data', writing: 'Writing', 'ai-ml': 'AI / ML' },
  country: { BR: 'Brazil', DE: 'Germany', CA: 'Canada', GB: 'United Kingdom', FR: 'France' },
  source: { himalayas: 'Himalayas', jobicy: 'Jobicy' },
  workMode: { REMOTE: 'Remote', HYBRID: 'Hybrid', ON_SITE: 'On-site' },
  employmentType: { 'Full Time': 'Full time', Contract: 'Contract', 'Part Time': 'Part time' },
  seniority: { Junior: 'Junior', 'Mid-level': 'Mid-level', Senior: 'Senior' },
  domain: { TECHNICAL: 'Technical', UNKNOWN: 'Technical + unclassified', NON_TECHNICAL: 'Non-technical' },
};
const groupKeys = Object.keys(facetLabels);
const allowedParams = new Set(['q', 'skills', 'skillMode', 'country', 'role', 'source', 'domain', 'workMode', 'employmentType', 'seniority', 'worldwide', 'disclosed', 'minSalary', 'maxSalary', 'days', 'limit', 'cursor', 'sort']);

function badRequest(message) {
  return HttpResponse.json({ error: { code: 'INVALID_REQUEST', message } }, { status: 400 });
}

function validate(params, { filtersOnly = false } = {}) {
  const unknown = [...params.keys()].find((key) => !allowedParams.has(key) || (filtersOnly && ['limit', 'cursor', 'sort'].includes(key)));
  if (unknown) return 'Unknown query parameter.';
  if ((params.get('q') || '').length > 120) return 'Search query must be 120 characters or fewer.';
  for (const key of groupKeys) {
    const values = (params.get(key) || '').split(',').filter(Boolean);
    if (values.length > 20) return 'A filter can include at most 20 values.';
  }
  if (params.has('skillMode') && !['any', 'all'].includes(params.get('skillMode'))) return 'skillMode must be any or all.';
  if (params.has('worldwide') && params.get('worldwide') !== 'true') return 'worldwide must be true when supplied.';
  if (params.has('disclosed') && params.get('disclosed') !== 'true') return 'disclosed must be true when supplied.';
  if (params.has('days') && !['1', '3', '7', '14', '30'].includes(params.get('days'))) return 'days must be 1, 3, 7, 14, or 30.';
  for (const key of ['minSalary', 'maxSalary']) if (params.has(key) && !/^\d{1,12}(?:\.\d{1,2})?$/.test(params.get(key))) return `${key} must be a nonnegative amount with at most two decimal places.`;
  if (params.has('minSalary') && params.has('maxSalary') && Number(params.get('minSalary')) > Number(params.get('maxSalary'))) return 'minSalary cannot exceed maxSalary.';
  if (!filtersOnly) {
    if (params.has('sort') && !['newest', 'oldest'].includes(params.get('sort'))) return 'sort must be newest or oldest.';
    if (params.has('limit') && (!/^\d+$/.test(params.get('limit')) || Number(params.get('limit')) < 1 || Number(params.get('limit')) > 50)) return 'limit must be between 1 and 50.';
  }
  return null;
}

function selected(params, key) { return (params.get(key) || '').split(',').filter(Boolean); }
function salary(job, key) { return job[key] == null ? null : Number(job[key]); }

function matches(job, params, ignore = null) {
  const q = ignore === 'q' ? '' : (params.get('q') || '').trim().toLocaleLowerCase();
  if (q && !`${job.title} ${job.companyName} ${job.descriptionText}`.toLocaleLowerCase().includes(q)) return false;
  for (const key of groupKeys) {
    if (key === ignore) continue;
    let values = selected(params, key);
    if (key === 'domain' && !params.has('domain')) values = ['TECHNICAL', 'UNKNOWN'];
    if (key === 'skills' && values.length && params.get('skillMode') === 'all') {
      if (!values.every((value) => job.filter.skills.includes(value))) return false;
    } else if (values.length && !values.some((value) => job.filter[key].includes(value))) return false;
  }
  if (params.get('worldwide') === 'true' && !(job.workMode === 'REMOTE' && job.remoteScope === 'WORLDWIDE')) return false;
  if (params.get('disclosed') === 'true' && job.salaryMin == null && job.salaryMax == null) return false;
  const minSalary = params.has('minSalary') ? Number(params.get('minSalary')) : null;
  const maxSalary = params.has('maxSalary') ? Number(params.get('maxSalary')) : null;
  if ((minSalary !== null || maxSalary !== null) && job.salaryAnnualUsdMin == null && job.salaryAnnualUsdMax == null) return false;
  if (minSalary !== null && salary(job, 'salaryAnnualUsdMax') !== null && salary(job, 'salaryAnnualUsdMax') < minSalary) return false;
  if (maxSalary !== null && salary(job, 'salaryAnnualUsdMin') !== null && salary(job, 'salaryAnnualUsdMin') > maxSalary) return false;
  if (params.has('days')) {
    const age = (Date.now() - new Date(job.postedAt).getTime()) / 86400000;
    if (age > Number(params.get('days'))) return false;
  }
  return true;
}

function getFacets(params) {
  const options = {};
  for (const key of groupKeys) {
    const counts = new Map();
    previewJobs.filter((job) => matches(job, params, key)).forEach((job) => {
      job.filter[key].forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
    });
    options[key] = [...counts].map(([value, count]) => ({ value, label: facetLabels[key][value] || value, count }))
      .sort((left, right) => left.label.localeCompare(right.label));
  }
  return { total: previewJobs.filter((job) => matches(job, params)).length, options };
}

function cursorOffset(cursor) {
  if (!cursor) return 0;
  const match = /^jobs-(\d+)$/.exec(cursor);
  return match ? Number(match[1]) : -1;
}

const savedJobsStorageKey = 'devatlas:mock:saved-jobs';
function readSavedJobs(userId) {
  try {
    const state = JSON.parse(sessionStorage.getItem(savedJobsStorageKey) || '{}');
    return Array.isArray(state[userId]) ? state[userId] : [];
  } catch { return []; }
}
function writeSavedJobs(userId, jobs) {
  try {
    const state = JSON.parse(sessionStorage.getItem(savedJobsStorageKey) || '{}');
    state[userId] = jobs;
    sessionStorage.setItem(savedJobsStorageKey, JSON.stringify(state));
  } catch { /* Mock persistence is best effort when browser storage is unavailable. */ }
}
function authenticatedSession(request) {
  const session = getAuthSession();
  return session && request.headers.get('Authorization') === `Bearer ${session.accessToken}` ? session : null;
}
function unauthorized() {
  return HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } }, { status: 401 });
}
function publicSavedItem(item) {
  const job = { ...item.job };
  delete job.filter;
  return { ...job, savedAt: item.savedAt, isAvailable: previewJobs.some(candidate => candidate.id === item.id) };
}

export const jobsFixtureHandlers = [
  http.get('*/api/v1/jobs/saved/status', async ({ request }) => {
    const session = authenticatedSession(request);
    if (!session) return unauthorized();
    const ids = new URL(request.url).searchParams.get('ids')?.split(',') || [];
    if (!ids.length || ids.length > 50 || ids.some(id => !/^\d+$/.test(id))) return badRequest('ids must contain between 1 and 50 decimal job IDs.');
    const saved = new Set(readSavedJobs(session.userId).map(item => item.id));
    return HttpResponse.json({ savedIds: [...new Set(ids)].filter(id => saved.has(id)) });
  }),
  http.get('*/api/v1/jobs/saved', async ({ request }) => {
    const session = authenticatedSession(request);
    if (!session) return unauthorized();
    const params = new URL(request.url).searchParams;
    const rawLimit = params.get('limit');
    const limit = rawLimit == null ? 20 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) return badRequest('limit must be between 1 and 50.');
    const before = params.get('before');
    const offset = before == null ? 0 : /^saved-page-(\d+)$/.test(before) ? Number(before.slice(11)) : -1;
    if (offset < 0) return badRequest('before cursor is invalid.');
    const saved = readSavedJobs(session.userId).sort((left, right) => Date.parse(right.savedAt) - Date.parse(left.savedAt));
    const page = saved.slice(offset, offset + limit);
    const nextOffset = offset + page.length;
    return HttpResponse.json({ items: page.map(publicSavedItem), nextBefore: nextOffset < saved.length ? `saved-page-${nextOffset}` : null });
  }),
  http.put('*/api/v1/jobs/:id/save', async ({ request, params }) => {
    const session = authenticatedSession(request);
    if (!session) return unauthorized();
    if (!/^\d+$/.test(params.id)) return badRequest('Job ID must be a decimal string.');
    const job = previewJobs.find(item => item.id === params.id);
    if (!job) return HttpResponse.json({ error: { code: 'JOB_NOT_FOUND', message: 'This job is no longer available.' } }, { status: 404 });
    const saved = readSavedJobs(session.userId);
    if (!saved.some(item => item.id === params.id)) saved.unshift({ id: params.id, savedAt: new Date().toISOString(), job: { ...job } });
    writeSavedJobs(session.userId, saved);
    return HttpResponse.json({ id: params.id, saved: true });
  }),
  http.delete('*/api/v1/jobs/:id/save', async ({ request, params }) => {
    const session = authenticatedSession(request);
    if (!session) return unauthorized();
    if (!/^\d+$/.test(params.id)) return badRequest('Job ID must be a decimal string.');
    writeSavedJobs(session.userId, readSavedJobs(session.userId).filter(item => item.id !== params.id));
    return HttpResponse.json({ id: params.id, saved: false });
  }),
  http.get('*/api/v1/jobs/filters', async ({ request }) => {
    await delay(180);
    const params = new URL(request.url).searchParams;
    const invalid = validate(params, { filtersOnly: true });
    if (invalid) return badRequest(invalid);
    return HttpResponse.json(getFacets(params));
  }),
  http.get('*/api/v1/jobs/:id', async ({ params }) => {
    if (!/^\d+$/.test(params.id)) return;
    await delay(180);
    const job = previewJobs.find((item) => item.id === params.id);
    if (!job) return HttpResponse.json({ error: { code: 'JOB_NOT_FOUND', message: 'This job is no longer available.' } }, { status: 404 });
    const details = { ...job };
    delete details.filter;
    return HttpResponse.json(details);
  }),
  http.get('*/api/v1/jobs', async ({ request }) => {
    await delay(220);
    const params = new URL(request.url).searchParams;
    const invalid = validate(params);
    if (invalid) return badRequest(invalid);
    const limit = Number(params.get('limit') || 20);
    const offset = cursorOffset(params.get('cursor'));
    if (offset < 0) return badRequest('Cursor is invalid.');
    const sort = params.get('sort') || 'newest';
    const items = previewJobs.filter((job) => matches(job, params))
      .sort((left, right) => (sort === 'oldest' ? 1 : -1) * (new Date(left.postedAt) - new Date(right.postedAt)));
    const page = items.slice(offset, offset + limit).map((job) => {
      const item = { ...job };
      delete item.filter;
      return item;
    });
    const nextOffset = offset + page.length;
    return HttpResponse.json({ items: page, nextCursor: nextOffset < items.length ? `jobs-${nextOffset}` : null });
  }),
];
