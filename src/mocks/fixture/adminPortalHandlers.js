import { http, HttpResponse } from 'msw';
import { getBackendMapCapabilities } from '../../shared/auth/backendPolicy';
import { fixtureData, fixtureScenario, readStored, selectedScenario, sessionKey } from './scenarios';
import { adminJobsFixtureHandlers } from './adminJobsHandlers';

const ADMIN = '*/api/v1/admin';
const now = '2026-12-16T12:00:00.000Z';
const users = [
  { userId: '10000000-0000-4000-8000-000000000001', email: 'nour@example.test', role: 'learner', isActive: true, isGuest: false, createdAt: '2026-12-14T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000001', fullName: 'Nour Ibrahim', countryCode: 'EGY', major: 'Computer Science', headline: 'Frontend developer', bio: 'Building web apps.', avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000002', email: 'sara@example.test', role: 'learner', isActive: true, isGuest: false, createdAt: '2026-12-13T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000002', fullName: 'Sara Hassan', countryCode: 'EGY', major: 'Information Systems', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000003', email: 'omar@example.test', role: 'learner', isActive: true, isGuest: false, createdAt: '2026-12-12T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000003', fullName: 'Omar Ali', countryCode: 'EGY', major: 'Software Engineering', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000004', email: 'layla@example.test', role: 'learner', isActive: false, isGuest: false, createdAt: '2026-12-11T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000004', fullName: 'Layla Mostafa', countryCode: 'EGY', major: 'Computer Science', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000005', email: 'admin@devatlas.test', role: 'administrator', isActive: true, isGuest: false, createdAt: '2026-12-10T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000005', fullName: 'Nour Ibrahim', countryCode: 'EGY', major: 'Computer Science', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000006', email: 'mariam@example.test', role: 'advisor', isActive: true, isGuest: false, createdAt: '2026-12-09T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000006', fullName: 'Mariam Adel', countryCode: 'EGY', major: 'Data Science', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000007', email: 'youssef@example.test', role: 'advisor', isActive: true, isGuest: false, createdAt: '2026-12-08T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000007', fullName: 'Youssef Samir', countryCode: 'EGY', major: 'Computer Science', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000008', email: 'salma@example.test', role: 'recruiter', isActive: true, isGuest: false, companySlug: 'meta', createdAt: '2026-12-07T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000008', fullName: 'Salma Fathy', countryCode: 'EGY', major: 'Human Resources', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000009', email: 'karim@example.test', role: 'recruiter', isActive: true, isGuest: false, companySlug: 'google', createdAt: '2026-12-06T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000009', fullName: 'Karim Nabil', countryCode: 'EGY', major: 'Business Administration', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
  { userId: '10000000-0000-4000-8000-000000000010', email: 'mina@example.test', role: 'recruiter', isActive: false, isGuest: false, createdAt: '2026-12-05T09:00:00.000Z', profile: { profileId: '20000000-0000-4000-8000-000000000010', fullName: 'Mina George', countryCode: 'EGY', major: 'Business Administration', headline: null, bio: null, avatarUrl: null, experienceLevel: 'beginner', yearsOfExperience: 0, githubUrl: null, linkedinUrl: null, portfolioUrl: null, updatedAt: now } },
];

const companies = [
  { companyId: 1, name: 'Meta', slug: 'meta', logoUrl: null, websiteUrl: 'https://meta.com', industry: 'Technology', isVerified: true, recruiterCount: 1, createdAt: now, updatedAt: now },
  { companyId: 2, name: 'Google', slug: 'google', logoUrl: null, websiteUrl: 'https://google.com', industry: 'Technology', isVerified: true, recruiterCount: 1, createdAt: now, updatedAt: now },
  { companyId: 3, name: 'Nile Analytics', slug: 'nile-analytics', logoUrl: null, websiteUrl: null, industry: 'Analytics', isVerified: false, recruiterCount: 0, createdAt: now, updatedAt: now },
];

const careerRoles = [
  { roleId: 5, name: 'Backend Developer', slug: 'backend-developer' },
  { roleId: 8, name: 'Frontend Developer', slug: 'frontend-developer' },
  { roleId: 12, name: 'Data Analyst', slug: 'data-analyst' },
  { roleId: 16, name: 'DevOps Engineer', slug: 'devops-engineer' },
  { roleId: 19, name: 'AI Engineer', slug: 'ai-engineer' },
];

const technologies = [
  { techId: 1, name: 'JavaScript', category: 'language', slug: 'javascript' },
  { techId: 2, name: 'Python', category: 'language', slug: 'python' },
  { techId: 3, name: 'PostgreSQL', category: 'database', slug: 'postgresql' },
  { techId: 4, name: 'React', category: 'framework', slug: 'react' },
];

const auditLogs = [
  { logId: '30000000-0000-4000-8000-000000000001', actor: { userId: users[4].userId, fullName: users[4].profile.fullName }, action: 'company.updated', target: { type: 'company', id: '1' }, outcome: 'success', createdAt: '2026-12-16T11:10:00.000Z', metadata: { slug: 'meta', changes: { industry: { previous: 'Social Media', new: 'Technology' } } } },
  { logId: '30000000-0000-4000-8000-000000000002', actor: { userId: users[4].userId, fullName: users[4].profile.fullName }, action: 'user.role_changed', target: { type: 'user', id: users[0].userId }, outcome: 'success', createdAt: '2026-12-16T10:42:00.000Z', metadata: { previousRole: 'learner', newRole: 'advisor', reason: 'Assigned to review learning resources.' } },
  { logId: '30000000-0000-4000-8000-000000000003', actor: { userId: users[4].userId, fullName: users[4].profile.fullName }, action: 'resource.review_decided', target: { type: 'resource_submission', id: '55555555-5555-4555-8555-555555555555' }, outcome: 'success', createdAt: '2026-12-16T09:25:00.000Z', metadata: { decision: 'approved', stationId: 'http-web', rejectionReason: null } },
  { logId: '30000000-0000-4000-8000-000000000004', actor: { userId: users[4].userId, fullName: users[4].profile.fullName }, action: 'technology.created', target: { type: 'technology', id: '5' }, outcome: 'success', createdAt: '2026-12-15T16:05:00.000Z', metadata: { name: 'TypeScript', category: 'language', slug: 'typescript' } },
  { logId: '30000000-0000-4000-8000-000000000005', actor: { userId: users[4].userId, fullName: users[4].profile.fullName }, action: 'user.status_changed', target: { type: 'user', id: users[9].userId }, outcome: 'success', createdAt: '2026-12-15T14:31:00.000Z', metadata: { previousIsActive: true, newIsActive: false, revokedSessionCount: 1 } },
  { logId: '30000000-0000-4000-8000-000000000006', actor: { userId: users[4].userId, fullName: users[4].profile.fullName }, action: 'company.created', target: { type: 'company', id: '3' }, outcome: 'success', createdAt: '2026-12-14T10:15:00.000Z', metadata: { name: 'Nile Analytics', slug: 'nile-analytics', isVerified: false } },
  { logId: '30000000-0000-4000-8000-000000000007', actor: { userId: users[4].userId, fullName: users[4].profile.fullName }, action: 'career_role.created', target: { type: 'career_role', id: '19' }, outcome: 'success', createdAt: '2026-12-13T13:45:00.000Z', metadata: { name: 'AI Engineer', slug: 'ai-engineer' } },
  { logId: '30000000-0000-4000-8000-000000000008', actor: { userId: users[4].userId, fullName: users[4].profile.fullName }, action: 'user.company_changed', target: { type: 'user', id: users[8].userId }, outcome: 'failure', createdAt: '2026-12-12T08:20:00.000Z', metadata: null },
];

const errorResponse = (status, code, message, details) => HttpResponse.json(
  { error: { code, message, ...(details === undefined ? {} : { details }) } },
  { status },
);
const notFound = (code, message) => errorResponse(404, code, message);

function adminError(request) {
  const session = readStored(sessionKey);
  if (!session || request.headers.get('Authorization') !== `Bearer ${session.accessToken}`) {
    return errorResponse(401, 'UNAUTHORIZED', 'Sign in to continue.');
  }
  if (session.user?.role !== 'administrator') {
    return errorResponse(403, 'INSUFFICIENT_PERMISSION', 'Administrator access is required.');
  }
  return null;
}

function mapPermissionError(request, permission) {
  const session = readStored(sessionKey);
  if (!session || request.headers.get('Authorization') !== `Bearer ${session.accessToken}`) {
    return errorResponse(401, 'UNAUTHORIZED', 'Sign in to continue.');
  }
  if (!getBackendMapCapabilities(session.user?.role).includes(permission)) {
    return errorResponse(403, 'INSUFFICIENT_PERMISSION', 'Your account cannot perform this action.');
  }
  return null;
}

function pageResult(items, url, maxLimit = 50) {
  const params = url.searchParams;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(params.get('limit')) || 20));
  const total = items.length;
  const totalPages = Math.ceil(total / limit);
  return {
    items: items.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1 && total > 0 },
  };
}

