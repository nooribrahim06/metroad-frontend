import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BriefcaseBusiness, Clock, Github, Globe, Link as LinkIcon, Linkedin, UserRoundCog, X } from 'lucide-react';
import { Button } from '../../shared/components/Button';
import { RequestErrorMessage } from '../../shared/components/states';
import { applyCvExtraction, CV_CURRENT_QUERY_KEY } from './cvExtractionApi';
import { backendFieldErrors, buildApplyPayload, createReviewState, validateReviewForm } from './cvReview';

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

function TextField({
  name, label, value, onChange, error, placeholder, type = 'text', required = false,
  autoComplete, currentValue, currentText, onUseCurrent, maxLength,
}) {
  const id = `cv-review-${name}`;
  const showCurrent = currentValue !== undefined && different(currentValue, value);
  return (
    <div className="cv-field">
      <label htmlFor={id}>
        {label}{required ? <span className="cv-required" aria-hidden="true"> *</span> : <span className="cv-optional"> (optional)</span>}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(name, event.target.value)}
        min={type === 'number' ? 0 : undefined}
        max={type === 'number' ? 70 : undefined}
        step={type === 'number' ? 1 : undefined}
        maxLength={maxLength}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
      />
      {showCurrent && <CurrentValueHint currentText={currentText ?? (currentValue == null || currentValue === '' ? 'Not set' : String(currentValue))} onUseCurrent={() => onUseCurrent(name, currentValue)} />}
      {error && <p className="cv-field__error" role="alert">{error}</p>}
    </div>
  );
}

