import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Icon } from '@iconify/react';
import {
  BriefcaseBusiness, Check, ChevronDown, Cpu, Github, Globe, GraduationCap, Link as LinkIcon,
  Linkedin, MapPin, Plus, RotateCcw, Search, UserRound, UserRoundCog, X,
} from 'lucide-react';
import { Button } from '../../shared/components/Button';
import { CountryFlag } from '../../shared/components/CountryFlag';
import { RequestErrorMessage } from '../../shared/components/states';
import { getTechIconName } from '../profile/components/techIcons';
import { applyCvExtraction, CV_CURRENT_QUERY_KEY } from './cvExtractionApi';
import { backendFieldErrors, buildApplyPayload, createReviewState, validateReviewForm } from './cvReview';

const ROLE_DOT_COLORS = ['#c4214d', '#248f5a', '#2b6cb0', '#b7791f', '#805ad5', '#c05621'];

const PICO_BASE = '/assets/pico_character_states';
const PICO_REVIEW_SPRITES = {
  pointing: `${PICO_BASE}/02_pointing/SQUARE_WEBP/02_pointing_square_256x256.webp`,
  thinking: `${PICO_BASE}/03_thinking/SQUARE_WEBP/03_thinking_square_256x256.webp`,
  coach: `${PICO_BASE}/05_ai_coach/SQUARE_WEBP/05_ai_coach_square_256x256.webp`,
  celebrating: `${PICO_BASE}/06_celebrating/SQUARE_WEBP/06_celebrating_square_256x256.webp`,
  victory: `${PICO_BASE}/07_victory/SQUARE_WEBP/07_victory_square_256x256.webp`,
  oops: `${PICO_BASE}/08_disappointed/SQUARE_WEBP/08_disappointed_square_256x256.webp`,
  running: `${PICO_BASE}/09_lets_go_running/SQUARE_WEBP/09_lets_go_running_square_256x256.webp`,
};

function getReviewPicoMood({ activeSection, hasErrors, changedCount, values }) {
  if (hasErrors) {
    return {
      sprite: PICO_REVIEW_SPRITES.oops,
      title: 'Hold the brakes!',
      text: 'Fix the red highlight and we’ll stamp your passport.',
    };
  }
  if (activeSection === 'identity') {
    return {
      sprite: PICO_REVIEW_SPRITES.pointing,
      title: 'Identity check',
      text: 'Double-check your name so recruiters don’t call you “Resume_Final_v3”.',
    };
  }
  if (activeSection === 'experience') {
    const years = Number(values.yearsOfExperience || 0);
    return {
      sprite: PICO_REVIEW_SPRITES.pointing,
      title: 'XP audit',
      text: years === 0
        ? '0 years on paper, 100 years of debugging CSS at 2 AM.'
        : years >= 5
          ? `${years} years in the trenches—you’ve definitely survived a Friday deploy.`
          : `${years} ${years === 1 ? 'year' : 'years'} logged—your career metro pass is warming up.`,
    };
  }
  if (activeSection === 'stack') {
    return {
      sprite: PICO_REVIEW_SPRITES.coach,
      title: 'Stack inspection',
      text: values.technologyIds.length >= 6
        ? 'Stacked loadout! Did you leave any frameworks for the rest of us?'
        : 'Keep the tools you actually enjoy—not the one you touched once in 2022.',
    };
  }
  if (activeSection === 'bio') {
    return {
      sprite: PICO_REVIEW_SPRITES.thinking,
      title: 'Elevator pitch',
      text: 'Keep it human—“turns iced coffee into clean APIs” always passes the vibe check.',
    };
  }
  if (activeSection === 'links') {
    return {
      sprite: PICO_REVIEW_SPRITES.running,
      title: 'Drop the receipts',
      text: 'Let those green GitHub squares and live projects do the talking.',
    };
  }
  if (changedCount > 0) {
    return {
      sprite: PICO_REVIEW_SPRITES.celebrating,
      title: 'Fresh CV delivery!',
      text: `Hot off the DevAtlas Express—${changedCount} ${changedCount === 1 ? 'upgrade' : 'upgrades'} ready to review or apply.`,
    };
  }
  return {
    sprite: PICO_REVIEW_SPRITES.victory,
    title: 'Spotless match!',
    text: 'Your CV and passport are practically twins—tweak anything or hit Apply.',
  };
}