function listUsers(request) {
  const denied = adminError(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const params = url.searchParams;
  const search = (params.get('search') || '').toLowerCase();
  const filtered = users.filter((user) =>
    (!search || `${user.email} ${user.profile?.fullName || ''}`.toLowerCase().includes(search))
    && (!params.has('role') || user.role === params.get('role'))
    && (!params.has('isActive') || String(user.isActive) === params.get('isActive'))
    && (!params.has('isGuest') || String(user.isGuest) === params.get('isGuest')));
  const result = pageResult(filtered, url);
  return HttpResponse.json({ users: result.items.map(userSummary), pagination: result.pagination });
}

function userSummary(user) {
  return {
    userId: user.userId, email: user.email, role: user.role, isActive: user.isActive,
    isGuest: user.isGuest, createdAt: user.createdAt,
    profile: user.profile ? { fullName: user.profile.fullName } : null,
  };
}

function refreshCompanyCounts() {
  companies.forEach((company) => {
    company.recruiterCount = users.filter((user) => user.role === 'recruiter' && user.companySlug === company.slug).length;
  });
}

function listCompanies(request) {
  const denied = adminError(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const params = url.searchParams;
  const search = (params.get('search') || '').toLowerCase();
  const filtered = companies.filter((company) =>
    (!search || `${company.name} ${company.slug}`.toLowerCase().includes(search))
    && (!params.has('industry') || company.industry?.toLowerCase() === params.get('industry').toLowerCase())
    && (!params.has('isVerified') || String(company.isVerified) === params.get('isVerified')));
  const result = pageResult(filtered, url);
  return HttpResponse.json({ companies: result.items, pagination: result.pagination });
}

function listCareerRoles(request) {
  const denied = adminError(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const search = (url.searchParams.get('search') || '').toLowerCase();
  const result = pageResult(careerRoles.filter((role) => role.name.toLowerCase().includes(search)), url);
  return HttpResponse.json({ careerRoles: result.items, pagination: result.pagination });
}

function listTechnologies(request) {
  const denied = adminError(request);
  if (denied) return denied;
  const url = new URL(request.url);
  const search = (url.searchParams.get('search') || '').toLowerCase();
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20));
  return HttpResponse.json({ technologies: technologies.filter((technology) =>
    `${technology.name} ${technology.slug}`.toLowerCase().includes(search)).slice(0, limit) });
}

function companyWithRecruiters(company) {
  const recruiters = users.filter((user) => user.role === 'recruiter' && user.companySlug === company.slug);
  return {
    ...company,
    recruiterCount: recruiters.length,
    recruiters: recruiters.map((user) => ({
      userId: user.userId, email: user.email, isActive: user.isActive,
      profile: user.profile ? { fullName: user.profile.fullName } : null,
    })),
  };
}

async function patchUserRole(request, userId) {
  const denied = adminError(request);
  if (denied) return denied;
  const user = users.find((item) => item.userId === userId);
  if (!user) return notFound('USER_NOT_FOUND', 'The user account was not found.');
  const body = await request.json().catch(() => ({}));
  if (!['learner', 'administrator', 'advisor', 'recruiter'].includes(body.role)
      || typeof body.reason !== 'string' || body.reason.trim().length < 10 || body.reason.trim().length > 500) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid request body.', [{ path: 'body.reason', message: 'Reason must contain 10–500 characters and role must be valid.' }]);
  }
  if (user.isGuest && body.role !== user.role) return errorResponse(409, 'GUEST_ROLE_ASSIGNMENT_FORBIDDEN', 'Guest accounts cannot receive an operational role.');
  if (user.role === 'administrator' && body.role !== 'administrator' && user.isActive
      && users.filter((item) => item.role === 'administrator' && item.isActive).length <= 1) {
    return errorResponse(409, 'LAST_ACTIVE_ADMINISTRATOR', 'The last active administrator cannot be demoted.');
  }
  const changed = user.role !== body.role;
  user.role = body.role;
  if (body.role !== 'recruiter') delete user.companySlug;
  refreshCompanyCounts();
  return HttpResponse.json({ user: { userId: user.userId, email: user.email, role: user.role, isGuest: user.isGuest, isActive: user.isActive }, changed });
}

