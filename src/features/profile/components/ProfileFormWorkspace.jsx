import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@iconify/react';
import {
  BriefcaseBusiness, Camera, Check, ChevronDown, Cpu, Github, Globe,
  GraduationCap, Link as LinkIcon, Linkedin, MapPin, Plus, Search,
  Upload, UserRound, UserRoundCog, X,
} from 'lucide-react';
import { Button } from '../../../shared/components/Button';
import { CountryFlag } from '../../../shared/components/CountryFlag';
import { RequestErrorMessage } from '../../../shared/components/states';
import { getAvatarUploadConfig, uploadAvatarDirect } from '../profileApi';
import { getTechIconName } from './techIcons';

const FIELDS = ['fullName', 'countryCode', 'major', 'headline', 'yearsOfExperience', 'bio', 'githubUrl', 'linkedinUrl', 'portfolioUrl'];

const ROLE_DOT_COLORS = ['#c4214d', '#248f5a', '#2b6cb0', '#b7791f', '#805ad5', '#c05621'];

const PICO_BASE = '/assets/pico_character_states';
const PICO_SPRITES = {
  idle: `${PICO_BASE}/01_idle_hello/SQUARE_WEBP/01_idle_hello_square_256x256.webp`,
  pointing: `${PICO_BASE}/02_pointing/SQUARE_WEBP/02_pointing_square_256x256.webp`,
  thinking: `${PICO_BASE}/03_thinking/SQUARE_WEBP/03_thinking_square_256x256.webp`,
  coach: `${PICO_BASE}/05_ai_coach/SQUARE_WEBP/05_ai_coach_square_256x256.webp`,
  celebrating: `${PICO_BASE}/06_celebrating/SQUARE_WEBP/06_celebrating_square_256x256.webp`,
  victory: `${PICO_BASE}/07_victory/SQUARE_WEBP/07_victory_square_256x256.webp`,
  oops: `${PICO_BASE}/08_disappointed/SQUARE_WEBP/08_disappointed_square_256x256.webp`,
  running: `${PICO_BASE}/09_lets_go_running/SQUARE_WEBP/09_lets_go_running_square_256x256.webp`,
};

function inferExperienceTier(yearsRaw) {
  const trimmed = String(yearsRaw ?? '').trim();
  const years = trimmed === '' ? 0 : Number(trimmed);
  if (Number.isNaN(years) || years <= 0) return { key: 'beginner', label: 'Beginner' };
  if (years <= 2) return { key: 'junior', label: 'Junior' };
  if (years <= 5) return { key: 'mid_level', label: 'Mid-level' };
  if (years <= 9) return { key: 'senior', label: 'Senior' };
  return { key: 'experienced', label: 'Experienced' };
}

function computePassportStrength({ form, photoPreview, removePhoto, careerRoleIds, technologyIds }) {
  const hasPhoto = Boolean(photoPreview && !removePhoto);
  const checks = [
    { key: 'name', label: 'Full name', done: form.fullName.trim().length >= 2 },
    { key: 'headline', label: 'Headline', done: Boolean(form.headline.trim()) },
    { key: 'photo', label: 'Photo', done: hasPhoto },
    { key: 'country', label: 'Country', done: Boolean(form.countryCode) },
    { key: 'major', label: 'Major', done: Boolean(form.major.trim()) },
    { key: 'years', label: 'Experience', done: form.yearsOfExperience !== '' && Number(form.yearsOfExperience) >= 0 },
    { key: 'roles', label: 'Career role', done: careerRoleIds.length > 0 },
    { key: 'skills', label: 'Skills', done: technologyIds.length > 0 },
    { key: 'bio', label: 'Bio', done: Boolean(form.bio.trim()) },
    { key: 'links', label: 'Social link', done: Boolean(form.githubUrl.trim() || form.linkedinUrl.trim() || form.portfolioUrl.trim()) },
  ];
  const done = checks.filter((item) => item.done).length;
  return {
    done,
    total: checks.length,
    pct: Math.round((done / checks.length) * 100),
    missing: checks.filter((item) => !item.done),
  };
}

