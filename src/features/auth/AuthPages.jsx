import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, Check, CircleAlert, Eye, EyeOff, Github, LockKeyhole, Mail, Map, RefreshCw, UserRound, X } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { confirmPasswordReset, createMockPasswordResetToken, createMockVerificationToken, isAuthMockEnabled, login, register, requestPasswordReset, resendVerification, startOAuth, verifyEmail } from './authService';
import { fixtureMocksEnabled } from '../../mocks/config';
import { useAuth } from './AuthProvider';
import { AuthIllustration } from './AuthIllustration';
import './auth.css';
import { safeReturnTo, onboardingPath } from '../../shared/auth/returnTo';

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (value) => value.length >= 8 },
  { label: 'At least one lowercase letter', test: (value) => /[a-z]/.test(value) },
  { label: 'At least one uppercase letter', test: (value) => /[A-Z]/.test(value) },
  { label: 'At least one number', test: (value) => /\d/.test(value) },
  { label: 'At most 128 characters', test: (value) => value.length > 0 && value.length <= 128 },
];

function passwordError(value) {
  return value.length > 128 || !PASSWORD_RULES.every((rule) => rule.test(value))
    ? 'Use 8–128 characters, including an uppercase letter, a lowercase letter, and a number.'
    : '';
}

function hasRetryDelay(error) {
  return error?.code === 'RATE_LIMITED' || error?.code === 'ACCOUNT_LOCKED';
}

function BrandIllustration() {
  return (
    <div className="auth-art" aria-hidden="true">
      <AuthIllustration />
    </div>
  );
}

function AuthAside({ signup = false }) {
  return (
    <aside className="auth-aside">
      <div className="auth-aside__copy">
        <p className="auth-eyebrow">YOUR DEVATLAS JOURNEY</p>
        <h1>{signup ? <>Start your <em>next chapter.</em></> : <>Welcome <em>back.</em></>}</h1>
        <p className="auth-aside__lead">{signup ? 'Discover your path in tech, build the right skills and take the next step in your career.' : 'Your roadmap, career insights and learning progress are right where you left them.'}</p>
      </div>
      <BrandIllustration />
      <ul className="auth-benefits">
        <li><span><Map size={20} aria-hidden="true" /></span><p><strong>Explore your career path</strong><small>Navigate interactive learning roadmaps.</small></p></li>
        <li><span><BarChart3 size={20} aria-hidden="true" /></span><p><strong>Make informed decisions</strong><small>Discover real career and salary insights.</small></p></li>
        <li><span><UserRound size={20} aria-hidden="true" /></span><p><strong>Track your progress</strong><small>Keep your learning journey in one place.</small></p></li>
      </ul>
    </aside>
  );
}

function SocialButtons({ onChoose, disabled }) {
  return (
    <div className="auth-socials">
      <button type="button" onClick={() => onChoose('google')} disabled={disabled} className="auth-social-button"><span className="google-mark" aria-hidden="true">G</span>Continue with Google</button>
      <button type="button" onClick={() => onChoose('github')} disabled={disabled} className="auth-social-button"><Github size={18} aria-hidden="true" />Continue with GitHub</button>
    </div>
  );
}

function AuthAlert({ title, message, tone = 'error', children }) {
  return <div className={`auth-alert auth-alert--${tone}`} role="alert"><CircleAlert size={18} aria-hidden="true" /><div><strong>{title}</strong><p>{message}</p>{children}</div></div>;
}

