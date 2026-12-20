import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpenCheck, ClipboardCheck, GraduationCap, Layers3 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider';
import { LoadingState } from '../../shared/components';
import { getAdvisorIdentity } from './advisorApi';
import { AdvisorLearningOutcomes, AdvisorQuizManagement, AdvisorResourceCatalog } from './AdvisorPages';
import './advisor.css';

const navigation = [
  ['/advisor/resources', 'Resources', ClipboardCheck],
  ['/advisor/quizzes', 'Quiz questions', BookOpenCheck],
  ['/advisor/outcomes', 'Learning outcomes', Layers3],
];

function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function AdvisorGuard() {
  const { session, loading } = useAuth();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const identity = useQuery({
    queryKey: ['advisor', 'identity'],
    queryFn: ({ signal }) => getAdvisorIdentity({ signal }),
    enabled: !loading && Boolean(session),
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === '[' && !event.ctrlKey && !event.metaKey && !event.altKey && !isEditableTarget(event.target)) {
        event.preventDefault();
        setSidebarCollapsed((collapsed) => !collapsed);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (loading) return <LoadingState message="Checking your session…" />;
  if (!session) return <Navigate to="/sign-in" replace state={{ from: location }} />;
  if (identity.isPending) return <LoadingState message="Verifying advisor access…" />;
  if (identity.error?.status === 401) return <Navigate to="/sign-in" replace state={{ from: location }} />;
  if (identity.error || !['advisor', 'administrator'].includes(identity.data?.role)) {
    return (
      <section className="advisor-denied">
        <p className="learning-map__eyebrow">Advisor workspace</p>
        <h1>Advisor access required</h1>
        <p>{identity.error?.message || 'This workspace is only available to advisor and administrator accounts.'}</p>
        <Link to="/learning-map">Return to the learning map</Link>
      </section>
    );
  }

  return (
    <div className={`advisor-shell${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}>
      <aside className="advisor-sidebar" aria-label="Advisor workspace">
        <div className="advisor-sidebar__top">
          <button
            className="advisor-brand"
            type="button"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
            aria-controls="advisor-sidebar-navigation"
            onClick={() => setSidebarCollapsed((value) => !value)}
          >
            <span className="advisor-brand__icon" aria-hidden="true"><GraduationCap size={18} /></span>
            <span className="advisor-brand__copy">
              <strong>Advisor workspace</strong>
              <small>Learning content</small>
            </span>
            <span className="advisor-nav-tooltip" aria-hidden="true">Expand sidebar</span>
          </button>
        </div>

        <nav id="advisor-sidebar-navigation">
          {navigation.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              aria-label={sidebarCollapsed ? label : undefined}
              className={({ isActive }) => `advisor-nav-link${isActive ? ' is-active' : ''}`}
            >
              <Icon size={18} className="advisor-nav-icon" aria-hidden="true" />
              <span className="advisor-nav-text">{label}</span>
              <span className="advisor-nav-tooltip" aria-hidden="true">{label}</span>
            </NavLink>
          ))}
        </nav>

        <Link
          className="advisor-back"
          to="/learning-map"
          aria-label={sidebarCollapsed ? 'Learning map' : undefined}
        >
          <span aria-hidden="true">←</span>
          <span className="advisor-nav-text">Learning map</span>
          <span className="advisor-nav-tooltip" aria-hidden="true">Learning map</span>
        </Link>
      </aside>
      <main className="advisor-main"><Outlet /></main>
    </div>
  );
}

export default function AdvisorRoutes() {
  return (
    <Routes>
      <Route element={<AdvisorGuard />}>
        <Route index element={<Navigate to="resources" replace />} />
        <Route path="resources" element={<AdvisorResourceCatalog />} />
        <Route path="quizzes" element={<AdvisorQuizManagement />} />
        <Route path="outcomes" element={<AdvisorLearningOutcomes />} />
        <Route path="*" element={<Navigate to="/advisor/resources" replace />} />
      </Route>
    </Routes>
  );
}
