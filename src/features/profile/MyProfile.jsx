import { safeReturnTo } from '../../shared/auth/returnTo';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getCareerLine } from '../career-lines';
import { ArrowLeft, BarChart3, Bookmark, BriefcaseBusiness, Camera, ChevronDown, Cpu, ExternalLink, FileText, Github, Globe, GraduationCap, Link as LinkIcon, Linkedin, MapPin, Network, PencilLine, Plus, Search, Upload, UserRound, UserRoundCog, X } from 'lucide-react';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { ErrorState, LoadingState, RequestErrorMessage } from '../../shared/components/states';
import { PageContainer } from '../../shared/components/PageContainer';
import { CountryFlag } from '../../shared/components/CountryFlag';
import { Tabs } from '../../shared/components/Tabs';
import { SavedJobsPanel } from '../jobs/SavedJobsPanel';
import { createMyProfile, getAvatarUploadConfig, getMyProfile, getProfileOptions, updateMyProfile, uploadAvatarDirect } from './profileApi';
import './profile.css';

const PROFILE_KEY = ['my-profile'];
const FIELDS = ['fullName', 'countryCode', 'major', 'headline', 'yearsOfExperience', 'bio', 'githubUrl', 'linkedinUrl', 'portfolioUrl'];

function profileToForm(profile) {
  return Object.fromEntries(FIELDS.map((name) => [name, profile?.[name] == null ? '' : String(profile[name])]));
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

function validateForm(form) {
  const errors = {};
  if (form.fullName.trim().length < 2 || form.fullName.trim().length > 100) errors.fullName = 'Enter your name (2–100 characters).';
  const years = form.yearsOfExperience.trim();
  if (years && (!/^\d+$/.test(years) || Number(years) > 70)) {
    errors.yearsOfExperience = 'Enter a whole number from 0 to 70.';
  }
  if (form.bio.length > 500) errors.bio = 'About you must be 500 characters or fewer.';
  if (form.headline.trim().length > 160) errors.headline = 'Headline must be 160 characters or fewer.';
  if (form.major.trim().length > 150) errors.major = 'Major must be 150 characters or fewer.';
  ['githubUrl', 'linkedinUrl', 'portfolioUrl'].forEach((name) => {
    const value = form[name].trim();
    const label = name === 'githubUrl' ? 'GitHub URL' : name === 'linkedinUrl' ? 'LinkedIn URL' : 'Portfolio URL';
    if (value && !/^https:\/\//i.test(value)) errors[name] = `${label} must use HTTPS.`;
    else if (value) {
      try {
        const url = new URL(value);
        const host = url.hostname.toLowerCase();
        const hostAllowed = name === 'githubUrl' ? host === 'github.com'
          : name === 'linkedinUrl' ? host === 'linkedin.com' || host.endsWith('.linkedin.com') : Boolean(host);
        if (!hostAllowed) errors[name] = `Enter a valid ${label}.`;
      } catch {
        errors[name] = `Enter a valid ${label}.`;
      }
    }
  });
  return errors;
}

function formPayload(form, profile, careerRoleIds, technologyIds) {
  const payload = {};
  const changed = (name) => !profile || String(form[name] ?? '') !== String(profile[name] ?? '');
  if (!profile || changed('fullName')) payload.fullName = form.fullName.trim();
  ['countryCode', 'major', 'headline', 'bio', 'githubUrl', 'linkedinUrl', 'portfolioUrl'].forEach((name) => {
    const value = form[name].trim();
    if (profile && changed(name)) payload[name] = value || null;
    else if (!profile && value) payload[name] = value;
  });
  if (profile && changed('yearsOfExperience')) payload.yearsOfExperience = form.yearsOfExperience === '' ? 0 : Number(form.yearsOfExperience);
  else if (!profile && form.yearsOfExperience !== '') payload.yearsOfExperience = Number(form.yearsOfExperience);
  const originalRoles = profile?.careerRoleIds ?? [];
  if ((!profile && careerRoleIds.length > 0) || (profile && JSON.stringify(careerRoleIds) !== JSON.stringify(originalRoles))) payload.careerRoleIds = careerRoleIds;
  const originalTechnologies = profile?.technologyIds ?? [];
  if ((!profile && technologyIds.length > 0) || (profile && JSON.stringify(technologyIds) !== JSON.stringify(originalTechnologies))) payload.technologyIds = technologyIds;
  return payload;
}

function MultiOptionPicker({
  titleId, eyebrow, title, description, searchPlaceholder, groupLabel, optionLabel,
  emptyText, footerText, selectedHeading, emptySelectionText,
  options, selectedIds, maxSelected = Infinity, onSave, onClose,
}) {
  const searchRef = useRef(null);
  const [draftIds, setDraftIds] = useState(selectedIds);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    searchRef.current?.focus();
    function closeOnEscape(event) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredOptions = options.filter((option) => option.label.toLowerCase().includes(normalizedSearch));
  const limitReached = draftIds.length >= maxSelected;

  return createPortal(<div className="career-role-dialog__backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="career-role-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="career-role-dialog__header">
        <div><p className="profile-eyebrow">{eyebrow}</p><h2 id={titleId}>{title}</h2><p>{description}</p></div>
        <button type="button" className="career-role-dialog__close" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}><X size={21} /></button>
      </header>
      <label className="career-role-dialog__search"><Search size={19} aria-hidden="true" /><input ref={searchRef} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={searchPlaceholder} /></label>
      <div className="career-role-dialog__body">
        <div className="career-role-dialog__list" role="group" aria-label={groupLabel}>
          {filteredOptions.map((option) => {
            const selected = draftIds.includes(option.value);
            return <label className="career-role-option" key={option.value}>
              <input type="checkbox" checked={selected} disabled={!selected && limitReached} onChange={() => {
                setDraftIds((current) => selected ? current.filter((id) => id !== option.value) : current.length < maxSelected ? [...current, option.value] : current);
              }} />
              <span className="career-role-option__text"><strong>{option.label}</strong><small>{optionLabel}</small></span>
              <span className="career-role-option__check" aria-hidden="true">{selected ? '✓' : '+'}</span>
            </label>;
          })}
          {filteredOptions.length === 0 && <p className="career-role-dialog__empty">{emptyText}</p>}
        </div>
        <aside className="career-role-dialog__selected"><strong>{selectedHeading} <span>{Number.isFinite(maxSelected) ? `${draftIds.length}/${maxSelected}` : draftIds.length}</span></strong>
          {draftIds.length ? <div>{draftIds.map((id) => {
            const option = options.find((item) => item.value === id);
            return option && <span className="profile-role-chip" key={id}>{option.label}<button type="button" aria-label={`Remove ${option.label}`} onClick={() => setDraftIds((current) => current.filter((currentId) => currentId !== id))}><X size={13} aria-hidden="true" /></button></span>;
          })}</div> : <p>{emptySelectionText}</p>}
        </aside>
      </div>
      <footer className="career-role-dialog__footer"><span>{footerText}</span><div><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => onSave(draftIds)}>Save selection</Button></div></footer>
    </section>
  </div>, document.body);
}