function getPicoReaction({ activeSection, hasErrors, strength, form, careerRoleIds, technologyIds }) {
  if (hasErrors) {
    return {
      sprite: PICO_SPRITES.oops,
      mood: 'Hold the train!',
      line: 'Tiny typo alert—fix the highlighted field and your passport is cleared for boarding.',
    };
  }
  if (activeSection === 'photo') {
    return {
      sprite: PICO_SPRITES.celebrating,
      mood: 'Passport photo booth',
      line: 'Say "git commit"! Even a crisp hoodie pic beats the default silhouette.',
    };
  }
  if (activeSection === 'bio') {
    return {
      sprite: PICO_SPRITES.thinking,
      mood: 'Story time',
      line: 'Short & human wins. "I turn iced coffee into clean APIs" is totally valid.',
    };
  }
  if (activeSection === 'stack') {
    return {
      sprite: PICO_SPRITES.coach,
      mood: 'Loadout check',
      line: technologyIds.length >= 6
        ? 'Whoa, full-stack Swiss Army knife! Leave some frameworks for the rest of us.'
        : 'Pick the tools you actually enjoy—bonus points if you’ve fought a merge conflict in them.',
    };
  }
  if (activeSection === 'experience') {
    const years = Number(form.yearsOfExperience || 0);
    return {
      sprite: PICO_SPRITES.pointing,
      mood: 'XP counter',
      line: years === 0
        ? 'Fresh off localhost! Every Staff Engineer once Googled how to exit Vim.'
        : years >= 5
          ? `${years} years of shipping! You’ve definitely seen a Friday deploy go sideways.`
          : `${years} ${years === 1 ? 'year' : 'years'} in—prime time to level up your metro route.`,
    };
  }
  if (activeSection === 'links') {
    return {
      sprite: PICO_SPRITES.running,
      mood: 'Drop the receipts',
      line: 'GitHub, LinkedIn, or portfolio—let your repos do the flexing for you.',
    };
  }
  if (strength.pct === 100) {
    return {
      sprite: PICO_SPRITES.victory,
      mood: 'VIP Passport',
      line: '10/10 passport! Even the recruiters’ ATS is shedding a proud tear.',
    };
  }
  if (careerRoleIds.length > 0 && technologyIds.length > 0 && !form.bio.trim()) {
    return {
      sprite: PICO_SPRITES.thinking,
      mood: 'Almost there',
      line: 'Solid stack! Add a quick 2-line bio and watch that passport strength jump.',
    };
  }
  return {
    sprite: PICO_SPRITES.idle,
    mood: 'Pico · Passport Officer',
    line: 'Welcome to the Passport Studio! Edit on the left, watch your ID come alive here.',
  };
}

function MiniBarcode() {
  const bars = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 1, 2, 1, 3];
  let x = 0;
  return (
    <svg className="p-mini-id__barcode" viewBox="0 0 78 14" preserveAspectRatio="none" aria-hidden="true">
      {bars.map((width, index) => {
        const pos = x;
        x += width + 1.4;
        return <rect key={index} x={pos} y="0" width={width} height="14" rx="0.4" fill="currentColor" />;
      })}
    </svg>
  );
}

function profileToForm(profile) {
  return Object.fromEntries(FIELDS.map((name) => [name, profile?.[name] == null ? '' : String(profile[name])]));
}

function backendFieldErrors(error) {
  const details = error?.details?.error?.details ?? error?.details;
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
  if (form.fullName.trim().length < 2 || form.fullName.trim().length > 100) {
    errors.fullName = 'Enter your name (2–100 characters).';
  }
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
        const hostAllowed = name === 'githubUrl' ? (host === 'github.com' || host === 'www.github.com')
          : name === 'linkedinUrl' ? (host === 'linkedin.com' || host.endsWith('.linkedin.com')) : Boolean(host);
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
  if (profile && changed('yearsOfExperience')) {
    payload.yearsOfExperience = form.yearsOfExperience === '' ? 0 : Number(form.yearsOfExperience);
  } else if (!profile && form.yearsOfExperience !== '') {
    payload.yearsOfExperience = Number(form.yearsOfExperience);
  }
  const originalRoles = profile?.careerRoleIds ?? [];
  if ((!profile && careerRoleIds.length > 0) || (profile && JSON.stringify(careerRoleIds) !== JSON.stringify(originalRoles))) {
    payload.careerRoleIds = careerRoleIds;
  }
  const originalTechnologies = profile?.technologyIds ?? [];
  if ((!profile && technologyIds.length > 0) || (profile && JSON.stringify(technologyIds) !== JSON.stringify(originalTechnologies))) {
    payload.technologyIds = technologyIds;
  }
  return payload;
}

