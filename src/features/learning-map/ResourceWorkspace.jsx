import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, ExternalLink, X } from 'lucide-react';
import { PageContainer } from '../../shared/components';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { supportsMapCapability } from '../../shared/auth/backendPolicy';
import { decideResource } from './api';
import { useLearningMap, useResourceSubmissions } from './hooks';
import { MapAccessNotice, MapRequestError } from './MapAccess';
import './learning-map.css';
import './map-personal.css';

function ReviewActions({ item, onNotice }) {
  const session = useAuthSession();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  function removeFromQueue() {
    queryClient.setQueriesData({ queryKey: ['map-personal', session.userId, 'reviews'] }, data => data ? {
      ...data, pages: data.pages.map(page => ({ ...page, submissions: page.submissions.filter(row => row.resourceId !== item.resourceId) })),
    } : data);
  }
  const mutation = useMutation({
    mutationFn: decision => decideResource(item.resourceId, decision, reason),
    onSuccess: async result => {
      onNotice(`Resource ${result.status}.`);
      removeFromQueue();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['map-personal'] }),
        queryClient.invalidateQueries({ queryKey: ['career-map'] }),
      ]);
    },
    onError: error => {
      if (error.code === 'RESOURCE_ALREADY_REVIEWED') {
        onNotice('Another reviewer has already reviewed this resource. The queue has been refreshed.');
        removeFromQueue();
        queryClient.invalidateQueries({ queryKey: ['map-personal', session.userId, 'reviews'] });
      }
    },
  });
  if (!hasPermission(session, 'RESOURCE_REVIEW_DECIDE')) return <MapAccessNotice action="review resources" />;
  return <div className="map-review-actions">
    {rejecting ? <form className="map-form" onSubmit={event => { event.preventDefault(); if (!mutation.isPending && reason.trim().length >= 10) mutation.mutate('rejected'); }}>
      <label>Rejection reason<textarea required minLength={10} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} rows={3} /></label>
      <small>Explain your decision in 10–500 characters.</small>
      <div className="map-actions"><button type="submit" disabled={mutation.isPending || reason.trim().length < 10}>{mutation.isPending ? 'Saving…' : 'Confirm rejection'}</button><button type="button" disabled={mutation.isPending} onClick={() => setRejecting(false)}>Cancel</button></div>
    </form> : <div className="map-actions">
      <button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate('approved')}><Check size={15} aria-hidden="true" />{mutation.isPending ? 'Saving…' : 'Approve'}</button>
      <button type="button" disabled={mutation.isPending} onClick={() => setRejecting(true)}><X size={15} aria-hidden="true" /> Reject</button>
    </div>}
    {mutation.isError && <MapRequestError error={mutation.error} />}
  </div>;
}

export default function ResourceWorkspace({ review = false }) {
  const session = useAuthSession();
  const [filter, setFilter] = useState('');
  const [notice, setNotice] = useState('');
  const query = useResourceSubmissions({ review, ...(review ? { stationId: filter } : { status: filter }) });
  const map = useLearningMap();
  const allowed = hasPermission(session, review ? 'RESOURCE_REVIEW_QUEUE_VIEW' : 'RESOURCE_SUBMISSION_VIEW_OWN');
  // A new submission can move existing rows between numbered pages.
  const rows = [...new Map((query.data?.pages.flatMap(page => page.submissions) ?? []).map(item => [item.resourceId, item])).values()];
  return <PageContainer className="map-workspace">
    <Link className="map-back" to="/learning-map"><ArrowLeft size={16} aria-hidden="true" /> Learning map</Link>
    <header className="map-page-heading"><p className="learning-map__eyebrow">Community resources</p><h1>{review ? 'Review resources' : 'My submissions'}</h1><p>{review ? 'Review the oldest suggestions first and help keep the map useful.' : 'Track your suggestions and see feedback from reviewers.'}</p></header>
    {!allowed ? <MapAccessNotice action={review ? 'view the review queue' : 'view your submissions'} /> : review && !supportsMapCapability('reviewQueue', session) ? <p className="map-feedback">Resource review lists will be available soon. You can continue exploring the learning map.</p> : <>
      {notice && <p className="map-feedback" role="status">{notice}</p>}
      <div className="map-filter"><label htmlFor="submission-filter">{review ? 'Station' : 'Status'}</label><select id="submission-filter" value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="">{review ? 'All stations' : 'All statuses'}</option>
        {review ? map.data?.stations.map(station => <option value={station.id} key={station.id}>{station.title}</option>) : ['pending', 'approved', 'rejected'].map(status => <option key={status}>{status}</option>)}
      </select></div>
      {query.isPending && <p role="status">Loading submissions…</p>}
      {query.isError && <MapRequestError error={query.error} onRetry={query.refetch} />}
      {query.isSuccess && !rows.length && <div className="map-empty"><h2>{review ? 'The queue is clear' : 'No submissions yet'}</h2><p>{review ? 'There are no pending resources for this filter.' : 'Suggest a resource from a station to see it here.'}</p></div>}
      {!review && query.isSuccess && rows.length > 0 && <p className="map-submission__meta" role="status">Showing {rows.length} of {query.data.pages.at(-1).pagination.total} submissions</p>}
      <ul className="map-submissions">{rows.map(item => <li className="map-submission" key={item.resourceId}>
        <div className="map-submission__header"><Link to={`/learning-map?${new URLSearchParams({ station: item.station.stationId })}`}>{item.station.title}</Link><span className="map-status" data-status={review ? 'pending' : item.status}>{review ? 'pending' : item.status}</span></div>
        <h2><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}<ExternalLink size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a></h2>
        <p className="map-submission__url">{item.url}</p>
        {item.description && <p>{item.description}</p>}
        <p className="map-submission__meta">{item.resourceType} · Submitted <time dateTime={item.submittedAt}>{new Date(item.submittedAt).toLocaleDateString()}</time>{review && ` · ${item.submittedBy.displayName || 'Learner'}`}</p>
        {item.rejectionReason && <p className="map-rejection"><strong>Reviewer feedback:</strong> {item.rejectionReason}</p>}
        {item.reviewedAt && <p className="map-submission__meta">Reviewed <time dateTime={item.reviewedAt}>{new Date(item.reviewedAt).toLocaleDateString()}</time></p>}
        {review && <ReviewActions item={item} onNotice={setNotice} />}
      </li>)}</ul>
      {query.hasNextPage && <button className="learning-map__action-button" type="button" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : 'Load more submissions'}</button>}
    </>}
  </PageContainer>;
}
