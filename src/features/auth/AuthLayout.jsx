import { BarChart3, BookOpen, House, Map, Scale } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

const AUTH_NAV_ITEMS = [
  { to: '/', end: true, label: 'Overview', icon: House },
  { to: '/learning-map', label: 'Learning map', icon: Map },
  { to: '/salaries/analytics', label: 'Career Insights', icon: BarChart3 },
  { to: '/salaries/compare', label: 'Compare Careers', icon: Scale },
  { to: '/salaries/sources', label: 'Sources', icon: BookOpen },
];

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" aria-hidden="true">
      <path d="M16 5v12L6 26m10-9 10 9" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="5" r="3" fill="var(--color-page)" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="17" r="3" fill="var(--color-page)" stroke="currentColor" strokeWidth="2" />
      <circle cx="6" cy="26" r="3" fill="var(--color-page)" stroke="currentColor" strokeWidth="2" />
      <circle cx="26" cy="26" r="3" fill="var(--color-page)" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function AuthLayout() {
  const location = useLocation();
  const signInActive = location.pathname === '/sign-in';
  return (
    <div className="auth-site">
      <a className="auth-skip-link" href="#auth-main">Skip to content</a>
      <header className="auth-header">
        <Link className="auth-brand" to="/" aria-label="DevAtlas home"><BrandMark /><span>DevAtlas</span></Link>
        <nav className="auth-primary-nav" aria-label="Primary navigation">
          {AUTH_NAV_ITEMS.map(({ to, end, label, icon: NavIcon }) => (
            <NavLink key={to} to={to} end={end}>
              <NavIcon size={16} strokeWidth={1.9} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="auth-header-actions">
          <Link className={`auth-header-button${signInActive ? ' auth-header-button--solid' : ' auth-header-button--outline'}`} to={`/sign-in${location.search}`}>Sign in</Link>
          <Link className={`auth-header-button${signInActive ? ' auth-header-button--outline' : ' auth-header-button--solid'}`} to={`/sign-up${location.search}`}>Sign up</Link>
        </div>
      </header>
      <main id="auth-main" className="auth-main"><Outlet /></main>
    </div>
  );
}
