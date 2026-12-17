import { useState } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { CvExtractionPanel } from './CvExtractionPanel';
import { CV_MOCK_STATE_KEY } from './mocks/handlers';

const OPTIONS = {
  countries: [
    { value: 'EGY', label: 'Egypt' },
    { value: 'USA', label: 'United States' },
    { value: 'GBR', label: 'United Kingdom' },
  ],
  careerRoles: [
    { value: 1, label: 'Backend Developer' },
    { value: 2, label: 'Frontend Developer' },
    { value: 3, label: 'Full-stack Developer' },
  ],
  technologies: [
    { value: 1, label: 'JavaScript' },
    { value: 2, label: 'TypeScript' },
    { value: 3, label: 'React' },
    { value: 4, label: 'Node.js' },
  ],
};

const existingProfile = {
  profileId: '00000000-0000-4000-8000-000000000004',
  fullName: 'Old Name',
  countryCode: 'USA',
  careerRoleIds: [1],
  technologyIds: [1],
  major: 'CS',
  headline: 'Old Headline',
  bio: 'Old Bio',
  avatarUrl: null,
  experienceLevel: 'junior',
  yearsOfExperience: 1,
  githubUrl: 'https://github.com/old',
  linkedinUrl: null,
  portfolioUrl: null,
  updatedAt: '2026-12-01T10:00:00.000Z',
};

function extraction(overrides = {}) {
  return {
    extractionId: 'ext-1',
    status: 'ready',
    processingStatus: 'completed',
    suggestionStatus: 'pending',
    suggestedProfile: {
      fullName: 'New Name',
      countryCode: 'EGY',
      major: null,
      headline: 'New Headline',
      bio: 'New Bio',
      yearsOfExperience: 3,
      githubUrl: null,
      linkedinUrl: null,
      portfolioUrl: null,
      careerRoleIds: [2],
      technologyIds: [2],
      unmatchedSkills: ['Mystery Skill'],
      unmatchedRoleTerms: ['Growth Hacker'],
    },
    error: null,
    expiresAt: '2099-12-18T15:00:20.000Z',
    appliedAt: null,
    createdAt: '2026-12-17T15:00:00.000Z',
    updatedAt: '2026-12-17T15:00:20.000Z',
    ...overrides,
  };
}

beforeEach(() => {
  window.localStorage.removeItem(CV_MOCK_STATE_KEY);
  window.localStorage.removeItem('devatlas:mock-profile');
});

afterEach(() => {
  window.localStorage.removeItem(CV_MOCK_STATE_KEY);
  window.localStorage.removeItem('devatlas:mock-profile');
});