function MultiOptionPicker({
  titleId, eyebrow, title, description, searchPlaceholder, groupLabel,
  emptyText, footerText, selectedHeading, emptySelectionText,
  options, selectedIds, maxSelected = Infinity, kind = 'role', onSave, onClose,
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
  const isTech = kind === 'tech';

  return createPortal(
    <div className="p-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="p-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="p-modal__ribbon" aria-hidden="true" />
        <header className="p-modal__header">
          <div>
            <p className="p-eyebrow">{eyebrow}</p>
            <h2 id={titleId}>{title}</h2>
            <p>{description}</p>
          </div>
          <button type="button" className="p-modal__close" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <label className="p-modal__search">
          <Search size={17} aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={searchPlaceholder}
          />
          <span className="p-modal__search-count p-mono">{filteredOptions.length}</span>
        </label>
        <div className="p-modal__body">
          <div className="p-modal__list" role="group" aria-label={groupLabel}>
            {filteredOptions.map((option, idx) => {
              const selected = draftIds.includes(option.value);
              const disabled = !selected && limitReached;
              const techIcon = isTech ? getTechIconName(option.label) : null;
              const roleColor = ROLE_DOT_COLORS[idx % ROLE_DOT_COLORS.length];
              return (
                <label
                  className={`p-modal-option${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
                  key={option.value}
                >
                  <input
                    className="p-visually-hidden"
                    type="checkbox"
                    checked={selected}
                    disabled={disabled}
                    onChange={() => {
                      setDraftIds((current) => (selected
                        ? current.filter((id) => id !== option.value)
                        : current.length < maxSelected ? [...current, option.value] : current));
                    }}
                  />
                  <span className="p-modal-option__badge" aria-hidden="true">
                    {isTech ? (
                      techIcon && import.meta.env.MODE !== 'test' ? <Icon icon={techIcon} width={18} height={18} /> : <Cpu size={16} />
                    ) : (
                      <span className="p-modal-option__dot" style={{ backgroundColor: roleColor }} />
                    )}
                  </span>
                  <span className="p-modal-option__label">{option.label}</span>
                  <span className="p-modal-option__toggle" aria-hidden="true">
                    {selected ? <Check size={13} strokeWidth={2.75} /> : <Plus size={13} strokeWidth={2.4} />}
                  </span>
                </label>
              );
            })}
            {filteredOptions.length === 0 && <p className="p-modal__empty">{emptyText}</p>}
          </div>
          <aside className="p-modal__selected">
            <div className="p-modal__selected-head">
              <strong>
                {selectedHeading}{' '}
                <span className="p-modal__selected-count p-mono">
                  {Number.isFinite(maxSelected) ? `${draftIds.length}/${maxSelected}` : draftIds.length}
                </span>
              </strong>
              {draftIds.length > 0 && (
                <button
                  type="button"
                  className="p-modal__clear"
                  onClick={() => setDraftIds([])}
                >
                  Clear all
                </button>
              )}
            </div>
            {draftIds.length ? (
              <div className="p-modal__chips">
                {draftIds.map((id, idx) => {
                  const option = options.find((item) => item.value === id);
                  if (!option) return null;
                  const techIcon = isTech ? getTechIconName(option.label) : null;
                  return (
                    <span className={`p-chip${isTech ? ' p-chip--tech' : ''}`} key={id}>
                      {isTech ? (
                        techIcon && import.meta.env.MODE !== 'test' && <Icon icon={techIcon} width={14} height={14} aria-hidden="true" />
                      ) : (
                        <span
                          className="p-chip__dot"
                          style={{ backgroundColor: ROLE_DOT_COLORS[idx % ROLE_DOT_COLORS.length] }}
                          aria-hidden="true"
                        />
                      )}
                      {option.label}
                      <button
                        type="button"
                        aria-label={`Remove ${option.label}`}
                        onClick={() => setDraftIds((current) => current.filter((currentId) => currentId !== id))}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </span>
                  );
                })}
              </div>
            ) : <p className="p-modal__selected-empty">{emptySelectionText}</p>}
          </aside>
        </div>
        <footer className="p-modal__footer">
          <span>{footerText}</span>
          <div>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button onClick={() => onSave(draftIds)}>Save selection</Button>
          </div>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

function CountryPicker({ options, value, onChange }) {
  const pickerRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const selected = options.find((country) => country.value === value);
  const query = search.trim().toLowerCase();
  const filteredCountries = options.filter((country) => (
    country.label.toLowerCase().includes(query)
    || String(country.value ?? '').toLowerCase().includes(query)
  ));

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

  return (
    <div className="p-country" ref={pickerRef}>
      <button
        id="profile-country"
        type="button"
        className="p-country__trigger"
        aria-labelledby="profile-country-label"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => { setSearch(''); setOpen((current) => !current); }}
      >
        <span className="p-country__selected">
          {selected ? <><CountryFlag code={selected.value} />{selected.label}</> : 'Select your country'}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="p-country__popover">
          <label className="p-country__search">
            <Search size={16} aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              aria-label="Search countries"
              placeholder="Search countries"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="p-country__options" role="listbox" aria-labelledby="profile-country-label">
            <button
              type="button"
              role="option"
              aria-selected={!value}
              className={!value ? 'is-selected' : ''}
              onClick={() => { onChange(''); setOpen(false); setSearch(''); }}
            >
              <span>Prefer not to specify</span>
              {!value && <span className="p-country__check" aria-hidden="true">✓</span>}
            </button>
            {filteredCountries.map((country) => (
              <button
                type="button"
                role="option"
                aria-selected={country.value === value}
                className={country.value === value ? 'is-selected' : ''}
                key={country.value}
                onClick={() => { onChange(country.value); setOpen(false); setSearch(''); }}
              >
                <CountryFlag code={country.value} />
                <span>{country.label}</span>
                {country.value === value && <span className="p-country__check" aria-hidden="true">✓</span>}
              </button>
            ))}
            {filteredCountries.length === 0 && <p className="p-country__empty">No countries match that search.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  name, label, form, errors, changeField, placeholder, required = false, type = 'text', autoComplete, wide = false, onFocus,
}) {
  const id = `profile-${name}`;
  const errorId = `${id}-error`;
  const value = form[name];
  const isUrl = type === 'url';
  const validHttps = isUrl && /^https:\/\/.+\..+/i.test(value.trim()) && !errors[name];
  return (
    <div className={`p-field${wide ? ' p-field--wide' : ''}`}>
      <label htmlFor={id}>
        {label}
        {required
          ? <span className="p-required" aria-hidden="true"> *</span>
          : <span className="p-optional"> (optional)</span>}
        {validHttps && (
          <span className="p-field__valid" aria-hidden="true">
            <Check size={12} /> Ready
          </span>
        )}
      </label>
      <input
        id={id}
        name={name}
        value={value}
        type={type}
        placeholder={placeholder}
        onChange={(event) => changeField(name, event.target.value)}
        onFocus={onFocus}
        min={type === 'number' ? 0 : undefined}
        max={type === 'number' ? 70 : undefined}
        step={type === 'number' ? 1 : undefined}
        inputMode={type === 'number' ? 'numeric' : isUrl ? 'url' : undefined}
        autoComplete={autoComplete}
        autoCorrect={isUrl ? 'off' : undefined}
        autoCapitalize={isUrl ? 'none' : undefined}
        spellCheck={isUrl ? false : undefined}
        required={required}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? errorId : undefined}
      />
      {errors[name] && <p id={errorId} className="p-field__error" role="alert">{errors[name]}</p>}
    </div>
  );
}

export function ProfileFormWorkspace({
  profile, options, onCancel, onSave, saving,
}) {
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
  const [activeSection, setActiveSection] = useState('idle');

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
    } else if (removePhoto && profile?.avatarUrl) {
      payload.avatarUpload = null;
    }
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

  const tier = inferExperienceTier(form.yearsOfExperience);
  const strength = computePassportStrength({
    form, photoPreview, removePhoto, careerRoleIds, technologyIds,
  });
  const selectedCountry = options.countries.find(({ value }) => value === form.countryCode);
  const linksCount = [form.githubUrl, form.linkedinUrl, form.portfolioUrl].filter((url) => url.trim()).length;
  const hasErrors = Object.values(fieldErrors).some(Boolean) || Boolean(formError) || Boolean(photoError);
  const pico = getPicoReaction({
    activeSection, hasErrors, strength, form, careerRoleIds, technologyIds,
  });
  const hasEdits = Boolean(
    uploadedPhoto
    || (removePhoto && profile?.avatarUrl)
    || Object.keys(formPayload(form, profile, careerRoleIds, technologyIds)).length > 0,
  );
  const yearsDisplay = form.yearsOfExperience === '' ? '0y' : `${form.yearsOfExperience}y`;

  return (
    <form ref={formRef} className="p-form-studio" onSubmit={submit} noValidate>
      <div className="p-form-studio__main">
        {/* Card 1: Photo & Personal Info */}
        <section className="p-card p-form__card">
          <div className="p-photo-row" aria-label="Profile photo">
            <div className="p-photo__preview">
              {photoPreview && !removePhoto
                ? <img src={photoPreview} alt="Profile preview" />
                : <UserRound size={38} aria-hidden="true" />}
              <button
                className="p-photo__camera"
                type="button"
                aria-label={photoPreview && !removePhoto ? 'Change profile photo' : 'Upload profile photo'}
                onClick={() => { setActiveSection('photo'); triggerPhotoInput(); }}
              >
                <Camera size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="p-photo__content">
              <h2>Profile photo <span className="p-optional">(optional)</span></h2>
              <p>Choose a clear photo for your DevAtlas ID. JPG, PNG or WebP, up to 5 MB.</p>
              <div className="p-photo__actions">
                <button
                  type="button"
                  className="p-upload-btn"
                  onClick={() => { setActiveSection('photo'); triggerPhotoInput(); }}
                  disabled={uploadingPhoto}
                >
                  <Upload size={16} aria-hidden="true" />
                  {photoPreview && !removePhoto ? 'Change photo' : 'Upload photo'}
                </button>
                {photoPreview && !removePhoto && (
                  <button
                    type="button"
                    className="p-remove-btn"
                    onClick={() => { setActiveSection('photo'); setUploadedPhoto(null); setPhotoPreview(''); setRemovePhoto(true); }}
                  >
                    <X size={15} aria-hidden="true" /> Remove
                  </button>
                )}
                <input
                  ref={photoInputRef}
                  className="p-visually-hidden"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Choose a profile photo"
                  onChange={handlePhotoFileChange}
                />
              </div>
              {photoError && <p className="p-field__error" role="alert">{photoError}</p>}
            </div>
          </div>

          <div className="p-form__divider" />

          <div className="p-form__section-head">
            <span className="p-card__icon"><UserRoundCog size={18} aria-hidden="true" /></span>
            <div>
              <h2>Personal information</h2>
              <p>How your developer passport appears across roadmaps and recommendations.</p>
            </div>
          </div>

          <div className="p-form__grid">
            <Field
              name="fullName"
              label="Full name"
              required
              wide
              placeholder="e.g. Ahmed Ali"
              autoComplete="name"
              form={form}
              errors={fieldErrors}
              changeField={changeField}
              onFocus={() => setActiveSection('identity')}
            />
            <Field
              name="headline"
              label="Headline"
              wide
              placeholder="e.g. Backend Developer building resilient APIs"
              form={form}
              errors={fieldErrors}
              changeField={changeField}
              onFocus={() => setActiveSection('identity')}
            />
            <div className="p-field" onFocus={() => setActiveSection('identity')}>
              <label id="profile-country-label" htmlFor="profile-country">Country <span className="p-optional">(optional)</span></label>
              <CountryPicker options={options.countries} value={form.countryCode} onChange={(value) => changeField('countryCode', value)} />
              {fieldErrors.countryCode && <p className="p-field__error" role="alert">{fieldErrors.countryCode}</p>}
            </div>
            <Field
              name="major"
              label="Major / field of study"
              placeholder="e.g. Computer Science"
              form={form}
              errors={fieldErrors}
              changeField={changeField}
              onFocus={() => setActiveSection('identity')}
            />
          </div>
        </section>

        {/* Card 2: Professional Profile & Career Stack */}
        <section className="p-card p-form__card">
          <div className="p-form__section-head">
            <span className="p-card__icon"><BriefcaseBusiness size={18} aria-hidden="true" /></span>
            <div>
              <h2>Experience &amp; stack</h2>
              <p>Your experience level, target metro lines, and technical loadout.</p>
            </div>
          </div>

          <div className="p-form__grid">
            <Field
              name="yearsOfExperience"
              label="Years of experience"
              placeholder="e.g. 3"
              wide
              form={form}
              errors={fieldErrors}
              changeField={changeField}
              type="number"
              onFocus={() => setActiveSection('experience')}
            />

            <div className="p-field p-field--wide">
              <label id="profile-career-roles-label">Career interests <span className="p-optional">(optional)</span></label>
              <button
                id="profile-career-roles"
                type="button"
                className="p-picker-trigger"
                aria-labelledby="profile-career-roles-label"
                aria-expanded={rolePickerOpen}
                onClick={() => { setActiveSection('stack'); setRolePickerOpen(true); }}
              >
                <span><BriefcaseBusiness size={17} aria-hidden="true" />{careerRoleIds.length ? 'Edit career interests' : 'Choose career interests'}</span>
                <span className="p-picker-trigger__meta p-mono">{careerRoleIds.length}/10 <Plus size={16} aria-hidden="true" /></span>
              </button>
              {careerRoleIds.length > 0 && (
                <div className="p-chip-tray">
                  {careerRoleIds.map((id, idx) => {
                    const role = options.careerRoles.find((item) => item.value === id);
                    return role && (
                      <span className="p-chip p-chip--role" key={id}>
                        <span
                          className="p-chip__dot"
                          style={{ backgroundColor: ROLE_DOT_COLORS[idx % ROLE_DOT_COLORS.length] }}
                          aria-hidden="true"
                        />
                        {role.label}
                        <button
                          type="button"
                          aria-label={`Remove ${role.label}`}
                          onClick={() => {
                            setActiveSection('stack');
                            setCareerRoleIds((current) => current.filter((currentId) => currentId !== id));
                          }}
                        >
                          <X size={13} aria-hidden="true" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
              {fieldErrors.careerRoleIds && <p className="p-field__error" role="alert">{fieldErrors.careerRoleIds}</p>}
            </div>

            <div className="p-field p-field--wide">
              <label id="profile-technologies-label">Skills &amp; technologies <span className="p-optional">(optional)</span></label>
              <button
                id="profile-technologies"
                type="button"
                className="p-picker-trigger"
                aria-labelledby="profile-technologies-label"
                aria-expanded={technologyPickerOpen}
                onClick={() => { setActiveSection('stack'); setTechnologyPickerOpen(true); }}
              >
                <span><Cpu size={17} aria-hidden="true" />{technologyIds.length ? 'Edit skills & technologies' : 'Choose skills & technologies'}</span>
                <span className="p-picker-trigger__meta p-mono">{technologyIds.length} <Plus size={16} aria-hidden="true" /></span>
              </button>
              {technologyIds.length > 0 && (
                <div className="p-chip-tray">
                  {technologyIds.map((id) => {
                    const technology = options.technologies.find((item) => item.value === id);
                    if (!technology) return null;
                    const iconName = getTechIconName(technology.label);
                    return (
                      <span className="p-chip p-chip--tech" key={id}>
                        {iconName && import.meta.env.MODE !== 'test' && <Icon icon={iconName} width={14} height={14} aria-hidden="true" />}
                        {technology.label}
                        <button
                          type="button"
                          aria-label={`Remove ${technology.label}`}
                          onClick={() => {
                            setActiveSection('stack');
                            setTechnologyIds((current) => current.filter((currentId) => currentId !== id));
                          }}
                        >
                          <X size={13} aria-hidden="true" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
              {fieldErrors.technologyIds && <p className="p-field__error" role="alert">{fieldErrors.technologyIds}</p>}
            </div>

            <div className="p-field p-field--wide">
              <label htmlFor="profile-bio">About you <span className="p-optional">(optional)</span></label>
              <textarea
                id="profile-bio"
                name="bio"
                value={form.bio}
                maxLength={500}
                rows={3}
                placeholder="Write a short introduction about what you build, learn, and enjoy…"
                onChange={(event) => changeField('bio', event.target.value)}
                onFocus={() => setActiveSection('bio')}
                aria-invalid={Boolean(fieldErrors.bio)}
              />
              <div className="p-field__meta">
                {fieldErrors.bio
                  ? <span className="p-field__error">{fieldErrors.bio}</span>
                  : <span>Keep it human—2 or 3 crisp lines look great on your passport.</span>}
                <span className="p-mono">{form.bio.length} / 500</span>
              </div>
            </div>
          </div>
        </section>

        {/* Card 3: Social & Portfolio Links */}
        <section className="p-card p-form__card">
          <div className="p-form__section-head">
            <span className="p-card__icon"><LinkIcon size={18} aria-hidden="true" /></span>
            <div>
              <h2>Links <span className="p-optional">(optional)</span></h2>
              <p>Help others explore your repositories, experience, and live projects.</p>
            </div>
          </div>
          <div className="p-form__grid p-form__grid--links">
            <Field name="githubUrl" label={<><Github size={16} /> GitHub URL</>} placeholder="https://github.com/username" form={form} errors={fieldErrors} changeField={changeField} type="url" onFocus={() => setActiveSection('links')} />
            <Field name="linkedinUrl" label={<><Linkedin size={16} /> LinkedIn URL</>} placeholder="https://linkedin.com/in/username" form={form} errors={fieldErrors} changeField={changeField} type="url" onFocus={() => setActiveSection('links')} />
            <Field name="portfolioUrl" label={<><Globe size={16} /> Portfolio URL</>} placeholder="https://your-portfolio.com" form={form} errors={fieldErrors} changeField={changeField} type="url" onFocus={() => setActiveSection('links')} />
          </div>
        </section>

        {/* Bottom Save Bar */}
        <div className="p-form__bar">
          <div className="p-form__bar-status">
            {formApiError?.status === 429 || formApiError?.code === 'RATE_LIMIT_EXCEEDED' || formApiError?.code === 'RATE_LIMITED'
              ? <RequestErrorMessage error={formApiError} compact onRetry={() => formRef.current?.requestSubmit()} />
              : formError
                ? <p className="p-form__error" role="alert">{formError}</p>
                : (
                  <p className="p-form__bar-hint">
                    <span className={`p-form__status-dot${hasEdits ? ' is-dirty' : ''}`} aria-hidden="true" />
                    {profile
                      ? (hasEdits ? 'Unsaved edits ready—only changed fields will be sent.' : 'Everything is synced with your passport.')
                      : 'Full name is required to stamp your new DevAtlas passport.'}
                  </p>
                )}
          </div>
          <div className="p-form__bar-actions">
            {profile && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
            <Button type="submit" loading={saving || uploadingPhoto} disabled={saving || uploadingPhoto}>
              {profile ? 'Save changes' : 'Create profile'}
            </Button>
          </div>
        </div>
      </div>

      {/* Right Sticky Rail: Live DevAtlas Passport + Pico's Booth */}
      <aside className="p-form-studio__rail" aria-label="Live passport preview">
        <div className="p-mini-id">
          <div className="p-mini-id__top">
            <span className="p-mini-id__brand p-mono">DEVATLAS · ID</span>
            <span className="p-mini-id__live p-mono">
              <span className="p-mini-id__pulse" aria-hidden="true" />
              LIVE
            </span>
          </div>

          <div className="p-mini-id__identity">
            <div className="p-mini-id__avatar">
              {photoPreview && !removePhoto
                ? <img src={photoPreview} alt="" />
                : <UserRound size={24} aria-hidden="true" />}
            </div>
            <div className="p-mini-id__names">
              <strong className="p-mini-id__name">
                {form.fullName.trim() || 'Your Name'}
              </strong>
              <span className="p-mini-id__headline">
                {form.headline.trim() || 'Add a headline to complete your card'}
              </span>
            </div>
          </div>

          <div className="p-mini-id__meta">
            {selectedCountry && (
              <span>
                <CountryFlag code={selectedCountry.value} label={selectedCountry.label} />
                {selectedCountry.label}
              </span>
            )}
            {!selectedCountry && (
              <span className="is-muted">
                <MapPin size={12} aria-hidden="true" /> Location unset
              </span>
            )}
            {form.major.trim() && (
              <span>
                <GraduationCap size={12} aria-hidden="true" /> {form.major.trim()}
              </span>
            )}
          </div>

          <div className="p-mini-id__stats">
            <div>
              <small>Level</small>
              <strong>{tier.label}</strong>
            </div>
            <div>
              <small>Exp</small>
              <strong className="p-mono">{yearsDisplay}</strong>
            </div>
            <div>
              <small>Roles</small>
              <strong className="p-mono">{careerRoleIds.length}</strong>
            </div>
            <div>
              <small>Stack</small>
              <strong className="p-mono">{technologyIds.length}</strong>
            </div>
          </div>

          <div className="p-mini-id__strength">
            <div className="p-mini-id__strength-head">
              <span>Passport strength</span>
              <span className="p-mono">{strength.pct}% · {strength.done}/{strength.total}</span>
            </div>
            <div className="p-mini-id__track" aria-hidden="true">
              <div className="p-mini-id__fill" style={{ width: `${strength.pct}%` }} />
            </div>
          </div>

          <div className="p-mini-id__foot">
            <MiniBarcode />
            <span className="p-mini-id__links-pill p-mono">{linksCount}/3 links</span>
          </div>
        </div>

        <div className={`p-pico-whisper${hasErrors ? ' is-alert' : ''}`} aria-live="polite">
          <div className="p-pico-whisper__figure">
            <img
              src={pico.sprite}
              alt="Pico"
              className="p-pico-whisper__sprite"
              width={86}
              height={86}
            />
            <span className="p-pico-whisper__shadow" aria-hidden="true" />
          </div>
          <div className="p-pico-whisper__bubble">
            <span className="p-pico-whisper__mood p-mono">{pico.mood}</span>
            <p>{pico.line}</p>
          </div>
        </div>
      </aside>

      {rolePickerOpen && (
        <MultiOptionPicker
          titleId="career-role-dialog-title"
          eyebrow="Professional profile"
          title="Choose career interests"
          description="Select the roles you’re interested in. You can choose up to 10."
          searchPlaceholder="Search job titles"
          groupLabel="Career roles"
          emptyText="No career roles match that search."
          footerText="Choose roles that best describe what you want to do."
          selectedHeading="Selected"
          emptySelectionText="Your selected roles will appear here."
          options={options.careerRoles}
          selectedIds={careerRoleIds}
          maxSelected={10}
          kind="role"
          onClose={() => setRolePickerOpen(false)}
          onSave={(ids) => {
            setCareerRoleIds(ids);
            setFieldErrors((current) => ({ ...current, careerRoleIds: undefined }));
            setRolePickerOpen(false);
          }}
        />
      )}

      {technologyPickerOpen && (
        <MultiOptionPicker
          titleId="technology-dialog-title"
          eyebrow="Professional profile"
          title="Choose skills & technologies"
          description="Select every technology you work with. There is no selection limit."
          searchPlaceholder="Search technologies"
          groupLabel="Skills and technologies"
          emptyText="No technologies match that search."
          footerText="Pick every technology you have experience with."
          selectedHeading="Selected"
          emptySelectionText="Your selected technologies will appear here."
          options={options.technologies}
          selectedIds={technologyIds}
          kind="tech"
          onClose={() => setTechnologyPickerOpen(false)}
          onSave={(ids) => {
            setTechnologyIds(ids);
            setFieldErrors((current) => ({ ...current, technologyIds: undefined }));
            setTechnologyPickerOpen(false);
          }}
        />
      )}
    </form>
  );
}
