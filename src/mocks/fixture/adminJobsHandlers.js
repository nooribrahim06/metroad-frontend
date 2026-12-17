import { http, HttpResponse } from 'msw';
import { readStored, sessionKey } from './scenarios';

const ADMIN_JOBS = '*/api/v1/admin/jobs';
const SOURCE_DEFS = [
  { slug: 'himalayas', displayName: 'Himalayas', syncIntervalMinutes: 60 },
  { slug: 'jobicy', displayName: 'Jobicy', syncIntervalMinutes: 360 },
  { slug: 'remotive', displayName: 'Remotive', syncIntervalMinutes: 720 },
];
const sources = SOURCE_DEFS.map((source, index) => ({
  ...source,
  isEnabled: index !== 2,
  nextSyncAt: new Date(Date.now() + (index === 0 ? 18 : 54) * 60_000).toISOString(),
  lastAttemptAt: index === 2 ? null : new Date(Date.now() - (index === 0 ? 12 : 360) * 60_000).toISOString(),
  lastSuccessAt: index === 2 ? null : new Date(Date.now() - (index === 0 ? 12 : 10 * 60 + 30) * 60_000).toISOString(),
  blockedUntil: null,
  consecutiveFailures: index === 1 ? 1 : 0,
  lastStatus: index === 0 ? 'SUCCESS' : index === 1 ? 'FAILED' : null,
}));

const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();
const runs = Array.from({ length: 27 }, (_, index) => {
  const source = SOURCE_DEFS[index % SOURCE_DEFS.length];
  const status = index % 9 === 0 ? 'FAILED' : index % 7 === 0 ? 'PARTIAL' : index % 5 === 0 ? 'NOT_MODIFIED' : 'SUCCESS';
  const startedAt = ago(index * 83 + 8);
  const syncId = (9007199254740993n - BigInt(index)).toString();
  return {
    syncId,
    source: source.slug,
    triggerType: index % 4 === 0 ? 'MANUAL' : 'SCHEDULED',
    attempt: 1,
    startedAt,
    finishedAt: new Date(new Date(startedAt).getTime() + (status === 'FAILED' ? 4 : 12) * 1000).toISOString(),
    status,
    jobsFound: status === 'FAILED' ? 0 : 18 + (index * 7) % 46,
    jobsInserted: status === 'FAILED' ? 0 : (index * 3) % 18,
    jobsUpdated: status === 'FAILED' ? 0 : (index * 5) % 15,
    jobsUnchanged: status === 'FAILED' ? 0 : 8 + (index * 2) % 21,
    jobsClosed: status === 'FAILED' ? 0 : index % 5,
    jobsFailed: status === 'FAILED' ? 4 : status === 'PARTIAL' ? 1 : 0,
    errorMessage: status === 'FAILED' ? 'Example feed request timed out.' : status === 'PARTIAL' ? 'Some listings were skipped during validation.' : null,
  };
});
let nextSyncId = 9007199254740993n + BigInt(runs.length);

function adminError(request) {
  const session = readStored(sessionKey);
  if (!session || request.headers.get('Authorization') !== `Bearer ${session.accessToken}`) {
    return HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } }, { status: 401 });
  }
  if (session.user?.role !== 'administrator') {
    return HttpResponse.json({ error: { code: 'INSUFFICIENT_PERMISSION', message: 'Administrator access is required.' } }, { status: 403 });
  }
  return null;
}

function findSource(slug) { return sources.find((source) => source.slug === slug); }
function notFound() { return HttpResponse.json({ error: { code: 'JOB_SOURCE_NOT_FOUND', message: 'The job source is not registered.' } }, { status: 404 }); }

