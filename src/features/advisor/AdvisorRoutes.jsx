import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpenCheck, ClipboardCheck, GraduationCap, Layers3, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider';
import { LoadingState } from '../../shared/components';
import { getAdvisorIdentity } from './advisorApi';
import { AdvisorLearningOutcomes, AdvisorQuizManagement, AdvisorResourceCatalog } from './AdvisorPages';
import './advisor.css';

function AdvisorGuard() {
  const { session, loading } = useAuth();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const identity = useQuery({ queryKey: ['advisor', 'identity'], queryFn: ({ signal }) => getAdvisorIdentity({ signal }), enabled: !loading && Boolean(session), retry: false, staleTime: 0, refetchOnMount: 'always' });
  if (loading) return <LoadingState message="Checking your session…" />;
  if (!session) return <Navigate to="/sign-in" replace state={{ from: location }} />;
  if (identity.isPending) return <LoadingState message="Verifying advisor access…" />;
  if (identity.error?.status === 401) return <Navigate to="/sign-in" replace state={{ from: location }} />;
  if (identity.data?.role === 'administrator') return <Navigate to="/admin" replace />;
  if (identity.error || identity.data?.role !== 'advisor') return <section className="advisor-denied"><p className="learning-map__eyebrow">Advisor workspace</p><h1>Advisor access required</h1><p>{identity.error?.message || 'This workspace is only available to advisor accounts.'}</p><Link to="/learning-map">Return to the learning map</Link></section>;
  const ToggleIcon = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose;
  return <div className={`advisor-shell${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}><aside className="advisor-sidebar" aria-label="Advisor workspace">
    <div className="advisor-sidebar__top"><button className="advisor-sidebar__toggle" type="button" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!sidebarCollapsed} onClick={() => setSidebarCollapsed(value => !value)}><ToggleIcon size={17} /></button><Link className="advisor-brand" to="/advisor"><span className="advisor-brand__icon"><GraduationCap size={19} /></span><span className="advisor-brand__copy"><strong>Advisor workspace</strong><small>Learning content</small></span></Link></div>
    <div className="advisor-sidebar__label">Workspace</div><nav>{[
      ['/advisor/resources', 'Resources', ClipboardCheck], ['/advisor/quizzes', 'Quiz questions', BookOpenCheck], ['/advisor/outcomes', 'Learning outcomes', Layers3],
    ].map(([to, label, Icon]) => <NavLink key={to} to={to} title={sidebarCollapsed ? label : undefined} aria-label={sidebarCollapsed ? label : undefined} className={({ isActive }) => `advisor-nav-link${isActive ? ' is-active' : ''}`}><Icon size={18} aria-hidden="true" /><span>{label}</span></NavLink>)}</nav><Link className="advisor-back" to="/learning-map">← <span>Learning map</span></Link></aside><main className="advisor-main"><Outlet /></main></div>;
}

export default function AdvisorRoutes() {
  return <Routes><Route element={<AdvisorGuard />}><Route index element={<Navigate to="resources" replace />} /><Route path="resources" element={<AdvisorResourceCatalog />} /><Route path="quizzes" element={<AdvisorQuizManagement />} /><Route path="outcomes" element={<AdvisorLearningOutcomes />} /><Route path="*" element={<Navigate to="/advisor/resources" replace />} /></Route></Routes>;
}
