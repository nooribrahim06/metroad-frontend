import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../mocks/server';
import { setAuthSession } from '../../shared/auth/session';
import {
  applyCvExtraction, CV_MAX_FILE_SIZE, finalizeCvUpload, getCvFileExtension, getCurrentCvExtraction,
  requestCvUploadSignature, uploadCvDirect, validateCvFile,
} from './cvExtractionApi';

const session = {
  accessToken: 'access-token-123',
  userId: 'user-1',
  permissions: [],
  source: 'backend',
};

const suggestedProfile = {
  fullName: 'Nour Ibrahim',
  countryCode: 'EGY',
  major: 'Biomedical Engineering',
  headline: 'Backend Developer',
  bio: null,
  yearsOfExperience: 1,
  githubUrl: 'https://github.com/example',
  linkedinUrl: null,
  portfolioUrl: null,
  careerRoleIds: [3, 7],
  technologyIds: [12, 18, 24],
  unmatchedSkills: ['Example Skill'],
  unmatchedRoleTerms: [],
};

const readyExtraction = {
  extractionId: '00000000-0000-4000-8000-000000000003',
  status: 'ready',
  processingStatus: 'completed',
  suggestionStatus: 'pending',
  suggestedProfile,
  error: null,
  expiresAt: '2026-12-18T15:00:20.000Z',
  appliedAt: null,
  createdAt: '2026-12-17T15:00:00.000Z',
  updatedAt: '2026-12-17T15:00:20.000Z',
};

const profile = {
  profileId: '00000000-0000-4000-8000-000000000004',
  fullName: 'Nour Ibrahim',
  countryCode: 'EGY',
  careerRoleIds: [3],
  technologyIds: [12, 24, 32],
  major: 'Biomedical Engineering',
  headline: 'Junior Backend Developer',
  bio: null,
  avatarUrl: null,
  experienceLevel: 'junior',
  yearsOfExperience: 2,
  githubUrl: 'https://github.com/example',
  linkedinUrl: null,
  portfolioUrl: null,
  updatedAt: '2026-12-17T15:10:00.000Z',
};

beforeEach(() => {
  setAuthSession(session);
});

afterEach(() => {
  setAuthSession(null);
  window.localStorage.removeItem('devatlas:mock-cv-state');
  window.localStorage.removeItem('devatlas:mock-profile');
});

