import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { submitStationResource } from './api';
import { LearningMapDialog } from './LearningMapDialog';
import { MapAccessNotice, MapRequestError } from './MapAccess';

const resourceTypes = ['article', 'course', 'documentation', 'book', 'video', 'exercise', 'tool', 'other'];

function SubmissionForm({ stationId }) {
  const session = useAuthSession();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: content => submitStationResource(stationId, content),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['map-personal', session.userId, 'submissions'] }),
  });
  function submit(event) {
    event.preventDefault();
    if (mutation.isPending) return;
    const content = Object.fromEntries(new FormData(event.currentTarget));
    if (content.title.trim().length < 3) {
      event.currentTarget.elements.title.setCustomValidity('Use at least 3 characters after trimming spaces.');
      event.currentTarget.elements.title.reportValidity();
      return;
    }
    mutation.mutate(content);
  }
  if (mutation.isSuccess) return <div className="map-feedback" role="status"><h3>Resource submitted</h3><p>Your suggestion is pending review. It will appear publicly after approval.</p>{hasPermission(session, 'RESOURCE_SUBMISSION_VIEW_OWN') && <Link to="/learning-map/submissions">View my submissions</Link>}</div>;
  return <form className="map-form" onSubmit={submit}>
    <p>Share a useful learning resource. An advisor will review it before it appears on this station.</p>
    <fieldset disabled={mutation.isPending}>
      <label>Resource title<input name="title" required minLength={3} maxLength={200} onInput={event => event.target.setCustomValidity('')} /></label>
      <label>Resource URL<input name="url" type="url" required pattern="https://.*" maxLength={2048} placeholder="https://…" /></label><small>Use a complete HTTPS link.</small>
      <label>Resource type<select name="resourceType" defaultValue="documentation">{resourceTypes.map(type => <option key={type} value={type}>{type}</option>)}</select></label>
      <label>Description <span>(optional)</span><textarea name="description" maxLength={1000} rows={4} /></label>
    </fieldset>
    {mutation.isError && <MapRequestError error={mutation.error} />}
    <button type="submit" className="learning-map__action-button learning-map__action-button--primary" disabled={mutation.isPending}>{mutation.isPending ? 'Submitting…' : 'Submit resource'}</button>
  </form>;
}

export function ResourceSubmission({ stationId, stationTitle }) {
  const session = useAuthSession();
  const [open, setOpen] = useState(false);
  if (!hasPermission(session, 'RESOURCE_SUBMIT')) return <MapAccessNotice action="suggest a resource" />;
  return <div className="map-submit-resource">
    <button type="button" className="learning-map__action-button" onClick={() => setOpen(true)}><Plus size={16} aria-hidden="true" /> Suggest a resource</button>
    {open && createPortal(<LearningMapDialog label="Suggest a resource" title="Suggest a resource" closeLabel="Close resource submission" eyebrow={stationTitle} onClose={() => setOpen(false)}>
      {hasPermission(session, 'RESOURCE_SUBMIT') && <SubmissionForm stationId={stationId} />}
    </LearningMapDialog>, document.fullscreenElement ?? document.body)}
  </div>;
}
