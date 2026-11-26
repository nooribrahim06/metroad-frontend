import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { ComponentShowcasePage } from '../pages/ComponentShowcasePage';
import { HomePage } from '../pages/HomePage';
import { LearningPlaygroundPage } from '../pages/LearningPlaygroundPage';
import { CareerInsightsPage } from '../pages/CareerInsightsPage';
import { SalaryAnalyticsPage } from '../pages/SalaryAnalyticsPage';
import { CompareCareersPage } from '../pages/CompareCareersPage';
import { DataSourcesPage } from '../pages/DataSourcesPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { MyProfilePage } from '../pages/MyProfilePage';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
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