function inferLevelLabel(yearsRaw) {
  const trimmed = String(yearsRaw ?? '').trim();
  const years = trimmed === '' ? 0 : Number(trimmed);
  if (Number.isNaN(years) || years <= 0) return 'Beginner';
  if (years <= 2) return 'Junior';
  if (years <= 5) return 'Mid-level';
  if (years <= 9) return 'Senior';
  return 'Experienced';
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

function different(currentValue, formValue) {
  return String(formValue ?? '').trim() !== String(currentValue ?? '').trim();
}

function CurrentValueHint({ currentText, onUseCurrent }) {
  return (
    <p className="cv-field__current">
      Current: <span>{currentText}</span>
      <button type="button" onClick={onUseCurrent}>Use current</button>
    </p>
  );
}

function ReviewCountryPicker({
  options, value, onChange, invalid = false,
}) {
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
      <select
        id="cv-review-countryCode"
        name="countryCode"
        className="cv-visually-hidden"
        tabIndex={-1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
      >
        <option value="">Prefer not to specify</option>
        {options.map((country) => <option value={country.value} key={country.value}>{country.label}</option>)}
      </select>
      <button
        type="button"
        className="p-country__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={selected ? `Choose country (${selected.label})` : 'Choose country'}
        onClick={() => { setSearch(''); setOpen((current) => !current); }}
      >
        <span className="p-country__selected">
          {selected ? <><CountryFlag code={selected.value} />{selected.label}</> : 'Prefer not to specify'}
        </span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      {open && (
        <div className="p-country__popover">
          <label className="p-country__search">
            <Search size={15} aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              aria-label="Search countries"
              placeholder="Search countries"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="p-country__options" role="listbox" aria-label="Countries">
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

function TextField({
  name, label, value, onChange, error, placeholder, type = 'text', required = false,
  autoComplete, currentValue, currentText, onUseCurrent, maxLength, wide = false, onFocus,
}) {
  const id = `cv-review-${name}`;
  const errorId = `${id}-error`;
  const showCurrent = currentValue !== undefined && different(currentValue, value);
  const isUrl = type === 'url';
  const validHttps = isUrl && /^https:\/\/.+\..+/i.test(String(value ?? '').trim()) && !error;
  return (
    <div className={`cv-field${showCurrent ? ' is-changed' : ''}${wide ? ' cv-review__wide' : ''}`}>
      <label htmlFor={id}>
        <span>
          {label}
          {required ? <span className="cv-required" aria-hidden="true"> *</span> : <span className="cv-optional"> (optional)</span>}
        </span>
        <span className="cv-field__tags">
          {validHttps && <span className="cv-field__valid" aria-hidden="true"><Check size={11} /> Ready</span>}
          {showCurrent && <span className="cv-field__changed-tag">Updated</span>}
        </span>
      </label>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(name, event.target.value)}
        onFocus={onFocus}
        min={type === 'number' ? 0 : undefined}
        max={type === 'number' ? 70 : undefined}
        step={type === 'number' ? 1 : undefined}
        maxLength={maxLength}
        inputMode={type === 'number' ? 'numeric' : isUrl ? 'url' : undefined}
        autoComplete={autoComplete}
        autoCorrect={isUrl ? 'off' : undefined}
        autoCapitalize={isUrl ? 'none' : undefined}
        spellCheck={isUrl ? false : undefined}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {showCurrent && <CurrentValueHint currentText={currentText ?? (currentValue == null || currentValue === '' ? 'Not set' : String(currentValue))} onUseCurrent={() => onUseCurrent(name, currentValue)} />}
      {error && <p id={errorId} className="cv-field__error" role="alert">{error}</p>}
    </div>
  );
}

function OptionChecklist({
  id, title, description, options, selectedIds, onChange, maxSelected = Infinity,
  searchPlaceholder, itemNoun, error, kind = 'role',
}) {
  const [search, setSearch] = useState('');
  const selectedSet = new Set(selectedIds);
  const normalizedSearch = search.trim().toLowerCase();
  const filtered = options.filter((option) => String(option.label).toLowerCase().includes(normalizedSearch));
  const limitReached = selectedIds.length >= maxSelected;
  const isTech = kind === 'tech';

  function toggle(value) {
    if (selectedSet.has(value)) onChange(selectedIds.filter((current) => current !== value));
    else if (!limitReached) onChange([...selectedIds, value]);
  }

  return (
    <fieldset className="cv-options" aria-describedby={error ? `${id}-error` : undefined}>
      <div className="cv-options__head">
        <div>
          <legend>{title}</legend>
          <p className="cv-field__hint">{description}</p>
        </div>
        <label className="cv-options__search">
          <Search size={14} aria-hidden="true" />
          <span className="cv-visually-hidden">Search {title.toLowerCase()}</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={searchPlaceholder}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </label>
      </div>
      {error && <p className="cv-field__error" id={`${id}-error`} role="alert">{error}</p>}
      <div className="cv-options__selected" aria-label={`Selected ${title.toLowerCase()}`}>
        {selectedIds.length ? selectedIds.map((value, idx) => {
          const option = options.find((item) => item.value === value);
          if (!option) return null;
          const techIcon = isTech ? getTechIconName(option.label) : null;
          return (
            <span className={`cv-chip${isTech ? ' cv-chip--tech' : ''}`} key={value}>
              {isTech ? (
                techIcon && import.meta.env.MODE !== 'test' && <Icon icon={techIcon} width={13} height={13} aria-hidden="true" />
              ) : (
                <span
                  className="cv-chip__dot"
                  style={{ backgroundColor: ROLE_DOT_COLORS[idx % ROLE_DOT_COLORS.length] }}
                  aria-hidden="true"
                />
              )}
              {option.label}
              <button type="button" aria-label={`Remove ${option.label}`} onClick={() => toggle(value)}>
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          );
        }) : <span className="cv-options__empty">No {itemNoun} selected.</span>}
      </div>
      <div className="cv-options__list">
        {filtered.map((option, idx) => {
          const checked = selectedSet.has(option.value);
          const disabled = !checked && limitReached;
          const techIcon = isTech ? getTechIconName(option.label) : null;
          return (
            <label
              className={`cv-option${checked ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
              key={option.value}
            >
              <input
                className="cv-visually-hidden"
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={() => toggle(option.value)}
              />
              <span className="cv-option__badge" aria-hidden="true">
                {isTech ? (
                  techIcon && import.meta.env.MODE !== 'test'
                    ? <Icon icon={techIcon} width={15} height={15} />
                    : <Cpu size={14} />
                ) : (
                  <span
                    className="cv-option__dot"
                    style={{ backgroundColor: ROLE_DOT_COLORS[idx % ROLE_DOT_COLORS.length] }}
                  />
                )}
              </span>
              <span className="cv-option__label">{option.label}</span>
              <span className="cv-option__toggle" aria-hidden="true">
                {checked ? <Check size={11} strokeWidth={2.75} /> : <Plus size={11} strokeWidth={2.4} />}
              </span>
            </label>
          );
        })}
        {filtered.length === 0 && <p className="cv-options__empty">No matches found.</p>}
      </div>
    </fieldset>
  );
}

export function CvReviewForm({
  extraction, suggestedProfile, profile, options, onApplied, onRefreshProfile,
  onRefreshOptions, onRefetchCurrent,
}) {
  const queryClient = useQueryClient();
  const formRef = useRef(null);
  // Review state is reset by remounting this component when extractionId changes.
  const [initialState] = useState(() => createReviewState(suggestedProfile, profile, options));
  const [values, setValues] = useState(initialState.values);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [formApiError, setFormApiError] = useState(null);
  const [applying, setApplying] = useState(false);
  const [refreshingOptions, setRefreshingOptions] = useState(false);
  const [optionsChecked, setOptionsChecked] = useState(false);
  const [activeSection, setActiveSection] = useState('idle');
  const pendingSuggestedRef = useRef({
    countryCodes: [...new Set(initialState.invalidSuggested.countryCodes)],
    careerRoleIds: [...new Set(initialState.invalidSuggested.careerRoleIds)],
    technologyIds: [...new Set(initialState.invalidSuggested.technologyIds)],
  });

  const roleValues = useMemo(() => new Set((options.careerRoles ?? []).map((option) => option.value)), [options.careerRoles]);
  const technologyValues = useMemo(() => new Set((options.technologies ?? []).map((option) => option.value)), [options.technologies]);
  const countryValues = useMemo(() => new Set((options.countries ?? []).map((option) => option.value)), [options.countries]);

  useEffect(() => {
    const pending = pendingSuggestedRef.current;
    const countryCandidate = pending.countryCodes.find((code) => countryValues.has(code));
    pending.countryCodes = pending.countryCodes.filter((code) => !countryValues.has(code));
    const newlyValidRoles = pending.careerRoleIds.filter((id) => roleValues.has(id));
    pending.careerRoleIds = pending.careerRoleIds.filter((id) => !roleValues.has(id));
    const newlyValidTechnologies = pending.technologyIds.filter((id) => technologyValues.has(id));
    pending.technologyIds = pending.technologyIds.filter((id) => !technologyValues.has(id));

    setValues((current) => {
      const careerRoleIds = current.careerRoleIds.filter((id) => roleValues.has(id));
      const technologyIds = current.technologyIds.filter((id) => technologyValues.has(id));
      let changed = careerRoleIds.length !== current.careerRoleIds.length
        || technologyIds.length !== current.technologyIds.length;
      let nextCountryCode = current.countryCode;
      if (countryCandidate && !String(nextCountryCode ?? '').trim()) {
        nextCountryCode = countryCandidate;
        changed = true;
      }
      const normalizedCountry = String(nextCountryCode ?? '').trim().toUpperCase();
      if (normalizedCountry && !countryValues.has(normalizedCountry)) {
        nextCountryCode = '';
        changed = true;
      }
      for (const id of newlyValidRoles) {
        if (!careerRoleIds.includes(id) && careerRoleIds.length < 10) {
          careerRoleIds.push(id);
          changed = true;
        }
      }
      for (const id of newlyValidTechnologies) {
        if (!technologyIds.includes(id)) {
          technologyIds.push(id);
          changed = true;
        }
      }
      if (!changed) return current;
      return { ...current, countryCode: nextCountryCode, careerRoleIds, technologyIds };
    });
  }, [roleValues, technologyValues, countryValues]);

  useEffect(() => {
    if (!Object.values(fieldErrors).some(Boolean)) return;
    const firstInvalid = formRef.current?.querySelector('[aria-invalid="true"]');
    firstInvalid?.focus({ preventScroll: true });
    firstInvalid?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }, [fieldErrors]);

  const missingSuggestions = useMemo(() => {
    const missing = new Set();
    if (suggestedProfile?.countryCode && !countryValues.has(String(suggestedProfile.countryCode).trim().toUpperCase())) {
      missing.add(`country ${String(suggestedProfile.countryCode).trim().toUpperCase()}`);
    }
    for (const id of Array.isArray(suggestedProfile?.careerRoleIds) ? suggestedProfile.careerRoleIds : []) {
      if (!roleValues.has(id)) missing.add(`career role #${id}`);
    }
    for (const id of Array.isArray(suggestedProfile?.technologyIds) ? suggestedProfile.technologyIds : []) {
      if (!technologyValues.has(id)) missing.add(`technology #${id}`);
    }
    return [...missing];
  }, [suggestedProfile, countryValues, roleValues, technologyValues]);
  const optionsMustBeRefreshed = missingSuggestions.length > 0 && !optionsChecked;

  function changeField(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    setFormError('');
    setFormApiError(null);
  }

  function setFieldToCurrentValue(name, currentValue) {
    const next = currentValue == null ? '' : String(currentValue);
    changeField(name, name === 'countryCode' ? next.toUpperCase() : next);
  }

  function clearFieldError(name) {
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function refreshOptions() {
    setRefreshingOptions(true);
    try {
      await onRefreshOptions?.();
      setOptionsChecked(true);
      setFormError('');
    } catch {
      setFormError('We could not refresh the profile options. Please try again.');
    } finally {
      setRefreshingOptions(false);
    }
  }

  async function handleApplyError(error) {
    const code = error?.code;
    if (code === 'CV_EXTRACTION_ALREADY_APPLIED') {
      setFormError('This CV has already been applied. We refreshed your profile and extraction status.');
      await Promise.allSettled([onRefetchCurrent?.(), onRefreshProfile?.()]);
      return;
    }
    if (code === 'CV_EXTRACTION_NOT_FOUND' || code === 'CV_EXTRACTION_NOT_READY'
      || code === 'CV_EXTRACTION_REJECTED' || code === 'CV_EXTRACTION_EXPIRED') {
      if (code === 'CV_EXTRACTION_EXPIRED') setFormError('These suggestions have expired. Upload your CV again to start a new extraction.');
      else if (code === 'CV_EXTRACTION_NOT_READY') setFormError('This CV extraction is not ready to apply.');
      else if (code === 'CV_EXTRACTION_REJECTED') setFormError('This CV extraction is no longer available for review.');
      else setFormError('This CV extraction is no longer available.');
      await Promise.allSettled([onRefetchCurrent?.()]);
      return;
    }
    if (code === 'PROFILE_NOT_FOUND' || code === 'PROFILE_ALREADY_EXISTS') {
      setFormError(code === 'PROFILE_NOT_FOUND'
        ? 'Your profile changed. We refreshed the profile and CV status—please review again.'
        : 'A profile already exists. We refreshed your profile and CV status.');
      await Promise.allSettled([onRefetchCurrent?.(), onRefreshProfile?.()]);
      return;
    }
    if (code === 'INVALID_PROFILE_SELECTION') {
      setFormError('Some selections are no longer available. We refreshed the options—please review and try again.');
      const [refreshed] = await Promise.allSettled([Promise.resolve(onRefreshOptions?.())]);
      if (refreshed?.status === 'fulfilled') setOptionsChecked(true);
      return;
    }
    if (code === 'VALIDATION_ERROR') {
      const { fieldErrors: serverErrors, generalMessage } = backendFieldErrors(error);
      setFieldErrors(serverErrors);
      setFormError(generalMessage || error.message || 'Please fix the highlighted fields.');
      return;
    }
    if (error?.status === 401) {
      setFormError('Please sign in again to apply your CV.');
      return;
    }
    if (error?.status === 429 || code === 'RATE_LIMIT_EXCEEDED') {
      setFormApiError(error);
      return;
    }
    if (code === 'NETWORK_ERROR' || error?.status >= 500) {
      setFormError('We could not confirm whether your changes were saved. Checking your profile and CV status…');
      const refreshed = await Promise.resolve(onRefetchCurrent?.()).catch(() => null);
      await Promise.allSettled([onRefreshProfile?.()]);
      if (!refreshed) {
        setFormError('We could not confirm whether your changes were saved. Check your connection and CV status before trying again.');
        return;
      }
      if (refreshed.extraction?.status === 'confirmed'
        || (refreshed.extraction && refreshed.extraction.extractionId !== extraction.extractionId)) {
        return;
      }
      if (!refreshed.extraction) return;
      setFormError('We could not confirm whether your changes were saved. Please check your connection and try again.');
      return;
    }
    setFormError(error?.message || 'Your CV suggestions could not be applied. Please try again.');
  }

  async function submitReview() {
    if (applying) return;
    if (optionsMustBeRefreshed) {
      setFormError('Refresh the profile options before applying so your selections are up to date.');
      return;
    }
    const validation = validateReviewForm(values, { options });
    setFieldErrors(validation);
    setFormError('');
    setFormApiError(null);
    if (Object.keys(validation).length) return;

    setApplying(true);
    try {
      // Recheck CV03 when the suggestion deadline is close before applying.
      if (extraction.expiresAt) {
        const remainingMs = Date.parse(extraction.expiresAt) - Date.now();
        if (Number.isFinite(remainingMs) && remainingMs <= 5 * 60 * 1000) {
          const refreshed = await Promise.resolve(onRefetchCurrent?.()).catch(() => null);
          if (!refreshed) {
            setFormError('We could not confirm your suggestions are still available. Please try again.');
            return;
          }
          const latest = refreshed.extraction;
          if (!latest || latest.extractionId !== extraction.extractionId || latest.status !== 'ready') return;
        }
      }

      const payload = buildApplyPayload(values, { profile, options });
      const result = await applyCvExtraction(extraction.extractionId, payload);
      queryClient.setQueryData(CV_CURRENT_QUERY_KEY, {
        extraction: {
          ...extraction,
          status: 'confirmed',
          processingStatus: 'completed',
          suggestionStatus: 'confirmed',
          suggestedProfile: null,
          error: null,
          appliedAt: result.appliedAt ?? new Date().toISOString(),
          updatedAt: result.appliedAt ?? extraction.updatedAt,
        },
      });
      await onApplied?.(result.profile, result);
    } catch (error) {
      await handleApplyError(error);
    } finally {
      setApplying(false);
    }
  }

  const currentName = profile?.fullName;
  const currentCountryLabel = profile?.countryCode
    ? options.countries.find((country) => country.value === profile.countryCode)?.label ?? profile.countryCode
    : 'Not set';
  const showCountryCurrent = Boolean(profile) && String(values.countryCode ?? '').trim().toUpperCase() !== String(profile?.countryCode ?? '').trim().toUpperCase();
  const showBioCurrent = Boolean(profile) && different(profile.bio, values.bio);

  const changedCount = useMemo(() => {
    if (!profile) {
      let filled = 0;
      for (const key of ['fullName', 'headline', 'countryCode', 'major', 'yearsOfExperience', 'bio', 'githubUrl', 'linkedinUrl', 'portfolioUrl']) {
        if (String(values[key] ?? '').trim()) filled += 1;
      }
      if (values.careerRoleIds.length > 0) filled += 1;
      if (values.technologyIds.length > 0) filled += 1;
      return filled;
    }
    let count = 0;
    for (const key of ['fullName', 'headline', 'major', 'yearsOfExperience', 'bio', 'githubUrl', 'linkedinUrl', 'portfolioUrl']) {
      if (different(profile[key], values[key])) count += 1;
    }
    if (showCountryCurrent) count += 1;
    const sameSet = (a, b) => {
      const left = Array.isArray(a) ? a : [];
      const right = Array.isArray(b) ? b : [];
      return left.length === right.length && right.every((id) => left.includes(id));
    };
    if (!sameSet(profile.careerRoleIds, values.careerRoleIds)) count += 1;
    if (!sameSet(profile.technologyIds, values.technologyIds)) count += 1;
    return count;
  }, [profile, values, showCountryCurrent]);

  function resetAllToCurrentProfile() {
    if (!profile) return;
    setValues({
      fullName: profile.fullName != null ? String(profile.fullName) : '',
      countryCode: profile.countryCode && countryValues.has(String(profile.countryCode).toUpperCase())
        ? String(profile.countryCode).toUpperCase() : '',
      major: profile.major != null ? String(profile.major) : '',
      headline: profile.headline != null ? String(profile.headline) : '',
      bio: profile.bio != null ? String(profile.bio) : '',
      yearsOfExperience: profile.yearsOfExperience != null ? String(profile.yearsOfExperience) : '',
      githubUrl: profile.githubUrl != null ? String(profile.githubUrl) : '',
      linkedinUrl: profile.linkedinUrl != null ? String(profile.linkedinUrl) : '',
      portfolioUrl: profile.portfolioUrl != null ? String(profile.portfolioUrl) : '',
      careerRoleIds: (profile.careerRoleIds ?? []).filter((id) => roleValues.has(id)),
      technologyIds: (profile.technologyIds ?? []).filter((id) => technologyValues.has(id)),
    });
    setFieldErrors({});
    setFormError('');
    setFormApiError(null);
  }

  const selectedCountry = options.countries.find((country) => country.value === values.countryCode);
  const linksCount = [values.githubUrl, values.linkedinUrl, values.portfolioUrl].filter((url) => String(url ?? '').trim()).length;
  const levelLabel = inferLevelLabel(values.yearsOfExperience);
  const yearsDisplay = String(values.yearsOfExperience ?? '').trim() === '' ? '0y' : `${values.yearsOfExperience}y`;
  const strengthChecks = [
    String(values.fullName ?? '').trim().length >= 2,
    Boolean(String(values.headline ?? '').trim()),
    Boolean(profile?.avatarUrl),
    Boolean(values.countryCode),
    Boolean(String(values.major ?? '').trim()),
    String(values.yearsOfExperience ?? '').trim() !== '' && Number(values.yearsOfExperience) >= 0,
    values.careerRoleIds.length > 0,
    values.technologyIds.length > 0,
    Boolean(String(values.bio ?? '').trim()),
    linksCount > 0,
  ];
  const strengthDone = strengthChecks.filter(Boolean).length;
  const strengthPct = Math.round((strengthDone / strengthChecks.length) * 100);
  const hasErrors = Object.values(fieldErrors).some(Boolean) || Boolean(formError);
  const picoMood = getReviewPicoMood({
    activeSection, hasErrors, changedCount, values,
  });

  return (
    <form ref={formRef} className="cv-review cv-review-studio" onSubmit={(event) => { event.preventDefault(); submitReview(); }} noValidate>
      <div className="cv-review-studio__main">
        <h3 className="cv-visually-hidden">Review your CV suggestions</h3>

        {missingSuggestions.length > 0 && (
        <div className="cv-review__warning" role="status">
          <p>
            Some suggested catalog items are not in the current options and were left out: {missingSuggestions.join(', ')}.
            {optionsMustBeRefreshed ? ' Refresh options to check for newly added catalog items before applying.' : ''}
          </p>
          <Button variant="secondary" loading={refreshingOptions} onClick={refreshOptions}>Refresh options</Button>
        </div>
      )}

      <section className="cv-review__section">
        <div className="cv-review__section-head">
          <span className="cv-review__section-icon" aria-hidden="true"><UserRoundCog size={17} /></span>
          <div>
            <h4>Personal information</h4>
            <p>Core identity details extracted from your CV.</p>
          </div>
        </div>
        <div className="cv-review__grid">
          <TextField
            name="fullName"
            label="Full name"
            required
            value={values.fullName}
            onChange={changeField}
            onFocus={() => setActiveSection('identity')}
            error={fieldErrors.fullName}
            placeholder="e.g. Ahmed Ali"
            autoComplete="name"
            maxLength={100}
            currentValue={profile ? currentName : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
          <div className={`cv-field${showCountryCurrent ? ' is-changed' : ''}`} onFocus={() => setActiveSection('identity')}>
            <label htmlFor="cv-review-countryCode">
              <span>Country <span className="cv-optional">(optional)</span></span>
              {showCountryCurrent && <span className="cv-field__changed-tag">Updated</span>}
            </label>
            <ReviewCountryPicker
              options={options.countries}
              value={values.countryCode}
              onChange={(nextValue) => { setActiveSection('identity'); changeField('countryCode', nextValue); }}
              invalid={Boolean(fieldErrors.countryCode)}
            />
            {showCountryCurrent && (
              <CurrentValueHint
                currentText={currentCountryLabel}
                onUseCurrent={() => changeField('countryCode', profile?.countryCode && countryValues.has(String(profile.countryCode).toUpperCase()) ? String(profile.countryCode).toUpperCase() : '')}
              />
            )}
            {fieldErrors.countryCode && <p className="cv-field__error" role="alert">{fieldErrors.countryCode}</p>}
          </div>
          <TextField
            name="headline"
            label="Headline"
            wide
            value={values.headline}
            onChange={changeField}
            onFocus={() => setActiveSection('identity')}
            error={fieldErrors.headline}
            placeholder="e.g. Backend Developer"
            maxLength={160}
            currentValue={profile ? profile.headline : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
        </div>
      </section>

      <section className="cv-review__section">
        <div className="cv-review__section-head">
          <span className="cv-review__section-icon" aria-hidden="true"><BriefcaseBusiness size={17} /></span>
          <div>
            <h4>Professional information</h4>
            <p>Experience, target roles, skills, and bio matched to the DevAtlas catalog.</p>
          </div>
        </div>
        <div className="cv-review__grid cv-review__grid--two">
          <TextField
            name="major"
            label="Major / field of study"
            value={values.major}
            onChange={changeField}
            onFocus={() => setActiveSection('experience')}
            error={fieldErrors.major}
            placeholder="e.g. Computer Science"
            maxLength={150}
            currentValue={profile ? profile.major : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
          <TextField
            name="yearsOfExperience"
            label="Years of experience"
            type="number"
            value={values.yearsOfExperience}
            onChange={changeField}
            onFocus={() => setActiveSection('experience')}
            error={fieldErrors.yearsOfExperience}
            placeholder="e.g. 2"
            currentValue={profile ? profile.yearsOfExperience : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
          <div className="cv-review__wide" onClick={() => setActiveSection('stack')}>
            <OptionChecklist
              id="cv-review-career-roles"
              title="Career interests"
              description="Choose up to 10 roles from the current catalog."
              options={options.careerRoles}
              selectedIds={values.careerRoleIds}
              onChange={(ids) => { setActiveSection('stack'); changeField('careerRoleIds', ids); clearFieldError('careerRoleIds'); }}
              maxSelected={10}
              searchPlaceholder="Search job titles"
              itemNoun="career roles"
              error={fieldErrors.careerRoleIds}
              kind="role"
            />
          </div>
          <div className="cv-review__wide" onClick={() => setActiveSection('stack')}>
            <OptionChecklist
              id="cv-review-technologies"
              title="Skills & technologies"
              description="Select every technology from the current catalog that you want on your profile."
              options={options.technologies}
              selectedIds={values.technologyIds}
              onChange={(ids) => { setActiveSection('stack'); changeField('technologyIds', ids); clearFieldError('technologyIds'); }}
              searchPlaceholder="Search technologies"
              itemNoun="technologies"
              error={fieldErrors.technologyIds}
              kind="tech"
            />
          </div>
          <div className={`cv-field cv-review__wide${showBioCurrent ? ' is-changed' : ''}`}>
            <label htmlFor="cv-review-bio">
              <span>About you <span className="cv-optional">(optional)</span></span>
              {showBioCurrent && <span className="cv-field__changed-tag">Updated</span>}
            </label>
            <textarea
              id="cv-review-bio"
              name="bio"
              rows={3}
              value={values.bio}
              maxLength={500}
              placeholder="Write a short introduction about your experience, skills and interests…"
              onChange={(event) => changeField('bio', event.target.value)}
              onFocus={() => setActiveSection('bio')}
              aria-invalid={Boolean(fieldErrors.bio)}
            />
            {profile && different(profile.bio, values.bio) && (
              <CurrentValueHint currentText={profile.bio || 'Not set'} onUseCurrent={() => setFieldToCurrentValue('bio', profile.bio)} />
            )}
            <div className="cv-field__meta">
              {fieldErrors.bio && <span className="cv-field__error" role="alert">{fieldErrors.bio}</span>}
              <span>{values.bio.length} / 500</span>
            </div>
          </div>
        </div>
      </section>

      <section className="cv-review__section">
        <div className="cv-review__section-head">
          <span className="cv-review__section-icon" aria-hidden="true"><LinkIcon size={17} /></span>
          <div>
            <h4>Links <span className="cv-optional">(optional)</span></h4>
            <p>Repositories, LinkedIn, and portfolio links detected in your CV.</p>
          </div>
        </div>
        <div className="cv-review__grid cv-review__grid--links">
          <TextField
            name="githubUrl"
            label={<><Github size={16} aria-hidden="true" /> GitHub URL</>}
            value={values.githubUrl}
            onChange={changeField}
            onFocus={() => setActiveSection('links')}
            error={fieldErrors.githubUrl}
            placeholder="https://github.com/username"
            type="url"
            maxLength={2048}
            currentValue={profile ? profile.githubUrl : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
          <TextField
            name="linkedinUrl"
            label={<><Linkedin size={16} aria-hidden="true" /> LinkedIn URL</>}
            value={values.linkedinUrl}
            onChange={changeField}
            onFocus={() => setActiveSection('links')}
            error={fieldErrors.linkedinUrl}
            placeholder="https://linkedin.com/in/username"
            type="url"
            maxLength={2048}
            currentValue={profile ? profile.linkedinUrl : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
          <TextField
            name="portfolioUrl"
            label={<><Globe size={16} aria-hidden="true" /> Portfolio URL</>}
            value={values.portfolioUrl}
            onChange={changeField}
            onFocus={() => setActiveSection('links')}
            error={fieldErrors.portfolioUrl}
            placeholder="https://your-portfolio.com"
            type="url"
            maxLength={2048}
            currentValue={profile ? profile.portfolioUrl : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
        </div>
      </section>
      </div>

      {/* Right Sticky Rail: Live CV Passport Preview + Free-Standing Pico + Apply Action */}
      <aside className="cv-review-studio__rail" aria-label="Live CV passport preview">
        <div className="p-mini-id">
          <div className="p-mini-id__top">
            <span className="p-mini-id__brand p-mono">DEVATLAS · CV PREVIEW</span>
            <span className="p-mini-id__live p-mono">
              <span className="p-mini-id__pulse" aria-hidden="true" />
              LIVE
            </span>
          </div>

          <div className="p-mini-id__identity">
            <div className="p-mini-id__avatar">
              {profile?.avatarUrl
                ? <img src={profile.avatarUrl} alt="" />
                : <UserRound size={24} aria-hidden="true" />}
            </div>
            <div className="p-mini-id__names">
              <strong className="p-mini-id__name">
                {String(values.fullName ?? '').trim() || 'Your Name'}
              </strong>
              <span className="p-mini-id__headline">
                {String(values.headline ?? '').trim() || 'Add a headline to complete your card'}
              </span>
            </div>
          </div>

          <div className="p-mini-id__meta">
            {selectedCountry ? (
              <span>
                <CountryFlag code={selectedCountry.value} label={selectedCountry.label} />
                {selectedCountry.label}
              </span>
            ) : (
              <span className="is-muted">
                <MapPin size={12} aria-hidden="true" /> Location unset
              </span>
            )}
            {String(values.major ?? '').trim() && (
              <span>
                <GraduationCap size={12} aria-hidden="true" /> {String(values.major).trim()}
              </span>
            )}
          </div>

          <div className="p-mini-id__stats">
            <div>
              <small>Level</small>
              <strong>{levelLabel}</strong>
            </div>
            <div>
              <small>Exp</small>
              <strong className="p-mono">{yearsDisplay}</strong>
            </div>
            <div>
              <small>Roles</small>
              <strong className="p-mono">{values.careerRoleIds.length}</strong>
            </div>
            <div>
              <small>Stack</small>
              <strong className="p-mono">{values.technologyIds.length}</strong>
            </div>
          </div>

          <div className="p-mini-id__strength">
            <div className="p-mini-id__strength-head">
              <span>Passport strength</span>
              <span className="p-mono">{strengthPct}% · {strengthDone}/{strengthChecks.length}</span>
            </div>
            <div className="p-mini-id__track" aria-hidden="true">
              <div className="p-mini-id__fill" style={{ width: `${strengthPct}%` }} />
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
              src={picoMood.sprite}
              alt="Pico"
              className="p-pico-whisper__sprite"
              width={86}
              height={86}
            />
            <span className="p-pico-whisper__shadow" aria-hidden="true" />
          </div>
          <div className="p-pico-whisper__bubble">
            <span className="p-pico-whisper__mood p-mono">{picoMood.title}</span>
            <p>{picoMood.text}</p>
          </div>
        </div>

        <div className="cv-review__rail-actions">
          {formApiError?.status === 429 || formApiError?.code === 'RATE_LIMIT_EXCEEDED'
            ? <RequestErrorMessage error={formApiError} compact onRetry={() => submitReview()} />
            : formError && <p className="cv-form__error" role="alert">{formError}</p>}
          {optionsMustBeRefreshed && (
            <span className="cv-review__action-hint">Refresh profile options to enable Apply.</span>
          )}
          <Button
            type="submit"
            className="cv-review__apply-btn"
            loading={applying}
            disabled={applying || optionsMustBeRefreshed}
          >
            Apply to profile
          </Button>
          {profile && changedCount > 0 && (
            <button
              type="button"
              className="cv-review__reset-btn cv-review__reset-btn--rail"
              onClick={resetAllToCurrentProfile}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Keep all current
            </button>
          )}
        </div>
      </aside>
    </form>
  );
}
