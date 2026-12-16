import { TrainFront } from 'lucide-react';
import { PicoSprite } from '../pico';

export function JourneyStart({ career, ticketStop, onStart, stops, loading, failed, onRetry }) {
  const available = stops.length > 0;
  return (
    <section className="journey-start" aria-labelledby="journey-start-title">
      <div className="journey-start-copy" aria-live="polite">
        <p className="departure-label"><TrainFront size={16} aria-hidden="true" /> Your first route</p>
        <h2 id="journey-start-title">{career.name}</h2>
        <p>{career.description}</p>
        {available && <ol className="journey-start-skills" aria-label="First stations on this line">
          {stops.slice(0, 3).map((stop, idx) => (
            <li key={stop.id}>
              <span className="journey-start-step" aria-hidden="true">{idx + 1}</span>
              <span>{stop.name}</span>
            </li>
          ))}
        </ol>}
      </div>
      <div className="journey-start-action">
        <div className="journey-start-pico">
          <PicoSprite
            state={loading ? 'thinking' : available ? 'lets_go_running' : 'disappointed'}
            size={84}
            careerSlug={career.slug}
            interactive
            decorative
          />
          <span className="journey-start-pico__note">
            {loading ? 'Checking the timetable…' : available ? 'Ready to roll!' : 'Line unavailable right now'}
          </span>
        </div>
        <button type="button" className="departure-action" onClick={onStart} disabled={!available}>
          {ticketStop ? `Start at ${ticketStop}` : `Start the ${career.name} line`}
        </button>
        {failed ? <div role="alert">
          <p>We couldn’t load this line.</p>
          <button type="button" className="landing-text-link" onClick={onRetry}>Try again</button>
        </div> : <p role="status">{loading ? 'Loading stations…' : available ? 'You can switch lines any time.' : 'This path is not available in the current map. Choose another line to get started.'}</p>}
      </div>
    </section>
  );
}