function PasswordField({ id, label = 'Password', value, onChange, error, autoComplete, showRequirements = false }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={`auth-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="auth-input-wrap"><LockKeyhole size={17} aria-hidden="true" /><input id={id} type={visible ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : showRequirements ? `${id}-requirements` : undefined} placeholder="Enter your password" /><button className="auth-reveal" type="button" onClick={() => setVisible((current) => !current)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
      {showRequirements && <ul className="auth-password-rules" id={`${id}-requirements`}>{PASSWORD_RULES.map((rule) => <li key={rule.label} className={rule.test(value) ? 'is-met' : ''}>{rule.test(value) ? <Check size={13} /> : <span />} {rule.label}</li>)}</ul>}
      {error && <p className="auth-field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

function EmailField({ value, onChange, error, id = 'email', autoComplete = 'email' }) {
  return (
    <div className={`auth-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>Email address</label>
      <div className="auth-input-wrap"><Mail size={17} aria-hidden="true" /><input id={id} type="email" value={value} onChange={onChange} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} placeholder="you@example.com" /></div>
      {error && <p className="auth-field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

function validateEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function emailFieldError(value) {
  const trimmed = value.trim();
  if (!trimmed) return 'Enter your email address.';
  if (trimmed.length > 320) return 'Email cannot exceed 320 characters.';
  if (!validateEmail(trimmed)) return 'Enter a valid email address.';
  return '';
}

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function useAuthCooldown() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = window.setTimeout(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  return [seconds, setSeconds];
}

function getErrorMessage(error) {
  if (error?.code === 'INVALID_CREDENTIALS') return ['Incorrect email or password.', 'Check your credentials and try again.'];
  if (error?.code === 'EMAIL_NOT_VERIFIED') return ['Verify your email first.', 'Open the verification link in your inbox, then sign in again.'];
  if (error?.code === 'EMAIL_ALREADY_EXISTS') return ['An account already exists.', 'Sign in with this email, or continue with a provider linked to this account.'];
  if (error?.code === 'ACCOUNT_DISABLED') return ['This account is disabled.', 'Contact DevAtlas support if you believe this is a mistake.'];
  if (error?.code === 'ACCOUNT_LOCKED') return ['Sign-in temporarily locked.', error.message];
  if (error?.code === 'RATE_LIMITED') return ['Too many attempts.', 'Please wait before trying again. Your account details have not changed.'];
  if (error?.code === 'NETWORK_ERROR') return ['Unable to connect.', 'Check your internet connection and try again. Your request could not be confirmed.'];
  if (error?.code === 'INVALID_EMAIL_VERIFICATION_TOKEN') return ['Verification link invalid or expired.', 'Request a new verification email and use the newest link.'];
  if (error?.code === 'INVALID_PASSWORD_RESET_TOKEN') return ['Reset link invalid or expired.', 'This password reset link is invalid, has expired, or has already been used. Request a new link to reset your password.'];
  if (error?.code === 'VALIDATION_ERROR') return ['Check your details.', error.message || 'Some of the fields you entered need attention.'];
  if (error?.code === 'OAUTH_CANCELLED') return ['Sign-in cancelled.', 'You cancelled the Google or GitHub sign-in process. You can try again or use email and password.'];
  if (error?.code === 'SESSION_ERROR') return ['We couldn’t finish signing you in.', 'We couldn’t confirm your session after authentication. Try again to check your session, or return to sign in.'];
  if (error?.code === 'OAUTH_FAILED') return ['Unable to sign in with your provider.', error.message];
  if (error?.code === 'OAUTH_PROVIDER_NOT_CONFIGURED') return ['Provider sign-in is not configured.', 'The API needs its Google or GitHub OAuth credentials configured.'];
  if (error?.code === 'SERVER_ERROR' || error?.code === 'INTERNAL_SERVER_ERROR') return ['Something went wrong.', 'DevAtlas couldn’t complete your request. Please try again in a moment.'];
  return ['We couldn’t complete your request.', error?.message || 'Please try again in a moment.'];
}

function SplitAuthPage({ signup = false, children }) {
  return <div className="auth-split page-enter"><AuthAside signup={signup} /><section className="auth-form-panel">{children}</section></div>;
}

function FormHeading({ signup = false }) {
  return <header className="auth-form-heading"><h2>{signup ? <>Create your <em>account</em></> : <>Sign <em>in</em></>}</h2><p>{signup ? 'Join DevAtlas and start exploring your next career move.' : 'Welcome back! Sign in to continue your journey.'}</p></header>;
}

function SocialDivider() {
  return <div className="auth-divider"><span>or continue with email</span></div>;
}

export function SignUpPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState({ email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useAuthCooldown();
  const { setSession } = useAuth();

  async function chooseProvider(provider) {
    setAlert(null);
    setLoading(true);
    try {
      const outcome = searchParams.get('oauth') || 'success';
      const session = await startOAuth(provider, outcome);
      if (session?.redirecting) return;
      setSession(session);
      navigate(session.requiresOnboarding ? onboardingPath(safeReturnTo(searchParams.get('returnTo')) || '/') : safeReturnTo(searchParams.get('returnTo')) || '/', { replace: true });
    } catch (error) {
      setAlert(getErrorMessage(error));
    } finally { setLoading(false); }
  }

  async function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!validateEmail(values.email)) nextErrors.email = 'Enter a valid email address.';
    if (passwordError(values.password)) nextErrors.password = passwordError(values.password);
    if (values.confirmPassword !== values.password) nextErrors.confirmPassword = 'Passwords do not match.';
    setErrors(nextErrors);
    setAlert(null);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      const registration = await register({ email: values.email, password: values.password });
      navigate('/check-email', {
        replace: true,
        state: {
          email: registration.email,
          emailQueued: registration.emailQueued,
          expiresAt: registration.expiresAt,
          resendAfterSeconds: registration.resendAfterSeconds,
          returnTo: safeReturnTo(searchParams.get('returnTo')),
        },
      });
    } catch (error) {
      const [title, message] = getErrorMessage(error);
      if (error.fields && typeof error.fields === 'object') setErrors((current) => ({ ...current, ...error.fields }));
      setAlert([
        error.code === 'REGISTRATION_REJECTED' ? 'We couldn’t create your account.' : title,
        error.code === 'REGISTRATION_REJECTED' ? error.message : message,
        error.code,
      ]);
      if (hasRetryDelay(error)) setCooldown(error.retryAfterSeconds || 60);
    } finally { setLoading(false); }
  }

  return (
    <SplitAuthPage signup>
      <FormHeading signup />
      {alert && <AuthAlert title={alert[0]} message={alert[1]}>
        {alert[2] === 'EMAIL_ALREADY_EXISTS' && <Link className="auth-alert-link" to={`/sign-in?${new URLSearchParams({ returnTo: safeReturnTo(searchParams.get('returnTo')) || '/' })}`} state={{ email: values.email }}>Sign in instead</Link>}
      </AuthAlert>}
      <SocialButtons onChoose={chooseProvider} disabled={loading} />
      <SocialDivider />
      <form className="auth-form" onSubmit={submit} noValidate>
        <EmailField value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} error={errors.email} />
        <PasswordField id="signup-password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} error={errors.password} autoComplete="new-password" showRequirements />
        <PasswordField id="confirm-password" label="Confirm password" value={values.confirmPassword} onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} error={errors.confirmPassword} autoComplete="new-password" />
        <button className="auth-submit" type="submit" disabled={loading || cooldown > 0}>{loading ? 'Creating account…' : cooldown > 0 ? `Try again in ${formatCountdown(cooldown)}` : 'Create account'} <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <p className="auth-switch">Already have an account? <Link to={`/sign-in?${new URLSearchParams({ returnTo: safeReturnTo(searchParams.get('returnTo')) || '/' })}`}>Sign in</Link></p>
      <p className="auth-guest-link">Or <Link to="/">continue as a guest</Link></p>
    </SplitAuthPage>
  );
}

