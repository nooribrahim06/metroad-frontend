import { lazy, Suspense } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { Compass, ArrowUpRight } from 'lucide-react';
import { LoadingState, ErrorState, PageContainer } from '../shared/components';
import { useAuth } from '../features/auth/AuthProvider';
import { useAuthSession } from '../shared/auth/useAuthSession';
import { onboardingPath } from '../shared/auth/returnTo';
import '../features/landing/transit.css';
import '../features/landing/landing.css';

const GuestLanding = lazy(() => import('../features/landing/GuestLanding'));
const MemberHome = lazy(() => import('../features/landing/MemberHome'));
function MemberHomeLoader(props) {
  return <Suspense fallback={<LoadingState message="Loading your journey…" />}><MemberHome {...props} /></Suspense>;
}
export function MemberHomePreview() { return <MemberHomeLoader preview />; }

export function HomePage() {
  const { session: account, loading, error, retrySession } = useAuth();
  const mapSession = useAuthSession();
  const { profile, profileStatus, profileError, retryProfile } = useOutletContext();
  const [params] = useSearchParams();
  if (loading) return <LoadingState message="Checking your session…" />;
  if (error) return <PageContainer className="page"><ErrorState title="We couldn’t check your session" message={error.message} onRetry={retrySession} /></PageContainer>;
  if (!account && !mapSession) return (
    <Suspense fallback={<LoadingState message="Loading…" />}>
      <GuestLanding />
    </Suspense>
  );
  if (profileStatus === 'pending' || profile === undefined && !profileError) return <LoadingState message="Loading your profile…" />;
  if (profileError) return <PageContainer className="page"><ErrorState title="We couldn’t load your profile" message={profileError.message} onRetry={retryProfile} /></PageContainer>;
  if (profile === null) return <PageContainer className="landing-onboarding">
    <div className="landing-onboarding__art" aria-hidden="true"><Compass size={96} strokeWidth={1} /><span>YOUR JOURNEY STARTS HERE</span></div>
    <p className="eyebrow">Your DevAtlas account</p><h1>A little about you.<br /><em className="editorial">A clearer direction.</em></h1>
    <p>Set up your profile to connect your interests to a learning path, track your progress, and discover recommendations.</p>
    <Link className="landing-button" to={onboardingPath('/' + (params.size ? `?${params}` : ''))}>Complete your profile <ArrowUpRight size={18} /></Link>
    <Link className="landing-text-link" to="/learning-map">Explore the map first</Link>
  </PageContainer>;
  return <MemberHomeLoader key={`${mapSession?.userId || account?.user?.id}:${profile.profileId || ''}`} profile={profile} />;
}
