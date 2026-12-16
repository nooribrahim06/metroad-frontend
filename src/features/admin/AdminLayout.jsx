import { NavLink, Outlet } from 'react-router-dom';
import { Activity, BarChart3, BriefcaseBusiness, Building2, CircleUserRound, Code2, LayoutDashboard, Layers3, ScrollText } from 'lucide-react';

const navigation = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: CircleUserRound },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
  { to: '/admin/technologies', label: 'Technologies', icon: Code2 },
  { to: '/admin/career-roles', label: 'Career roles', icon: BriefcaseBusiness },
  { to: '/admin/resource-reviews', label: 'Resource reviews', icon: Layers3 },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
];

export function AdminLayout({ children }) {
  return <div className="admin-shell">
    <aside className="admin-sidebar" aria-label="Admin navigation">
      <div className="admin-sidebar__brand"><span className="admin-brand-icon"><Activity size={20} /></span><span><strong>Admin workspace</strong><small>Platform management</small></span></div>
      <div className="admin-sidebar__label">Workspace</div>
      <nav className="admin-sidebar__nav">
        {navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}><Icon size={18} aria-hidden="true" /><span>{label}</span></NavLink>)}
      </nav>
    </aside>
    <div className="admin-main">{children || <Outlet />}</div>
  </div>;
}