export function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState({ email: location.state?.email || '', password: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useAuthCooldown();
  const { setSession } = useAuth();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));
  const forgotPasswordPath = returnTo
    ? `/forgot-password?${new URLSearchParams({ returnTo })}`
    : '/forgot-password';

  async function finishLogin(session) {
    setSession(session);
    const from = location.state?.from;
    const returnTo = safeReturnTo(searchParams.get('returnTo')) || safeReturnTo(from ? from.pathname + (from.search || '') : null) || '/';
    const destination = session.requiresOnboarding ? onboardingPath(returnTo) : returnTo;
    navigate(destination, { replace: true });
  }

  async function chooseProvider(provider) {
    setAlert(null);
    setLoading(true);
    try {
      const session = await startOAuth(provider, searchParams.get('oauth') || 'success');
      if (session?.redirecting) return;
      await finishLogin(session);
    } catch (error) {
      setAlert([...getErrorMessage(error), error.code]);
      if (hasRetryDelay(error)) setCooldown(error.retryAfterSeconds || 60);
    }
    finally { setLoading(false); }
  }

  async function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!validateEmail(values.email)) nextErrors.email = 'Enter a valid email address.';
    if (!values.password) nextErrors.password = 'Enter your password.';
    setErrors(nextErrors);
    setAlert(null);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      await finishLogin(await login(values));
    } catch (error) {
      if (error.fields && typeof error.fields === 'object') setErrors((current) => ({ ...current, ...error.fields }));
      setAlert([...getErrorMessage(error), error.code]);
      if (hasRetryDelay(error)) setCooldown(error.retryAfterSeconds || 60);
    } finally { setLoading(false); }
  }

  return (
    <SplitAuthPage>
      <FormHeading />
      {alert && <AuthAlert title={alert[0]} message={alert[1]}>
        {alert[2] === 'EMAIL_NOT_VERIFIED' && <Link className="auth-alert-link" to="/check-email" state={{ email: values.email, returnTo: safeReturnTo(searchParams.get('returnTo')) }}>Go to Check your email</Link>}
      </AuthAlert>}
      <SocialButtons onChoose={chooseProvider} disabled={loading} />
      <SocialDivider />
      <form className="auth-form" onSubmit={submit} noValidate>
        <EmailField value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} error={errors.email} />
        <PasswordField id="signin-password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} error={errors.password} autoComplete="current-password" />
        <div className="auth-forgot-row"><Link to={forgotPasswordPath}>Forgot password?</Link></div>
        <button className="auth-submit" type="submit" disabled={loading || cooldown > 0}>{loading ? 'Signing in…' : cooldown > 0 ? `Try again in ${formatCountdown(cooldown)}` : 'Sign in'} <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <p className="auth-switch">New to DevAtlas? <Link to={`/sign-up?${new URLSearchParams({ returnTo: safeReturnTo(searchParams.get('returnTo')) || '/' })}`}>Create an account</Link></p>
      <p className="auth-guest-link">Or <Link to="/">continue as a guest</Link></p>
    </SplitAuthPage>
  );
}

