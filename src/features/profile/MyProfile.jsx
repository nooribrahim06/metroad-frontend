import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, PencilLine, Trash2, UserRound } from 'lucide-react';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { ErrorState, LoadingState } from '../../shared/components/states';
import { PageContainer } from '../../shared/components/PageContainer';
import { createMyProfile, deleteMyProfile, getMyProfile, updateMyProfile } from './profileApi';
import './profile.css';

const PROFILE_KEY = ['my-profile'];
const FIELDS = [
  { name: 'fullName', label: 'Full name', required: true, wide: true },
  { name: 'major', label: 'Major' },
  { name: 'headline', label: 'Headline' },
  { name: 'experienceLevel', label: 'Experience level' },
  { name: 'yearsOfExperience', label: 'Years of experience', type: 'number' },
  { name: 'bio', label: 'About you', placeholder: 'Write a short introduction about your experience and interests…', type: 'textarea', wide: true },
  { name: 'avatarUrl', label: 'Avatar image URL', type: 'url' },
  { name: 'githubUrl', label: 'GitHub URL', type: 'url' },
  { name: 'linkedinUrl', label: 'LinkedIn URL', type: 'url' },
  { name: 'portfolioUrl', label: 'Portfolio URL', type: 'url' },
];
const OPTIONAL_FIELDS = FIELDS.filter(({ name }) => name !== 'fullName').map(({ name }) => name);
function profileToForm(profile) {
  return Object.fromEntries(FIELDS.map(({ name }) => {
    const value = profile?.[name];
    return [name, value === null || value === undefined ? '' : String(value)];
  }));
}

function backendFieldErrors(error) {
  const details = error?.details?.error?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.map(({ path, message }) => [
    String(path).replace(/^body\./, ''), message,
  ]));
}

function getSubmitError(error) {
  if (error?.status === 401) return 'Please sign in again to save your profile.';
  if (error?.status === 404) return 'Your profile was not found. Refreshing its status…';
  if (error?.status === 409) return 'A profile already exists. Refreshing its status…';
  return error?.details?.error?.message || error?.message || 'Your changes could not be saved.';
}

function normalizeValue(name, value) {
  const trimmed = typeof value === 'string' ? value.trim() : value;
  if (name === 'yearsOfExperience') return trimmed === '' ? null : Number(trimmed);
  return trimmed === '' ? null : trimmed;
}

