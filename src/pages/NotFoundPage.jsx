import { Link } from 'react-router-dom';
import { PicoSprite, usePico } from '../features/pico';
import { PageContainer } from '../shared/components';
import './pages.css';

export function NotFoundPage() {
  const { poke } = usePico();
  return (
    <PageContainer className="page pico-not-found">
      <div className="pico-not-found__card">
        <PicoSprite
          state="disappointed"
          size={168}
          interactive
          onClick={poke}
        />
        <div className="pico-not-found__copy">
          <p className="eyebrow">404 · Off the track</p>
          <h1>Page not found</h1>
          <p>The address does not match a DevAtlas page. Pico can guide you back to an active station.</p>
          <div className="pico-not-found__actions">
            <Link className="button button--primary" to="/">Return home</Link>
            <Link className="button button--secondary" to="/learning-map">Open learning map</Link>
            <Link className="button button--ghost" to="/salaries/compare">Compare careers</Link>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