function MailIllustration({ state }) {
  return <div className={`auth-mail-art auth-mail-art--${state}`} aria-hidden="true"><Mail size={58} strokeWidth={1.3} /><span>{state === 'success' ? <Check size={18} /> : state === 'invalid' ? <X size={18} /> : <RefreshCw size={17} />}</span></div>;
}

function StandaloneCard({ children, state = 'pending' }) {
  return <section className="auth-standalone page-enter"><div className="auth-mail-orbit auth-mail-orbit--one" /><div className="auth-mail-orbit auth-mail-orbit--two" /><article className="auth-mail-card"><MailIllustration state={state} />{children}</article><div className="auth-wave" aria-hidden="true"><i /><i /><i /></div></section>;
}

export function OAuthCallbackPage() {
  const { session, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const providerError = new URLSearchParams(location.search).get('error');
  const [error, setError] = useState('');

  useEffect(() => {
    if (providerError) {
      setError(providerError === 'access_denied' ? 'Google or GitHub sign-in was cancelled. You can try again.' : 'We couldn’t complete provider sign-in. Please try again.');
      return;
    }
    if (loading) return;
    if (!session) {
      setError('We couldn’t confirm your sign-in. Please try again.');
      return;
    }
    navigate(session.requiresOnboarding ? onboardingPath(safeReturnTo(new URLSearchParams(location.search).get('returnTo')) || '/') : safeReturnTo(new URLSearchParams(location.search).get('returnTo')) || '/', { replace: true });
  }, [providerError, loading, session, navigate, location.search]);

  if (error) return <StandaloneCard state="error"><h1>Sign-in <em>failed.</em></h1><p className="auth-mail-lead">{error}</p><Link className="auth-submit" to="/sign-in">Back to sign in <ArrowRight size={17} aria-hidden="true" /></Link></StandaloneCard>;
  return <StandaloneCard><h1>Finishing your <em>sign in…</em></h1><p className="auth-mail-lead">We’re confirming your account with DevAtlas.</p><div className="auth-progress" role="status">Please keep this page open.</div></StandaloneCard>;
}

const RESEND_COOLDOWN_SECONDS = 60;

export function CheckEmailPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const state = location.state || {};
  const initialEmail = state.email || searchParams.get('email') || '';
  const returnTo = safeReturnTo(state.returnTo) || safeReturnTo(searchParams.get('returnTo'));
  const originalEmail = useRef(initialEmail);
  const [email, setEmail] = useState(initialEmail);
  const [recovery, setRecovery] = useState(!initialEmail);
  const [queueFailed, setQueueFailed] = useState(state.emailQueued === false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(
    state.emailQueued === false ? 0 : Math.max(0, Number(state.resendAfterSeconds) || 0),
  );
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const signInPath = returnTo ? `/sign-in?${new URLSearchParams({ returnTo })}` : '/sign-in';

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (cooldown === 0) {
      setError((current) => current.startsWith('Please wait before requesting another email.') ? '' : current);
    }
  }, [cooldown]);

  async function resend(event) {
    event?.preventDefault();
    if (!validateEmail(email)) { setError('Enter the email address you used to register.'); return; }
    setError('');
    setMessage('');
    setLoading(true);
    try {
      await resendVerification(email);
      setMessage('If this account requires verification, a new link will be sent.');
      setQueueFailed(false);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (requestError) {
      if (requestError.code === 'RATE_LIMITED') {
        const retryAfter = Math.max(1, Number(requestError.retryAfterSeconds) || RESEND_COOLDOWN_SECONDS);
        setError(`Please wait before requesting another email. Try again in ${retryAfter} seconds.`);
        setCooldown(retryAfter);
      } else if (requestError.code === 'VALIDATION_ERROR') {
        setError(requestError.fields?.email || 'Enter a valid email address.');
      } else {
        setError('DevAtlas couldn’t request a new link right now. Please try again in a moment.');
      }
    } finally { setLoading(false); }
  }

  function openMockLink() {
    const token = createMockVerificationToken(email);
    if (token) navigate(`/verify-email?token=${encodeURIComponent(token)}`);
  }

  const lead = recovery
    ? 'Enter the email address you used to register to request a new verification link.'
    : 'If this account requires verification, a new link will be sent to the email address below.';

  return (
    <StandaloneCard>
      <h1>Check your <em>email</em></h1>
      <p className="auth-mail-lead">{lead}</p>
      {queueFailed && <AuthAlert title="We couldn’t queue the original email." message="Your account was created, but we couldn’t queue the first verification message. Request a new link now." tone="neutral" />}
      {recovery ? <><form className="auth-recovery-form" onSubmit={resend}><EmailField id="recovery-email" value={email} onChange={(event) => setEmail(event.target.value)} error={error === 'Enter the email address you used to register.' ? error : ''} /><p className="auth-mail-instructions">Open the link in your inbox to verify your account. Check your spam folder if you can’t find it.</p>
        {message && <div className="auth-inline-note" role="status">{message}</div>}
        {error && error !== 'Enter the email address you used to register.' && <AuthAlert title="Couldn’t request a new link." message={error} />}
        <button className="auth-submit auth-submit--outline" type="submit" disabled={loading || cooldown > 0}>{loading ? 'Sending…' : cooldown > 0 ? `Resend available in ${formatCountdown(cooldown)}` : message ? 'Resend verification email' : 'Send verification email'} <RefreshCw size={16} aria-hidden="true" /></button></form>
        {originalEmail.current && <button className="auth-text-button" type="button" onClick={() => { setEmail(originalEmail.current); setRecovery(false); setError(''); setMessage(''); }}>Back to verification email</button>}
      </> : <>
        <div className="auth-email-chip"><Mail size={17} aria-hidden="true" />{email}</div>
        <p className="auth-mail-instructions">Open the link in your inbox to verify your account. Check your spam folder if you can’t find it.</p>
        {message && <div className="auth-inline-note" role="status">{message}</div>}
        {error && <AuthAlert title="Couldn’t request a new link." message={error} />}
        {cooldown > 0 ? <>{!message && !error && <AuthAlert title="Please wait before resending." message="You can request another verification email after the cooldown ends." tone="neutral" />}<button className="auth-submit" disabled>Resend available in {formatCountdown(cooldown)}</button></> : <button className="auth-submit auth-submit--outline" onClick={resend} disabled={loading}>{loading ? 'Sending…' : 'Resend verification email'} <RefreshCw size={16} aria-hidden="true" /></button>}
        <button className="auth-text-button" type="button" onClick={() => { setRecovery(true); setError(''); setMessage(''); setCooldown(0); setQueueFailed(false); }}>Use a different email</button>
      </>}
      {(isAuthMockEnabled || fixtureMocksEnabled) && email && <button className="auth-dev-link" type="button" onClick={openMockLink}>Open mock verification link</button>}
      <Link className="auth-back-link" to={signInPath}><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link>
    </StandaloneCard>
  );
}

