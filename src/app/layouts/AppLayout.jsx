import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import { PageContainer } from '../../shared/components/PageContainer';
import { getMyProfile } from '../../features/profile/profileApi';
import './AppLayout.css';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { signOut } from '../../shared/auth/backendAuth';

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
  const session = useAuthSession();
  const mocksEnabled = import.meta.env.VITE_ENABLE_MOCKS === 'true';
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [menuPath, setMenuPath] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: ({ signal }) => getMyProfile({ signal }), retry: false, enabled: mocksEnabled || Boolean(session) });
  const profile = profileQuery.data;
  const accountName = profile?.fullName || session?.user?.email || 'Your account';
  const accountInitial = accountName === 'Your account' ? <UserRound size={20} aria-hidden="true" /> : accountName.charAt(0).toUpperCase();

  useEffect(() => setAvatarFailed(false), [profile?.avatarUrl]);
  const location = useLocation();
  const isLearningMap = Boolean(useMatch('/learning-map'));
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
            <NavLink to="/" end onClick={() => setMenuPath(null)}>{profile ? 'My journey' : 'Overview'}</NavLink>
            <NavLink to="/learning-map" onClick={() => setMenuPath(null)}>Learning map</NavLink>
            <NavLink to="/salaries/analytics" onClick={() => setMenuPath(null)}>Career insights</NavLink>
            <NavLink to="/salaries/compare" onClick={() => setMenuPath(null)}>Compare careers</NavLink>
            <NavLink to="/salaries/sources" onClick={() => setMenuPath(null)}>Sources</NavLink>
          </nav>
          {!mocksEnabled && !session ? <Link className="guest-map-link" to={`/login?${new URLSearchParams({ returnTo: location.pathname + location.search })}`}>Sign in</Link> : !profile && location.pathname === '/' ? <Link className="guest-map-link" to="/learning-map">Open map</Link> : <div className="account-menu">
            <button className="account-menu__trigger" type="button" aria-expanded={accountOpen} aria-haspopup="menu" onClick={() => { setAccountOpen((open) => !open); setMenuPath(null); }}>
              <span className="account-menu__avatar">{profile?.avatarUrl && !avatarFailed ? <img src={profile.avatarUrl} alt="" onError={() => setAvatarFailed(true)} /> : accountInitial}</span>
              <span className="account-menu__name">{accountName}</span><ChevronDown size={16} aria-hidden="true" />
            </button>
            {accountOpen && <div className="account-menu__popover" role="menu">
              <div className="account-menu__identity">
                <span className="account-menu__avatar account-menu__avatar--large">{profile?.avatarUrl && !avatarFailed ? <img src={profile.avatarUrl} alt="" onError={() => setAvatarFailed(true)} /> : accountInitial}</span>
                <div><strong>{accountName}</strong><small>{profile?.headline || 'Personalize your DevAtlas account'}</small></div>
              </div>
              <Link to="/profile" role="menuitem" onClick={() => setAccountOpen(false)}><UserRound size={17} aria-hidden="true" /> Profile</Link>
              {session?.source === 'backend' && <button type="button" role="menuitem" className="account-menu__logout" disabled={signingOut} onClick={async () => {
                setSigningOut(true); setLogoutError('');
                try { await signOut(); setAccountOpen(false); } catch (error) { setLogoutError(error.message); } finally { setSigningOut(false); }
              }}><LogOut size={17} aria-hidden="true" /> {signingOut ? 'Signing out…' : 'Log out'}</button>}
              {logoutError && <p role="alert">{logoutError}</p>}
            </div>}
          </div>}
        </PageContainer>
      </header>
      <main id="main-content" ref={mainRef} tabIndex={-1}><Outlet context={{ profile }} /></main>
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