async function patchUserStatus(request, userId) {
  const denied = adminError(request);
  if (denied) return denied;
  const user = users.find((item) => item.userId === userId);
  if (!user) return notFound('USER_NOT_FOUND', 'The user account was not found.');
  const body = await request.json().catch(() => ({}));
  if (typeof body.isActive !== 'boolean') return errorResponse(400, 'VALIDATION_ERROR', 'isActive must be a boolean.');
  if (!body.isActive && user.role === 'administrator' && user.isActive
      && users.filter((item) => item.role === 'administrator' && item.isActive).length <= 1) {
    return errorResponse(409, 'LAST_ACTIVE_ADMINISTRATOR', 'The last active administrator cannot be deactivated.');
  }
  const changed = user.isActive !== body.isActive;
  user.isActive = body.isActive;
  return HttpResponse.json({ user: { userId: user.userId, email: user.email, role: user.role, isGuest: user.isGuest, isActive: user.isActive }, changed });
}

async function patchRecruiterCompany(request, userId) {
  const denied = adminError(request);
  if (denied) return denied;
  const user = users.find((item) => item.userId === userId);
  if (!user) return notFound('USER_NOT_FOUND', 'The user account was not found.');
  if (user.role !== 'recruiter') return errorResponse(409, 'USER_NOT_RECRUITER', 'Only a user with the recruiter role can be assigned to a company.');
  const body = await request.json().catch(() => ({}));
  if (body.companySlug !== null && typeof body.companySlug !== 'string') return errorResponse(400, 'VALIDATION_ERROR', 'companySlug must be a string or null.');
  const slug = body.companySlug?.trim().toLowerCase() || null;
  const company = slug ? companies.find((item) => item.slug === slug) : null;
  if (slug && !company) return notFound('COMPANY_NOT_FOUND', 'The company was not found.');
  const changed = (user.companySlug || null) !== slug;
  if (slug) user.companySlug = slug;
  else delete user.companySlug;
  refreshCompanyCounts();
  const freshCompany = companies.find((item) => item.slug === slug);
  return HttpResponse.json({
    user: { userId: user.userId, email: user.email, role: user.role, isGuest: user.isGuest, isActive: user.isActive },
    company: freshCompany ? { companyId: freshCompany.companyId, name: freshCompany.name, slug: freshCompany.slug } : null,
    changed,
  });
}