const VERIFY_COPY = {
  invalid: ['Verification link invalid or expired.', 'This verification link is invalid or has expired. Request a new verification email and use the newest link.'],
  disabled: ['This account is disabled.', 'This account has been disabled, so this verification link can’t be used. Contact DevAtlas support if you think this is a mistake.'],
  rateLimited: ['Too many attempts.', 'Please wait before trying to verify your email again.'],
  serverError: ['We couldn’t verify your email.', 'Something went wrong while verifying your email. Please try again in a moment.'],
  networkError: ['Connection interrupted.', 'We couldn’t connect to DevAtlas to verify your email. Check your internet connection and try again.'],
};

function verifyStatus(code) {
  if (code === 'RATE_LIMITED') return 'rateLimited';
  if (code === 'NETWORK_ERROR') return 'networkError';
  if (code === 'SERVER_ERROR' || code === 'INTERNAL_SERVER_ERROR') return 'serverError';
  if (code === 'ACCOUNT_DISABLED') return 'disabled';
  return 'invalid';
}

export function VerifyEmailPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tokenRef = useRef(searchParams.get('token'));
  const startedRef = useRef(false);
  const inFlight = useRef(null);
  const [status, setStatus] = useState(tokenRef.current ? 'verifying' : 'invalid');
  const [remaining, setRemaining] = useState(45);
  const [attempt, setAttempt] = useState(0);
  const navigate = useNavigate();

  const runVerification = useCallback(async () => {
    const currentToken = tokenRef.current;
    if (!currentToken) { setStatus('invalid'); return; }
    if (inFlight.current) return inFlight.current;

    setStatus('verifying');
    const request = verifyEmail(currentToken)
      .then(() => {
        tokenRef.current = null;
        setStatus('success');
        setSearchParams({}, { replace: true });
      })
      .catch((error) => {
        const nextStatus = verifyStatus(error.code);
        if (!['rateLimited', 'serverError', 'networkError'].includes(nextStatus)) tokenRef.current = null;
        if (nextStatus === 'rateLimited') setRemaining(Math.max(1, Number(error.retryAfterSeconds) || 45));
        setStatus(nextStatus);
        setSearchParams({}, { replace: true });
      })
      .finally(() => { inFlight.current = null; });
    inFlight.current = request;
    return request;
  }, [setSearchParams]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (tokenRef.current) runVerification();
  }, [runVerification]);
  useEffect(() => {
    if (status !== 'rateLimited' || remaining <= 0) return undefined;
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining, status]);

  const copy = VERIFY_COPY[status];
  if (status === 'verifying') return <StandaloneCard state="pending"><h1>Verifying your <em>email…</em></h1><p className="auth-mail-lead">We’re confirming your email address.</p><div className="auth-progress" role="status">Please keep this page open.</div></StandaloneCard>;
  if (status === 'success') return <StandaloneCard state="success"><h1>Email <em>verified.</em></h1><p className="auth-mail-lead">Your email has been verified. Sign in to continue.</p><Link className="auth-submit" to="/sign-in">Go to sign in <ArrowRight size={17} aria-hidden="true" /></Link></StandaloneCard>;
  return (
    <StandaloneCard state={status === 'invalid' ? 'invalid' : 'error'}>
      <h1>{copy[0]}</h1><p className="auth-mail-lead">{copy[1]}</p>
      {status === 'rateLimited' ? <button className="auth-submit" disabled={remaining > 0} onClick={() => { setRemaining(45); setAttempt((value) => value + 1); runVerification(); }}>{remaining > 0 ? `Try again in ${formatCountdown(remaining)}` : 'Try again'}</button> : (status === 'serverError' || status === 'networkError') ? <button className="auth-submit" onClick={() => { setAttempt((value) => value + 1); runVerification(); }}>Try again <RefreshCw size={16} aria-hidden="true" /></button> : status === 'disabled' ? null : <button className="auth-submit" onClick={() => navigate('/check-email')}>Request a new link</button>}
      <Link className="auth-back-link" to="/sign-in"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link>
      {attempt > 0 && <span className="sr-only" aria-live="polite">Verification attempt {attempt + 1}</span>}
    </StandaloneCard>
  );
}

