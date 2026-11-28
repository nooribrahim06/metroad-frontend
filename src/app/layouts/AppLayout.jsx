import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import { PageContainer } from '../../shared/components/PageContainer';
import { careerLines } from '../../features/career-lines';
import './AppLayout.css';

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

export function AppLayout() {
  const [menuPath, setMenuPath] = useState(null);
  const location = useLocation();
  const isLearningMap = Boolean(useMatch('/learning-map'));
  const activeCareer = careerLines.find((career) => location.pathname === `/salaries/${career.slug}`);
  const locationKey = location.pathname + location.search;
  const menuOpen = menuPath === locationKey;
  const menuButton = useRef(null);
  const mainRef = useRef(null);
  const previousPath = useRef(location.pathname);

  useEffect(() => {
    if (previousPath.current !== location.pathname) {
      mainRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
      previousPath.current = location.pathname;
    }
  }, [location.pathname]);

  function closeOnEscape(event) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuPath(null);
      menuButton.current?.focus();
    }
  }

  return (
    <div className={isLearningMap ? 'app-shell app-shell--map' : 'app-shell'} onKeyDown={closeOnEscape}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <PageContainer className="site-header__content">
          <Link className="brand" to="/" aria-label="DevAtlas home"><BrandMark /><span>DevAtlas</span></Link>
          <button className="menu-toggle" ref={menuButton} type="button" aria-expanded={menuOpen} aria-controls="primary-navigation" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setMenuPath(menuOpen ? null : locationKey)}>
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
          <nav id="primary-navigation" className={menuOpen ? 'site-nav is-open' : 'site-nav'} aria-label="Primary navigation">
            <NavLink to="/" end onClick={() => setMenuPath(null)}>Overview</NavLink>
            <NavLink to="/learning-map" onClick={() => setMenuPath(null)}>Learning map</NavLink>
            <NavLink to={`/salaries/${activeCareer?.slug ?? 'backend'}`} onClick={() => setMenuPath(null)}>Career insights</NavLink>
            <NavLink to="/salaries/compare" onClick={() => setMenuPath(null)}>Compare careers</NavLink>
            <NavLink to="/salaries/sources" onClick={() => setMenuPath(null)}>Sources</NavLink>
          </nav>
          <Link className="header-action" to="/salaries/compare">Find your direction <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </PageContainer>
      </header>
      <main id="main-content" ref={mainRef} tabIndex={-1}><Outlet /></main>
      {!isLearningMap && <footer className="site-footer">
        <PageContainer className="site-footer__content">
          <Link className="brand brand--footer" to="/"><BrandMark /><span>DevAtlas</span></Link>
          <p>A little perspective. A clearer direction.</p>
          <div className="footer-links">
            <Link to="/salaries/sources">Sources & methodology</Link>
            <Link to="/showcase">Design system</Link>
          </div>
        </PageContainer>
      </footer>}
    </div>
  );
}
