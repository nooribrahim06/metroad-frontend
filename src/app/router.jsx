import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { AuthLayout } from '../features/auth/AuthLayout';
import { CheckEmailPage, ForgotPasswordPage, OAuthCallbackPage, ResetPasswordPage, AuthPortal, VerifyEmailPage } from '../features/auth/AuthPages';
import { useAuth } from '../features/auth/AuthProvider';
import { ComponentShowcasePage } from '../pages/ComponentShowcasePage';
import { HomePage, MemberHomePreview } from '../pages/HomePage';
import { LearningPlaygroundPage } from '../pages/LearningPlaygroundPage';
import { CareerInsightsPage } from '../pages/CareerInsightsPage';
import { SalaryAnalyticsPage } from '../pages/SalaryAnalyticsPage';
import { CompareCareersPage } from '../pages/CompareCareersPage';
import { DataSourcesPage } from '../pages/DataSourcesPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { MyProfilePage } from '../pages/MyProfilePage';
import { LoadingState } from '../shared/components';
import { safeReturnTo } from '../shared/auth/returnTo';
import { useAuthSession } from '../shared/auth/useAuthSession';
import { JobsPage, JobDetailsPage } from '../features/jobs/JobsPage';

const LearningMapPage = lazy(() => import('../pages/LearningMapPage'));
const AdminRoutes = lazy(() => import('../features/admin/AdminRoutes'));
const AdvisorRoutes = lazy(() => import('../features/advisor/AdvisorRoutes'));
const ResourceWorkspace = lazy(() => import('../features/learning-map/ResourceWorkspace'));
const MapManagement = lazy(() => import('../features/learning-map/MapManagement'));

function AccountRequired({ children }) {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="page-loading" role="status">Checking your session…</div>;
  return session ? children : <Navigate to="/sign-in" replace state={{ from: location }} />;
}

function LegacyAuthRedirect({ to }) {
  const location = useLocation();
  const returnTo = safeReturnTo(new URLSearchParams(location.search).get('returnTo'));
  const search = returnTo ? `?${new URLSearchParams({ returnTo })}` : '';
  return <Navigate to={`${to}${search}`} replace />;
}

export function AppRouter() {
  const session = useAuthSession();
  const sessionKey = session ? `${session.userId}:${session.permissions.join(',')}` : 'guest';
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LegacyAuthRedirect to="/sign-in" />} />
        <Route path="/register" element={<LegacyAuthRedirect to="/sign-up" />} />
        <Route element={<AuthLayout />}>
          <Route path="/sign-up" element={<AuthPortal />} />
          <Route path="/sign-in" element={<AuthPortal />} />
          <Route path="/check-email" element={<CheckEmailPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/callback" element={<OAuthCallbackPage />} />
        </Route>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/jobs" element={<JobsPage />} />
          <Route path="/jobs/:jobId" element={<JobDetailsPage />} />
          <Route path="/home-preview" element={<MemberHomePreview />} />
          <Route path="/learning-map" element={
            <Suspense fallback={<LoadingState message="Loading the learning map…" />}>
              <LearningMapPage key={sessionKey} />
            </Suspense>
          } />
          <Route path="/learning-map/submissions" element={<Suspense fallback={<LoadingState message="Loading submissions…" />}><ResourceWorkspace key={sessionKey} /></Suspense>} />
          <Route path="/learning-map/reviews" element={<Navigate to="/advisor/resources" replace />} />
          <Route path="/learning-map/manage" element={<Suspense fallback={<LoadingState message="Loading map management…" />}><MapManagement key={sessionKey} /></Suspense>} />
          <Route path="/salaries/analytics" element={<SalaryAnalyticsPage />} />
          <Route path="/salaries/compare" element={<CompareCareersPage />} />
          <Route path="/salaries/sources" element={<DataSourcesPage />} />
          <Route path="/salaries/:careerSlug" element={<CareerInsightsPage />} />
          <Route path="/showcase" element={<ComponentShowcasePage />} />
          <Route path="/learning-playground" element={<LearningPlaygroundPage />} />
          <Route path="/profile" element={<AccountRequired><MyProfilePage /></AccountRequired>} />
          <Route path="/admin/*" element={<Suspense fallback={<LoadingState message="Loading admin workspace…" />}><AdminRoutes /></Suspense>} />
          <Route path="/advisor/*" element={<Suspense fallback={<LoadingState message="Loading advisor workspace…" />}><AdvisorRoutes /></Suspense>} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
