import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, BookOpen, Check, CheckCircle2, Clock, ExternalLink, Inbox, X, XCircle } from 'lucide-react';
import { Badge, Button, Card, EmptyState, LoadingState, PageContainer, Select, StatCard } from '../../shared/components';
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
      <div className="map-actions"><Button type="submit" leadingIcon={X} loading={mutation.isPending} disabled={reason.trim().length < 10}>Confirm rejection</Button><Button variant="secondary" disabled={mutation.isPending} onClick={() => setRejecting(false)}>Cancel</Button></div>
    </form> : <div className="map-actions">
      <Button leadingIcon={Check} loading={mutation.isPending && mutation.variables === 'approved'} disabled={mutation.isPending} onClick={() => mutation.mutate('approved')}>Approve</Button>
      <Button variant="secondary" leadingIcon={X} disabled={mutation.isPending} onClick={() => setRejecting(true)}>Reject</Button>
    </div>}
    {mutation.isError && <MapRequestError error={mutation.error} />}
  </div>;
}

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending', Icon: Clock },
  { value: 'approved', label: 'Approved', Icon: CheckCircle2 },
  { value: 'rejected', label: 'Rejected', Icon: XCircle },
];

export default function ResourceWorkspace({ review = false }) {
  const session = useAuthSession();
  const [filter, setFilter] = useState('');
  const [notice, setNotice] = useState('');
  const query = useResourceSubmissions({ review, ...(review ? { stationId: filter } : { status: filter }) });
  const map = useLearningMap();
  const allowed = hasPermission(session, review ? 'RESOURCE_REVIEW_QUEUE_VIEW' : 'RESOURCE_SUBMISSION_VIEW_OWN');
  // A new submission can move existing rows between numbered pages.
  const rows = [...new Map((query.data?.pages.flatMap(page => page.submissions) ?? []).map(item => [item.resourceId, item])).values()];
  const stationOptions = [{ value: '', label: 'All stations' }, ...(map.data?.stations ?? []).map(station => ({ value: station.id, label: station.title }))];
  if (review) return <PageContainer className="map-workspace">
    <Link className="map-back" to="/learning-map"><ArrowLeft size={16} aria-hidden="true" /> Learning map</Link>
    <header className="map-page-heading map-workspace__heading"><p className="learning-map__eyebrow">Community resources</p><h1>{review ? 'Review resources' : 'My submissions'}</h1><p>{review ? 'Review learner suggestions and help keep each career path useful.' : 'Track your suggestions and see feedback from reviewers.'}</p></header>
    {!allowed ? <MapAccessNotice action={review ? 'view the review queue' : 'view your submissions'} /> : review && !supportsMapCapability('reviewQueue', session) ? <p className="map-feedback">Resource review lists will be available soon. You can continue exploring the learning map.</p> : <>
      {notice && <p className="map-feedback" role="status">{notice}</p>}
      {review && <div className="map-review-overview"><StatCard label="Pending submissions" value={query.data?.pages[0]?.pagination?.total ?? rows.length} icon={Inbox} supportingText={query.data?.pages[0]?.pagination ? 'Waiting across all queue pages' : 'Loaded in this queue view'} /></div>}
      <Card className="map-review-toolbar">
        <div><h2>{review ? 'Review queue' : 'Your submissions'}</h2><p>{review ? 'Oldest suggestions appear first.' : 'Filter your resource history by status.'}</p></div>
        <div className="map-review-controls">
          {review ? <Select className="map-review-station-select" label="Filter by station" value={filter} options={stationOptions} onChange={setFilter} searchable /> : <label className="map-filter"><span>Status</span><select value={filter} onChange={event => setFilter(event.target.value)}><option value="">All statuses</option>{['pending', 'approved', 'rejected'].map(status => <option key={status}>{status}</option>)}</select></label>}
        </div>
      </Card>
      {query.isPending && <LoadingState message={review ? 'Loading review queue…' : 'Loading submissions…'} />}
      {query.isError && <MapRequestError error={query.error} onRetry={query.refetch} />}
      {query.isSuccess && !rows.length && <EmptyState title={review ? 'The queue is clear' : 'No submissions yet'} explanation={review ? 'There are no pending resources for this station. New suggestions will appear here.' : 'Suggest a resource from a station to see it here.'} />}
      {!review && query.isSuccess && rows.length > 0 && <p className="map-submission__meta" role="status">Showing {rows.length} of {query.data.pages.at(-1).pagination.total} submissions</p>}
      <ul className="map-submissions">{rows.map(item => <li key={item.resourceId}>
        <Card as="article" className="map-submission map-submission--review">
        <div className="map-submission__header"><Link to={`/learning-map?${new URLSearchParams({ station: item.station.stationId })}`}>{item.station.title}</Link><Badge tone={review ? 'warning' : item.status === 'approved' ? 'success' : item.status === 'rejected' ? 'error' : 'neutral'}>{review ? `Pending · #${rows.indexOf(item) + 1}` : item.status}</Badge></div>
        <h2><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}<ExternalLink size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a></h2>
        <p className="map-submission__url">{item.url}</p>
        {item.description && <p>{item.description}</p>}
        <p className="map-submission__meta">{item.resourceType} · Submitted <time dateTime={item.submittedAt}>{new Date(item.submittedAt).toLocaleDateString()}</time>{review && ` · ${item.submittedBy?.displayName || 'Learner'}`}</p>
        {item.rejectionReason && <p className="map-rejection"><strong>Reviewer feedback:</strong> {item.rejectionReason}</p>}
        {item.reviewedAt && <p className="map-submission__meta">Reviewed <time dateTime={item.reviewedAt}>{new Date(item.reviewedAt).toLocaleDateString()}</time></p>}
        {review && <ReviewActions item={item} onNotice={setNotice} />}
        </Card>
      </li>)}</ul>
      {query.hasNextPage && <div className="map-review-more"><Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>Load more submissions</Button></div>}
    </>}
  </PageContainer>;

  return <PageContainer className="map-workspace">
    <Link className="map-back" to="/learning-map"><ArrowLeft size={16} aria-hidden="true" /> Learning map</Link>
    <header className="map-page-heading">
      <div>
        <p className="learning-map__eyebrow">Community resources</p>
        <h1>{review ? 'Review resources' : 'My submissions'}</h1>
        <p>{review ? 'Review the oldest suggestions first and help keep the map useful.' : 'Track your suggestions and see feedback from reviewers.'}</p>
      </div>
      {!review && (
        <Link className="map-workspace__cta" to="/learning-map">
          Suggest from a station <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      )}
    </header>
    {!allowed ? <MapAccessNotice action={review ? 'view the review queue' : 'view your submissions'} /> : review && !supportsMapCapability('reviewQueue', session) ? <p className="map-feedback">Resource review lists will be available soon. You can continue exploring the learning map.</p> : <>
      {notice && <p className="map-feedback" role="status">{notice}</p>}
      <div className="map-filter">
        {review ? (
          <>
            <label htmlFor="submission-filter">Station</label>
            <select id="submission-filter" value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="">All stations</option>
              {map.data?.stations.map(station => <option value={station.id} key={station.id}>{station.title}</option>)}
            </select>
          </>
        ) : (
          <>
            <span className="map-filter__label" aria-hidden="true">Status</span>
            <div className="map-filter__pills" role="group" aria-label="Filter submissions by status">
              {STATUS_FILTERS.map(({ value, label, Icon }) => (
                <button
                  key={value || 'all'}
                  type="button"
                  className="map-filter__chip"
                  data-status={value || 'all'}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {Icon && <Icon size={13} aria-hidden="true" />}
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <label htmlFor="submission-filter" className="sr-only">Status</label>
            <select id="submission-filter" className="sr-only" tabIndex={-1} value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </>
        )}
      </div>
      {query.isPending && (
        <div className="map-workspace__skeleton" role="status">
          <span className="sr-only">Loading submissions…</span>
          <span className="map-workspace__skeleton-row" aria-hidden="true" />
          <span className="map-workspace__skeleton-row" aria-hidden="true" />
        </div>
      )}
      {query.isError && <MapRequestError error={query.error} onRetry={query.refetch} />}
      {query.isSuccess && !rows.length && (
        <div className="map-empty">
          <span className="map-empty__icon" aria-hidden="true"><BookOpen size={24} /></span>
          <h2>{review ? 'The queue is clear' : 'No submissions yet'}</h2>
          <p>{review ? 'There are no pending resources for this filter.' : 'Suggest a resource from a station to see it here.'}</p>
          <div className="map-empty__actions">
            {filter && (
              <button type="button" className="map-empty__reset" onClick={() => setFilter('')}>
                {review ? 'Show all stations' : 'Show all statuses'}
              </button>
            )}
            {!review && (
              <Link className="map-empty__cta" to="/learning-map">
                Explore learning map <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      )}
      {!review && query.isSuccess && rows.length > 0 && <p className="map-submission__count" role="status">Showing {rows.length} of {query.data.pages.at(-1).pagination.total} submissions</p>}
      <ul className="map-submissions">{rows.map(item => <li className="map-submission" data-status={review ? 'pending' : item.status} key={item.resourceId}>
        <div className="map-submission__header"><Link className="map-submission__station" to={`/learning-map?${new URLSearchParams({ station: item.station.stationId })}`}>{item.station.title}</Link><span className="map-status" data-status={review ? 'pending' : item.status}>{review ? 'pending' : item.status}</span></div>
        <h2><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}<ExternalLink size={15} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a></h2>
        <p className="map-submission__url">{item.url}</p>
        {item.description && <p className="map-submission__desc">{item.description}</p>}
        <p className="map-submission__meta"><span className="map-submission__type">{item.resourceType}</span> · Submitted <time dateTime={item.submittedAt}>{new Date(item.submittedAt).toLocaleDateString()}</time>{review && ` · ${item.submittedBy.displayName || 'Learner'}`}</p>
        {item.rejectionReason && <p className="map-rejection"><strong>Reviewer feedback:</strong> {item.rejectionReason}</p>}
        {item.reviewedAt && <p className="map-submission__meta">Reviewed <time dateTime={item.reviewedAt}>{new Date(item.reviewedAt).toLocaleDateString()}</time></p>}
        {review && <ReviewActions item={item} onNotice={setNotice} />}
      </li>)}</ul>
      {query.hasNextPage && <button className="learning-map__action-button" type="button" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : 'Load more submissions'}</button>}
    </>}
  </PageContainer>;
}