const RESET_PASSWORD_CONFIRMATION = 'If an account exists with this email, a password reset link will be sent. Please check your inbox.';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));
  const signInPath = returnTo ? `/sign-in?${new URLSearchParams({ returnTo })}` : '/sign-in';
  const [values, setValues] = useState({ email: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [cooldown, setCooldown] = useAuthCooldown();

  async function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    const emailError = emailFieldError(values.email);
    if (emailError) nextErrors.email = emailError;
    setErrors(nextErrors);
    setAlert(null);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      await requestPasswordReset(values.email.trim());
      setSubmitted(true);
    } catch (requestError) {
      if (requestError.fields && typeof requestError.fields === 'object') {
        setErrors((current) => ({ ...current, ...requestError.fields }));
      }
      setAlert([...getErrorMessage(requestError), requestError.code]);
      if (hasRetryDelay(requestError)) setCooldown(requestError.retryAfterSeconds || 60);
    } finally { setLoading(false); }
  }

  function openMockResetLink() {
    const token = createMockPasswordResetToken(values.email);
    if (token) navigate(`/reset-password?token=${encodeURIComponent(token)}`);
  }

  if (submitted) {
    return (
      <StandaloneCard>
        <h1>Check your <em>inbox</em></h1>
        <p className="auth-mail-lead">{RESET_PASSWORD_CONFIRMATION}</p>
        {(isAuthMockEnabled || fixtureMocksEnabled) && values.email && (
          <button className="auth-dev-link" type="button" onClick={openMockResetLink}>Open mock reset link</button>
        )}
        <Link className="auth-back-link" to={signInPath}><ArrowLeft size={15} aria-hidden="true" /> Back to Login</Link>
      </StandaloneCard>
    );
  }

  return (
    <SplitAuthPage>
      <header className="auth-form-heading">
        <h2>Forgot your <em>password?</em></h2>
        <p>Enter your registered email address and we'll send you a password reset link if an account exists.</p>
      </header>
      {alert && <AuthAlert title={alert[0]} message={alert[1]} />}
      <form className="auth-form" onSubmit={submit} noValidate>
        <EmailField value={values.email} onChange={(event) => setValues({ email: event.target.value })} error={errors.email} />
        <button className="auth-submit" type="submit" disabled={loading || cooldown > 0}>{loading ? 'Sending…' : cooldown > 0 ? `Try again in ${formatCountdown(cooldown)}` : 'Send reset link'} <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <Link className="auth-back-link" to={signInPath}><ArrowLeft size={15} aria-hidden="true" /> Back to Login</Link>
    </SplitAuthPage>
  );
}

