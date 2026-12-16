import { Link } from 'react-router-dom';
import { ArrowUpRight, TrainFront } from 'lucide-react';
import { exhibits } from './exhibits';
import './journey-account.css';

export function JourneyAccountSection({ career, authQuery }) {
  const exhibit = exhibits[career.slug];
  return <section className="landing-account journey-account journey-pass" aria-labelledby="landing-account-title" style={{ '--journey-ink': exhibit.ink, '--journey-tint': exhibit.tint }}>
    <div className="journey-pass__body" data-landing-copy>
      <span className="journey-pass__edition"><TrainFront size={17} aria-hidden="true" /> DevAtlas · Your journey pass</span>
      <h2 id="landing-account-title">Make this <em className="editorial">your journey.</em></h2>
      <p>A direction to explore. Progress worth keeping.</p>
      <span className="journey-pass__line"><span aria-hidden="true" /> {career.name} line</span>
    </div>
    <div className="journey-pass__stub">
      <Link className="landing-button" to={`/sign-up?${authQuery}`}>Create account <ArrowUpRight size={18} aria-hidden="true" /></Link>
      <Link className="landing-text-link" to={`/sign-in?${authQuery}`}>Already have an account? Sign in</Link>
      <div className="journey-pass__barcode" aria-hidden="true" />
    </div>
  </section>;
}