function validateForm(form) {
  const errors = {};
  if (!form.fullName.trim()) errors.fullName = 'Full name is required.';
  const years = form.yearsOfExperience.trim();
  if (years && (!/^\d{1,4}(?:\.\d)?$/.test(years) || Number(years) > 9999.9)) {
    errors.yearsOfExperience = 'Enter a number from 0 to 9999.9 with at most one decimal place.';
  }
  FIELDS.filter(({ type }) => type === 'url').forEach(({ name, label }) => {
    const value = form[name].trim();
    if (value && !/^https?:\/\//i.test(value)) errors[name] = `${label} must start with http:// or https://.`;
    else if (value) {
      try {
        const url = new URL(value);
        if (!url.hostname) errors[name] = `Enter a valid ${label.toLowerCase()}.`;
      } catch {
        errors[name] = `Enter a valid ${label.toLowerCase()}.`;
      }
    }
  });
  return errors;
}

function createPayload(form) {
  const payload = { fullName: form.fullName.trim() };
  OPTIONAL_FIELDS.forEach((name) => {
    if (form[name].trim() !== '') payload[name] = normalizeValue(name, form[name]);
  });
  return payload;
}

function updatePayload(form, original) {
  const payload = {};
  FIELDS.forEach(({ name }) => {
    if (String(form[name]) !== String(original?.[name] ?? '')) {
      payload[name] = name === 'fullName' ? form[name].trim() : normalizeValue(name, form[name]);
    }
  });
  return payload;
}

function ProfileForm({ profile, onCancel, onSave, saving }) {
  const formRef = useRef(null);
  const [form, setForm] = useState(() => profileToForm(profile));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setForm(profileToForm(profile));
    setFieldErrors({});
    setFormError('');
  }, [profile]);

  useEffect(() => {
    if (!Object.values(fieldErrors).some(Boolean)) return;
    const firstInvalidField = formRef.current?.querySelector('[aria-invalid="true"]');
    firstInvalidField?.focus({ preventScroll: true });
    firstInvalidField?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [fieldErrors]);

  function changeField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setFormError('');
  }

  async function submit(event) {
    event.preventDefault();
    const payload = profile ? updatePayload(form, profile) : createPayload(form);
    if (profile && Object.keys(payload).length === 0) {
      onCancel();
      return;
    }

    const validation = validateForm(form);
    setFieldErrors(validation);
    if (Object.keys(validation).length) return;
    setFormError('');
    try {
      await onSave(payload);
    } catch (error) {
      setFieldErrors(backendFieldErrors(error));
      setFormError(getSubmitError(error));
    }
  }

  return (
    <Card className="profile-card">
      <form ref={formRef} className="profile-form" onSubmit={submit} noValidate>
        <div className="profile-form__grid">
          {FIELDS.map(({ name, label, placeholder, required, type, wide }) => {
            const id = `profile-${name}`;
            const errorId = `${id}-error`;
            const common = {
              id,
              name,
              value: form[name],
              onChange: (event) => changeField(name, event.target.value),
              placeholder,
              'aria-invalid': Boolean(fieldErrors[name]),
              'aria-describedby': fieldErrors[name] ? errorId : undefined,
              required,
            };
            return (
              <div className={`profile-field${wide ? ' profile-field--wide' : ''}`} key={name}>
                <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
                <div className={`profile-control${fieldErrors[name] ? ' profile-control--invalid' : ''}`}>
                  {type === 'textarea' ? <textarea {...common} rows={5} /> : (
                    <input
                      {...common}
                      type={type === 'number' ? 'number' : type === 'url' ? 'url' : 'text'}
                      min={type === 'number' ? 0 : undefined}
                      max={type === 'number' ? 9999.9 : undefined}
                      step={type === 'number' ? 0.1 : undefined}
                      inputMode={type === 'number' ? 'decimal' : undefined}
                      autoComplete={name === 'fullName' ? 'name' : undefined}
                    />
                  )}
                </div>
                {fieldErrors[name] && <p className="profile-field__error" id={errorId} role="alert">{fieldErrors[name]}</p>}
              </div>
            );
          })}
        </div>
        {formError && <p className="profile-form__error" role="alert">{formError}</p>}
        <div className="profile-form__actions">
          {profile && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
          <Button type="submit" loading={saving}>{profile ? 'Save changes' : 'Create profile'}</Button>
        </div>
      </form>
    </Card>
  );
}