async function createCompany(request) {
  const denied = adminError(request);
  if (denied) return denied;
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2 || name.length > 150) return errorResponse(400, 'VALIDATION_ERROR', 'Company name must contain 2–150 characters.');
  const slug = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 150);
  if (companies.some((company) => company.name.toLowerCase() === name.toLowerCase() || company.slug === slug)) return errorResponse(409, 'COMPANY_ALREADY_EXISTS', 'A company with this name already exists.');
  const company = { companyId: Math.max(0, ...companies.map((item) => item.companyId)) + 1, name, slug, websiteUrl: body.websiteUrl ?? null, logoUrl: body.logoUrl ?? null, industry: body.industry?.trim() || null, isVerified: body.isVerified ?? true, recruiterCount: 0, createdAt: now, updatedAt: now };
  companies.push(company);
  return HttpResponse.json({ company }, { status: 201 });
}

async function updateCompany(request, slug) {
  const denied = adminError(request);
  if (denied) return denied;
  const company = companies.find((item) => item.slug === slug);
  if (!company) return notFound('COMPANY_NOT_FOUND', 'The company was not found.');
  const body = await request.json().catch(() => ({}));
  const keys = Object.keys(body);
  if (!keys.length || keys.some((key) => !['name', 'websiteUrl', 'logoUrl', 'industry', 'isVerified'].includes(key))) return errorResponse(400, 'VALIDATION_ERROR', 'Provide a supported company field to update.');
  if (body.name !== undefined && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 150)) return errorResponse(400, 'VALIDATION_ERROR', 'Company name must contain 2–150 characters.');
  const changed = keys.some((key) => (key === 'name' ? company.name !== body.name.trim() : company[key] !== body[key]));
  for (const key of keys) company[key] = key === 'name' ? body.name.trim() : key === 'industry' && typeof body[key] === 'string' ? body[key].trim() : body[key];
  company.updatedAt = now;
  return HttpResponse.json({ company, changed });
}

