import { Link } from 'react-router-dom';
import { ArrowUpRight, TrainFront } from 'lucide-react';
import { Select } from '../../shared/components/Select';
import { exhibits } from './exhibits';

export function MemberDeparture({ career, displayName, choosingFirstLine, start, firstStop, resume, preview, newAccount, onPreviewChange, onOpen, headingRef }) {
  const exhibit = exhibits[career.slug];
  const destination = !choosingFirstLine && start
    ? `/learning-map?${new URLSearchParams({ path: career.learningLineSlug, station: start.id })}`
    : '/learning-map';

  return <header className="member-departure">
    <div className="member-departure__main">
      <div className="member-departure__welcome">
        <p className="member-departure__label"><TrainFront size={18} aria-hidden="true" />{preview ? 'Personal home · Sample data' : 'Your learning journey'}</p>
        <h1 ref={headingRef} tabIndex={-1}>{preview ? 'Your journey' : `Welcome, ${displayName}`}</h1>
        <p>{choosingFirstLine ? 'Choose a career line to start exploring its stations.' : resume ? `Pick up where you left off on the ${career.name} line.` : `Explore the stations on the ${career.name} line.`}</p>
        {preview && <Select className="landing-select member-preview-select" label="Preview as" value={newAccount ? 'new' : 'returning'} onChange={onPreviewChange} options={[{ value: 'returning', label: 'Returning learner' }, { value: 'new', label: 'New learner' }]} />}
      </div>
      <div key={career.slug} className="departure-city" aria-hidden="true">
        <svg viewBox="0 0 360 220" fill="currentColor">
          <circle cx="206" cy="112" r="98" opacity=".12" />
          <path opacity=".15" d="M0 188v-48h36v-29h14V80h22v46h22V52h28v84h83V92h26v31h33V62h12V42h6V25h3v17h7v20h12v92h16v-49h30v83Z" />
          <path opacity=".22" d="M12 188v-22h19v-17h26v-42l32-12v58h22v-37h20v70h109v-46h21v-27h30v28h32v28h37v19Z" />
          <path d="M0 189H360M36 196h258M85 204h258" stroke="currentColor" opacity=".5" />
        </svg>
        <div className="departure-train"><img src="/images/metro-train-v4.png" width="700" height="800" alt="" /></div>
      </div>
    </div>
    <div className="member-pass__stub">
      <div className="member-pass__top"><span className="member-pass__code">{exhibit.code}</span>{career.name} line</div>
      <span className="member-pass__caption">{choosingFirstLine ? 'Starting point' : resume ? 'Last opened' : 'First stop'}</span>
      <strong key={career.slug}>{(choosingFirstLine ? firstStop : start?.name) || 'Explore the map'}</strong>
      <Link className="landing-button" to={destination} onClick={() => { if (start && !choosingFirstLine) onOpen(start.id); }}>
        {!choosingFirstLine && start ? resume ? 'Continue learning' : 'Start learning' : 'Full learning map'}<ArrowUpRight size={17} aria-hidden="true" />
      </Link>
    </div>
  </header>;
}
