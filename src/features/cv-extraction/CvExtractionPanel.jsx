import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, CheckCircle2, Clock, FileText, LoaderCircle, Sparkles, Upload, X } from 'lucide-react';
import { ApiError } from '../../shared/api/client';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { LoadingState, RequestErrorMessage } from '../../shared/components/states';
import {
  CV_CURRENT_QUERY_KEY, finalizeCvUpload, getCvFileExtension, getCurrentCvExtraction,
  requestCvUploadSignature, uploadCvDirect, validateCvFile,
} from './cvExtractionApi';
import { CvReviewForm } from './CvReviewForm';
import { CvMetroTrainStage } from './CvMetroTrainStage';
import './cv-extraction.css';

const DEFAULT_POLL_INTERVAL_MS = 2500;

function rateLimitDelayMs(error) {
  const seconds = Number(
    error?.details?.retryAfterSeconds
    ?? error?.details?.error?.details?.retryAfterSeconds
    ?? error?.retryAfterSeconds,
  );
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds * 1000) : 10_000;
}

function isRateLimit(error) {
  return error?.status === 429 || error?.code === 'RATE_LIMIT_EXCEEDED' || error?.code === 'RATE_LIMITED';
}

function UploadSection({
  selectedFile, fileError, uploadError, uploadPhase, statusCheckRequired, checkingStatus,
  onFileSelect, onFileChange, onClearFile, onUpload, onCheckStatus, onCancel,
}) {
  const uploadInFlight = uploadPhase !== 'idle';
  const phaseMessage = uploadPhase === 'requesting'
    ? 'Preparing a secure upload…'
    : uploadPhase === 'uploading'
      ? 'Uploading your CV…'
      : uploadPhase === 'finalizing'
        ? 'Starting CV extraction…'
        : '';

  const trainStage = uploadInFlight ? 'departing' : selectedFile ? 'boarded' : 'boarding';

  return (
    <div className="cv-upload">
      <div className="cv-upload__field">
        <CvMetroTrainStage
          stage={trainStage}
          selectedFile={selectedFile}
          fileError={fileError}
          uploadInFlight={uploadInFlight}
          interactive
          onFileSelect={onFileSelect}
          onFileChange={onFileChange}
          onClearFile={onClearFile}
        />
        {fileError && <p className="cv-field__error" role="alert">{fileError}</p>}
      </div>

      {phaseMessage && (
        <p className="cv-upload__progress" role="status">
          <LoaderCircle size={15} className="cv-spinner" aria-hidden="true" />
          <span>{phaseMessage}</span>
        </p>
      )}

      <div className="cv-upload__actions">
        {onCancel && !uploadInFlight && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button
          leadingIcon={Upload}
          onClick={onUpload}
          loading={uploadInFlight}
          disabled={!selectedFile || Boolean(fileError) || uploadInFlight || statusCheckRequired}
        >
          Upload and extract
        </Button>
        {statusCheckRequired && (
          <Button variant="secondary" loading={checkingStatus} onClick={onCheckStatus}>
            Check status
          </Button>
        )}
      </div>

      {uploadError && (
        isRateLimit(uploadError)
          ? <RequestErrorMessage error={uploadError} compact onRetry={statusCheckRequired ? onCheckStatus : onUpload} />
          : <p className="cv-form__error" role="alert">{uploadError.message || 'CV upload failed. Please try again.'}</p>
      )}
      {statusCheckRequired && (
        <p className="cv-upload__hint">Check your CV status before uploading again so a submitted CV is not duplicated.</p>
      )}
    </div>
  );
}

function CvStepper({ status }) {
  const step = status === 'processing'
    ? 2
    : status === 'ready' || status === 'confirmed'
      ? 3
      : 1;
  const doneAll = status === 'confirmed';
  const items = [
    { num: 1, label: 'Upload CV' },
    { num: 2, label: 'Parse & extract' },
    { num: 3, label: 'Review & apply' },
  ];
  return (
    <ol className="cv-stepper" aria-label="CV import progress">
      {items.map((item) => {
        const isDone = doneAll || item.num < step;
        const isCurrent = !doneAll && item.num === step;
        return (
          <li
            key={item.num}
            className={`cv-stepper__item${isDone ? ' is-done' : ''}${isCurrent ? ' is-current' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className="cv-stepper__dot">{isDone ? '✓' : item.num}</span>
            <span className="cv-stepper__label">{item.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function CvExtractionPanel({
  profile, options, optionsLoading = false, optionsError = null, onRefreshOptions,
  onRefreshProfile, onApplied, pollIntervalMs = DEFAULT_POLL_INTERVAL_MS, defaultOpen,
}) {
  const reducedMotion = useReducedMotion();
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [uploadError, setUploadError] = useState(null);
  const [uploadPhase, setUploadPhase] = useState('idle');
  const [uploadOpen, setUploadOpen] = useState(defaultOpen ?? (profile == null));
  const [statusCheckRequired, setStatusCheckRequired] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [arrivingAtStation, setArrivingAtStation] = useState(false);
  const wasInTransitRef = useRef(false);

  const query = useQuery({
    queryKey: CV_CURRENT_QUERY_KEY,
    queryFn: ({ signal }) => getCurrentCvExtraction({ signal }),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => {
      if (error?.code === 'ABORTED' || error?.code === 'INVALID_RESPONSE') return false;
      if (error?.status >= 400 && error?.status < 500) return false;
      return failureCount < 1;
    },
    refetchInterval: (currentQuery) => {
      const extraction = currentQuery.state.data?.extraction;
      if (extraction?.status !== 'processing') return false;
      const error = currentQuery.state.error;
      if (error) {
        if (isRateLimit(error)) return rateLimitDelayMs(error);
        // Keep checking while the public status remains processing after a
        // transient server/network error, but stop on client/auth errors.
        if (error.status >= 400 && error.status < 500) return false;
      }
      return pollIntervalMs;
    },
  });

  const extraction = query.data?.extraction ?? null;
  const extractionId = extraction?.extractionId ?? null;
  const extractionStatus = extraction?.status ?? null;

  const previousExtractionIdRef = useRef(null);
  useEffect(() => {
    if (extractionStatus === 'processing' || extractionStatus === 'ready') setUploadOpen(false);
    else if (previousExtractionIdRef.current && !extractionId) setUploadOpen(true);
    previousExtractionIdRef.current = extractionId;
  }, [extractionId, extractionStatus]);

  useEffect(() => {
    if (uploadPhase !== 'idle' || extractionStatus === 'processing') {
      wasInTransitRef.current = true;
      return undefined;
    }
    if (extractionStatus === 'ready' && wasInTransitRef.current && !reducedMotion && import.meta.env.MODE !== 'test') {
      wasInTransitRef.current = false;
      setArrivingAtStation(true);
      const timer = window.setTimeout(() => setArrivingAtStation(false), 820);
      return () => window.clearTimeout(timer);
    }
    if (extractionStatus !== 'ready') {
      wasInTransitRef.current = false;
      setArrivingAtStation(false);
    }
    return undefined;
  }, [uploadPhase, extractionStatus, reducedMotion]);

  async function refetchCurrentSafely() {
    try {
      const result = await query.refetch();
      if (result.error || !result.data) return null;
      return result.data;
    } catch {
      return null;
    }
  }

  async function checkStatus() {
    if (checkingStatus) return;
    setCheckingStatus(true);
    const refreshed = await refetchCurrentSafely();
    setCheckingStatus(false);
    if (!refreshed) {
      setUploadError(new ApiError('Still unable to check your CV status. Please check your connection and try again.', { code: 'CV_STATUS_UNKNOWN' }));
      return;
    }
    setStatusCheckRequired(false);
    setUploadError(null);
    if (refreshed.extraction) setUploadOpen(false);
  }

  function applySelectedFile(file) {
    setUploadError(null);
    if (!file) {
      setSelectedFile(null);
      setFileError('');
      return;
    }
    setSelectedFile(file);
    setFileError(validateCvFile(file));
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    applySelectedFile(file);
  }

  function handleClearFile() {
    setSelectedFile(null);
    setFileError('');
    setUploadError(null);
  }

  async function resolveUncertainFinalize(error, previousExtractionId, previousStatus) {
    const refreshed = await refetchCurrentSafely();
    if (!refreshed) {
      setStatusCheckRequired(true);
      setUploadError(new ApiError('We could not confirm whether your CV was submitted. Check the status before uploading again.', { code: 'CV_STATUS_UNKNOWN' }));
      return;
    }
    const next = refreshed.extraction;
    if (!next) {
      setUploadError(new ApiError(
        error?.code === 'CV_EXTRACTION_QUEUE_UNAVAILABLE'
          ? 'CV extraction is temporarily unavailable. Please try a fresh upload.'
          : 'We could not start CV extraction. Check your connection and try again.',
        { code: error?.code || 'CV_SUBMIT_FAILED' },
      ));
      return;
    }
    const stillOldTerminal = previousExtractionId && next.extractionId === previousExtractionId
      && next.status === previousStatus && ['confirmed', 'failed', 'expired', 'rejected'].includes(previousStatus);
    if (stillOldTerminal) {
      setUploadError(new ApiError('We could not start a new CV extraction. Please try again.', { code: error?.code || 'CV_SUBMIT_FAILED' }));
      return;
    }
    setUploadOpen(false);
    setUploadError(null);
  }

  async function handleFinalizeError(error, previousExtractionId, previousStatus) {
    const code = error?.code;
    if (code === 'CV_EXTRACTION_IN_PROGRESS') {
      await resolveUncertainFinalize(error, previousExtractionId, previousStatus);
      return;
    }
    if (code === 'CV_EXTRACTION_QUEUE_UNAVAILABLE' || code === 'NETWORK_ERROR' || error?.status >= 500) {
      await resolveUncertainFinalize(error, previousExtractionId, previousStatus);
      return;
    }
    setUploadError(error);
  }

  async function handleUpload() {
    if (!selectedFile || uploadPhase !== 'idle' || statusCheckRequired) return;
    const validation = validateCvFile(selectedFile);
    if (validation) {
      setFileError(validation);
      return;
    }

    const previousExtractionId = extraction?.extractionId ?? null;
    const previousStatus = extraction?.status ?? null;
    setFileError('');
    setUploadError(null);

    let authorization;
    setUploadPhase('requesting');
    try {
      authorization = await requestCvUploadSignature(getCvFileExtension(selectedFile));
    } catch (error) {
      setUploadPhase('idle');
      if (error?.code === 'CV_EXTRACTION_IN_PROGRESS') {
        const refreshed = await refetchCurrentSafely();
        if (!refreshed) {
          setStatusCheckRequired(true);
          setUploadError(new ApiError('An extraction may already be in progress, but we could not check its status. Check the status before uploading again.', { code: 'CV_STATUS_UNKNOWN' }));
        } else if (refreshed.extraction) {
          setUploadOpen(false);
          setUploadError(null);
        } else {
          setUploadError(error);
        }
        return;
      }
      setUploadError(error);
      return;
    }

    let proof;
    setUploadPhase('uploading');
    try {
      proof = await uploadCvDirect(selectedFile, authorization);
    } catch (error) {
      setUploadPhase('idle');
      setUploadError(error);
      return;
    }

    setUploadPhase('finalizing');
    try {
      await finalizeCvUpload(proof);
    } catch (error) {
      setUploadPhase('idle');
      await handleFinalizeError(error, previousExtractionId, previousStatus);
      return;
    }

    setUploadPhase('idle');
    setSelectedFile(null);
    setUploadOpen(false);
    const refreshed = await refetchCurrentSafely();
    const previousStillTerminal = previousExtractionId && refreshed?.extraction?.extractionId === previousExtractionId
      && previousStatus && ['confirmed', 'failed', 'expired', 'rejected'].includes(previousStatus)
      && refreshed.extraction.status === previousStatus;
    if (!refreshed || previousStillTerminal) {
      setStatusCheckRequired(true);
      setUploadError(new ApiError(
        !refreshed
          ? 'Your CV was submitted, but we could not refresh its status. Check the status before uploading again.'
          : 'Your CV was submitted, but its new status is not available yet. Check the status before uploading again.',
        { code: 'CV_STATUS_UNKNOWN' },
      ));
    }
  }

  if (query.isPending) {
    return (
      <Card className="cv-panel cv-panel--loading">
        <LoadingState message="Checking for an existing CV import…" />
      </Card>
    );
  }

  if (query.isError && !query.data) {
    return (
      <Card className="cv-panel">
        <header className="cv-panel__header cv-panel__header--compact">
          <p className="cv-panel__eyebrow">CV import</p>
          <h2>Unable to check CV status</h2>
        </header>
        <RequestErrorMessage
          error={query.error}
          onRetry={() => query.refetch()}
        />
      </Card>
    );
  }

  if (!extraction && !uploadOpen) {
    return (
      <Card className="cv-panel cv-panel--compact">
        <div className="cv-panel__compact-copy">
          <span className="cv-panel__icon"><Sparkles size={20} aria-hidden="true" /></span>
          <div>
            <strong>Already have a CV?</strong>
            <p>Import your profile details automatically from a PDF, DOC, or DOCX.</p>
          </div>
        </div>
        <Button variant="secondary" leadingIcon={FileText} onClick={() => setUploadOpen(true)}>Extract CV</Button>
      </Card>
    );
  }

  if (!extraction) {
    return (
      <Card className="cv-panel">
        <CvStepper status={null} />
        <header className="cv-panel__header">
          <div className="cv-panel__header-top">
            <div>
              <p className="cv-panel__eyebrow">Profile import</p>
              <h2>Import your CV</h2>
            </div>
            {profile != null && uploadPhase === 'idle' && (
              <button
                type="button"
                className="cv-panel__close"
                aria-label="Close CV upload"
                onClick={() => { handleClearFile(); setUploadOpen(false); }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          <p>Upload a PDF, DOC or DOCX file to prefill your profile details for review.</p>
        </header>
        <UploadSection
          selectedFile={selectedFile}
          fileError={fileError}
          uploadError={uploadError}
          uploadPhase={uploadPhase}
          statusCheckRequired={statusCheckRequired}
          checkingStatus={checkingStatus}
          onFileSelect={applySelectedFile}
          onFileChange={handleFileChange}
          onClearFile={handleClearFile}
          onUpload={handleUpload}
          onCheckStatus={checkStatus}
          onCancel={profile != null ? () => { handleClearFile(); setUploadOpen(false); } : undefined}
        />
      </Card>
    );
  }

  if (extraction.status === 'processing') {
    return (
      <Card className="cv-panel">
        <CvStepper status="processing" />
        <CvMetroTrainStage stage="scanning" />
        <section className="cv-status cv-status--processing cv-status--below-train" aria-live="polite">
          <span className="cv-status__icon cv-status__icon--loading"><LoaderCircle className="cv-spinner" size={22} aria-hidden="true" /></span>
          <div className="cv-status__copy">
            <h2>Processing your CV</h2>
            <p>We are extracting your profile details from your CV.</p>
            <p>This can take a moment. You can leave this page and come back later—your extraction will resume here.</p>
          </div>
          <Button variant="secondary" onClick={() => query.refetch()}>Refresh status</Button>
        </section>
        {query.error && (
          <div className="cv-panel__error">
            <RequestErrorMessage error={query.error} compact onRetry={() => query.refetch()} />
          </div>
        )}
      </Card>
    );
  }

  if (extraction.status === 'ready') {
    if (arrivingAtStation) {
      return (
        <Card className="cv-panel">
          <CvStepper status="processing" />
          <CvMetroTrainStage stage="entering-station" />
          <section className="cv-status cv-status--processing cv-status--below-train" aria-live="polite">
            <span className="cv-status__icon cv-status__icon--success"><CheckCircle2 size={22} aria-hidden="true" /></span>
            <div className="cv-status__copy">
              <h2>Arriving at Review Terminal…</h2>
              <p>Opening your extracted CV suggestions.</p>
            </div>
          </section>
        </Card>
      );
    }

    return (
      <div className="cv-review-shell">
        <div className="cv-stepper-bar">
          <CvStepper status="ready" />
        </div>
        {query.error && (
          <div className="cv-panel__error">
            <RequestErrorMessage error={query.error} compact onRetry={() => query.refetch()} />
          </div>
        )}
        {optionsError ? (
          <Card className="cv-panel">
            <div className="cv-panel__options-state">
              <p className="cv-form__error">We couldn&apos;t load the profile catalogs needed to review your CV suggestions.</p>
              <RequestErrorMessage error={optionsError} compact onRetry={() => onRefreshOptions?.()} />
            </div>
          </Card>
        ) : optionsLoading ? (
          <Card className="cv-panel">
            <LoadingState message="Loading profile options…" />
          </Card>
        ) : (
          <motion.div
            className="cv-review-stage"
            initial={reducedMotion ? false : { opacity: 0, x: 56 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 0.9 }}
          >
            <CvReviewForm
              key={`${extraction.extractionId}:${profile?.profileId ?? 'new'}:${profile?.updatedAt ?? ''}`}
              extraction={extraction}
              suggestedProfile={extraction.suggestedProfile}
              profile={profile}
              options={options}
              onApplied={onApplied}
              onRefreshProfile={onRefreshProfile}
              onRefreshOptions={onRefreshOptions}
              onRefetchCurrent={refetchCurrentSafely}
            />
          </motion.div>
        )}
      </div>
    );
  }

  if (extraction.status === 'failed') {
    return (
      <Card className="cv-panel">
        <section className="cv-status cv-status--error" role="alert">
          <span className="cv-status__icon cv-status__icon--error"><AlertCircle size={22} aria-hidden="true" /></span>
          <div className="cv-status__copy">
            <h2>CV extraction failed</h2>
            <p>{extraction.error?.message || 'CV extraction failed. Please upload your CV again.'}</p>
            <p>Upload your CV again to start a new extraction.</p>
          </div>
        </section>
        <div className="cv-panel__upload-section">
          <h3>Upload your CV again</h3>
          <UploadSection
            selectedFile={selectedFile}
            fileError={fileError}
            uploadError={uploadError}
            uploadPhase={uploadPhase}
            statusCheckRequired={statusCheckRequired}
            checkingStatus={checkingStatus}
            onFileSelect={applySelectedFile}
            onFileChange={handleFileChange}
            onClearFile={handleClearFile}
            onUpload={handleUpload}
            onCheckStatus={checkStatus}
          />
        </div>
      </Card>
    );
  }

  if (extraction.status === 'expired') {
    return (
      <Card className="cv-panel">
        <section className="cv-status cv-status--warning" role="status">
          <span className="cv-status__icon cv-status__icon--warning"><Clock size={22} aria-hidden="true" /></span>
          <div className="cv-status__copy">
            <h2>Your CV suggestions expired</h2>
            <p>CV suggestions can be reviewed for 24 hours after processing. Upload your CV again to start a new extraction.</p>
          </div>
        </section>
        <div className="cv-panel__upload-section">
          <h3>Upload a new CV</h3>
          <UploadSection
            selectedFile={selectedFile}
            fileError={fileError}
            uploadError={uploadError}
            uploadPhase={uploadPhase}
            statusCheckRequired={statusCheckRequired}
            checkingStatus={checkingStatus}
            onFileSelect={applySelectedFile}
            onFileChange={handleFileChange}
            onClearFile={handleClearFile}
            onUpload={handleUpload}
            onCheckStatus={checkStatus}
          />
        </div>
      </Card>
    );
  }

  if (extraction.status === 'rejected') {
    return (
      <Card className="cv-panel">
        <section className="cv-status cv-status--warning" role="status">
          <span className="cv-status__icon cv-status__icon--warning"><AlertCircle size={22} aria-hidden="true" /></span>
          <div className="cv-status__copy">
            <h2>CV extraction was rejected</h2>
            <p>Upload your CV to start a new extraction.</p>
          </div>
        </section>
        <div className="cv-panel__upload-section">
          <h3>Upload a new CV</h3>
          <UploadSection
            selectedFile={selectedFile}
            fileError={fileError}
            uploadError={uploadError}
            uploadPhase={uploadPhase}
            statusCheckRequired={statusCheckRequired}
            checkingStatus={checkingStatus}
            onFileSelect={applySelectedFile}
            onFileChange={handleFileChange}
            onClearFile={handleClearFile}
            onUpload={handleUpload}
            onCheckStatus={checkStatus}
          />
        </div>
      </Card>
    );
  }

  if (extraction.status === 'confirmed') {
    return (
      <Card className={`cv-panel${uploadOpen ? ' cv-panel--with-upload' : ''}`}>
        <CvStepper status="confirmed" />
        <section className={`cv-status cv-status--success${uploadOpen ? ' cv-status--compact' : ''}`} role="status">
          <span className="cv-status__icon cv-status__icon--success"><CheckCircle2 size={uploadOpen ? 18 : 22} aria-hidden="true" /></span>
          <div className="cv-status__copy">
            <h2>CV import complete</h2>
            <p>
              Your profile was updated with the details you approved.
              {uploadOpen && extraction.appliedAt ? ` · Applied ${new Date(extraction.appliedAt).toLocaleString()}.` : ''}
            </p>
            {!uploadOpen && extraction.appliedAt && <p>Applied {new Date(extraction.appliedAt).toLocaleString()}.</p>}
          </div>
          {!uploadOpen && <Button variant="secondary" onClick={() => setUploadOpen(true)}>Import another CV</Button>}
        </section>
        {uploadOpen && (
          <div className="cv-panel__upload-section">
            <h3>Import another CV</h3>
            <UploadSection
              selectedFile={selectedFile}
              fileError={fileError}
              uploadError={uploadError}
              uploadPhase={uploadPhase}
              statusCheckRequired={statusCheckRequired}
              checkingStatus={checkingStatus}
              onFileSelect={applySelectedFile}
              onFileChange={handleFileChange}
              onClearFile={handleClearFile}
              onUpload={handleUpload}
              onCheckStatus={checkStatus}
              onCancel={() => { handleClearFile(); setUploadOpen(false); }}
            />
          </div>
        )}
      </Card>
    );
  }

  return null;
}