function deleteCompany(request, rawSlug) {
  const denied = adminError(request);
  if (denied) return denied;
  const companySlug = String(rawSlug || '').trim().toLowerCase();
  if (companySlug.length < 1 || companySlug.length > 150 || !/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(companySlug)) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid company slug.', [{ path: 'params.companySlug', message: 'Company slug format is invalid.' }]);
  }
  const index = companies.findIndex((item) => item.slug === companySlug);
  if (index < 0) return notFound('COMPANY_NOT_FOUND', 'The company was not found.');
  refreshCompanyCounts();
  const [company] = companies.splice(index, 1);
  users.forEach((user) => {
    if (user.companySlug === company.slug) delete user.companySlug;
  });
  return HttpResponse.json({ company, deleted: true });
}

async function createTechnology(request) {
  const denied = adminError(request);
  if (denied) return denied;
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 2 || name.length > 100 || !['language', 'database', 'framework', 'platform'].includes(body.category) || body.confirmed !== true) return errorResponse(400, 'VALIDATION_ERROR', 'Technology name, category, and explicit confirmation are required.');
  if (technologies.some((item) => item.name.toLowerCase() === name.toLowerCase())) return errorResponse(409, 'TECHNOLOGY_ALREADY_EXISTS', 'This technology already exists.');
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const technology = { techId: Math.max(0, ...technologies.map((item) => item.techId)) + 1, name, category: body.category, slug };
  technologies.push(technology);
  return HttpResponse.json({ technology }, { status: 201 });
}

async function updateTechnology(request, rawId) {
  const denied = adminError(request);
  if (denied) return denied;
  const id = Number(rawId);
  const technology = technologies.find((item) => item.techId === id);
  if (!Number.isInteger(id) || id < 1 || !technology) return notFound('TECHNOLOGY_NOT_FOUND', 'The technology was not found.');
  const body = await request.json().catch(() => ({}));
  if (!Object.keys(body).length || Object.keys(body).some((key) => !['name', 'category'].includes(key))) return errorResponse(400, 'VALIDATION_ERROR', 'Provide a technology name or category to update.');
  const name = body.name === undefined ? technology.name : body.name.trim().replace(/\s+/g, ' ');
  const category = body.category ?? technology.category;
  if (name.length < 2 || name.length > 100 || !['language', 'database', 'framework', 'platform'].includes(category)) return errorResponse(400, 'VALIDATION_ERROR', 'Technology name or category is invalid.');
  if (technologies.some((item) => item.techId !== id && item.name.toLowerCase() === name.toLowerCase())) return errorResponse(409, 'TECHNOLOGY_ALREADY_EXISTS', 'This technology already exists.');
  const changed = technology.name !== name || technology.category !== category;
  technology.name = name;
  technology.category = category;
  if (body.name !== undefined) technology.slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return HttpResponse.json({ technology, changed });
}

function deleteTechnology(request, rawId) {
  const denied = adminError(request);
  if (denied) return denied;
  const id = Number(rawId);
  const index = technologies.findIndex((item) => item.techId === id);
  if (!Number.isInteger(id) || id < 1 || index < 0) return notFound('TECHNOLOGY_NOT_FOUND', 'The technology was not found.');
  if ([1, 3].includes(id)) return errorResponse(409, 'TECHNOLOGY_IN_USE', 'Technology identity cannot be deleted because it is referenced.', { usage: { isReferenced: true, surveyResponses: true } });
  const [technology] = technologies.splice(index, 1);
  return HttpResponse.json({ technology, deleted: true });
}