describe('CV file validation', () => {
  it('accepts supported non-empty files up to 10 MiB and normalizes extensions', () => {
    expect(CV_MAX_FILE_SIZE).toBe(10_485_760);
    const file = new File(['%PDF-1.4'], 'My CV.PDF', { type: 'application/pdf' });
    expect(getCvFileExtension(file)).toBe('pdf');
    expect(validateCvFile(file)).toBe('');
    expect(validateCvFile(new File(['x'], 'cv.docx'))).toBe('');
    expect(validateCvFile(new File(['x'], 'cv.doc'))).toBe('');
  });

  it('rejects missing, empty, unsupported and oversized files', () => {
    expect(validateCvFile(null)).toMatch(/Choose a PDF/);
    expect(validateCvFile(new File([], 'empty.pdf'))).toMatch(/empty/i);
    expect(validateCvFile(new File(['x'], 'cv.txt'))).toMatch(/PDF, DOC or DOCX/);
    expect(validateCvFile(new File(['x'], 'cv'))).toMatch(/PDF, DOC or DOCX/);
    const oversized = { name: 'big.pdf', size: CV_MAX_FILE_SIZE + 1 };
    expect(validateCvFile(oversized)).toMatch(/10 MB/);
  });

  it('rejects unsupported extensions before requesting a signature', async () => {
    let called = false;
    server.use(http.post('*/api/v1/uploads/cv/signature', () => {
      called = true;
      return HttpResponse.json({});
    }));
    await expect(requestCvUploadSignature('txt')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(called).toBe(false);
  });
});

describe('CV extraction API requests', () => {
  it('CV01 requests a signed upload with the bearer token and lowercase extension', async () => {
    let captured;
    server.use(http.post('*/api/v1/uploads/cv/signature', async ({ request }) => {
      captured = {
        path: new URL(request.url).pathname,
        authorization: request.headers.get('authorization'),
        body: await request.json(),
      };
      return HttpResponse.json({
        uploadUrl: 'https://api.cloudinary.com/v1_1/example/raw/upload',
        cloudName: 'example',
        apiKey: 'public-cloudinary-key',
        resourceType: 'raw',
        expiresAt: '2026-12-17T16:00:00.000Z',
        parameters: { allowed_formats: ['pdf'], overwrite: false, public_id: 'devatlas/users/u/cv/f.pdf', timestamp: 1797519600, type: 'authenticated', signature: 'auth-signature' },
      });
    }));

    const authorization = await requestCvUploadSignature('pdf');
    expect(authorization.parameters.signature).toBe('auth-signature');
    expect(captured.path).toMatch(/\/api\/v1\/uploads\/cv\/signature$/);
    expect(captured.authorization).toBe('Bearer access-token-123');
    expect(captured.body).toEqual({ fileExtension: 'pdf' });
  });

  it('uploads the signed multipart form directly to Cloudinary and returns the upload-response proof', async () => {
    const appended = [];
    class FakeFormData {
      append(key, value) { appended.push([key, value]); }
    }
    let capturedFetch;
    vi.stubGlobal('FormData', FakeFormData);
    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
      capturedFetch = { url, options };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          public_id: 'devatlas/users/u/cv/f.pdf',
          version: 1797519601,
          signature: 'f'.repeat(64),
          secure_url: 'https://res.cloudinary.com/example/raw/authenticated/f.pdf',
        }),
      };
    }));

    const file = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
    const proof = await uploadCvDirect(file, {
      uploadUrl: 'https://api.cloudinary.com/v1_1/example/raw/upload',
      apiKey: 'public-cloudinary-key',
      parameters: {
        allowed_formats: ['pdf', 'doc'],
        overwrite: false,
        public_id: 'devatlas/users/u/cv/f.pdf',
        timestamp: 1797519600,
        type: 'authenticated',
        signature: 'auth-signature',
      },
    });

    expect(capturedFetch.url).toBe('https://api.cloudinary.com/v1_1/example/raw/upload');
    expect(capturedFetch.options.method).toBe('POST');
    expect(capturedFetch.options.headers).toBeUndefined();
    expect(capturedFetch.options.body).toBeInstanceOf(FakeFormData);
    expect(appended).toEqual([
      ['file', file],
      ['api_key', 'public-cloudinary-key'],
      ['allowed_formats', 'pdf,doc'],
      ['overwrite', 'false'],
      ['public_id', 'devatlas/users/u/cv/f.pdf'],
      ['timestamp', '1797519600'],
      ['type', 'authenticated'],
      ['signature', 'auth-signature'],
    ]);
    expect(proof).toEqual({
      publicId: 'devatlas/users/u/cv/f.pdf',
      version: 1797519601,
      signature: 'f'.repeat(64),
    });
    expect(proof.signature).not.toBe('auth-signature');
  });

  it('CV02 submits only the upload proof and never a userId', async () => {
    let captured;
    server.use(http.post('*/api/v1/cv-extractions', async ({ request }) => {
      captured = {
        path: new URL(request.url).pathname,
        authorization: request.headers.get('authorization'),
        body: await request.json(),
      };
      return HttpResponse.json({ extractionId: readyExtraction.extractionId, accepted: true, queued: true }, { status: 202 });
    }));

    const result = await finalizeCvUpload({
      publicId: 'devatlas/users/u/cv/f.pdf',
      version: 1797519601,
      signature: 'f'.repeat(64),
    });
    expect(result).toEqual({ extractionId: readyExtraction.extractionId, accepted: true, queued: true });
    expect(captured.path).toMatch(/\/api\/v1\/cv-extractions$/);
    expect(captured.authorization).toBe('Bearer access-token-123');
    expect(captured.body).toEqual({
      publicId: 'devatlas/users/u/cv/f.pdf',
      version: 1797519601,
      signature: 'f'.repeat(64),
    });
  });

  it('CV03 fetches the current extraction without query parameters', async () => {
    let captured;
    server.use(http.get('*/api/v1/cv-extractions/current', ({ request }) => {
      const url = new URL(request.url);
      captured = {
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get('authorization'),
      };
      return HttpResponse.json({ extraction: null }, { headers: { 'Cache-Control': 'no-store' } });
    }));

    await expect(getCurrentCvExtraction()).resolves.toEqual({ extraction: null });
    expect(captured.path).toMatch(/\/api\/v1\/cv-extractions\/current$/);
    expect(captured.search).toBe('');
    expect(captured.authorization).toBe('Bearer access-token-123');
  });

  it('CV04 posts the reviewed fields to the matching extraction UUID', async () => {
    let captured;
    server.use(http.post('*/api/v1/cv-extractions/:extractionId/apply', async ({ request, params }) => {
      captured = {
        extractionId: params.extractionId,
        path: new URL(request.url).pathname,
        authorization: request.headers.get('authorization'),
        body: await request.json(),
      };
      return HttpResponse.json({
        extractionId: readyExtraction.extractionId,
        status: 'confirmed',
        appliedAt: '2026-12-17T15:10:00.000Z',
        profile,
      });
    }));

    const fields = {
      fullName: 'Nour Ibrahim',
      headline: 'Junior Backend Developer',
      countryCode: 'EGY',
      major: 'Biomedical Engineering',
      yearsOfExperience: 2,
      technologyIds: [12, 24, 32],
      careerRoleIds: [3],
      githubUrl: 'https://github.com/example',
    };
    const result = await applyCvExtraction(readyExtraction.extractionId, fields);
    expect(result.status).toBe('confirmed');
    expect(result.profile).toEqual(profile);
    expect(captured.extractionId).toBe(readyExtraction.extractionId);
    expect(captured.path).toBe(`/api/v1/cv-extractions/${readyExtraction.extractionId}/apply`);
    expect(captured.authorization).toBe('Bearer access-token-123');
    expect(captured.body).toEqual(fields);
  });

  it('reports Cloudinary failures as external upload errors', async () => {
    class FakeFormData {
      append() { /* captured upload body is not needed in this failure test */ }
    }
    vi.stubGlobal('FormData', FakeFormData);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 400 })));
    await expect(uploadCvDirect(new File(['x'], 'cv.pdf'), {
      uploadUrl: 'https://api.cloudinary.com/v1_1/example/raw/upload',
      apiKey: 'key',
      parameters: { public_id: 'id' },
    })).rejects.toMatchObject({ code: 'CV_UPLOAD_FAILED', status: 400 });
  });
});
