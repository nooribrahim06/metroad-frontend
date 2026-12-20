import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Briefcase,
  BriefcaseBusiness,
  Building2,
  CircleUserRound,
  Code2,
  LayoutDashboard,
  Layers3,
  ScrollText,
} from 'lucide-react';
import { getResourceReviews } from './adminApi';

const navigation = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: CircleUserRound },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
  { to: '/admin/technologies', label: 'Technologies', icon: Code2 },
  { to: '/admin/career-roles', label: 'Career roles', icon: BriefcaseBusiness },
  { to: '/admin/resource-reviews', label: 'Resource reviews', icon: Layers3, showPendingBadge: true },
  { to: '/admin/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
];

function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function AdminLayout({ children }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const navRef = useRef(null);
  const { pathname } = useLocation();

  const pendingReviewsQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'pending-reviews'],
    queryFn: () => getResourceReviews({ page: 1, limit: 1 }),
    staleTime: 30_000,
    retry: false,
  });
  const pendingCount = pendingReviewsQuery.data?.pagination?.total;

  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector('[aria-current="page"]');
    if (current && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft += current.getBoundingClientRect().left - nav.getBoundingClientRect().left
        + (current.offsetWidth - nav.clientWidth) / 2;
    }
  }, [pathname, sidebarCollapsed]);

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

  return (
    <div className={`admin-shell${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}>
      <aside className="admin-sidebar" aria-label="Admin navigation">
        <div className="admin-sidebar__top">
          <button
            className="admin-sidebar__brand"
            type="button"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
            aria-controls="admin-sidebar-navigation"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <span className="admin-brand-icon" aria-hidden="true"><Activity size={18} /></span>
            <span className="admin-sidebar__brand-copy">
              <strong>Admin workspace</strong>
              <small>Platform management</small>
            </span>
            <span className="admin-nav-tooltip" aria-hidden="true">Expand sidebar</span>
          </button>
        </div>

        <nav ref={navRef} className="admin-sidebar__nav" id="admin-sidebar-navigation">
          {navigation.map(({ to, label, icon: Icon, end, showPendingBadge }) => {
            const hasBadge = showPendingBadge && typeof pendingCount === 'number';
            const badgeZero = hasBadge && pendingCount === 0;
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                aria-label={sidebarCollapsed ? label : undefined}
                className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
              >
                <Icon size={18} className="admin-nav-icon" aria-hidden="true" />
                <span className="admin-nav-text">{label}</span>
                {hasBadge && (
                  <span
                    className={`admin-nav-badge${badgeZero ? ' is-zero' : ' is-pending'}`}
                    aria-label={badgeZero ? 'No pending reviews' : `${pendingCount} pending reviews`}
                  >
                    {badgeZero ? '✓' : pendingCount}
                  </span>
                )}
                <span className="admin-nav-tooltip" aria-hidden="true">{label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <div className="admin-main">{children || <Outlet />}</div>
    </div>
  );
}
