import { http, HttpResponse } from 'msw';

const AUTH_ME = '*/v1/auth/me';
const USERS = '*/v1/admin/users';
const COMPANIES = '*/v1/admin/companies';
const TECHNOLOGIES = '*/v1/admin/technologies';
const CAREER_ROLES = '*/v1/admin/career-roles';
const RESOURCE_REVIEWS = '*/v1/map/resource-reviews';
const RESOURCE_DECISION = '*/v1/map/resource-submissions/:resourceId/decision';
const iso = (daysAgo = 1) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();

let users = [
  { userId: 'mock-user-1', email: 'aisha@example.com', role: 'learner', isActive: true, isGuest: false, createdAt: iso(30), profile: { fullName: 'Aisha Mehta' }, emailVerifiedAt: iso(30), lastLoginAt: iso(1), profileDetails: { profileId: 'mock-profile-1', fullName: 'Aisha Mehta', countryCode: 'IND', major: 'Computer Science', headline: 'Frontend developer', bio: null, avatarUrl: null, experienceLevel: 'intermediate', yearsOfExperience: 2, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: iso(2) } },
  { userId: 'mock-user-2', email: 'daniel@example.com', role: 'recruiter', isActive: true, isGuest: false, createdAt: iso(25), profile: { fullName: 'Daniel Kim' }, emailVerifiedAt: iso(24), lastLoginAt: iso(2), profileDetails: { profileId: 'mock-profile-2', fullName: 'Daniel Kim', countryCode: 'USA', major: 'Information Systems', headline: 'Talent partner', bio: null, avatarUrl: null, experienceLevel: 'intermediate', yearsOfExperience: 4, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: iso(3) } },
  { userId: 'mock-user-3', email: 'sara@example.com', role: 'advisor', isActive: true, isGuest: false, createdAt: iso(18), profile: { fullName: 'Sara Roberts' }, emailVerifiedAt: iso(18), lastLoginAt: iso(4), profileDetails: { profileId: 'mock-profile-3', fullName: 'Sara Roberts', countryCode: 'GBR', major: 'Software Engineering', headline: null, bio: null, avatarUrl: null, experienceLevel: 'senior', yearsOfExperience: 8, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: iso(4) } },
  { userId: 'mock-user-4', email: 'marcus@example.com', role: 'administrator', isActive: true, isGuest: false, createdAt: iso(15), profile: { fullName: 'Marcus Patel' }, emailVerifiedAt: iso(15), lastLoginAt: iso(1), profileDetails: { profileId: 'mock-profile-4', fullName: 'Marcus Patel', countryCode: 'USA', major: 'Computer Science', headline: 'Platform administrator', bio: null, avatarUrl: null, experienceLevel: 'senior', yearsOfExperience: 10, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: iso(1) } },
  { userId: 'mock-user-5', email: 'emma@example.com', role: 'learner', isActive: false, isGuest: false, createdAt: iso(8), profile: { fullName: 'Emma Lin' }, emailVerifiedAt: null, lastLoginAt: iso(20), profileDetails: { profileId: 'mock-profile-5', fullName: 'Emma Lin', countryCode: 'CAN', major: 'Data Science', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: iso(7) } },
  { userId: 'mock-user-6', email: null, role: 'learner', isActive: true, isGuest: true, createdAt: iso(3), profile: null, emailVerifiedAt: null, lastLoginAt: iso(1), profileDetails: null },
];
let companies = [
  { companyId: 1, name: 'Northstar Labs', slug: 'northstar-labs', logoUrl: null, websiteUrl: 'https://example.com', industry: 'Technology', isVerified: true, recruiterCount: 1, createdAt: iso(40), updatedAt: iso(1), recruiters: [{ userId: 'mock-user-2', email: 'daniel@example.com', isActive: true, profile: { fullName: 'Daniel Kim' } }] },
  { companyId: 2, name: 'Pioneer Analytics', slug: 'pioneer-analytics', logoUrl: null, websiteUrl: null, industry: 'Analytics', isVerified: false, recruiterCount: 0, createdAt: iso(20), updatedAt: iso(5), recruiters: [] },
];
let technologies = [
  { techId: 1, name: 'React', category: 'framework', slug: 'react', inUse: true },
  { techId: 2, name: 'TypeScript', category: 'language', slug: 'typescript', inUse: true },
  { techId: 3, name: 'SQLite', category: 'database', slug: 'sqlite', inUse: false },
  { techId: 4, name: 'Kubernetes', category: 'platform', slug: 'kubernetes', inUse: false },
];
let careerRoles = [
  { roleId: 1, name: 'Frontend Developer', slug: 'frontend-developer', inUse: true },
  { roleId: 2, name: 'Backend Developer', slug: 'backend-developer', inUse: true },
  { roleId: 3, name: 'Data Analyst', slug: 'data-analyst', inUse: false },
];
let submissions = [
  { resourceId: 'mock-resource-1', station: { stationId: 'react', title: 'React' }, title: 'React Documentation', url: 'https://react.dev/', resourceType: 'documentation', description: 'Official React documentation.', submittedBy: { userId: 'mock-user-1', displayName: 'Aisha Mehta' }, submittedAt: iso(4) },
  { resourceId: 'mock-resource-2', station: { stationId: 'typescript', title: 'TypeScript' }, title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/', resourceType: 'documentation', description: null, submittedBy: { userId: 'mock-user-3', displayName: 'Sara Roberts' }, submittedAt: iso(2) },
];
let nextCompanyId = 3;
let nextTechId = 5;
let nextRoleId = 4;

function apiError(status, code, message, details = null) {
  return HttpResponse.json({ error: { code, message, details } }, { status });
}
function readMockSession() {
  try { return JSON.parse(globalThis.sessionStorage?.getItem('devatlas:mock-session') || 'null'); }
  catch { return null; }
}
function hasAdmin() { return readMockSession()?.user?.role === 'administrator'; }
function authFailure() { return apiError(401, 'UNAUTHORIZED', 'Authentication is required.'); }
function permissionFailure() { return apiError(403, 'INSUFFICIENT_PERMISSION', 'You are not allowed to perform this action.'); }
function paginated(items, url) {
  const page = Math.max(1, Number(url.searchParams.get('page') || 1));
  const limit = Math.max(1, Number(url.searchParams.get('limit') || 20));
  const totalPages = Math.ceil(items.length / limit);
  return { items: items.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: items.length, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 } };
}
function slugify(value) { return value.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''); }
function normalizeRoleName(value) { return typeof value === 'string' ? value.normalize('NFKC').replace(/\s+/g, ' ').trim() : ''; }
const COMPANY_SLUG_PATTERN = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u;
function userSummary(user) { const { profileDetails: _profileDetails, ...summary } = user; return summary; }
function companySummary(company) { const { recruiters: _recruiters, ...summary } = company; return summary; }
function techSummary(technology) { const { inUse: _inUse, ...summary } = technology; return summary; }
function roleSummary(role) { const { inUse: _inUse, ...summary } = role; return summary; }
function guarded(handler) { return (...args) => hasAdmin() ? handler(...args) : readMockSession() ? permissionFailure() : authFailure(); }