function ProfileForm({ profile, onCancel, onSave, saving, options }) {
  const formRef = useRef(null);
  const photoInputRef = useRef(null);
  const [form, setForm] = useState(() => profileToForm(profile));
  const [careerRoleIds, setCareerRoleIds] = useState(() => profile?.careerRoleIds ?? []);
  const [technologyIds, setTechnologyIds] = useState(() => profile?.technologyIds ?? []);
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [technologyPickerOpen, setTechnologyPickerOpen] = useState(false);
  const [uploadedPhoto, setUploadedPhoto] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(profile?.avatarUrl ?? '');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [formApiError, setFormApiError] = useState(null);

  useEffect(() => {
    setForm(profileToForm(profile));
    setCareerRoleIds(profile?.careerRoleIds ?? []);
    setTechnologyIds(profile?.technologyIds ?? []);
    setRolePickerOpen(false);
    setTechnologyPickerOpen(false);
    setUploadedPhoto(null);
    setUploadingPhoto(false);
    setPhotoPreview(profile?.avatarUrl ?? '');
    setRemovePhoto(false);
    setFieldErrors({});
    setFormError('');
    setFormApiError(null);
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
    setFormApiError(null);
  }

  function triggerPhotoInput() {
    setPhotoError('');
    photoInputRef.current?.click();
  }

  async function handlePhotoFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setPhotoError('Choose a JPG, PNG or WebP image smaller than 5 MB.');
      return;
    }
    setPhotoError('');
    setUploadingPhoto(true);
    try {
      const upload = await getAvatarUploadConfig();
      const photo = await uploadAvatarDirect(file, upload);
      setUploadedPhoto(photo.confirmation);
      setPhotoPreview(photo.previewUrl);
      setRemovePhoto(false);
    } catch (error) {
      setPhotoError(error?.message || 'Your photo could not be uploaded. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const validation = validateForm(form);
    setFieldErrors(validation);
    if (Object.keys(validation).length) return;
    const payload = formPayload(form, profile, careerRoleIds, technologyIds);
    const originalRoles = profile?.careerRoleIds ?? [];
    const rolesChanged = JSON.stringify(careerRoleIds) !== JSON.stringify(originalRoles);
    const originalTechnologies = profile?.technologyIds ?? [];
    const technologiesChanged = JSON.stringify(technologyIds) !== JSON.stringify(originalTechnologies);
    if (uploadedPhoto) {
      payload.avatarUpload = uploadedPhoto;
    } else if (removePhoto && profile?.avatarUrl) payload.avatarUpload = null;
    if (profile && Object.keys(payload).length === 0 && !rolesChanged && !technologiesChanged) {
      onCancel();
      return;
    }
    setFormError('');
    setFormApiError(null);
    setPhotoError('');
    try {
      await onSave(payload);
    } catch (error) {
      setFieldErrors(backendFieldErrors(error));
      setFormError(getSubmitError(error));
      setFormApiError(error);
    }
  }

  return (
    <form ref={formRef} className="profile-form" onSubmit={submit} noValidate>
      <section className="profile-form__photo" aria-label="Profile photo">
        <div className="profile-photo__preview">
          {photoPreview && !removePhoto ? <img src={photoPreview} alt="Profile preview" /> : <UserRound size={42} aria-hidden="true" />}
          <button className="profile-photo__camera" type="button" aria-label={photoPreview && !removePhoto ? 'Change profile photo' : 'Upload profile photo'} onClick={triggerPhotoInput}><Camera size={17} aria-hidden="true" /></button>
        </div>
        <div className="profile-photo__content">
          <h2>Profile photo <span className="profile-optional">(optional)</span></h2>
          <p>Choose a clear photo. JPG, PNG or WebP, up to 5 MB.</p>
          <div className="profile-photo__actions">
            <button type="button" className="profile-upload-button" onClick={triggerPhotoInput} disabled={uploadingPhoto}><Upload size={17} aria-hidden="true" />{photoPreview && !removePhoto ? 'Change photo' : 'Upload photo'}</button>
            {photoPreview && !removePhoto && <button type="button" className="profile-remove-button" onClick={() => { setUploadedPhoto(null); setPhotoPreview(''); setRemovePhoto(true); }}> <X size={16} aria-hidden="true" /> Remove</button>}
            <input ref={photoInputRef} className="profile-photo__file-fallback" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose a profile photo" onChange={handlePhotoFileChange} />
          </div>
          {photoError && <p className="profile-field__error" role="alert">{photoError}</p>}
        </div>
      </section>

      <div className="profile-cv-placeholder">
        <div className="profile-cv-placeholder__copy"><span className="profile-cv-placeholder__icon"><FileText size={20} aria-hidden="true" /></span><div><strong>Already have a CV?</strong><p>Import your profile details from your CV.</p></div></div>
        <Button variant="secondary" leadingIcon={FileText} disabled className="profile-cv-placeholder__button">Extract CV <span className="profile-coming-soon">Coming soon</span></Button>
      </div>

      <section className="profile-section">
        <h2 className="profile-section__title"><UserRoundCog size={20} aria-hidden="true" /> Personal information</h2>
        <div className="profile-form__grid">
          <Field name="fullName" label="Full name" required placeholder="e.g. Ahmed Ali" autoComplete="name" form={form} errors={fieldErrors} changeField={changeField} />
          <Field name="headline" label="Headline" placeholder="e.g. Backend Developer at DevAtlas" form={form} errors={fieldErrors} changeField={changeField} />
          <div className="profile-field">
            <label id="profile-country-label" htmlFor="profile-country">Country <span className="profile-optional">(optional)</span></label>
            <CountryPicker options={options.countries} value={form.countryCode} onChange={(value) => changeField('countryCode', value)} />
            {fieldErrors.countryCode && <p className="profile-field__error" role="alert">{fieldErrors.countryCode}</p>}
          </div>
        </div>
      </section>

      <section className="profile-section">
        <h2 className="profile-section__title"><BriefcaseBusiness size={20} aria-hidden="true" /> Professional information</h2>
        <div className="profile-form__grid profile-form__grid--two">
          <Field name="major" label="Major / field of study" placeholder="e.g. Computer Science" form={form} errors={fieldErrors} changeField={changeField} />
          <Field name="yearsOfExperience" label="Years of experience" placeholder="e.g. 3" form={form} errors={fieldErrors} changeField={changeField} type="number" />
          <div className="profile-career-interests profile-field--wide">
            <label id="profile-career-roles-label">Career interests <span className="profile-optional">(optional)</span></label>
            <button id="profile-career-roles" type="button" className="profile-career-interests__button" aria-labelledby="profile-career-roles-label" aria-expanded={rolePickerOpen} onClick={() => setRolePickerOpen(true)}>
              <span><BriefcaseBusiness size={18} aria-hidden="true" />{careerRoleIds.length ? 'Edit career interests' : 'Choose career interests'}</span><Plus size={19} aria-hidden="true" />
            </button>
            {careerRoleIds.length > 0 && <div className="profile-career-selection">
              <div className="profile-career-selection__heading"><strong>Selected interests</strong><span>{careerRoleIds.length}</span></div>
              <div className="profile-career-selection__tags">{careerRoleIds.map((id) => {
                const role = options.careerRoles.find((item) => item.value === id);
                return role && <span className="profile-role-chip" key={id}>{role.label}<button type="button" aria-label={`Remove ${role.label}`} onClick={() => setCareerRoleIds((current) => current.filter((currentId) => currentId !== id))}><X size={13} aria-hidden="true" /></button></span>;
              })}</div>
            </div>}
            {fieldErrors.careerRoleIds && <p className="profile-field__error" role="alert">{fieldErrors.careerRoleIds}</p>}
          </div>
          <div className="profile-career-interests profile-field--wide">
            <label id="profile-technologies-label">Skills &amp; technologies <span className="profile-optional">(optional)</span></label>
            <button id="profile-technologies" type="button" className="profile-career-interests__button" aria-labelledby="profile-technologies-label" aria-expanded={technologyPickerOpen} onClick={() => setTechnologyPickerOpen(true)}>
              <span><Cpu size={18} aria-hidden="true" />{technologyIds.length ? 'Edit skills & technologies' : 'Choose skills & technologies'}</span><Plus size={19} aria-hidden="true" />
            </button>
            {technologyIds.length > 0 && <div className="profile-career-selection">
              <div className="profile-career-selection__heading"><strong>Selected technologies</strong><span>{technologyIds.length}</span></div>
              <div className="profile-career-selection__tags">{technologyIds.map((id) => {
                const technology = options.technologies.find((item) => item.value === id);
                return technology && <span className="profile-role-chip" key={id}>{technology.label}<button type="button" aria-label={`Remove ${technology.label}`} onClick={() => setTechnologyIds((current) => current.filter((currentId) => currentId !== id))}><X size={13} aria-hidden="true" /></button></span>;
              })}</div>
            </div>}
            {fieldErrors.technologyIds && <p className="profile-field__error" role="alert">{fieldErrors.technologyIds}</p>}
          </div>
          <div className="profile-field profile-field--wide">
            <label htmlFor="profile-bio">About you <span className="profile-optional">(optional)</span></label>
            <textarea id="profile-bio" name="bio" value={form.bio} maxLength={500} rows={3} placeholder="Write a short introduction about your experience, skills and interests…" onChange={(event) => changeField('bio', event.target.value)} aria-invalid={Boolean(fieldErrors.bio)} />
            <div className="profile-field__meta">{fieldErrors.bio && <span className="profile-field__error">{fieldErrors.bio}</span>}<span>{form.bio.length} / 500</span></div>
          </div>
        </div>
      </section>

      <section className="profile-section profile-section--links">
        <h2 className="profile-section__title"><LinkIcon size={20} aria-hidden="true" /> Links <span className="profile-optional">(optional)</span></h2>
        <p className="profile-section__description">Help others learn more about your work.</p>
        <div className="profile-form__grid profile-form__grid--three">
          <Field name="githubUrl" label={<><Github size={17} /> GitHub URL</>} placeholder="https://github.com/username" form={form} errors={fieldErrors} changeField={changeField} type="url" />
          <Field name="linkedinUrl" label={<><Linkedin size={17} /> LinkedIn URL</>} placeholder="https://linkedin.com/in/username" form={form} errors={fieldErrors} changeField={changeField} type="url" />
          <Field name="portfolioUrl" label={<><Globe size={17} /> Portfolio URL</>} placeholder="https://your-portfolio.com" form={form} errors={fieldErrors} changeField={changeField} type="url" />
        </div>
      </section>
      {formApiError?.status === 429 || formApiError?.code === 'RATE_LIMIT_EXCEEDED' || formApiError?.code === 'RATE_LIMITED'
        ? <RequestErrorMessage error={formApiError} compact onRetry={() => formRef.current?.requestSubmit()} />
        : formError && <p className="profile-form__error" role="alert">{formError}</p>}
      <div className="profile-form__actions">
        {profile && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" loading={saving || uploadingPhoto} disabled={saving || uploadingPhoto}>{profile ? 'Save changes' : 'Create profile'} <span aria-hidden="true">→</span></Button>
      </div>
      {rolePickerOpen && <MultiOptionPicker
        titleId="career-role-dialog-title"
        eyebrow="Professional profile"
        title="Choose career interests"
        description="Select the roles you’re interested in. You can choose up to 10."
        searchPlaceholder="Search job titles"
        groupLabel="Career roles"
        optionLabel="Career interest"
        emptyText="No career roles match that search."
        footerText="Choose roles that best describe what you want to do."
        selectedHeading="Selected"
        emptySelectionText="Your selected roles will appear here."
        options={options.careerRoles}
        selectedIds={careerRoleIds}
        maxSelected={10}
        onClose={() => setRolePickerOpen(false)}
        onSave={(ids) => { setCareerRoleIds(ids); setFieldErrors((current) => ({ ...current, careerRoleIds: undefined })); setRolePickerOpen(false); }}
      />}
      {technologyPickerOpen && <MultiOptionPicker
        titleId="technology-dialog-title"
        eyebrow="Professional profile"
        title="Choose skills & technologies"
        description="Select every technology you work with. There is no selection limit."
        searchPlaceholder="Search technologies"
        groupLabel="Skills and technologies"
        optionLabel="Technology"
        emptyText="No technologies match that search."
        footerText="Pick every technology you have experience with."
        selectedHeading="Selected"
        emptySelectionText="Your selected technologies will appear here."
        options={options.technologies}
        selectedIds={technologyIds}
        onClose={() => setTechnologyPickerOpen(false)}
        onSave={(ids) => { setTechnologyIds(ids); setFieldErrors((current) => ({ ...current, technologyIds: undefined })); setTechnologyPickerOpen(false); }}
      />}
    </form>
  );
}

function Field({ name, label, form, errors, changeField, placeholder, required = false, type = 'text', autoComplete, selectOptions }) {
  const id = `profile-${name}`;
  const value = form[name];
  return <div className="profile-field">
    <label htmlFor={id}>{label}{required && <span className="profile-required" aria-hidden="true"> *</span>}{!required && <span className="profile-optional"> (optional)</span>}</label>
    {selectOptions ? <select id={id} name={name} value={value} onChange={(event) => changeField(name, event.target.value)}>
      <option value="">{placeholder}</option>{selectOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
    </select> : <input id={id} name={name} value={value} type={type} placeholder={placeholder} onChange={(event) => changeField(name, event.target.value)} min={type === 'number' ? 0 : undefined} max={type === 'number' ? 70 : undefined} step={type === 'number' ? 1 : undefined} autoComplete={autoComplete} aria-invalid={Boolean(errors[name])} />}
    {errors[name] && <p className="profile-field__error" role="alert">{errors[name]}</p>}
  </div>;
}

function CountryPicker({ options, value, onChange }) {
  const pickerRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selected = options.find((country) => country.value === value);
  const filteredCountries = options.filter((country) => country.label.toLowerCase().includes(search.trim().toLowerCase()));

  useEffect(() => {
    if (!open) return undefined;
    searchRef.current?.focus();
    function closeOnOutsideClick(event) {
      if (!pickerRef.current?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return <div className="country-picker" ref={pickerRef}>
    <button id="profile-country" type="button" className="country-picker__trigger" aria-labelledby="profile-country-label" aria-haspopup="listbox" aria-expanded={open} onClick={() => { setSearch(''); setOpen((current) => !current); }}>
      <span className="country-picker__selected">{selected ? <><CountryFlag code={selected.value} />{selected.label}</> : 'Select your country'}</span>
      <ChevronDown size={18} aria-hidden="true" />
    </button>
    {open && <div className="country-picker__popover">
      <label className="country-picker__search"><Search size={17} aria-hidden="true" /><input ref={searchRef} type="search" aria-label="Search countries" placeholder="Search countries" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <div className="country-picker__options" role="listbox" aria-labelledby="profile-country-label">
        <button type="button" role="option" aria-selected={!value} className={!value ? 'is-selected' : ''} onClick={() => { onChange(''); setOpen(false); setSearch(''); }}>
          <span>Prefer not to specify</span>{!value && <span className="country-picker__check" aria-hidden="true">✓</span>}
        </button>
        {filteredCountries.map((country) => <button type="button" role="option" aria-selected={country.value === value} className={country.value === value ? 'is-selected' : ''} key={country.value} onClick={() => { onChange(country.value); setOpen(false); setSearch(''); }}>
          <CountryFlag code={country.value} /><span>{country.label}</span>{country.value === value && <span className="country-picker__check" aria-hidden="true">✓</span>}
        </button>)}
        {filteredCountries.length === 0 && <p className="country-picker__empty">No countries match that search.</p>}
      </div>
    </div>}
  </div>;
}

function ProfileAvatar({ src }) {
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => setImageFailed(false), [src]);
  if (!src || imageFailed) return <span className="profile-avatar profile-avatar--empty"><UserRound aria-hidden="true" /></span>;
  return <img src={src} alt="" className="profile-avatar" onError={() => setImageFailed(true)} />;
}

function TagList({ items }) {
  const tagsRef = useRef(null);
  const measureRef = useRef(null);
  const [visibleCount, setVisibleCount] = useState(items.length);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const tags = tagsRef.current;
    const measure = measureRef.current;
    if (!tags || !measure) return undefined;

    const updateVisibleCount = () => {
      const availableWidth = tags.clientWidth;
      const items = Array.from(measure.children);
      const toggleWidth = items.at(-1)?.getBoundingClientRect().width ?? 0;
      const gap = Number.parseFloat(getComputedStyle(tags).columnGap) || 0;
      const roleWidths = items.slice(0, -1).map((item) => item.getBoundingClientRect().width);
      const totalWidth = roleWidths.reduce((sum, width) => sum + width, 0) + Math.max(0, roleWidths.length - 1) * gap;

      if (totalWidth <= availableWidth) {
        setVisibleCount(items.length);
        return;
      }

      const roleSpace = Math.max(0, availableWidth - toggleWidth - gap);
      let usedWidth = 0;
      let count = 0;
      for (const width of roleWidths) {
        const nextWidth = usedWidth + (count ? gap : 0) + width;
        if (nextWidth > roleSpace) break;
        usedWidth = nextWidth;
        count += 1;
      }
      setVisibleCount(count);
    };

    updateVisibleCount();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(updateVisibleCount);
    observer.observe(tags);
    return () => observer.disconnect();
  }, [items]);

  return <>
    <div ref={measureRef} className="profile-detail-tags__measure" aria-hidden="true">
      {items.map((item) => <span key={item.value}>{item.label}</span>)}
      <button type="button" className="profile-detail-tags__toggle">Show all ({items.length})</button>
    </div>
    <div ref={tagsRef} className={`profile-detail-tags${showAll ? ' is-expanded' : ''}`}>
      {(showAll ? items : items.slice(0, visibleCount)).map((item) => <span key={item.value}>{item.label}</span>)}
      {!showAll && visibleCount < items.length && <button type="button" className="profile-detail-tags__toggle" aria-expanded={false} onClick={() => setShowAll(true)}>Show all ({items.length})</button>}
      {showAll && <button type="button" className="profile-detail-tags__toggle" aria-expanded="true" onClick={() => setShowAll(false)}>Show less</button>}
    </div>
  </>;
}

function ProfileDetails({ profile, options, onEdit }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [avatarPreviewOpen, setAvatarPreviewOpen] = useState(false);
  const avatarPreviewTriggerRef = useRef(null);
  const avatarPreviewCloseRef = useRef(null);
  const links = [
    { label: 'GitHub', href: profile.githubUrl, Icon: Github },
    { label: 'LinkedIn', href: profile.linkedinUrl, Icon: Linkedin },
    { label: 'Portfolio', href: profile.portfolioUrl, Icon: Globe },
  ].filter(({ href }) => href);
  const countryName = options.countries.find(({ value }) => value === profile.countryCode)?.label || profile.countryCode;
  const careerRoles = (profile.careerRoleIds ?? []).map((id) => options.careerRoles.find((role) => role.value === id)).filter(Boolean);
  const technologies = (profile.technologyIds ?? []).map((id) => options.technologies.find((technology) => technology.value === id)).filter(Boolean);
  const experienceLevelLabels = { beginner: 'Beginner', junior: 'Junior', mid_level: 'Mid-level', senior: 'Senior', experienced: 'Experienced' };
  const experienceLevel = experienceLevelLabels[profile.experienceLevel] || String(profile.experienceLevel || 'beginner').replaceAll('_', ' ');
  const completeFields = [
    Boolean(profile.fullName), Boolean(profile.avatarUrl), Boolean(profile.headline), Boolean(countryName),
    Boolean(profile.major), careerRoles.length > 0, technologies.length > 0, profile.yearsOfExperience !== null && profile.yearsOfExperience !== undefined,
    Boolean(profile.bio), links.length > 0,
  ];
  const completeness = Math.round((completeFields.filter(Boolean).length / completeFields.length) * 100);

  useEffect(() => {
    if (!avatarPreviewOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    avatarPreviewCloseRef.current?.focus();
    function closeOnEscape(event) {
      if (event.key === 'Escape') setAvatarPreviewOpen(false);
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
      avatarPreviewTriggerRef.current?.focus();
    };
  }, [avatarPreviewOpen]);

  return (
    <div className="profile-details-view">
      <Card className="profile-card profile-card--hero">
        <div className="profile-hero__cover" aria-hidden="true" />
        <div className="profile-hero__content">
          {profile.avatarUrl ? <button ref={avatarPreviewTriggerRef} type="button" className="profile-hero__avatar-button" aria-label={`View ${profile.fullName}'s profile photo`} onClick={() => setAvatarPreviewOpen(true)}><ProfileAvatar src={profile.avatarUrl} /></button> : <ProfileAvatar src={profile.avatarUrl} />}
          <div className="profile-hero__identity">
            <h2>{profile.fullName}</h2>
            <p className="profile-details__headline">{profile.headline || 'Add a professional headline'}</p>
            <div className="profile-hero__meta">
              <span><MapPin size={15} aria-hidden="true" />{countryName || 'Add your country'}</span>
              <span><GraduationCap size={16} aria-hidden="true" />{profile.major || 'Add your major'}</span>
            </div>
            <div className="profile-hero__badges">
              <span>{experienceLevel}</span>
              <span>{Number(profile.yearsOfExperience ?? 0)} {Number(profile.yearsOfExperience ?? 0) === 1 ? 'Year' : 'Years'} Experience</span>
            </div>
          </div>
          <div className="profile-details__actions">
            <Button variant="secondary" leadingIcon={PencilLine} onClick={onEdit}>Edit profile</Button>
          </div>
          <p className="profile-updated">Updated {new Date(profile.updatedAt).toLocaleString()}</p>
        </div>
        {avatarPreviewOpen && createPortal(<div className="profile-avatar-preview" onMouseDown={(event) => { if (event.target === event.currentTarget) setAvatarPreviewOpen(false); }}>
          <section className="profile-avatar-preview__dialog" role="dialog" aria-modal="true" aria-label={`${profile.fullName}'s profile photo`}>
            <button ref={avatarPreviewCloseRef} type="button" className="profile-avatar-preview__close" aria-label="Close photo preview" onClick={() => setAvatarPreviewOpen(false)}><X size={22} aria-hidden="true" /></button>
            <img className="profile-avatar-preview__image" src={profile.avatarUrl} alt={`${profile.fullName}'s profile photo`} />
          </section>
        </div>, document.body)}
      </Card>
      <Tabs label="Profile sections" tabs={[{ id: 'overview', label: 'Overview' }, { id: 'saved-jobs', label: 'Saved jobs' }]} activeTab={activeSection} onChange={setActiveSection}>{tab => tab === 'saved-jobs' ? (activeSection === 'saved-jobs' ? <SavedJobsPanel /> : null) : <div className="profile-overview-grid">
        <Card className="profile-detail-panel profile-about-panel">
          <section><h3>About</h3><p>{profile.bio || <span className="profile-detail-empty">Add a short introduction about yourself.</span>}</p></section>
          <section className="profile-detail-panel__career"><h3>Career interests</h3>
            {careerRoles.length ? <TagList items={careerRoles} /> : <p className="profile-detail-empty">No career interests added yet.</p>}
          </section>
          <section className="profile-detail-panel__career"><h3>Skills &amp; technologies</h3>
            {technologies.length ? <TagList items={technologies} /> : <p className="profile-detail-empty">No skills or technologies added yet.</p>}
          </section>
        </Card>
        <div className="profile-overview-side">
          <Card className="profile-detail-panel profile-social-panel">
            <h3>Social &amp; portfolio links</h3>
            {links.length ? <div className="profile-social-list">{links.map(({ label, href, Icon }) => <a href={href} key={label} target="_blank" rel="noreferrer"><Icon size={17} aria-hidden="true" /><span>{label}</span><ExternalLink size={14} aria-hidden="true" /></a>)}</div>
              : <p className="profile-detail-empty">Add your GitHub, LinkedIn or portfolio links.</p>}
          </Card>
          <Card className="profile-detail-panel profile-completeness-panel">
            <div><h3>Profile completeness</h3>{completeness < 100 && <p>Add a few more details to round out your profile.</p>}</div>
            <div className="profile-completeness__meter" role="img" aria-label={`Profile ${completeness}% complete`} style={{ '--profile-completeness': `${completeness}%` }}><span>{completeness}%</span></div>
            {completeness < 100 && <Button variant="secondary" leadingIcon={PencilLine} onClick={onEdit}>Complete profile</Button>}
          </Card>
        </div>
      </div>}</Tabs>
    </div>
  );
}

export function MyProfile() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const journeyLine = getCareerLine(searchParams.get('line'));
  const profileQuery = useQuery({ queryKey: PROFILE_KEY, queryFn: ({ signal }) => getMyProfile({ signal }) });
  const optionsQuery = useQuery({ queryKey: ['profile-options'], queryFn: ({ signal }) => getProfileOptions({ signal }), staleTime: 5 * 60 * 1000 });
  const [editing, setEditing] = useState(false);
  const saveMutation = useMutation({
    mutationFn: ({ payload, isCreate }) => isCreate ? createMyProfile(payload) : updateMyProfile(payload),
    onSuccess: (profile, { isCreate }) => {
      queryClient.setQueryData(PROFILE_KEY, profile);
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ['job-recommendations'] });
      queryClient.invalidateQueries({ queryKey: ['map-personal'] });
      const returnTo = safeReturnTo(searchParams.get('returnTo'));
      if (isCreate && returnTo) { navigate(returnTo, { replace: true }); return; }
      if (isCreate && journeyLine) {
        const destination = new URLSearchParams({ line: journeyLine.slug });
        const station = searchParams.get('station');
        if (station) destination.set('station', station);
        navigate('/?' + destination, { replace: true });
      }
    },
    onError: (error) => {
      if (error?.status === 404 || error?.status === 409) {
        queryClient.invalidateQueries({ queryKey: PROFILE_KEY });
      }
    },
  });
  function save(payload) {
    return saveMutation.mutateAsync({ payload, isCreate: profileQuery.data === null });
  }

  if (profileQuery.isPending) return <PageContainer className="page profile-page"><LoadingState message="Loading your profile…" /></PageContainer>;
  if (profileQuery.isError) return <PageContainer className="page profile-page">
    <ErrorState title="We couldn’t load your profile" message={profileQuery.error?.status === 401
      ? 'Please sign in to view your profile.' : profileQuery.error?.message} error={profileQuery.error}
    onRetry={() => profileQuery.refetch()} />
  </PageContainer>;

  const profile = profileQuery.data;
  const options = optionsQuery.data ?? { countries: [], careerRoles: [], technologies: [] };
  const showForm = profile === null || editing;
  return (
    <PageContainer className={`page profile-page${showForm ? ' profile-page--setup' : ''}`}>
      {optionsQuery.error && <RequestErrorMessage error={optionsQuery.error} compact onRetry={() => optionsQuery.refetch()} />}
      {showForm ? <div className="profile-onboarding">
        <aside className="profile-onboarding__intro">
          {editing && <button type="button" className="profile-back" onClick={() => setEditing(false)}><ArrowLeft size={16} aria-hidden="true" /> Back to profile</button>}
          <p className="profile-eyebrow">Your DevAtlas account</p>
          <h1>{profile ? <>Make it <em>yours</em></> : <>Set up your <em>profile</em></>}</h1>
          <p className="profile-onboarding__lead">Add a few details to personalize your DevAtlas experience.</p>
          <div className="profile-onboarding__art" aria-hidden="true"><div className="profile-art-spark">✦</div><div className="profile-art-pin"><i /></div><div className="profile-art-card"><span>● ● ●</span><div><i></i><b></b><b></b></div></div><svg viewBox="0 0 400 180" preserveAspectRatio="none"><path d="M0 120 Q70 50 130 115 T250 105 T400 80" /></svg></div>
          <div className="profile-benefits">
            <div><span className="profile-benefit-icon"><BarChart3 size={21} /></span><p><strong>Personalized insights</strong><br />Get salary and career data that match your profile.</p></div>
            <div><span className="profile-benefit-icon"><Network size={21} /></span><p><strong>Better recommendations</strong><br />Discover roadmaps and resources for your goals.</p></div>
            <div><span className="profile-benefit-icon"><Bookmark size={21} /></span><p><strong>Track your progress</strong><br />Keep your learning and career journey in one place.</p></div>
          </div>
        </aside>
        <Card className="profile-card profile-card--setup">
          <ProfileForm key={profile?.profileId ?? 'new-profile'} profile={profile} options={options} onCancel={() => setEditing(false)} onSave={save} saving={saveMutation.isPending} />
        </Card>
      </div> : <div className="profile-view-layout">
        <aside className="profile-view-aside">
          <header className="profile-page__header">
            <p className="profile-eyebrow">Your DevAtlas account</p><h1>My <em>profile</em></h1>
            <p>Your professional profile in one place.</p>
          </header>
          <div className="profile-view-art" aria-hidden="true">
            <div className="profile-view-art__glow" />
            <div className="profile-view-art__spark profile-view-art__spark--one">✦</div>
            <div className="profile-view-art__spark profile-view-art__spark--two">✧</div>
            <div className="profile-view-art__orbit profile-view-art__orbit--one" />
            <div className="profile-view-art__orbit profile-view-art__orbit--two" />
            <div className="profile-view-art__card"><span className="profile-view-art__card-top"><i /><i /><i /></span><span className="profile-view-art__avatar"><UserRound size={25} /></span><span className="profile-view-art__lines"><i /><i /><i /></span></div>
            <div className="profile-view-art__badge profile-view-art__badge--one"><span /> Career</div>
            <div className="profile-view-art__badge profile-view-art__badge--two"><span /> Profile</div>
            <svg viewBox="0 0 420 180" preserveAspectRatio="none"><path d="M-8 130 C54 76 70 155 128 112 S206 69 257 112 337 155 428 67" /></svg>
          </div>
          <div className="profile-view-aside__caption"><span>DEVATLAS</span><span>YOUR NEXT CHAPTER</span></div>
        </aside>
        <ProfileDetails
          profile={profile}
          options={options}
          onEdit={() => setEditing(true)}
        />
      </div>}
    </PageContainer>
  );
}

