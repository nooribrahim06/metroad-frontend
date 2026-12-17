import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Activity, Briefcase, BriefcaseBusiness, Building2, CircleUserRound, Code2, LayoutDashboard, Layers3, PanelLeftClose, PanelLeftOpen, ScrollText } from 'lucide-react';

const navigation = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: CircleUserRound },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
  { to: '/admin/technologies', label: 'Technologies', icon: Code2 },
  { to: '/admin/career-roles', label: 'Career roles', icon: BriefcaseBusiness },
  { to: '/admin/resource-reviews', label: 'Resource reviews', icon: Layers3 },
  { to: '/admin/jobs', label: 'Jobs', icon: Briefcase },
  { to: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
];

export function AdminLayout({ children }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const ToggleIcon = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose;

  return <div className={`admin-shell${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}`}>
    <aside className="admin-sidebar" aria-label="Admin navigation">
      <div className="admin-sidebar__top">
        <button className="admin-icon-button admin-sidebar__toggle" type="button" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!sidebarCollapsed} aria-controls="admin-sidebar-navigation" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}><ToggleIcon size={17} /></button>
        <div className="admin-sidebar__brand"><span className="admin-brand-icon"><Activity size={20} /></span><span><strong>Admin workspace</strong><small>Platform management</small></span></div>
      </div>
      <div className="admin-sidebar__label">Workspace</div>
      <nav className="admin-sidebar__nav" id="admin-sidebar-navigation">
        {navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} title={sidebarCollapsed ? label : undefined} aria-label={sidebarCollapsed ? label : undefined} className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}><Icon size={18} aria-hidden="true" /><span>{label}</span></NavLink>)}
      </nav>
    </aside>
    <div className="admin-main">{children || <Outlet />}</div>
  </div>;
}
