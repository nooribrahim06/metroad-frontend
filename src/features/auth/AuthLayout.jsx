import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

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
  const isSignInOrUp = location.pathname === '/sign-in' || location.pathname === '/sign-up';
  return (
    <div className={`auth-site${isSignInOrUp ? ' auth-site--switch' : ''}`}>
      <a className="auth-skip-link" href="#auth-main">Skip to content</a>
      <header className="auth-header">
        <Link className="auth-brand" to="/" aria-label="DevAtlas home"><BrandMark /><span>DevAtlas</span></Link>
        <nav className="auth-primary-nav" aria-label="Primary navigation">
          <NavLink to="/">Overview</NavLink>
          <NavLink to="/learning-map">Learning map</NavLink>
          <NavLink to="/salaries/analytics">Career Insights</NavLink>
          <NavLink to="/salaries/compare">Compare Careers</NavLink>
          <NavLink to="/salaries/sources">Sources</NavLink>
        </nav>
        <div className="auth-header-actions">
          <Link className={`auth-header-button${signInActive ? ' auth-header-button--solid' : ' auth-header-button--outline'}`} to="/sign-in">Sign in</Link>
          <Link className={`auth-header-button${signInActive ? ' auth-header-button--outline' : ' auth-header-button--solid'}`} to="/sign-up">Sign up</Link>
        </div>
      </header>
      <main id="auth-main" className="auth-main"><Outlet /></main>
    </div>
  );
}