const RESET_STATUS_COPY = {
  missing: ['Invalid reset link.', 'This password reset link is missing its token. Request a new link to reset your password.'],
  invalid: ['Reset link invalid or expired.', 'This password reset link is invalid, has expired, or has already been used. Request a new link to reset your password.'],
  disabled: ['This account is disabled.', 'This account has been disabled, so this password reset link can’t be used. Contact DevAtlas support if you think this is a mistake.'],
};

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tokenRef = useRef((searchParams.get('token') || '').trim() || null);
  const [status, setStatus] = useState(tokenRef.current ? 'form' : 'missing');
  const [values, setValues] = useState({ newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useAuthCooldown();
  const hasTokenParam = searchParams.has('token');

  useEffect(() => {
    if (hasTokenParam) setSearchParams({}, { replace: true });
  }, [hasTokenParam, setSearchParams]);

  async function submit(event) {
    event.preventDefault();
    if (!tokenRef.current) { setStatus('missing'); return; }
    const nextErrors = {};
    if (passwordError(values.newPassword)) nextErrors.newPassword = passwordError(values.newPassword);
    if (values.confirmPassword !== values.newPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    setErrors(nextErrors);
    setAlert(null);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      await confirmPasswordReset({ token: tokenRef.current, newPassword: values.newPassword });
      tokenRef.current = null;
      setValues({ newPassword: '', confirmPassword: '' });
      setStatus('success');
    } catch (error) {
      const fields = error.fields && typeof error.fields === 'object' ? error.fields : {};
      if (error.code === 'INVALID_PASSWORD_RESET_TOKEN' || fields.token) {
        tokenRef.current = null;
        setStatus('invalid');
        return;
      }
      if (error.code === 'ACCOUNT_DISABLED') {
        tokenRef.current = null;
        setStatus('disabled');
        return;
      }
      const nextFieldErrors = {};
      if (typeof fields.newPassword === 'string') nextFieldErrors.newPassword = fields.newPassword;
      if (Object.keys(nextFieldErrors).length) setErrors((current) => ({ ...current, ...nextFieldErrors }));
      if (error.code !== 'VALIDATION_ERROR' || !Object.keys(nextFieldErrors).length) {
        setAlert([...getErrorMessage(error), error.code]);
      }
      if (hasRetryDelay(error)) setCooldown(error.retryAfterSeconds || 60);
    } finally { setLoading(false); }
  }

  if (status === 'success') {
    return (
      <StandaloneCard state="success">
        <h1>Password <em>reset!</em></h1>
        <p className="auth-mail-lead">Your password has been successfully reset!</p>
        <button className="auth-submit" type="button" onClick={() => navigate('/sign-in')}>Back to Login <ArrowRight size={17} aria-hidden="true" /></button>
      </StandaloneCard>
    );
  }

  if (status === 'missing' || status === 'invalid' || status === 'disabled') {
    const copy = RESET_STATUS_COPY[status];
    return (
      <StandaloneCard state={status === 'disabled' ? 'error' : 'invalid'}>
        <h1>{copy[0]}</h1>
        <p className="auth-mail-lead">{copy[1]}</p>
        {status !== 'disabled' && <Link className="auth-submit" to="/forgot-password">Request a new reset link <ArrowRight size={17} aria-hidden="true" /></Link>}
        <Link className="auth-back-link" to="/sign-in"><ArrowLeft size={15} aria-hidden="true" /> Back to Login</Link>
      </StandaloneCard>
    );
  }

  return (
    <SplitAuthPage>
      <header className="auth-form-heading">
        <h2>Choose a <em>new password.</em></h2>
        <p>Enter and confirm your new password to secure your DevAtlas account.</p>
      </header>
      {alert && <AuthAlert title={alert[0]} message={alert[1]} />}
      <form className="auth-form" onSubmit={submit} noValidate>
        <PasswordField id="reset-new-password" label="New password" value={values.newPassword} onChange={(event) => setValues({ ...values, newPassword: event.target.value })} error={errors.newPassword} autoComplete="new-password" showRequirements />
        <PasswordField id="reset-confirm-password" label="Confirm password" value={values.confirmPassword} onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} error={errors.confirmPassword} autoComplete="new-password" />
        <button className="auth-submit" type="submit" disabled={loading || cooldown > 0}>{loading ? 'Resetting password…' : cooldown > 0 ? `Try again in ${formatCountdown(cooldown)}` : 'Reset password'} <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <Link className="auth-back-link" to="/sign-in"><ArrowLeft size={15} aria-hidden="true" /> Back to Login</Link>
    </SplitAuthPage>
  );
}
