import { Tabs } from '../../shared/components/Tabs';
import { SavedJobsPanel } from '../jobs/SavedJobsPanel';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle2, FileText, PencilLine, Sparkles, X,
} from 'lucide-react';
import { getCareerLine } from '../career-lines';
import { safeReturnTo } from '../../shared/auth/returnTo';
import { ErrorState, LoadingState, RequestErrorMessage } from '../../shared/components/states';
import { PageContainer } from '../../shared/components/PageContainer';
import { CvExtractionPanel, CV_CURRENT_QUERY_KEY, getCurrentCvExtraction } from '../cv-extraction';
import { createMyProfile, getMyProfile, getProfileOptions, updateMyProfile } from './profileApi';
import { ProfileHeroCard } from './components/ProfileHeroCard';
import { ProfileBentoGrid } from './components/ProfileBentoGrid';
import { ProfileFormWorkspace } from './components/ProfileFormWorkspace';
import './profile.css';

const PROFILE_KEY = ['my-profile'];

export function MyProfile() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const journeyLine = getCareerLine(searchParams.get('line'));

  const profileQuery = useQuery({
    queryKey: PROFILE_KEY,
    queryFn: ({ signal }) => getMyProfile({ signal }),
  });
  const optionsQuery = useQuery({
    queryKey: ['profile-options'],
    queryFn: ({ signal }) => getProfileOptions({ signal }),
    staleTime: 5 * 60 * 1000,
  });
  const cvQuery = useQuery({
    queryKey: CV_CURRENT_QUERY_KEY,
    queryFn: ({ signal }) => getCurrentCvExtraction({ signal }),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const [activeSection, setActiveSection] = useState('overview');
  const [mode, setMode] = useState('overview'); // 'overview' | 'edit' | 'cv'
  const [onboardingTab, setOnboardingTab] = useState('manual'); // 'manual' | 'cv'
  const [cvAppliedNotice, setCvAppliedNotice] = useState(false);
  useEffect(() => {
    if (searchParams.get('import') === 'cv') {
      setMode('cv');
      setOnboardingTab('cv');
      const next = new URLSearchParams(searchParams);
      next.delete('import');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  function finishProfileChange(profile, { isCreate, fromCv = false }) {
    queryClient.setQueryData(PROFILE_KEY, profile);
    setMode('overview');
    if (fromCv) setCvAppliedNotice(true);
    queryClient.invalidateQueries({ queryKey: ['job-recommendations'] });
    queryClient.invalidateQueries({ queryKey: ['map-personal'] });
    if (!isCreate) return;
    const returnTo = safeReturnTo(searchParams.get('returnTo'));
    if (returnTo) { navigate(returnTo, { replace: true }); return; }
    if (journeyLine) {
      const destination = new URLSearchParams({ line: journeyLine.slug });
      const station = searchParams.get('station');
      if (station) destination.set('station', station);
      navigate('/?' + destination, { replace: true });
    }
  }

  function handleCvApplied(profile) {
    finishProfileChange(profile, { isCreate: profileQuery.data === null, fromCv: true });
  }

  const saveMutation = useMutation({
    mutationFn: ({ payload, isCreate }) => (isCreate ? createMyProfile(payload) : updateMyProfile(payload)),
    onSuccess: (profile, { isCreate }) => finishProfileChange(profile, { isCreate }),
    onError: (error) => {
      if (error?.status === 404 || error?.status === 409) {
        queryClient.invalidateQueries({ queryKey: PROFILE_KEY });
      }
    },
  });

  function save(payload) {
    return saveMutation.mutateAsync({ payload, isCreate: profileQuery.data === null });
  }

  if (profileQuery.isPending) {
    return (
      <PageContainer className="page p-page">
        <LoadingState message="Loading your profile…" />
      </PageContainer>
    );
  }

  if (profileQuery.isError) {
    return (
      <PageContainer className="page p-page">
        <ErrorState
          title="We couldn’t load your profile"
          message={profileQuery.error?.status === 401
            ? 'Please sign in to view your profile.'
            : profileQuery.error?.message}
          error={profileQuery.error}
          onRetry={() => profileQuery.refetch()}
        />
      </PageContainer>
    );
  }

  const profile = profileQuery.data;
  const options = optionsQuery.data ?? { countries: [], careerRoles: [], technologies: [] };
  const cvExtraction = cvQuery.data?.extraction ?? null;
  const cvStatus = cvExtraction?.status ?? null;

  const cvWorkspace = (
    <CvExtractionPanel
      profile={profile}
      options={options}
      optionsLoading={optionsQuery.isPending}
      optionsError={optionsQuery.data ? null : optionsQuery.error}
      onRefreshOptions={() => optionsQuery.refetch()}
      onRefreshProfile={() => queryClient.invalidateQueries({ queryKey: PROFILE_KEY })}
      onApplied={handleCvApplied}
      onClose={profile ? () => setMode('overview') : undefined}
      defaultOpen
    />
  );

  // Onboarding flow (no profile yet)
  if (profile === null) {
    return (
      <PageContainer className={`page p-page p-page--focused${onboardingTab === 'manual' ? ' p-page--form' : ' p-page--cv'}`}>
        {optionsQuery.error && (
          <RequestErrorMessage error={optionsQuery.error} compact onRetry={() => optionsQuery.refetch()} />
        )}
        <header className="p-workspace-head p-workspace-head--onboarding">
          <div>
            <p className="p-eyebrow">Your DevAtlas account</p>
            <h1>Set up your <em>profile</em></h1>
            <p className="p-workspace-lead">
              Build your developer passport in seconds—fill it in manually or let CV Extraction prefill it for you.
            </p>
          </div>
          <div className="p-mode-switch" role="tablist" aria-label="Profile setup method">
            <button
              type="button"
              role="tab"
              aria-selected={onboardingTab === 'manual'}
              className={`p-mode-switch__btn${onboardingTab === 'manual' ? ' is-active' : ''}`}
              onClick={() => setOnboardingTab('manual')}
            >
              <PencilLine size={15} aria-hidden="true" />
              Fill manually
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={onboardingTab === 'cv'}
              className={`p-mode-switch__btn${onboardingTab === 'cv' ? ' is-active' : ''}`}
              onClick={() => setOnboardingTab('cv')}
            >
              <Sparkles size={15} aria-hidden="true" />
              Import from CV
              {(cvStatus === 'processing' || cvStatus === 'ready') && (
                <span className="p-mode-switch__dot" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {onboardingTab === 'cv' ? (
          cvWorkspace
        ) : (
          <ProfileFormWorkspace
            key="new-profile"
            profile={null}
            options={options}
            onCancel={() => {}}
            onSave={save}
            saving={saveMutation.isPending}
          />
        )}
      </PageContainer>
    );
  }

  // Focused Edit Profile Mode
  if (mode === 'edit') {
    return (
      <PageContainer className="page p-page p-page--focused p-page--form">
        {optionsQuery.error && (
          <RequestErrorMessage error={optionsQuery.error} compact onRetry={() => optionsQuery.refetch()} />
        )}
        <header className="p-workspace-head">
          <div>
            <button type="button" className="p-back-btn" onClick={() => setMode('overview')}>
              <ArrowLeft size={16} aria-hidden="true" /> Back to profile
            </button>
            <p className="p-eyebrow">Edit passport</p>
            <h1>Make it <em>yours</em></h1>
            <p className="p-workspace-lead">Update your details, career interests, tech stack, and links.</p>
          </div>
          <button type="button" className="p-switch-pill" onClick={() => setMode('cv')}>
            <FileText size={15} aria-hidden="true" />
            {cvStatus === 'ready' ? 'Review CV suggestions' : 'Import from CV instead'}
          </button>
        </header>

        <ProfileFormWorkspace
          key={profile.profileId}
          profile={profile}
          options={options}
          onCancel={() => setMode('overview')}
          onSave={save}
          saving={saveMutation.isPending}
        />
      </PageContainer>
    );
  }

  // Focused CV Extraction & Review Mode
  if (mode === 'cv') {
    return (
      <PageContainer className="page p-page p-page--cv">
        {optionsQuery.error && (
          <RequestErrorMessage error={optionsQuery.error} compact onRetry={() => optionsQuery.refetch()} />
        )}
        <header className="p-workspace-head p-workspace-head--cv">
          <div>
            <p className="p-eyebrow">CV Extraction</p>
            <h1>Import from your <em>CV</em></h1>
            <p className="p-workspace-lead">
              Upload your CV and review every suggested field side-by-side with your current profile.
            </p>
          </div>
          <button type="button" className="p-back-btn p-back-btn--inline" onClick={() => setMode('overview')}>
            <ArrowLeft size={16} aria-hidden="true" /> Back to profile
          </button>
        </header>

        {cvWorkspace}
      </PageContainer>
    );
  }

  // Overview Mode: Full-width Career Passport Hero + Bento Grid
  return (
    <PageContainer className="page p-page">
      {optionsQuery.error && (
        <RequestErrorMessage error={optionsQuery.error} compact onRetry={() => optionsQuery.refetch()} />
      )}

      <header className="p-overview-head">
        <div>
          <p className="p-eyebrow">Your DevAtlas account</p>
          <h1>My <em>profile</em></h1>
        </div>
      </header>

      {cvAppliedNotice && (
        <div className="p-toast" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>Your profile was updated with the CV details you approved.</span>
          <button
            type="button"
            className="p-toast__close"
            aria-label="Dismiss notification"
            onClick={() => setCvAppliedNotice(false)}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      <Tabs
        label="Profile sections"
        tabs={[{ id: 'overview', label: 'Overview' }, { id: 'saved-jobs', label: 'Saved jobs' }]}
        activeTab={activeSection}
        onChange={setActiveSection}
      >
        {tab => tab === 'saved-jobs' ? (activeSection === 'saved-jobs' ? <SavedJobsPanel /> : null) : (
          <ProfileBentoGrid
            profile={profile}
            options={options}
            heroSlot={(
              <ProfileHeroCard
                profile={profile}
                options={options}
                onEdit={() => { setCvAppliedNotice(false); setMode('edit'); }}
                onOpenCv={() => { setCvAppliedNotice(false); setMode('cv'); }}
                cvStatus={cvStatus}
              />
            )}
            onEdit={() => { setCvAppliedNotice(false); setMode('edit'); }}
          />
        )}
      </Tabs>
    </PageContainer>
  );
}