describe('CvExtractionPanel', () => {
  it('uploads a CV through Cloudinary, resumes polling until ready, and applies reviewed edits', async () => {
    const user = userEvent.setup();
    const onApplied = vi.fn();
    const readyExtraction = extraction({
      suggestedProfile: {
        fullName: 'Nour Ibrahim',
        countryCode: 'EGY',
        major: 'Biomedical Engineering',
        headline: 'Backend Developer',
        bio: null,
        yearsOfExperience: 1,
        githubUrl: 'https://github.com/example',
        linkedinUrl: null,
        portfolioUrl: null,
        careerRoleIds: [1],
        technologyIds: [1, 4],
        unmatchedSkills: ['Example Skill'],
        unmatchedRoleTerms: [],
      },
    });
    let currentExtraction = null;
    let processingPolls = 0;
    let applyRequest;
    server.use(
      http.post('*/api/v1/uploads/cv/signature', () => HttpResponse.json({
        uploadUrl: 'https://api.cloudinary.com/v1_1/example/raw/upload',
        cloudName: 'example',
        apiKey: 'public-cloudinary-key',
        resourceType: 'raw',
        expiresAt: '2026-12-17T16:00:00.000Z',
        parameters: {
          allowed_formats: ['pdf'], overwrite: false, public_id: 'devatlas/users/u/cv/resume.pdf',
          timestamp: 1797519600, type: 'authenticated', signature: 'auth-signature',
        },
      })),
      http.post('https://api.cloudinary.com/v1_1/example/raw/upload', () => HttpResponse.json({
        public_id: 'devatlas/users/u/cv/resume.pdf', version: 1797519601, signature: 'f'.repeat(64),
        secure_url: 'https://res.cloudinary.com/example/raw/authenticated/resume.pdf',
      })),
      http.post('*/api/v1/cv-extractions', () => {
        currentExtraction = {
          ...readyExtraction,
          status: 'processing',
          processingStatus: 'queued',
          suggestionStatus: null,
          suggestedProfile: null,
          expiresAt: null,
        };
        return HttpResponse.json({ extractionId: readyExtraction.extractionId, accepted: true, queued: true }, { status: 202 });
      }),
      http.get('*/api/v1/cv-extractions/current', () => {
        if (!currentExtraction) return HttpResponse.json({ extraction: null });
        if (currentExtraction.status === 'processing') {
          processingPolls += 1;
          if (processingPolls === 1) return HttpResponse.json({ extraction: currentExtraction });
          currentExtraction = readyExtraction;
          return HttpResponse.json({ extraction: currentExtraction });
        }
        return HttpResponse.json({ extraction: currentExtraction });
      }),
      http.post('*/api/v1/cv-extractions/:extractionId/apply', async ({ request, params }) => {
        const body = await request.json();
        applyRequest = { extractionId: params.extractionId, body };
        currentExtraction = {
          ...readyExtraction,
          status: 'confirmed',
          suggestionStatus: 'confirmed',
          suggestedProfile: null,
          appliedAt: '2026-12-17T15:10:00.000Z',
        };
        return HttpResponse.json({
          extractionId: params.extractionId,
          status: 'confirmed',
          appliedAt: '2026-12-17T15:10:00.000Z',
          profile: {
            profileId: '00000000-0000-4000-8000-000000000004',
            fullName: body.fullName,
            countryCode: body.countryCode ?? null,
            careerRoleIds: body.careerRoleIds ?? [],
            technologyIds: body.technologyIds ?? [],
            major: body.major ?? null,
            headline: body.headline ?? null,
            bio: body.bio ?? null,
            avatarUrl: null,
            experienceLevel: 'junior',
            yearsOfExperience: body.yearsOfExperience ?? 0,
            githubUrl: body.githubUrl ?? null,
            linkedinUrl: body.linkedinUrl ?? null,
            portfolioUrl: body.portfolioUrl ?? null,
            updatedAt: '2026-12-17T15:10:00.000Z',
          },
        });
      }),
    );

    renderWithProviders(
      <CvExtractionPanel profile={null} options={OPTIONS} pollIntervalMs={40} onApplied={onApplied} />,
    );

    const fileInput = await screen.findByLabelText(/CV file/i);
    expect(screen.getByRole('note')).toHaveTextContent(/Cloudinary/);
    expect(screen.getByRole('note')).toHaveTextContent(/Affinda/);

    const file = new File(['%PDF-1.4 sample'], 'resume.pdf', { type: 'application/pdf' });
    await user.upload(fileInput, file);
    await user.click(screen.getByRole('button', { name: 'Upload and extract' }));

    expect(await screen.findByRole('heading', { name: 'Review your CV suggestions' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/Example Skill/)).toBeInTheDocument();
    expect(screen.getByText(/not added to your profile/i)).toBeInTheDocument();

    expect(screen.getByLabelText(/Full name/)).toHaveValue('Nour Ibrahim');
    expect(screen.getByLabelText(/^Country/)).toHaveValue('EGY');
    expect(screen.getByRole('button', { name: 'Remove Backend Developer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove JavaScript' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Node.js' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Node.js' }));
    await user.click(screen.getByRole('checkbox', { name: 'React' }));
    const headline = screen.getByLabelText(/^Headline/);
    await user.clear(headline);
    await user.type(headline, 'Junior Backend Developer');
    const years = screen.getByLabelText(/^Years of experience/);
    await user.clear(years);
    await user.type(years, '2');

    await user.click(screen.getByRole('button', { name: 'Apply to profile' }));
    expect(await screen.findByRole('heading', { name: 'CV import complete' })).toBeInTheDocument();

    expect(applyRequest).toEqual({
      extractionId: 'ext-1',
      body: {
        fullName: 'Nour Ibrahim',
        countryCode: 'EGY',
        major: 'Biomedical Engineering',
        headline: 'Junior Backend Developer',
        yearsOfExperience: 2,
        githubUrl: 'https://github.com/example',
        careerRoleIds: [1],
        technologyIds: [1, 3],
      },
    });
    await waitFor(() => expect(onApplied).toHaveBeenCalledTimes(1));
    const appliedProfile = onApplied.mock.calls[0][0];
    expect(appliedProfile).toMatchObject({
      fullName: 'Nour Ibrahim',
      headline: 'Junior Backend Developer',
      countryCode: 'EGY',
      major: 'Biomedical Engineering',
      yearsOfExperience: 2,
      experienceLevel: 'junior',
      careerRoleIds: [1],
      technologyIds: [1, 3],
      githubUrl: 'https://github.com/example',
      bio: null,
    });
  });

  it('resumes a ready extraction and sends only approved fields with null and omit semantics', async () => {
    const user = userEvent.setup();
    const onApplied = vi.fn();
    let applyRequest;
    server.use(
      http.get('*/api/v1/cv-extractions/current', () => HttpResponse.json({ extraction: extraction() })),
      http.post('*/api/v1/cv-extractions/:extractionId/apply', async ({ request, params }) => {
        const body = await request.json();
        applyRequest = { extractionId: params.extractionId, body };
        return HttpResponse.json({
          extractionId: params.extractionId,
          status: 'confirmed',
          appliedAt: '2026-12-17T15:10:00.000Z',
          profile: {
            ...existingProfile,
            fullName: body.fullName ?? existingProfile.fullName,
            countryCode: body.countryCode ?? existingProfile.countryCode,
            bio: body.bio === undefined ? existingProfile.bio : body.bio,
            yearsOfExperience: body.yearsOfExperience ?? existingProfile.yearsOfExperience,
            careerRoleIds: body.careerRoleIds ?? existingProfile.careerRoleIds,
            technologyIds: body.technologyIds ?? existingProfile.technologyIds,
            updatedAt: '2026-12-17T15:10:00.000Z',
          },
        });
      }),
    );

    renderWithProviders(
      <CvExtractionPanel profile={existingProfile} options={OPTIONS} onApplied={onApplied} />,
    );

    expect(await screen.findByRole('heading', { name: 'Review your CV suggestions' })).toBeInTheDocument();
    expect(screen.getByText(/Mystery Skill/)).toBeInTheDocument();
    expect(screen.getByText(/Growth Hacker/)).toBeInTheDocument();

    expect(screen.getByLabelText(/^Full name/)).toHaveValue('New Name');
    expect(screen.getByLabelText(/^Headline/)).toHaveValue('New Headline');
    expect(screen.getByLabelText(/^Major/)).toHaveValue('CS');
    expect(screen.getByLabelText(/^About you/)).toHaveValue('New Bio');
    expect(screen.getByLabelText(/^Years of experience/)).toHaveValue(3);
    expect(screen.getByLabelText(/^GitHub URL/)).toHaveValue('https://github.com/old');
    expect(screen.getByRole('button', { name: 'Remove JavaScript' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove TypeScript' })).toBeInTheDocument();

    const headlineField = screen.getByLabelText(/^Headline/).closest('.cv-field');
    await user.click(within(headlineField).getByRole('button', { name: 'Use current' }));
    expect(screen.getByLabelText(/^Headline/)).toHaveValue('Old Headline');

    const bio = screen.getByLabelText(/^About you/);
    await user.clear(bio);

    await user.click(screen.getByRole('button', { name: 'Apply to profile' }));
    expect(await screen.findByRole('heading', { name: 'CV import complete' })).toBeInTheDocument();

    expect(applyRequest).toEqual({
      extractionId: 'ext-1',
      body: {
        fullName: 'New Name',
        countryCode: 'EGY',
        bio: null,
        yearsOfExperience: 3,
        careerRoleIds: [1, 2],
        technologyIds: [1, 2],
      },
    });
    await waitFor(() => expect(onApplied).toHaveBeenCalledTimes(1));
  });

  it('polls only while processing and stops after reaching ready', async () => {
    let calls = 0;
    server.use(http.get('*/api/v1/cv-extractions/current', () => {
      calls += 1;
      if (calls === 1) {
        return HttpResponse.json({
          extraction: extraction({
            status: 'processing',
            processingStatus: 'queued',
            suggestionStatus: null,
            suggestedProfile: null,
            expiresAt: null,
          }),
        });
      }
      return HttpResponse.json({ extraction: extraction() });
    }));

    renderWithProviders(
      <CvExtractionPanel profile={existingProfile} options={OPTIONS} pollIntervalMs={30} />,
    );

    expect(await screen.findByRole('heading', { name: 'Processing your CV' })).toBeInTheDocument();
    expect(screen.getByText('We are extracting your profile details from your CV.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Review your CV suggestions' })).toBeInTheDocument();
    const settledCalls = calls;
    await new Promise((resolve) => { window.setTimeout(resolve, 140); });
    expect(calls).toBe(settledCalls);
    expect(calls).toBe(2);
  });

  it('honors a CV03 429 retryAfterSeconds backoff before polling again, then stops when ready', async () => {
    let calls = 0;
    server.use(http.get('*/api/v1/cv-extractions/current', () => {
      calls += 1;
      if (calls === 1) {
        return HttpResponse.json({
          extraction: extraction({
            status: 'processing',
            processingStatus: 'processing',
            suggestionStatus: null,
            suggestedProfile: null,
            expiresAt: null,
          }),
        });
      }
      if (calls === 2) {
        return HttpResponse.json({
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests.',
            details: { retryAfterSeconds: 0.25 },
          },
        }, { status: 429 });
      }
      return HttpResponse.json({ extraction: extraction() });
    }));

    renderWithProviders(
      <CvExtractionPanel profile={existingProfile} options={OPTIONS} pollIntervalMs={20} />,
    );

    expect(await screen.findByRole('heading', { name: 'Processing your CV' })).toBeInTheDocument();
    await waitFor(() => expect(calls).toBe(2));
    await new Promise((resolve) => { window.setTimeout(resolve, 90); });
    expect(calls).toBe(2);
    expect(screen.getByText('Too many requests')).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Review your CV suggestions' }, { timeout: 3000 })).toBeInTheDocument();
    const settledCalls = calls;
    expect(settledCalls).toBe(3);
    await new Promise((resolve) => { window.setTimeout(resolve, 120); });
    expect(calls).toBe(settledCalls);
  });

  it('shows a failed extraction with a fresh upload option and no reject/discard action', async () => {
    server.use(http.get('*/api/v1/cv-extractions/current', () => HttpResponse.json({
      extraction: extraction({
        status: 'failed',
        processingStatus: 'failed',
        suggestionStatus: null,
        suggestedProfile: null,
        expiresAt: null,
        error: { code: 'CV_EXTRACTION_FAILED', message: 'CV extraction failed. Please upload your CV again.' },
      }),
    })));

    renderWithProviders(<CvExtractionPanel profile={existingProfile} options={OPTIONS} />);

    expect(await screen.findByRole('heading', { name: 'CV extraction failed' })).toBeInTheDocument();
    expect(screen.getByText('CV extraction failed. Please upload your CV again.')).toBeInTheDocument();
    expect(screen.getByLabelText(/CV file/i)).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Upload and extract' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /reject|discard|cancel/i })).not.toBeInTheDocument();
  });

  it('shows the expired state and enables a fresh upload', async () => {
    server.use(http.get('*/api/v1/cv-extractions/current', () => HttpResponse.json({
      extraction: extraction({
        status: 'expired',
        processingStatus: 'completed',
        suggestionStatus: 'expired',
        suggestedProfile: null,
        expiresAt: '2026-12-18T15:00:20.000Z',
      }),
    })));

    renderWithProviders(<CvExtractionPanel profile={existingProfile} options={OPTIONS} />);

    expect(await screen.findByRole('heading', { name: 'Your CV suggestions expired' })).toBeInTheDocument();
    expect(screen.getByLabelText(/CV file/i)).toBeEnabled();
    expect(screen.queryByText(/automatic(ally)? delete/i)).not.toBeInTheDocument();
  });

  it('flags invalid suggested catalog IDs and requires refreshing options before apply', async () => {
    const user = userEvent.setup();
    const onApplied = vi.fn();
    let applyRequest;
    const initialOptions = OPTIONS;
    const refreshedOptions = {
      ...OPTIONS,
      careerRoles: [...OPTIONS.careerRoles, { value: 99, label: 'ML Engineer' }],
      technologies: [...OPTIONS.technologies, { value: 88, label: 'Rust' }],
    };
    function OptionsHarness() {
      const [options, setOptions] = useState(initialOptions);
      return (
        <CvExtractionPanel
          profile={existingProfile}
          options={options}
          onRefreshOptions={() => setOptions(refreshedOptions)}
          onApplied={onApplied}
        />
      );
    }
    server.use(
      http.get('*/api/v1/cv-extractions/current', () => HttpResponse.json({
        extraction: extraction({
          suggestedProfile: {
            ...extraction().suggestedProfile,
            careerRoleIds: [2, 99],
            technologyIds: [2, 88],
          },
        }),
      })),
      http.post('*/api/v1/cv-extractions/:extractionId/apply', async ({ request, params }) => {
        const body = await request.json();
        applyRequest = { extractionId: params.extractionId, body };
        return HttpResponse.json({
          extractionId: params.extractionId,
          status: 'confirmed',
          appliedAt: '2026-12-17T15:10:00.000Z',
          profile: { ...existingProfile, ...body },
        });
      }),
    );

    renderWithProviders(<OptionsHarness />);

    expect(await screen.findByRole('heading', { name: 'Review your CV suggestions' })).toBeInTheDocument();
    expect(screen.getByText(/career role #99/)).toBeInTheDocument();
    expect(screen.getByText(/technology #88/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply to profile' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Remove ML Engineer' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Refresh options' }));

    expect(await screen.findByRole('button', { name: 'Remove ML Engineer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Rust' })).toBeInTheDocument();
    expect(screen.queryByText(/career role #99/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply to profile' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Apply to profile' }));
    expect(await screen.findByRole('heading', { name: 'CV import complete' })).toBeInTheDocument();
    expect(applyRequest.body.careerRoleIds).toEqual([1, 2, 99]);
    expect(applyRequest.body.technologyIds).toEqual([1, 2, 88]);
    expect(applyRequest.body).not.toHaveProperty('acceptedFields');
    expect(applyRequest.body).not.toHaveProperty('unmatchedSkills');
  });

  it('checks CV03 and profile after a 500 apply before allowing a retry', async () => {
    const user = userEvent.setup();
    const onApplied = vi.fn();
    const onRefreshProfile = vi.fn(async () => {});
    let applyCalls = 0;
    let currentCalls = 0;
    server.use(
      http.get('*/api/v1/cv-extractions/current', () => {
        currentCalls += 1;
        return HttpResponse.json({ extraction: extraction() });
      }),
      http.post('*/api/v1/cv-extractions/:extractionId/apply', async ({ request, params }) => {
        applyCalls += 1;
        if (applyCalls === 1) {
          return HttpResponse.json({
            error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' },
          }, { status: 500 });
        }
        const body = await request.json();
        return HttpResponse.json({
          extractionId: params.extractionId,
          status: 'confirmed',
          appliedAt: '2026-12-17T15:10:00.000Z',
          profile: { ...existingProfile, ...body },
        });
      }),
    );

    renderWithProviders(
      <CvExtractionPanel
        profile={existingProfile}
        options={OPTIONS}
        onRefreshProfile={onRefreshProfile}
        onApplied={onApplied}
      />,
    );

    expect(await screen.findByRole('heading', { name: 'Review your CV suggestions' })).toBeInTheDocument();
    const baselineCurrentCalls = currentCalls;
    await user.click(screen.getByRole('button', { name: 'Apply to profile' }));

    expect(await screen.findByText(/Please check your connection and try again/i)).toBeInTheDocument();
    expect(currentCalls).toBeGreaterThan(baselineCurrentCalls);
    expect(onRefreshProfile).toHaveBeenCalledTimes(1);
    expect(applyCalls).toBe(1);
    expect(onApplied).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Apply to profile' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Apply to profile' }));
    expect(await screen.findByRole('heading', { name: 'CV import complete' })).toBeInTheDocument();
    expect(applyCalls).toBe(2);
  });

  it('refreshes CV03 and profile after CV_EXTRACTION_ALREADY_APPLIED without reapplying', async () => {
    const user = userEvent.setup();
    const onApplied = vi.fn();
    const onRefreshProfile = vi.fn(async () => {});
    let applied = false;
    let applyCalls = 0;
    server.use(
      http.get('*/api/v1/cv-extractions/current', () => HttpResponse.json({
        extraction: applied
          ? extraction({
            status: 'confirmed',
            suggestionStatus: 'confirmed',
            suggestedProfile: null,
            appliedAt: '2026-12-17T15:10:00.000Z',
          })
          : extraction(),
      })),
      http.post('*/api/v1/cv-extractions/:extractionId/apply', () => {
        applyCalls += 1;
        applied = true;
        return HttpResponse.json({
          error: { code: 'CV_EXTRACTION_ALREADY_APPLIED', message: 'This CV extraction has already been applied.' },
        }, { status: 409 });
      }),
    );

    renderWithProviders(
      <CvExtractionPanel
        profile={existingProfile}
        options={OPTIONS}
        onRefreshProfile={onRefreshProfile}
        onApplied={onApplied}
      />,
    );

    expect(await screen.findByRole('heading', { name: 'Review your CV suggestions' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Apply to profile' }));

    expect(await screen.findByRole('heading', { name: 'CV import complete' })).toBeInTheDocument();
    expect(applyCalls).toBe(1);
    expect(onRefreshProfile).toHaveBeenCalledTimes(1);
    expect(onApplied).not.toHaveBeenCalled();
  });

  it('recovers from a CV01 409 by fetching CV03 and resuming the existing extraction', async () => {
    const user = userEvent.setup();
    let currentCalls = 0;
    server.use(
      http.get('*/api/v1/cv-extractions/current', () => {
        currentCalls += 1;
        if (currentCalls === 1) return HttpResponse.json({ extraction: null });
        return HttpResponse.json({ extraction: extraction({ suggestedProfile: { ...extraction().suggestedProfile, unmatchedSkills: [], unmatchedRoleTerms: [] } }) });
      }),
      http.post('*/api/v1/uploads/cv/signature', () => HttpResponse.json({
        error: { code: 'CV_EXTRACTION_IN_PROGRESS', message: 'A CV extraction is already in progress.' },
      }, { status: 409 })),
    );

    renderWithProviders(<CvExtractionPanel profile={null} options={OPTIONS} />);

    const fileInput = await screen.findByLabelText(/CV file/i);
    await user.upload(fileInput, new File(['%PDF-1.4 sample'], 'resume.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByRole('button', { name: 'Upload and extract' }));

    expect(await screen.findByRole('heading', { name: 'Review your CV suggestions' })).toBeInTheDocument();
    expect(currentCalls).toBe(2);
  });
});