function OptionChecklist({
  id, title, description, options, selectedIds, onChange, maxSelected = Infinity,
  searchPlaceholder, itemNoun, error,
}) {
  const [search, setSearch] = useState('');
  const selectedSet = new Set(selectedIds);
  const normalizedSearch = search.trim().toLowerCase();
  const filtered = options.filter((option) => String(option.label).toLowerCase().includes(normalizedSearch));
  const limitReached = selectedIds.length >= maxSelected;

  function toggle(value) {
    if (selectedSet.has(value)) onChange(selectedIds.filter((current) => current !== value));
    else if (!limitReached) onChange([...selectedIds, value]);
  }

  return (
    <fieldset className="cv-options" aria-describedby={error ? `${id}-error` : undefined}>
      <legend>{title}{Number.isFinite(maxSelected) ? <span className="cv-options__limit"> (up to {maxSelected})</span> : null}</legend>
      <p className="cv-field__hint">{description}</p>
      {error && <p className="cv-field__error" id={`${id}-error`} role="alert">{error}</p>}
      <div className="cv-options__selected" aria-label={`Selected ${title.toLowerCase()}`}>
        {selectedIds.length ? selectedIds.map((value) => {
          const option = options.find((item) => item.value === value);
          if (!option) return null;
          return (
            <span className="cv-chip" key={value}>
              {option.label}
              <button type="button" aria-label={`Remove ${option.label}`} onClick={() => toggle(value)}>
                <X size={13} aria-hidden="true" />
              </button>
            </span>
          );
        }) : <span className="cv-options__empty">No {itemNoun} selected.</span>}
      </div>
      <label className="cv-options__search">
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
      <div className="cv-options__list">
        {filtered.map((option) => {
          const checked = selectedSet.has(option.value);
          return (
            <label className="cv-option" key={option.value}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && limitReached}
                onChange={() => toggle(option.value)}
              />
              <span>{option.label}</span>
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

  return (
    <form ref={formRef} className="cv-review" onSubmit={(event) => { event.preventDefault(); submitReview(); }} noValidate>
      <div className="cv-review__intro">
        <h3>Review your CV suggestions</h3>
        <p>
          {profile
            ? 'We started from your current profile and added your CV suggestions. Existing values stay as they are unless you change them.'
            : 'Check the details we found in your CV. You can edit any field or change the catalog selections before applying.'}
          {' '}Nothing is saved until you apply.
        </p>
        {extraction.expiresAt && (
          <p className="cv-review__deadline">
            <Clock size={15} aria-hidden="true" />
            Suggestions can be applied until {new Date(extraction.expiresAt).toLocaleString()}.
          </p>
        )}
      </div>

      {missingSuggestions.length > 0 && (
        <div className="cv-review__warning" role="status">
          <p>
            Some suggested catalog items are not in the current options and were left out: {missingSuggestions.join(', ')}.
            {optionsMustBeRefreshed ? ' Refresh options to check for newly added catalog items before applying.' : ''}
          </p>
          <Button variant="secondary" loading={refreshingOptions} onClick={refreshOptions}>Refresh options</Button>
        </div>
      )}

      {(initialState.unmatchedSkills.length > 0 || initialState.unmatchedRoleTerms.length > 0) && (
        <div className="cv-review__note">
          {initialState.unmatchedSkills.length > 0 && (
            <p><strong>Unmatched skills:</strong> {initialState.unmatchedSkills.join(', ')}. Shown for reference only; not added to your profile.</p>
          )}
          {initialState.unmatchedRoleTerms.length > 0 && (
            <p><strong>Unmatched role terms:</strong> {initialState.unmatchedRoleTerms.join(', ')}. Shown for reference only; not added to your profile.</p>
          )}
        </div>
      )}

      <section className="cv-review__section">
        <h4><UserRoundCog size={18} aria-hidden="true" /> Personal information</h4>
        <div className="cv-review__grid">
          <TextField
            name="fullName"
            label="Full name"
            required
            value={values.fullName}
            onChange={changeField}
            error={fieldErrors.fullName}
            placeholder="e.g. Ahmed Ali"
            autoComplete="name"
            maxLength={100}
            currentValue={profile ? currentName : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
          <TextField
            name="headline"
            label="Headline"
            value={values.headline}
            onChange={changeField}
            error={fieldErrors.headline}
            placeholder="e.g. Backend Developer"
            maxLength={160}
            currentValue={profile ? profile.headline : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
          <div className="cv-field">
            <label htmlFor="cv-review-countryCode">Country <span className="cv-optional">(optional)</span></label>
            <select
              id="cv-review-countryCode"
              name="countryCode"
              value={values.countryCode}
              onChange={(event) => changeField('countryCode', event.target.value)}
              aria-invalid={Boolean(fieldErrors.countryCode)}
            >
              <option value="">Prefer not to specify</option>
              {options.countries.map((country) => <option value={country.value} key={country.value}>{country.label}</option>)}
            </select>
            {showCountryCurrent && (
              <CurrentValueHint
                currentText={currentCountryLabel}
                onUseCurrent={() => changeField('countryCode', profile?.countryCode && countryValues.has(String(profile.countryCode).toUpperCase()) ? String(profile.countryCode).toUpperCase() : '')}
              />
            )}
            {fieldErrors.countryCode && <p className="cv-field__error" role="alert">{fieldErrors.countryCode}</p>}
          </div>
        </div>
      </section>

      <section className="cv-review__section">
        <h4><BriefcaseBusiness size={18} aria-hidden="true" /> Professional information</h4>
        <div className="cv-review__grid cv-review__grid--two">
          <TextField
            name="major"
            label="Major / field of study"
            value={values.major}
            onChange={changeField}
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
            error={fieldErrors.yearsOfExperience}
            placeholder="e.g. 2"
            currentValue={profile ? profile.yearsOfExperience : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
          <div className="cv-review__wide">
            <OptionChecklist
              id="cv-review-career-roles"
              title="Career interests"
              description="Choose up to 10 roles from the current catalog."
              options={options.careerRoles}
              selectedIds={values.careerRoleIds}
              onChange={(ids) => { changeField('careerRoleIds', ids); clearFieldError('careerRoleIds'); }}
              maxSelected={10}
              searchPlaceholder="Search job titles"
              itemNoun="career roles"
              error={fieldErrors.careerRoleIds}
            />
          </div>
          <div className="cv-review__wide">
            <OptionChecklist
              id="cv-review-technologies"
              title="Skills & technologies"
              description="Select every technology from the current catalog that you want on your profile."
              options={options.technologies}
              selectedIds={values.technologyIds}
              onChange={(ids) => { changeField('technologyIds', ids); clearFieldError('technologyIds'); }}
              searchPlaceholder="Search technologies"
              itemNoun="technologies"
              error={fieldErrors.technologyIds}
            />
          </div>
          <div className="cv-field cv-review__wide">
            <label htmlFor="cv-review-bio">About you <span className="cv-optional">(optional)</span></label>
            <textarea
              id="cv-review-bio"
              name="bio"
              rows={3}
              value={values.bio}
              maxLength={500}
              placeholder="Write a short introduction about your experience, skills and interests…"
              onChange={(event) => changeField('bio', event.target.value)}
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
        <h4><LinkIcon size={18} aria-hidden="true" /> Links <span className="cv-optional">(optional)</span></h4>
        <div className="cv-review__grid cv-review__grid--three">
          <TextField
            name="githubUrl"
            label={<><Github size={16} aria-hidden="true" /> GitHub URL</>}
            value={values.githubUrl}
            onChange={changeField}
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
            error={fieldErrors.portfolioUrl}
            placeholder="https://your-portfolio.com"
            type="url"
            maxLength={2048}
            currentValue={profile ? profile.portfolioUrl : undefined}
            onUseCurrent={setFieldToCurrentValue}
          />
        </div>
      </section>

      <div className="cv-review__footer">
        <div className="cv-review__footer-copy">
          {profile
            ? `Profile: ${profile.fullName}. Changes replace only the fields you approve.`
            : 'Your full name is required to create your profile.'}
        </div>
        {formApiError?.status === 429 || formApiError?.code === 'RATE_LIMIT_EXCEEDED'
          ? <RequestErrorMessage error={formApiError} compact onRetry={() => submitReview()} />
          : formError && <p className="cv-form__error" role="alert">{formError}</p>}
        <div className="cv-review__actions">
          <Button type="submit" loading={applying} disabled={applying || optionsMustBeRefreshed}>Apply to profile</Button>
        </div>
      </div>
    </form>
  );
}
