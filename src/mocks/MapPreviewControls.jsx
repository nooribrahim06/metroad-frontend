import { useAuthSession } from '../shared/auth/useAuthSession';
import { getPreviewRole, selectPreviewRole } from './mapPreviewSession';
import './map-preview.css';

export function MapPreviewControls() {
  useAuthSession();
  const role = getPreviewRole();
  return <aside className="map-preview-controls" aria-label="Local preview controls">
    <div><strong>Local preview</strong><span>Sample data · changes stay in this browser</span></div>
    <label>Try as<select value={role} onChange={event => selectPreviewRole(event.target.value)}>
      <option value="guest">Guest</option><option value="learner">Learner</option><option value="advisor">Advisor</option><option value="administrator">Administrator</option>
    </select></label>
    <nav aria-label="Preview shortcuts"><a href="/">Home</a><a href="/learning-map">Metro map</a><a href="/profile">Profile</a>
      {(role === 'learner' || role === 'administrator') && <a href="/learning-map/submissions">My submissions</a>}
      {(role === 'advisor' || role === 'administrator') && <a href="/learning-map/reviews">Review resources</a>}
      {role === 'administrator' && <a href="/learning-map/manage">Manage map</a>}
    </nav>
  </aside>;
}
