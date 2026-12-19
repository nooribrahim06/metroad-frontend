import { useCallback, useEffect, useRef, useState } from 'react';
import { BarChart3, BriefcaseBusiness, ChevronDown, GraduationCap, House, LogIn, LogOut, Map, Menu, MessageCircleQuestion, Scale, ShieldCheck, TrainFront, UserRound, X } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { PageContainer } from '../../shared/components/PageContainer';
import { getMyProfile } from '../../features/profile/profileApi';
import { useAuth } from '../../features/auth/AuthProvider';
import { PicoBrandMark, PicoCompanion, usePico } from '../../features/pico';
import './AppLayout.css';
import { useAuthSession } from '../../shared/auth/useAuthSession';

function MobilePicoButton({ onOpen }) {
  const { minimized, setMinimized, setDrawerOpen, drawerOpen } = usePico();
  return (
    <button
      type="button"
      className="mobile-pico-button"
      aria-expanded={drawerOpen}
      onClick={() => {
        onOpen();
        if (minimized) setMinimized(false);
        setDrawerOpen(true);
      }}
    >
      <MessageCircleQuestion size={16} aria-hidden="true" />
      Ask Pico
    </button>
  );
}

export function AppLayout() {
  const mapSession = useAuthSession();
  const [menuPath, setMenuPath] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signOutLoading, setSignOutLoading] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const { session: accountSession, adminVerified, signOut } = useAuth();
  const session = accountSession || mapSession;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const profileQuery = useQuery({ queryKey: ['my-profile'], queryFn: ({ signal }) => getMyProfile({ signal }), retry: false, enabled: Boolean(session) });
  const profile = profileQuery.data;
  const accountName = profile?.fullName || session?.user?.email || 'Your account';
  const accountInitial = accountName === 'Your account' ? <UserRound size={20} aria-hidden="true" /> : accountName.charAt(0).toUpperCase();

  useEffect(() => setAvatarFailed(false), [profile?.avatarUrl]);
  const location = useLocation();
  const locationKey = location.pathname + location.search;
  const menuOpen = menuPath === locationKey;
  const menuButton = useRef(null);
  const accountTrigger = useRef(null);
  const signOutCancelButton = useRef(null);
  const signOutDialog = useRef(null);
  const mainRef = useRef(null);
  const footerRef = useRef(null);
  useEffect(() => {
    const footer = footerRef.current;
    if (!footer || !window.IntersectionObserver) return;
    const shell = footer.parentElement;
    const observer = new IntersectionObserver(([entry]) => {
      shell.style.setProperty('--footer-visible', entry.intersectionRect.height + 'px');
    }, { threshold: Array.from({ length: 51 }, (_, i) => i / 50) });
    observer.observe(footer);
    return () => {
      observer.disconnect();
      shell.style.removeProperty('--footer-visible');
    };
  }, []);
  const previousPath = useRef(location.pathname);

  const cancelSignOut = useCallback(() => {
    if (signOutLoading) return;
    setSignOutOpen(false);
    setSignOutError('');
    window.requestAnimationFrame(() => accountTrigger.current?.focus());
  }, [signOutLoading]);

  useEffect(() => {
    if (previousPath.current !== location.pathname) {
      mainRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
      previousPath.current = location.pathname;
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!signOutOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    signOutCancelButton.current?.focus();
    function handleDialogKeys(event) {
      if (event.key === 'Escape') { event.preventDefault(); cancelSignOut(); }
      if (event.key !== 'Tab') return;
      const controls = [...(signOutDialog.current?.querySelectorAll('button:not([disabled])') || [])];
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    window.addEventListener('keydown', handleDialogKeys);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleDialogKeys);
    };
  }, [signOutOpen, cancelSignOut]);

  function closeOnEscape(event) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuPath(null);
      menuButton.current?.focus();
    }
  }

  function requestSignOut() {
    setAccountOpen(false);
    setMenuPath(null);
    setSignOutError('');
    setSignOutOpen(true);
  }

  async function handleSignOut() {
    if (signOutLoading) return;
    setSignOutLoading(true);
    setSignOutError('');
    try {
      await signOut();
      setSignOutOpen(false);
      setAccountOpen(false);
      queryClient.removeQueries({ queryKey: ['my-profile'] });
      navigate('/');
    } catch {
      setSignOutError('We couldnâ€™t log you out. Check your connection and try again.');
    } finally {
      setSignOutLoading(false);
    }
  }

  const navItems = [
    { to: '/', end: true, label: session ? 'My journey' : 'Home', icon: session ? TrainFront : House },
    { to: '/learning-map', label: 'Learning map', icon: Map },
    { to: '/salaries/analytics', label: 'Career insights', icon: BarChart3 },
    { to: '/jobs', label: 'Jobs', icon: BriefcaseBusiness },
    { to: '/salaries/compare', label: 'Compare careers', icon: Scale },
  ];

  return (
    <div className={`app-shell${session?.user?.role === 'administrator' ? ' app-shell--admin' : ''}`} onKeyDown={closeOnEscape}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <PageContainer className="site-header__content">
          <Link className="brand" to="/" aria-label="DevAtlas home"><PicoBrandMark size={52} /><span>DevAtlas</span></Link>
          <button className="menu-toggle" ref={menuButton} type="button" aria-expanded={menuOpen} aria-controls="primary-navigation" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setMenuPath(menuOpen ? null : locationKey)}>
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
          <nav id="primary-navigation" className={menuOpen ? 'site-nav is-open' : 'site-nav'} aria-label="Primary navigation">
            {navItems.map(({ to, end, label, icon: NavIcon }) => (
              <NavLink key={to} to={to} end={end} onClick={() => setMenuPath(null)}>
                <NavIcon size={16} strokeWidth={1.9} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
            {(session?.user?.role === 'advisor' || (session?.user?.role === 'administrator' && adminVerified)) && <NavLink to="/advisor" onClick={() => setMenuPath(null)}><GraduationCap size={17} aria-hidden="true" /><span>Advisor Portal</span></NavLink>}
            {!session && (
              <Link className="mobile-auth-link" to={`/sign-in?${new URLSearchParams({ returnTo: location.pathname + location.search })}`} onClick={() => setMenuPath(null)}>
                <LogIn size={16} strokeWidth={1.9} aria-hidden="true" />
                <span>Sign in</span>
              </Link>
            )}
            <MobilePicoButton onOpen={() => {
              setMenuPath(null);
              menuButton.current?.focus();
            }} />
            {session?.user?.role === 'administrator' && adminVerified && <NavLink to="/admin" onClick={() => setMenuPath(null)}><ShieldCheck size={17} aria-hidden="true" /><span>Admin Portal</span></NavLink>}
          </nav>
          {session ? <div className="account-menu">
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
              <button type="button" role="menuitem" className="account-menu__logout" onClick={requestSignOut}><LogOut size={17} aria-hidden="true" /> Log out</button>
            </div>}
          </div> : <div className="app-auth-links"><Link to={`/sign-in?${new URLSearchParams({ returnTo: location.pathname + location.search })}`}>Sign in</Link><Link to={`/sign-up?${new URLSearchParams({ returnTo: location.pathname + location.search })}`}>Create account</Link></div>}
        </PageContainer>
      </header>
      <main id="main-content" ref={mainRef} tabIndex={-1}><Outlet context={{ profile, profileStatus: profileQuery.status, profileError: profileQuery.error, retryProfile: profileQuery.refetch }} /></main>
      <footer ref={footerRef} className="site-footer">
        <PageContainer className="site-footer__content">
          <Link className="brand brand--footer" to="/" aria-label="DevAtlas start page">
            <PicoBrandMark size={40} />
            <span>DevAtlas<small>© {new Date().getFullYear()} DevAtlas</small></span>
          </Link>
          <nav className="footer-links" aria-label="Footer">
            {navItems.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end}>{to === '/' ? 'Home' : label}</NavLink>
            ))}
          </nav>
        </PageContainer>
      </footer>
      {signOutOpen && <div className="signout-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) cancelSignOut(); }}>
        <section className="signout-dialog" ref={signOutDialog} role="alertdialog" aria-modal="true" aria-labelledby="signout-title" aria-describedby="signout-description">
          <span className="signout-dialog__icon"><LogOut size={21} aria-hidden="true" /></span>
          <h2 id="signout-title">Log out?</h2>
          <p id="signout-description">Are you sure you want to log out of your DevAtlas account?</p>
          {signOutError && <p className="signout-dialog__error" role="alert">{signOutError}</p>}
          <div className="signout-dialog__actions">
            <button ref={signOutCancelButton} type="button" className="signout-dialog__cancel" onClick={cancelSignOut} disabled={signOutLoading}>Stay signed in</button>
            <button type="button" className="signout-dialog__confirm" onClick={handleSignOut} disabled={signOutLoading}><LogOut size={16} aria-hidden="true" /> {signOutLoading ? 'Logging outâ€¦' : 'Log out'}</button>
          </div>
        </section>
      </div>}
      <PicoCompanion profile={profile} />
    </div>
  );
}