async function createCareerRole(request) {
  const denied = adminError(request);
  if (denied) return denied;
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 2 || name.length > 150 || body.confirmed !== true) return errorResponse(400, 'VALIDATION_ERROR', 'Career role name and explicit confirmation are required.');
  if (careerRoles.some((item) => item.name.toLowerCase() === name.toLowerCase())) return errorResponse(409, 'CAREER_ROLE_ALREADY_EXISTS', 'This career role already exists.');
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const careerRole = { roleId: Math.max(0, ...careerRoles.map((item) => item.roleId)) + 1, name, slug };
  careerRoles.push(careerRole);
  return HttpResponse.json({ careerRole }, { status: 201 });
}

async function updateCareerRole(request, rawId) {
  const denied = adminError(request);
  if (denied) return denied;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid career role ID.', [{ path: 'params.roleId', message: 'roleId must be a positive integer.' }]);
  }
  const careerRole = careerRoles.find((item) => item.roleId === id);
  if (!careerRole) return notFound('CAREER_ROLE_NOT_FOUND', 'The career role was not found.');
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return errorResponse(400, 'INVALID_JSON', 'Request body must be a JSON object.');
  const extraKeys = Object.keys(body).filter((key) => key !== 'name');
  if (extraKeys.length > 0) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid request body.', [{ path: 'body', message: `Unrecognized key(s): ${extraKeys.join(', ')}.` }]);
  }
  const name = typeof body.name === 'string' ? body.name.normalize('NFKC').replace(/\s+/g, ' ').trim() : '';
  if (name.length < 2 || name.length > 150 || !/[\p{L}\p{N}]/u.test(name)) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid request body.', [{ path: 'body.name', message: 'Name must be 2–150 characters and contain at least one letter or number.' }]);
  }
  if (name === careerRole.name) return HttpResponse.json({ careerRole, changed: false });
  if ([5, 8].includes(id)) {
    return errorResponse(409, 'CAREER_ROLE_IN_USE', 'Career role is referenced and cannot be renamed.', {
      usage: { isReferenced: true, profiles: 2, surveyResponses: 0, mapLines: id === 5 ? 1 : 0, jobs: 1 },
    });
  }
  const slug = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  if (careerRoles.some((item) => item !== careerRole && (item.name.toLowerCase() === name.toLowerCase() || item.slug === slug))) {
    return errorResponse(409, 'CAREER_ROLE_ALREADY_EXISTS', 'Another career role already uses that name or slug.');
  }
  careerRole.name = name;
  careerRole.slug = slug;
  return HttpResponse.json({ careerRole, changed: true });
}

function deleteCareerRole(request, rawId) {
  const denied = adminError(request);
  if (denied) return denied;
  const id = Number(rawId);
  const index = careerRoles.findIndex((item) => item.roleId === id);
  if (!Number.isInteger(id) || id < 1 || index < 0) return notFound('CAREER_ROLE_NOT_FOUND', 'The career role was not found.');
  if ([5, 8].includes(id)) return errorResponse(409, 'CAREER_ROLE_IN_USE', 'Career role cannot be deleted because it is referenced by existing data.', { usage: { isReferenced: true, profiles: true, surveyResponses: false, mapLines: id === 5, jobs: false } });
  const [careerRole] = careerRoles.splice(index, 1);
  return HttpResponse.json({ careerRole, deleted: true });
}

const reviewRoute = 'GET /api/v1/map/resource-reviews';
const reviewDecisionRoute = (resourceId) => `POST /api/v1/map/resource-submissions/${resourceId}/decision`;
const initialReviews = structuredClone(fixtureData.routes[reviewRoute].pendingQueue.body.submissions);
let pendingReviews = initialReviews;
const reviewedResources = new Set();

function scenarioResponse(route) {
  const selected = selectedScenario(route);
  if (!selected) return null;
  const scenario = fixtureScenario(route);
  return scenario.status === 204
    ? new HttpResponse(null, { status: 204 })
    : HttpResponse.json(scenario.body, { status: scenario.status });
}

