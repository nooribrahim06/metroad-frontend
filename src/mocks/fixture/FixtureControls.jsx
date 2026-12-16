import { useState } from 'react';
import { fixtureData, selectFixtureScenario, selectedScenario, resetFixtureMocks } from './scenarios';
import './fixture-controls.css';

export function FixtureControls() {
  const [open, setOpen] = useState(false);
  const [route, setRoute] = useState('GET /api/v1/map/progress');
  const [scenario, setScenario] = useState(() => selectedScenario(route) || '');
  return <aside className="fixture-controls" aria-label="Mock dataset controls">
    <button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>Mock scenarios</button>
    {open && <div className="fixture-controls__panel">
      <strong>DevAtlas supplied mock dataset</strong>
      <p>6 Frontend stations. Responses are named snapshots; filters do not recalculate them.</p>
      <label htmlFor="fixture-endpoint">Endpoint</label><select id="fixture-endpoint" value={route} onChange={event => {
        setRoute(event.target.value); setScenario(selectedScenario(event.target.value) || '');
      }}>{Object.keys(fixtureData.routes).map(key => <option key={key}>{key}</option>)}</select>
      <label htmlFor="fixture-scenario">Scenario</label><select id="fixture-scenario" value={scenario} onChange={event => setScenario(event.target.value)}>
        <option value="">Default</option>
        <optgroup label="Endpoint scenarios">{Object.keys(fixtureData.routes[route]).map(name => <option key={name}>{name}</option>)}</optgroup>
        <optgroup label="Shared errors">{Object.keys(fixtureData.sharedErrors).map(name => <option key={name} value={`error:${name}`}>{name}</option>)}</optgroup>
      </select>
      <button type="button" onClick={() => { selectFixtureScenario(route, scenario); window.location.reload(); }}>Apply and reload</button>
      <button type="button" onClick={() => { resetFixtureMocks(); window.location.reload(); }}>Reset mocks and sign out</button>
      <p><a href="/learning-map?path=frontend&station=web-fundamentals">Open Web Foundations</a></p>
      <details><summary>Test accounts</summary>{Object.entries(fixtureData.actors).map(([name, actor]) => <p key={name}><strong>{name}</strong><br />{actor.credentials.email}<br />{actor.credentials.password}</p>)}</details>
    </div>}
  </aside>;
}
