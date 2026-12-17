import { useEffect } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider';
import { getAdminMe } from './adminApi';
import { AdminLayout } from './AdminLayout';
import { AdminDashboard, AdminUsersPage, AdminCompaniesPage, AdminTechnologiesPage, AdminCareerRolesPage, AdminResourceReviewsPage } from './AdminPages';
import { AuditLogsPage } from './AuditLogsPage';
import { AdminJobsPage } from './AdminJobsPage';
import './admin.css';

function AdminGuard() {
  const { session, loading, setSession } = useAuth();
  const location = useLocation();
  const identity = useQuery({
    queryKey: ['admin', 'identity'],
    queryFn: ({ signal }) => getAdminMe({ signal }),
    enabled: !loading && Boolean(session),
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    const role = identity.data?.user?.role;
    if (session && typeof role === 'string' && session.user?.role !== role) {
      setSession({ ...session, user: { ...session.user, role } });
    }
  }, [identity.data?.user?.role, session, setSession]);

  if (loading) return <div className="admin-state" role="status">Checking your session…</div>;
  if (!session) return <Navigate to="/sign-in" replace state={{ from: location }} />;
  if (identity.isPending) return <div className="admin-state" role="status">Verifying administrator access…</div>;
  if (identity.error?.status === 401) return <Navigate to="/sign-in" replace state={{ from: location }} />;
  if (identity.error?.status === 403 || (!identity.error && identity.data?.user?.role !== 'administrator')) {
    return <section className="admin-denied" role="alert"><span className="admin-eyebrow">403 · Access denied</span><h1>Administrator access required</h1><p>This account is not allowed to open the admin workspace.</p><Link className="admin-button admin-button--quiet" to="/">Return to DevAtlas</Link></section>;
  }
  if (identity.error) return <section className="admin-denied" role="alert"><span className="admin-eyebrow">Could not verify access</span><h1>Admin access check failed</h1><p>{identity.error.message || 'We could not verify this session. No admin data was loaded.'}</p><button className="admin-button" type="button" onClick={() => identity.refetch()}>Retry verification</button></section>;
  return <AdminLayout><Outlet /></AdminLayout>;
}

export default function AdminRoutes() {
  return <Routes><Route element={<AdminGuard />}>
    <Route index element={<AdminDashboard />} />
    <Route path="jobs" element={<AdminJobsPage />} />
    <Route path="users" element={<AdminUsersPage />} />
    <Route path="companies" element={<AdminCompaniesPage />} />
    <Route path="technologies" element={<AdminTechnologiesPage />} />
    <Route path="career-roles" element={<AdminCareerRolesPage />} />
    <Route path="resource-reviews" element={<AdminResourceReviewsPage />} />
    <Route path="audit-logs" element={<AuditLogsPage />} />
    <Route path="*" element={<Navigate to="/admin" replace />} />
  </Route></Routes>;
}
