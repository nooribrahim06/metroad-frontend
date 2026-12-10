import { lazy, Suspense } from 'react';
import { useOutletContext } from 'react-router-dom';
import { GuestLanding } from '../features/landing/GuestLanding';
import { LoadingState } from '../shared/components';

const MemberHome = lazy(() => import('../features/landing/MemberHome'));

function MemberHomeLoader(props) {
  return (
    <Suspense fallback={<LoadingState message="Loading your journey…" />}>
      <MemberHome {...props} />
    </Suspense>
  );
}

export function MemberHomePreview() {
  return <MemberHomeLoader preview />;
}

export function HomePage() {
  const { profile } = useOutletContext();
  return profile
    ? <MemberHomeLoader key={profile.profileId ?? profile.userId} profile={profile} />
    : <GuestLanding canSetUpProfile={profile === null} />;
}
