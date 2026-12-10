import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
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
import { useAuthSession } from '../shared/auth/useAuthSession';

const LearningMapPage = lazy(() => import('../pages/LearningMapPage'));
const ResourceWorkspace = lazy(() => import('../features/learning-map/ResourceWorkspace'));
const MapManagement = lazy(() => import('../features/learning-map/MapManagement'));
const AuthPage = lazy(() => import('../pages/AuthPage'));

export function AppRouter() {
  const session = useAuthSession();
  const sessionKey = session ? `${session.userId}:${session.permissions.join(',')}` : 'guest';
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<Suspense fallback={<LoadingState message="Loading sign in…" />}><AuthPage /></Suspense>} />
          <Route path="/register" element={<Suspense fallback={<LoadingState message="Loading account setup…" />}><AuthPage register /></Suspense>} />
          <Route path="/home-preview" element={<MemberHomePreview />} />
          <Route path="/learning-map" element={
            <Suspense fallback={<LoadingState message="Loading the learning map…" />}>
              <LearningMapPage key={sessionKey} />
            </Suspense>
          } />
          <Route path="/learning-map/submissions" element={<Suspense fallback={<LoadingState message="Loading submissions…" />}><ResourceWorkspace key={sessionKey} /></Suspense>} />
          <Route path="/learning-map/reviews" element={<Suspense fallback={<LoadingState message="Loading reviews…" />}><ResourceWorkspace key={sessionKey} review /></Suspense>} />
          <Route path="/learning-map/manage" element={<Suspense fallback={<LoadingState message="Loading map management…" />}><MapManagement key={sessionKey} /></Suspense>} />
          <Route path="/salaries/analytics" element={<SalaryAnalyticsPage />} />
          <Route path="/salaries/compare" element={<CompareCareersPage />} />
          <Route path="/salaries/sources" element={<DataSourcesPage />} />
          <Route path="/salaries/:careerSlug" element={<CareerInsightsPage />} />
          <Route path="/showcase" element={<ComponentShowcasePage />} />
          <Route path="/learning-playground" element={<LearningPlaygroundPage />} />
          <Route path="/profile" element={<MyProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