export const adminJobsFixtureHandlers = [
  http.get(`${ADMIN_JOBS}/overview`, ({ request }) => {
    const denied = adminError(request);
    if (denied) return denied;
    return HttpResponse.json({ since: new Date(Date.now() - 24 * 60 * 60_000).toISOString(), active: 1284, added24h: 54, closed24h: 12, failedRuns24h: runs.filter((run) => run.status === 'FAILED' && Date.now() - new Date(run.finishedAt).getTime() < 24 * 60 * 60_000).length });
  }),
  http.get(`${ADMIN_JOBS}/sources`, ({ request }) => {
    const denied = adminError(request);
    if (denied) return denied;
    return HttpResponse.json({ sources: structuredClone(sources) });
  }),
  http.get(`${ADMIN_JOBS}/runs`, ({ request }) => {
    const denied = adminError(request);
    if (denied) return denied;
    const { searchParams } = new URL(request.url);
    const source = searchParams.get('source');
    const status = searchParams.get('status');
    const rawLimit = searchParams.get('limit') || '20';
    const rawBefore = searchParams.get('before');
    if (source && !SOURCE_DEFS.some((item) => item.slug === source)) return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Unsupported job source filter.' } }, { status: 400 });
    if (status && !['RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED', 'NOT_MODIFIED'].includes(status)) return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Unsupported status filter.' } }, { status: 400 });
    if (!/^\d+$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > 100 || rawBefore && !/^[1-9]\d*$/.test(rawBefore)) return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid run history pagination.' } }, { status: 400 });
    let filtered = runs.filter((run) => (!source || run.source === source) && (!status || run.status === status));
    if (rawBefore) filtered = filtered.filter((run) => BigInt(run.syncId) < BigInt(rawBefore));
    filtered.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const limit = Number(rawLimit);
    const page = filtered.slice(0, limit);
    return HttpResponse.json({ runs: structuredClone(page), nextBefore: filtered.length > limit ? page.at(-1).syncId : null });
  }),
  http.patch(`${ADMIN_JOBS}/sources/:slug`, async ({ request, params }) => {
    const denied = adminError(request);
    if (denied) return denied;
    const source = findSource(params.slug);
    if (!source) return notFound();
    const body = await request.json().catch(() => ({}));
    if (typeof body.isEnabled !== 'boolean') return HttpResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'isEnabled must be a boolean.' } }, { status: 400 });
    source.isEnabled = body.isEnabled;
    if (body.isEnabled) source.blockedUntil = null;
    return HttpResponse.json({ slug: source.slug, isEnabled: source.isEnabled });
  }),
  http.post(`${ADMIN_JOBS}/sources/:slug/sync`, ({ request, params }) => {
    const denied = adminError(request);
    if (denied) return denied;
    const source = findSource(params.slug);
    if (!source) return notFound();
    if (!source.isEnabled) return HttpResponse.json({ error: { code: 'SOURCE_DISABLED', message: `${source.displayName} is paused.` } }, { status: 409 });
    if (source.lastStatus === 'RUNNING') return HttpResponse.json({ error: { code: 'SYNC_ALREADY_RUNNING', message: 'A sync is already running for this source.' } }, { status: 409 });
    const now = new Date().toISOString();
    const syncId = (nextSyncId++).toString();
    const run = { syncId, source: source.slug, triggerType: 'MANUAL', attempt: 1, startedAt: now, finishedAt: null, status: 'RUNNING', jobsFound: 0, jobsInserted: 0, jobsUpdated: 0, jobsUnchanged: 0, jobsClosed: 0, jobsFailed: 0, errorMessage: null };
    runs.unshift(run);
    source.lastAttemptAt = now;
    source.lastStatus = 'RUNNING';
    source.blockedUntil = null;
    const jobId = globalThis.crypto?.randomUUID?.() || `00000000-0000-4000-8000-${String(Date.now()).slice(-12).padStart(12, '0')}`;
    window.setTimeout(() => {
      const activeRun = runs.find((item) => item.syncId === syncId);
      if (!activeRun) return;
      activeRun.status = 'SUCCESS';
      activeRun.finishedAt = new Date().toISOString();
      activeRun.jobsFound = 36;
      activeRun.jobsInserted = 7;
      activeRun.jobsUpdated = 5;
      activeRun.jobsUnchanged = 24;
      activeRun.jobsClosed = 0;
      source.lastStatus = 'SUCCESS';
      source.lastSuccessAt = activeRun.finishedAt;
      source.consecutiveFailures = 0;
      source.nextSyncAt = new Date(Date.now() + source.syncIntervalMinutes * 60_000).toISOString();
    }, 4_000);
    return HttpResponse.json({ slug: source.slug, jobId }, { status: 202 });
  }),
];
