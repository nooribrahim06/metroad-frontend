import { Link } from 'react-router-dom';
import { ArrowUpRight, TrainFront } from 'lucide-react';
import { Select } from '../../shared/components/Select';
import { exhibits } from './exhibits';

export function MemberDeparture({ career, displayName, choosingFirstLine, start, resume, preview, newAccount, onPreviewChange, onOpen, headingRef }) {
  const exhibit = exhibits[career.slug];
  const destination = !choosingFirstLine && start
    ? `/learning-map?${new URLSearchParams({ path: career.learningLineSlug, station: start.id })}`
    : '/learning-map';

  return <header className="member-departure">
    <div className="member-departure__welcome">
      <p className="member-departure__label"><TrainFront size={17} aria-hidden="true" />{preview ? 'Personal home · Sample data' : 'Your learning journey'}</p>
      <h1 ref={headingRef} tabIndex={-1}>{preview ? 'Your journey' : `Welcome, ${displayName}`}</h1>
      <p>{choosingFirstLine ? 'Pick a line. Take your first step.' : 'A little further, one station at a time.'}</p>
      {preview && <Select className="landing-select member-preview-select" label="Preview as" value={newAccount ? 'new' : 'returning'} onChange={onPreviewChange} options={[{ value: 'returning', label: 'Returning learner' }, { value: 'new', label: 'New learner' }]} />}
    </div>
    <div className="member-pass">
      <div className="member-pass__trip">
        <div className="member-pass__top"><span className="member-pass__code">{exhibit.code}</span><span>{career.name} line</span></div>
        <span className="member-pass__caption">{choosingFirstLine ? 'Your first departure' : resume ? 'Pick up where you left off' : 'Ready to begin'}</span>
        <strong>{choosingFirstLine ? 'Choose your direction' : start?.name || 'Explore your next stop'}</strong>
        <div className="member-pass__track" aria-hidden="true"><i /><span /><i /><span /><TrainFront size={18} /></div>
      </div>
      <div className="member-pass__stub">
        <Link className="landing-button" to={destination} onClick={() => { if (start && !choosingFirstLine) onOpen(start.id); }}>
          {!choosingFirstLine && start ? resume ? 'Continue learning' : 'Start learning' : 'Full learning map'}<ArrowUpRight size={17} aria-hidden="true" />
        </Link>
        <span>Your journey, at your pace.</span>
        <div className="member-pass__barcode" aria-hidden="true" />
      </div>
    </div>
  </header>;
}