function defaultFixtureResponse(route) {
  const scenarios = fixtureData.routes[route];
  if (!scenarios) return null;
  const scenario = scenarios[Object.keys(scenarios)[0]];
  return scenario.status === 204
    ? new HttpResponse(null, { status: 204 })
    : HttpResponse.json(scenario.body, { status: scenario.status });
}

function updateUserRole(request, userId) {
  const route = `PATCH /api/v1/admin/users/${userId}/role`;
  const selected = scenarioResponse(route);
  if (selected) return selected;
  if (!users.some((user) => user.userId === userId)) {
    const fixture = defaultFixtureResponse(route);
    if (fixture) return fixture;
  }
  return patchUserRole(request, userId);
}

function listResourceReviews(request) {
  const denied = mapPermissionError(request, 'RESOURCE_REVIEW_QUEUE_VIEW');
  if (denied) return denied;
  const scenario = scenarioResponse(reviewRoute);
  if (scenario) return scenario;
  const url = new URL(request.url);
  const stationId = url.searchParams.get('stationId')?.trim().toLowerCase();
  const filtered = pendingReviews.filter((item) => !stationId || item.station?.stationId?.toLowerCase() === stationId);
  const result = pageResult(filtered, url);
  return HttpResponse.json({ submissions: result.items, pagination: result.pagination });
}

async function decideResourceReview(request, resourceId) {
  const denied = mapPermissionError(request, 'RESOURCE_REVIEW_DECIDE');
  if (denied) return denied;
  const route = reviewDecisionRoute(resourceId);
  const scenario = scenarioResponse(route);
  if (scenario) return scenario;
  const review = pendingReviews.find((item) => item.resourceId === resourceId);
  if (!review) return reviewedResources.has(resourceId)
    ? errorResponse(409, 'RESOURCE_ALREADY_REVIEWED', 'This resource has already been reviewed.')
    : notFound('RESOURCE_SUBMISSION_NOT_FOUND', 'The resource submission was not found.');
  const body = await request.json().catch(() => ({}));
  if (body.decision === 'approved' && Object.keys(body).length === 1) {
    // Valid approval request.
  } else if (body.decision === 'rejected' && Object.keys(body).length === 2
      && typeof body.reason === 'string' && body.reason.trim().length >= 10 && body.reason.trim().length <= 500) {
    // Valid rejection request.
  } else {
    return errorResponse(400, 'VALIDATION_ERROR', 'Choose approve or reject and provide a valid rejection reason.');
  }
  pendingReviews = pendingReviews.filter((item) => item.resourceId !== resourceId);
  reviewedResources.add(resourceId);
  const session = readStored(sessionKey);
  return HttpResponse.json({ submission: {
    resourceId, stationId: review.station?.stationId, status: body.decision,
    displayOrder: body.decision === 'approved' ? 1 : null,
    rejectionReason: body.decision === 'rejected' ? body.reason.trim() : null,
    reviewedBy: session.user.userId, reviewedAt: now,
  } });
}