function ProfileDetails({ profile, onEdit, onDelete, deleting, deleteError }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const links = [
    ['GitHub', profile.githubUrl],
    ['LinkedIn', profile.linkedinUrl],
    ['Portfolio', profile.portfolioUrl],
  ].filter(([, value]) => value);
  return (
    <Card className="profile-card">
      <div className="profile-details">
        <div className="profile-details__identity">
          {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" className="profile-avatar" /> : (
            <span className="profile-avatar profile-avatar--empty"><UserRound aria-hidden="true" /></span>
          )}
          <div>
            <p className="profile-eyebrow">My profile</p>
            <h2>{profile.fullName}</h2>
            {profile.headline && <p className="profile-details__headline">{profile.headline}</p>}
          </div>
        </div>
        <div className="profile-details__actions">
          <Button variant="secondary" leadingIcon={PencilLine} onClick={onEdit}>Edit profile</Button>
          <Button variant="secondary" leadingIcon={Trash2} className="profile-delete-trigger" onClick={() => setConfirmingDelete(true)}>
            Delete profile
          </Button>
        </div>
        {confirmingDelete && <div className="profile-delete-confirm" role="group" aria-label="Confirm profile deletion">
          <div>
            <strong>Delete this profile?</strong>
            <p>Your professional profile details will be deleted. Your DevAtlas account will remain.</p>
          </div>
          {deleteError && <p className="profile-form__error" role="alert">{deleteError}</p>}
          <div className="profile-form__actions">
            <Button variant="secondary" onClick={() => setConfirmingDelete(false)}>Cancel</Button>
            <Button variant="secondary" className="profile-delete-confirm__button" loading={deleting} onClick={onDelete}>
              Delete profile
            </Button>
          </div>
        </div>}
        <dl className="profile-details__grid">
          {profile.major && <div><dt>Major</dt><dd>{profile.major}</dd></div>}
          {profile.experienceLevel && <div><dt>Experience level</dt><dd>{profile.experienceLevel}</dd></div>}
          {profile.yearsOfExperience !== null && profile.yearsOfExperience !== undefined
            && <div><dt>Years of experience</dt><dd>{Number(profile.yearsOfExperience).toLocaleString()}</dd></div>}
          {profile.bio && <div className="profile-details__bio"><dt>About</dt><dd>{profile.bio}</dd></div>}
        </dl>
        {links.length > 0 && <div className="profile-links" aria-label="Profile links">
          {links.map(([label, href]) => <a href={href} key={label} target="_blank" rel="noreferrer">
            {label}<ExternalLink size={15} aria-hidden="true" />
          </a>)}
        </div>}
        <p className="profile-updated">Updated {new Date(profile.updatedAt).toLocaleString()}</p>
      </div>
    </Card>
  );
}

export function MyProfile() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({ queryKey: PROFILE_KEY, queryFn: ({ signal }) => getMyProfile({ signal }) });
  const [editing, setEditing] = useState(false);
  const saveMutation = useMutation({
    mutationFn: ({ payload, isCreate }) => isCreate ? createMyProfile(payload) : updateMyProfile(payload),
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_KEY, profile);
      setEditing(false);
    },
    onError: (error) => {
      if (error?.status === 404 || error?.status === 409) {
        queryClient.invalidateQueries({ queryKey: PROFILE_KEY });
      }
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteMyProfile,
    onSuccess: () => {
      queryClient.setQueryData(PROFILE_KEY, null);
      setEditing(false);
    },
  });
  function save(payload) {
    return saveMutation.mutateAsync({ payload, isCreate: profileQuery.data === null });
  }

  if (profileQuery.isPending) return <PageContainer className="page profile-page"><LoadingState message="Loading your profile…" /></PageContainer>;
  if (profileQuery.isError) return <PageContainer className="page profile-page">
    <ErrorState title="We couldn’t load your profile" message={profileQuery.error?.status === 401
      ? 'Please sign in to view your profile.' : profileQuery.error?.message}
    onRetry={() => profileQuery.refetch()} />
  </PageContainer>;

  const profile = profileQuery.data;
  const showForm = profile === null || editing;
  return (
    <PageContainer className="page profile-page">
      <header className="profile-page__header">
        {editing && <button type="button" className="profile-back" onClick={() => setEditing(false)}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to profile
        </button>}
        <p className="profile-eyebrow">Your DevAtlas account</p>
        <h1>{profile ? (editing ? 'Edit your profile' : 'My profile') : 'Set up your profile'}</h1>
        <p>{profile ? (editing ? 'Keep your professional details up to date.' : 'Your professional profile in one place.')
          : 'Add a few details to personalize your DevAtlas experience.'}</p>
      </header>
      {showForm ? <ProfileForm
        key={profile?.profileId ?? 'new-profile'}
        profile={profile}
        onCancel={() => setEditing(false)}
        onSave={save}
        saving={saveMutation.isPending}
      /> : <ProfileDetails
        profile={profile}
        onEdit={() => setEditing(true)}
        onDelete={() => deleteMutation.mutate()}
        deleting={deleteMutation.isPending}
        deleteError={deleteMutation.isError
          ? deleteMutation.error?.details?.error?.message || deleteMutation.error?.message || 'Your profile could not be deleted.'
          : ''}
      />}
    </PageContainer>
  );
}

