import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { AuthLayout } from '../features/auth/AuthLayout';
import { CheckEmailPage, OAuthCallbackPage, SignInPage, SignUpPage, VerifyEmailPage } from '../features/auth/AuthPages';
import { useAuth } from '../features/auth/AuthProvider';
import { ComponentShowcasePage } from '../pages/ComponentShowcasePage';
import { HomePage } from '../pages/HomePage';
import { LearningPlaygroundPage } from '../pages/LearningPlaygroundPage';
import { CareerInsightsPage } from '../pages/CareerInsightsPage';
import { SalaryAnalyticsPage } from '../pages/SalaryAnalyticsPage';
import { CompareCareersPage } from '../pages/CompareCareersPage';
import { DataSourcesPage } from '../pages/DataSourcesPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { MyProfilePage } from '../pages/MyProfilePage';
import { LoadingState } from '../shared/components';

const LearningMapPage = lazy(() => import('../pages/LearningMapPage'));
const AdminRoutes = lazy(() => import('../features/admin/AdminRoutes'));

function AccountRequired({ children }) {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="page-loading" role="status">Checking your session…</div>;
  return session ? children : <Navigate to="/sign-in" replace state={{ from: location }} />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/check-email" element={<CheckEmailPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/auth/callback" element={<OAuthCallbackPage />} />
        </Route>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/learning-map" element={
            <Suspense fallback={<LoadingState message="Loading the learning map…" />}>
              <LearningMapPage />
            </Suspense>
          } />
          <Route path="/salaries/analytics" element={<SalaryAnalyticsPage />} />
          <Route path="/salaries/compare" element={<CompareCareersPage />} />
          <Route path="/salaries/sources" element={<DataSourcesPage />} />
          <Route path="/salaries/:careerSlug" element={<CareerInsightsPage />} />
          <Route path="/showcase" element={<ComponentShowcasePage />} />
          <Route path="/learning-playground" element={<LearningPlaygroundPage />} />
          <Route path="/profile" element={<AccountRequired><MyProfilePage /></AccountRequired>} />
          <Route path="/admin/*" element={<Suspense fallback={<LoadingState message="Loading admin workspace…" />}><AdminRoutes /></Suspense>} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