export const adminHandlers = [
  http.get(AUTH_ME, () => {
    const session = readMockSession();
    if (!session?.user) return authFailure();
    return HttpResponse.json({ user: { userId: session.user.id, role: session.user.role || 'learner', email: session.user.email || null, emailVerified: Boolean(session.user.emailVerified), hasProfile: !session.requiresOnboarding, providers: ['email'], lastLoginAt: iso(0), createdAt: iso(30) } });
  }),
  http.get(USERS, guarded(({ request }) => {
    const url = new URL(request.url); let records = [...users];
    const search = url.searchParams.get('search')?.toLowerCase(); const role = url.searchParams.get('role'); const isActive = url.searchParams.get('isActive'); const isGuest = url.searchParams.get('isGuest');
    if (search) records = records.filter((user) => `${user.email || ''} ${user.profile?.fullName || ''}`.toLowerCase().includes(search));
    if (role) records = records.filter((user) => user.role === role);
    if (isActive) records = records.filter((user) => user.isActive === (isActive === 'true'));
    if (isGuest) records = records.filter((user) => user.isGuest === (isGuest === 'true'));
    records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const result = paginated(records, url);
    return HttpResponse.json({ users: result.items.map(userSummary), pagination: result.pagination });
  })),
  http.get('*/v1/admin/users/:userId', guarded(({ params }) => {
    const user = users.find((item) => item.userId === params.userId);
    if (!user) return apiError(404, 'USER_NOT_FOUND', 'User was not found.');
    const { profileDetails, ...summary } = user;
    return HttpResponse.json({ user: { ...summary, profile: profileDetails } });
  })),
  http.patch('*/v1/admin/users/:userId/role', guarded(async ({ params, request }) => {
    const user = users.find((item) => item.userId === params.userId); const body = await request.json().catch(() => ({}));
    if (!user) return apiError(404, 'USER_NOT_FOUND', 'User was not found.');
    if (user.isGuest) return apiError(409, 'GUEST_ROLE_ASSIGNMENT_FORBIDDEN', 'Guest accounts cannot receive an operational role.');
    if (user.role === 'administrator' && user.isActive && body.role !== 'administrator' && users.filter((item) => item.role === 'administrator' && item.isActive).length <= 1) return apiError(409, 'LAST_ACTIVE_ADMINISTRATOR', 'The last active administrator cannot be assigned another role.');
    const changed = user.role !== body.role; user.role = body.role;
    if (changed && body.role !== 'recruiter') {
      companies.forEach((item) => { item.recruiters = item.recruiters.filter((recruiter) => recruiter.userId !== user.userId); item.recruiterCount = item.recruiters.length; });
    }
    return HttpResponse.json({ user: { userId: user.userId, email: user.email, role: user.role, isGuest: user.isGuest, isActive: user.isActive }, changed });
  })),
  http.patch('*/v1/admin/users/:userId/status', guarded(async ({ params, request }) => {
    const user = users.find((item) => item.userId === params.userId); const body = await request.json().catch(() => ({}));
    if (!user) return apiError(404, 'USER_NOT_FOUND', 'User was not found.');
    if (user.role === 'administrator' && user.isActive && body.isActive === false && users.filter((item) => item.role === 'administrator' && item.isActive).length <= 1) return apiError(409, 'LAST_ACTIVE_ADMINISTRATOR', 'The last active administrator cannot be deactivated.');
    const changed = user.isActive !== body.isActive; user.isActive = body.isActive;
    return HttpResponse.json({ user: { userId: user.userId, email: user.email, role: user.role, isGuest: user.isGuest, isActive: user.isActive }, changed });
  })),
  http.patch('*/v1/admin/users/:userId/company', guarded(async ({ params, request }) => {
    const user = users.find((item) => item.userId === params.userId); const body = await request.json().catch(() => ({}));
    if (!user) return apiError(404, 'USER_NOT_FOUND', 'User was not found.');
    if (user.role !== 'recruiter') return apiError(409, 'USER_NOT_RECRUITER', 'Only a user with the recruiter role can be assigned to a company.');
    const company = body.companySlug == null ? null : companies.find((item) => item.slug === body.companySlug);
    if (body.companySlug && !company) return apiError(404, 'COMPANY_NOT_FOUND', 'Company was not found.');
    const current = companies.find((item) => item.recruiters.some((recruiter) => recruiter.userId === user.userId));
    const changed = (current?.companyId ?? null) !== (company?.companyId ?? null);
    if (changed) {
      companies.forEach((item) => { item.recruiters = item.recruiters.filter((recruiter) => recruiter.userId !== user.userId); item.recruiterCount = item.recruiters.length; });
      if (company) { company.recruiters.push({ userId: user.userId, email: user.email, isActive: user.isActive, profile: { fullName: user.profile?.fullName || '' } }); company.recruiterCount = company.recruiters.length; }
    }
    return HttpResponse.json({ user: { userId: user.userId, email: user.email, role: user.role, isGuest: user.isGuest, isActive: user.isActive }, company: company ? { companyId: company.companyId, name: company.name, slug: company.slug } : null, changed });
  })),
  http.get(COMPANIES, guarded(({ request }) => {
    const url = new URL(request.url); let records = [...companies]; const search = url.searchParams.get('search')?.toLowerCase(); const industry = url.searchParams.get('industry')?.toLowerCase(); const verified = url.searchParams.get('isVerified');
    if (search) records = records.filter((item) => `${item.name} ${item.slug}`.toLowerCase().includes(search));
    if (industry) records = records.filter((item) => item.industry?.toLowerCase() === industry);
    if (verified) records = records.filter((item) => item.isVerified === (verified === 'true'));
    records.sort((a, b) => b.createdAt.localeCompare(a.createdAt)); const result = paginated(records, url);
    return HttpResponse.json({ companies: result.items.map(companySummary), pagination: result.pagination });
  })),
  http.get('*/v1/admin/companies/:companySlug', guarded(({ params }) => {
    const company = companies.find((item) => item.slug === params.companySlug);
    return company ? HttpResponse.json({ company }) : apiError(404, 'COMPANY_NOT_FOUND', 'Company was not found.');
  })),
  http.post(COMPANIES, guarded(async ({ request }) => {
    const body = await request.json().catch(() => ({})); const slug = slugify(body.name || 'company');
    if (companies.some((item) => item.slug === slug)) return apiError(409, 'COMPANY_ALREADY_EXISTS', 'A company with that name already exists.');
    const company = { companyId: nextCompanyId++, name: body.name, slug, logoUrl: body.logoUrl ?? null, websiteUrl: body.websiteUrl ?? null, industry: body.industry ?? null, isVerified: body.isVerified ?? true, recruiterCount: 0, createdAt: iso(0), updatedAt: iso(0), recruiters: [] };
    companies.unshift(company); return HttpResponse.json({ company: companySummary(company) }, { status: 201 });
  })),
  http.patch('*/v1/admin/companies/:companySlug', guarded(async ({ params, request }) => {
    const company = companies.find((item) => item.slug === params.companySlug); const body = await request.json().catch(() => ({}));
    if (!company) return apiError(404, 'COMPANY_NOT_FOUND', 'Company was not found.');
    const changed = Object.entries(body).some(([key, value]) => company[key] !== value);
    Object.assign(company, body, { updatedAt: changed ? iso(0) : company.updatedAt });
    return HttpResponse.json({ company: companySummary(company), changed });
  })),
  http.delete('*/v1/admin/companies/:companySlug', guarded(({ params }) => {
    const companySlug = String(params.companySlug || '').trim().toLowerCase();
    if (companySlug.length < 1 || companySlug.length > 150 || !COMPANY_SLUG_PATTERN.test(companySlug)) {
      return apiError(400, 'VALIDATION_ERROR', 'Invalid company slug.', [{ path: 'params.companySlug', message: 'Company slug format is invalid.' }]);
    }
    const index = companies.findIndex((item) => item.slug === companySlug);
    if (index < 0) return apiError(404, 'COMPANY_NOT_FOUND', 'Company was not found.');
    const [company] = companies.splice(index, 1);
    const recruiterCount = company.recruiterCount ?? company.recruiters?.length ?? 0;
    return HttpResponse.json({ company: { ...companySummary(company), recruiterCount }, deleted: true });
  })),
  http.get(TECHNOLOGIES, guarded(({ request }) => {
    const url = new URL(request.url); let records = [...technologies]; const search = url.searchParams.get('search')?.toLowerCase();
    if (search) records = records.filter((item) => `${item.name} ${item.slug}`.toLowerCase().includes(search));
    records.sort((a, b) => a.name.localeCompare(b.name)); return HttpResponse.json({ technologies: records.slice(0, Number(url.searchParams.get('limit') || 20)).map(techSummary) });
  })),
  http.post(TECHNOLOGIES, guarded(async ({ request }) => {
    const body = await request.json().catch(() => ({})); const slug = slugify(body.name || 'technology');
    if (technologies.some((item) => item.slug === slug)) return apiError(409, 'TECHNOLOGY_ALREADY_EXISTS', 'Technology already exists.');
    const technology = { techId: nextTechId++, name: body.name, category: body.category, slug, inUse: false }; technologies.push(technology);
    return HttpResponse.json({ technology: techSummary(technology) }, { status: 201 });
  })),
  http.patch('*/v1/admin/technologies/:technologyId', guarded(async ({ params, request }) => {
    const technology = technologies.find((item) => item.techId === Number(params.technologyId)); const body = await request.json().catch(() => ({}));
    if (!technology) return apiError(404, 'TECHNOLOGY_NOT_FOUND', 'Technology was not found.');
    const changesIdentity = (body.name && body.name !== technology.name) || (body.category && body.category !== technology.category);
    if (technology.inUse && changesIdentity) return apiError(409, 'TECHNOLOGY_IN_USE', 'Technology identity cannot be changed because it is referenced.', { usage: { isReferenced: true, surveyResponses: true } });
    const slug = body.name ? slugify(body.name) : technology.slug;
    if (technologies.some((item) => item !== technology && item.slug === slug)) return apiError(409, 'TECHNOLOGY_ALREADY_EXISTS', 'Technology already exists.');
    const changed = Object.entries(body).some(([key, value]) => technology[key] !== value); Object.assign(technology, body, { slug });
    return HttpResponse.json({ technology: techSummary(technology), changed });
  })),
  http.delete('*/v1/admin/technologies/:technologyId', guarded(({ params }) => {
    const index = technologies.findIndex((item) => item.techId === Number(params.technologyId));
    if (index < 0) return apiError(404, 'TECHNOLOGY_NOT_FOUND', 'Technology was not found.');
    if (technologies[index].inUse) return apiError(409, 'TECHNOLOGY_IN_USE', 'Technology cannot be deleted because it is referenced.', { usage: { isReferenced: true, surveyResponses: true } });
    const [technology] = technologies.splice(index, 1); return HttpResponse.json({ technology: techSummary(technology), deleted: true });
  })),
  http.get(CAREER_ROLES, guarded(({ request }) => {
    const url = new URL(request.url); let records = [...careerRoles]; const search = url.searchParams.get('search')?.toLowerCase();
    if (search) records = records.filter((item) => item.name.toLowerCase().includes(search));
    records.sort((a, b) => a.name.localeCompare(b.name)); const result = paginated(records, url);
    return HttpResponse.json({ careerRoles: result.items.map(roleSummary), pagination: result.pagination });
  })),
  http.post(CAREER_ROLES, guarded(async ({ request }) => {
    const body = await request.json().catch(() => ({})); const slug = slugify(body.name || 'role');
    if (careerRoles.some((item) => item.slug === slug)) return apiError(409, 'CAREER_ROLE_ALREADY_EXISTS', 'Career role already exists.');
    const careerRole = { roleId: nextRoleId++, name: body.name, slug, inUse: false }; careerRoles.push(careerRole);
    return HttpResponse.json({ careerRole: roleSummary(careerRole) }, { status: 201 });
  })),
  http.patch('*/v1/admin/career-roles/:roleId', guarded(async ({ params, request }) => {
    const roleId = Number(params.roleId);
    if (!Number.isInteger(roleId) || roleId < 1) {
      return apiError(400, 'VALIDATION_ERROR', 'Invalid career role ID.', [{ path: 'params.roleId', message: 'roleId must be a positive integer.' }]);
    }
    const careerRole = careerRoles.find((item) => item.roleId === roleId);
    if (!careerRole) return apiError(404, 'CAREER_ROLE_NOT_FOUND', 'Career role was not found.');
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return apiError(400, 'INVALID_JSON', 'Request body must be a JSON object.');
    const extraKeys = Object.keys(body).filter((key) => key !== 'name');
    if (extraKeys.length > 0) {
      return apiError(400, 'VALIDATION_ERROR', 'Invalid request body.', [{ path: 'body', message: `Unrecognized key(s): ${extraKeys.join(', ')}.` }]);
    }
    const name = normalizeRoleName(body.name);
    if (name.length < 2 || name.length > 150 || !/[\p{L}\p{N}]/u.test(name)) {
      return apiError(400, 'VALIDATION_ERROR', 'Invalid request body.', [{ path: 'body.name', message: 'Name must be 2–150 characters and contain at least one letter or number.' }]);
    }
    if (name === careerRole.name) return HttpResponse.json({ careerRole: roleSummary(careerRole), changed: false });
    if (careerRole.inUse) {
      return apiError(409, 'CAREER_ROLE_IN_USE', 'Career role is referenced and cannot be renamed.', {
        usage: { isReferenced: true, profiles: 2, surveyResponses: 0, mapLines: 1, jobs: 0 },
      });
    }
    const slug = slugify(name);
    if (careerRoles.some((item) => item !== careerRole && (item.name.toLowerCase() === name.toLowerCase() || item.slug === slug))) {
      return apiError(409, 'CAREER_ROLE_ALREADY_EXISTS', 'A career role with that name or slug already exists.');
    }
    careerRole.name = name;
    careerRole.slug = slug;
    return HttpResponse.json({ careerRole: roleSummary(careerRole), changed: true });
  })),
  http.delete('*/v1/admin/career-roles/:roleId', guarded(({ params }) => {
    const index = careerRoles.findIndex((item) => item.roleId === Number(params.roleId));
    if (index < 0) return apiError(404, 'CAREER_ROLE_NOT_FOUND', 'Career role was not found.');
    if (careerRoles[index].inUse) return apiError(409, 'CAREER_ROLE_IN_USE', 'Career role cannot be deleted because it is referenced.', { usage: { isReferenced: true, profiles: true, surveyResponses: false, mapLines: true, jobs: false } });
    const [careerRole] = careerRoles.splice(index, 1); return HttpResponse.json({ careerRole: roleSummary(careerRole), deleted: true });
  })),
  http.get(RESOURCE_REVIEWS, guarded(({ request }) => {
    const url = new URL(request.url); let records = [...submissions]; const stationId = url.searchParams.get('stationId');
    if (stationId) records = records.filter((item) => item.station.stationId === stationId);
    records.sort((a, b) => a.submittedAt.localeCompare(b.submittedAt)); const result = paginated(records, url);
    return HttpResponse.json({ submissions: result.items, pagination: result.pagination });
  })),
  http.post(RESOURCE_DECISION, guarded(async ({ params, request }) => {
    const body = await request.json().catch(() => ({})); const index = submissions.findIndex((item) => item.resourceId === params.resourceId);
    if (index < 0) return apiError(404, 'RESOURCE_SUBMISSION_NOT_FOUND', 'Resource submission was not found or is already reviewed.');
    const [item] = submissions.splice(index, 1); const submission = { resourceId: item.resourceId, stationId: item.station.stationId, status: body.decision, displayOrder: body.decision === 'approved' ? 4 : null, rejectionReason: body.reason || null, reviewedBy: 'mock-admin', reviewedAt: iso(0) };
    return HttpResponse.json({ submission });
  })),
];