export const adminPortalFixtureHandlers = [
  ...adminJobsFixtureHandlers,
  http.get(`${ADMIN}/users`, ({ request }) => listUsers(request)),
  http.get(`${ADMIN}/users/:userId`, ({ request, params }) => {
    const denied = adminError(request);
    if (denied) return denied;
    const user = users.find((item) => item.userId === params.userId);
    if (!user) return notFound('USER_NOT_FOUND', 'The user account was not found.');
    const details = { ...user };
    delete details.companySlug;
    return HttpResponse.json({ user: { ...details, emailVerifiedAt: '2026-12-10T10:00:00.000Z', lastLoginAt: '2026-12-15T14:30:00.000Z' } });
  }),
  http.patch(`${ADMIN}/users/:userId/role`, ({ request, params }) => updateUserRole(request, params.userId)),
  http.patch(`${ADMIN}/users/:userId/status`, ({ request, params }) => patchUserStatus(request, params.userId)),
  http.patch(`${ADMIN}/users/:userId/company`, ({ request, params }) => patchRecruiterCompany(request, params.userId)),
  http.get(`${ADMIN}/companies`, ({ request }) => listCompanies(request)),
  http.get(`${ADMIN}/companies/:companySlug`, ({ request, params }) => {
    const denied = adminError(request);
    if (denied) return denied;
    const company = companies.find((item) => item.slug === params.companySlug);
    if (!company) return notFound('COMPANY_NOT_FOUND', 'The company was not found.');
    return HttpResponse.json({ company: companyWithRecruiters(company) });
  }),
  http.post(`${ADMIN}/companies`, ({ request }) => createCompany(request)),
  http.patch(`${ADMIN}/companies/:companySlug`, ({ request, params }) => updateCompany(request, params.companySlug)),
  http.delete(`${ADMIN}/companies/:companySlug`, ({ request, params }) => deleteCompany(request, params.companySlug)),
  http.get(`${ADMIN}/technologies`, ({ request }) => listTechnologies(request)),
  http.post(`${ADMIN}/technologies`, ({ request }) => createTechnology(request)),
  http.patch(`${ADMIN}/technologies/:technologyId`, ({ request, params }) => updateTechnology(request, params.technologyId)),
  http.delete(`${ADMIN}/technologies/:technologyId`, ({ request, params }) => deleteTechnology(request, params.technologyId)),
  http.get(`${ADMIN}/career-roles`, ({ request }) => listCareerRoles(request)),
  http.post(`${ADMIN}/career-roles`, ({ request }) => createCareerRole(request)),
  http.patch(`${ADMIN}/career-roles/:roleId`, ({ request, params }) => updateCareerRole(request, params.roleId)),
  http.delete(`${ADMIN}/career-roles/:roleId`, ({ request, params }) => deleteCareerRole(request, params.roleId)),
  http.get(`${ADMIN}/audit-logs/options`, ({ request }) => {
    const denied = adminError(request);
    if (denied) return denied;
    const dates = auditLogs.map((log) => log.createdAt).sort();
    return HttpResponse.json({ options: {
      actions: [...new Set(auditLogs.map((log) => log.action))].sort(),
      entityTypes: [...new Set(auditLogs.map((log) => log.target.type))].sort(),
      outcomes: ['success', 'failure'],
      dateRange: { earliest: dates[0] || null, latest: dates.at(-1) || null },
    } });
  }),
  http.get(`${ADMIN}/audit-logs`, ({ request }) => {
    const denied = adminError(request);
    if (denied) return denied;
    const url = new URL(request.url);
    const query = url.searchParams;
    const filtered = auditLogs.filter((log) =>
      (!query.has('actorUserId') || log.actor.userId === query.get('actorUserId'))
      && (!query.has('action') || log.action === query.get('action'))
      && (!query.has('entityType') || log.target.type === query.get('entityType'))
      && (!query.has('entityId') || log.target.id === query.get('entityId'))
      && (!query.has('outcome') || log.outcome === query.get('outcome'))
      && (!query.has('from') || log.createdAt >= query.get('from'))
      && (!query.has('to') || log.createdAt <= query.get('to')));
    const result = pageResult(filtered, url, 100);
    return HttpResponse.json({ auditLogs: result.items.map(({ logId, actor, action, target, outcome, createdAt }) => ({ logId, actor, action, target: { type: target.type, id: target.id }, outcome, createdAt })), pagination: result.pagination });
  }),
  http.get(`${ADMIN}/audit-logs/:logId`, ({ request, params }) => {
    const denied = adminError(request);
    if (denied) return denied;
    const auditLog = auditLogs.find((log) => log.logId === params.logId);
    if (!auditLog) return notFound('AUDIT_LOG_NOT_FOUND', 'The audit event was not found.');
    const label = auditLog.metadata?.name ?? auditLog.metadata?.slug;
    return HttpResponse.json({ auditLog: { ...auditLog, target: { ...auditLog.target, ...(label ? { label } : {}) } } });
  }),
  http.get('*/api/v1/map/resource-reviews', ({ request }) => listResourceReviews(request)),
  http.post('*/api/v1/map/resource-submissions/:resourceId/decision', ({ request, params }) => decideResourceReview(request, params.resourceId)),
];
