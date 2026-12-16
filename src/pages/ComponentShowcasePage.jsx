import { useState } from 'react';
import { ArrowRight, Check, Compass, Plus, Save, Users } from 'lucide-react';
import {
  Badge, Button, Card, EmptyState, ErrorState, LoadingState,
  PageContainer, Select, StatCard, Tabs,
} from '../shared/components';
import { PICO_STATE_LIST, PicoSprite, usePico } from '../features/pico';
import './showcase.css';

const exampleOptions = [
  { value: 'overview', label: 'Overview' },
  { value: 'details', label: 'Details' },
  { value: 'history', label: 'History' },
];

export function ComponentShowcasePage() {
  const [selection, setSelection] = useState('overview');
  const [errorSelection, setErrorSelection] = useState('');
  const [tab, setTab] = useState('overview');
  const [feedback, setFeedback] = useState('Choose an action to try its feedback.');
  const [retried, setRetried] = useState(false);
  const [hasItem, setHasItem] = useState(false);
  const [picoState, setPicoState] = useState('idle_hello');
  const { react } = usePico();

  return (
    <PageContainer className="showcase-page">
      <header className="showcase-intro intro-reveal">
        <p className="eyebrow">Design system / 01</p>
        <h1><span className="intro-reveal__line">The pieces behind</span>{' '}<em className="intro-reveal__line">the journey.</em></h1>
        <p>Our shared interface, in every state. These examples use sample content so the team can review behavior, spacing, and keyboard access together.</p>
      </header>

      <section className="showcase-section" aria-labelledby="showcase-actions">
        <div className="showcase-section__heading">
          <span className="showcase-index">01</span>
          <div><h2 id="showcase-actions">Actions</h2><p>One button, consistent feedback across the product.</p></div>
        </div>
        <Card>
          <div className="showcase-actions">
            <Button trailingIcon={ArrowRight} onClick={() => setFeedback('Primary action selected.')}>Continue</Button>
            <Button variant="secondary" leadingIcon={Save} onClick={() => setFeedback('Your example has been saved.')}>Save example</Button>
            <Button variant="ghost" onClick={() => setFeedback('Text action selected.')}>Learn more</Button>
            <Button disabled>Unavailable</Button>
            <Button loading>Saving example</Button>
          </div>
          <p className="showcase-feedback" role="status">{feedback}</p>
          <p className="showcase-caption">Use Tab to inspect focus, Enter to activate, and a pointer to inspect hover and pressed states. Loading preserves the label and button width.</p>
        </Card>
      </section>

      <section className="showcase-section" aria-labelledby="showcase-content">
        <div className="showcase-section__heading">
          <span className="showcase-index">02</span>
          <div><h2 id="showcase-content">Content &amp; context</h2><p>Clear labels give every value and status its meaning.</p></div>
        </div>
        <div className="showcase-grid">
          <StatCard label="Example collection" value="24" unit="items" supportingText="Illustrative content for layout review." icon={Compass} status={<Badge tone="information">Sample data</Badge>} />
          <StatCard label="Example group" value="128" unit="people" supportingText="Numbers use tabular figures for easy scanning." icon={Users} />
          <Card elevated>
            <h3>Elevated surface</h3>
            <p>A restrained shadow for content that needs an extra layer. Ordinary cards stay flat.</p>
          </Card>
        </div>
        <Card className="showcase-badges">
          <Badge>Unavailable</Badge>
          <Badge tone="success">Available</Badge>
          <Badge tone="information">Information</Badge>
          <Badge tone="warning">Insufficient data</Badge>
          <Badge tone="error">Error</Badge>
        </Card>
      </section>

      <section className="showcase-section" aria-labelledby="showcase-inputs">
        <div className="showcase-section__heading">
          <span className="showcase-index">03</span>
          <div><h2 id="showcase-inputs">Choices</h2><p>Soft surfaces, underlined controls, and consistent keyboard access.</p></div>
        </div>
        <Card className="showcase-grid">
          <Select label="Example view" value={selection} onChange={setSelection} options={exampleOptions} helperText={`Selected: ${selection}.`} />
          <Select label="Disabled view" value="overview" disabled options={exampleOptions} helperText="Unavailable until another step is complete." />
          <Select label="View with an error" value={errorSelection} onChange={setErrorSelection} options={[{ value: '', label: 'Choose a view', disabled: true }, ...exampleOptions]} error={errorSelection ? undefined : 'Select a view before continuing.'} />
        </Card>
        <Card className="showcase-tabs">
          <Tabs
            label="Example content"
            activeTab={tab}
            onChange={setTab}
            tabs={[
              { id: 'overview', label: 'Overview', content: <p>Start with the overview. Use the arrow keys to move between tabs.</p> },
              { id: 'details', label: 'Details', content: <p>Details appear in their own labelled panel. Home and End move to the first and last available tabs.</p> },
              { id: 'history', label: 'History', content: <p>Every tab has a linked panel. Only the active tab belongs to the normal Tab sequence.</p> },
            ]}
          />
        </Card>
      </section>

      <section className="showcase-section" aria-labelledby="showcase-states">
        <div className="showcase-section__heading">
          <span className="showcase-index">04</span>
          <div><h2 id="showcase-states">A useful response, every time.</h2><p>Loading, errors, and empty results each need a different response.</p></div>
        </div>
        <div className="showcase-grid">
          <LoadingState message="Loading the example collection…" />
          {retried ? (
            <Card>
              <Badge tone="success"><Check size={16} aria-hidden="true" />Example recovered</Badge>
              <p role="status">Retry succeeded. The error has been replaced with content.</p>
              <Button variant="ghost" onClick={() => setRetried(false)}>Show error again</Button>
            </Card>
          ) : (
            <ErrorState title="Example could not load" message="Try again to see how a failed request can recover." onRetry={() => setRetried(true)} />
          )}
          {hasItem ? (
            <Card>
              <h3>Your example collection</h3>
              <p role="status">One example item added.</p>
              <Button variant="ghost" onClick={() => setHasItem(false)}>Clear collection</Button>
            </Card>
          ) : (
            <EmptyState title="Nothing here yet" explanation="A successful request can have no results." action={<Button variant="secondary" leadingIcon={Plus} onClick={() => setHasItem(true)}>Add example</Button>} />
          )}
        </div>
        <div className="showcase-grid showcase-grid--two">
          <ErrorState title="A read-only error example" message="An action is only shown when a retry is available." />
          <EmptyState title="No matching items" explanation="Optional actions can be omitted when there is no next action." />
        </div>
      </section>

      <section className="showcase-section" aria-labelledby="showcase-pico">
        <div className="showcase-section__heading">
          <span className="showcase-index">05</span>
          <div><h2 id="showcase-pico">Meet Pico, your interactive guide.</h2><p>Select any approved expression to preview Pico’s motion and trigger a live companion reaction.</p></div>
        </div>
        <div className="pico-showcase-grid">
          {PICO_STATE_LIST.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`pico-showcase-card${picoState === item.id ? ' is-selected' : ''}`}
              aria-pressed={picoState === item.id}
              onClick={() => {
                setPicoState(item.id);
                react({
                  state: item.id,
                  title: item.label,
                  message: item.alt,
                  durationMs: 4500,
                });
              }}
            >
              <PicoSprite state={item.id} size={96} interactive decorative />
              <strong>{item.label}</strong>
              <small>{item.alt}</small>
            </button>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
