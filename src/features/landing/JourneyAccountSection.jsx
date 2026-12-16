import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Ticket, TrainFront } from 'lucide-react';
import { PicoSprite } from '../pico';
import { exhibits } from './exhibits';
import './journey-account.css';

export function JourneyAccountSection({ career, authQuery }) {
  const exhibit = exhibits[career.slug];
  const [stamped, setStamped] = useState(false);

  return (
    <section
      className="landing-account journey-account journey-pass"
      aria-labelledby="landing-account-title"
      data-stamped={stamped}
      style={{ '--journey-ink': exhibit.ink, '--journey-tint': exhibit.tint }}
    >
      <div className="journey-pass__body" data-landing-copy>
        <span className="journey-pass__edition">
          <TrainFront size={17} aria-hidden="true" /> DevAtlas · Your journey pass
        </span>
        <h2 id="landing-account-title">
          Make this <em className="editorial">your journey.</em>
        </h2>
        <p>A direction to explore. Progress worth keeping — and quizzes that stick.</p>
        <div className="journey-pass__badges">
          <span className="journey-pass__line">
            <span aria-hidden="true" /> {career.name} line
          </span>
          <span className="journey-pass__perk" aria-hidden="true">
            <Ticket size={13} /> Free seat · Sync anytime
          </span>
        </div>
      </div>

      <div className="journey-pass__stub">
        <div className="journey-pass__mascot" aria-hidden="true">
          <PicoSprite
            state={stamped ? 'celebrating' : 'lets_go_running'}
            size={76}
            careerSlug={career.slug}
            interactive
            decorative
            onClick={() => setStamped((prev) => !prev)}
          />
          <span className="journey-pass__stamp">{stamped ? 'STAMPED!' : 'BOARDING OPEN'}</span>
        </div>
        <Link className="landing-button" to={`/sign-up?${authQuery}`}>
          Create account <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
        <Link className="landing-text-link" to={`/sign-in?${authQuery}`}>
          Already have an account? Sign in
        </Link>
        <div className="journey-pass__barcode" aria-hidden="true" />
      </div>
    </section>
  );
}
