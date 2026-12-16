import { ArrowLeft } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { PicoBrandMark } from '../../features/pico';

export function AuthLayout() {
  return (
    <div className="auth-site">
      <a className="auth-skip-link" href="#auth-main">Skip to content</a>
      <header className="auth-header">
        <Link className="auth-brand" to="/" aria-label="DevAtlas home">
          <PicoBrandMark size={40} />
          <span>DevAtlas</span>
        </Link>
        <Link className="auth-header-back" to="/">
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to DevAtlas</span>
        </Link>
      </header>
      <main id="auth-main" className="auth-main">
        <Outlet />
      </main>
    </div>
  );
}
