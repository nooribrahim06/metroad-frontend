import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, Check, CircleAlert, Eye, EyeOff, Github, LockKeyhole, Mail, Map, RefreshCw, UserRound, X } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { createMockVerificationToken, getMockVerificationEmail, isAuthMockEnabled, login, register, resendVerification, startOAuth, verifyEmail } from './authService';
import { useAuth } from './AuthProvider';
import { AuthIllustration } from './AuthIllustration';
import { PicoSprite } from '../pico';
import './auth.css';
import { safeReturnTo, onboardingPath } from '../../shared/auth/returnTo';

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (value) => value.length >= 8 },
  { label: 'At least one lowercase letter', test: (value) => /[a-z]/.test(value) },
  { label: 'At least one uppercase letter', test: (value) => /[A-Z]/.test(value) },
  { label: 'At least one number', test: (value) => /\d/.test(value) },
];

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

function PasswordField({ id, label = 'Password', value, onChange, onFocus, onBlur, error, autoComplete, showRequirements = false }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={`auth-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="auth-input-wrap"><LockKeyhole size={17} aria-hidden="true" /><input id={id} type={visible ? 'text' : 'password'} value={value} onChange={onChange} onFocus={onFocus} onBlur={onBlur} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : showRequirements ? `${id}-requirements` : undefined} placeholder="Enter your password" /><button className="auth-reveal" type="button" onClick={() => setVisible((current) => !current)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
      {showRequirements && <ul className="auth-password-rules" id={`${id}-requirements`}>{PASSWORD_RULES.map((rule) => <li key={rule.label} className={rule.test(value) ? 'is-met' : ''}>{rule.test(value) ? <Check size={13} /> : <span />} {rule.label}</li>)}</ul>}
      {error && <p className="auth-field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

function EmailField({ value, onChange, onFocus, onBlur, error, id = 'email', autoComplete = 'email' }) {
  return (
    <div className={`auth-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>Email address</label>
      <div className="auth-input-wrap"><Mail size={17} aria-hidden="true" /><input id={id} type="email" value={value} onChange={onChange} onFocus={onFocus} onBlur={onBlur} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} placeholder="you@example.com" /></div>
      {error && <p className="auth-field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

function validateEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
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
  if (error?.code === 'EMAIL_ALREADY_EXISTS') return ['An account already exists.', 'Sign in with this email, or continue with a provider linked to this account.'];
  if (error?.code === 'ACCOUNT_LOCKED') return ['Sign-in temporarily locked.', error.message];
  if (error?.code === 'RATE_LIMITED') return ['Too many attempts.', 'Please wait before trying again. Your account details have not changed.'];
  if (error?.code === 'NETWORK_ERROR') return ['Unable to connect.', 'Check your internet connection and try again. Your request could not be confirmed.'];
  if (error?.code === 'OAUTH_CANCELLED') return ['Sign-in cancelled.', 'You cancelled the Google or GitHub sign-in process. You can try again or use email and password.'];
  if (error?.code === 'SESSION_ERROR') return ['We couldn’t finish signing you in.', 'We couldn’t confirm your session after authentication. Try again to check your session, or return to sign in.'];
  if (error?.code === 'OAUTH_FAILED') return ['Unable to sign in with your provider.', error.message];
  if (error?.code === 'OAUTH_PROVIDER_NOT_CONFIGURED') return ['Provider sign-in is not configured.', 'The API needs its Google or GitHub OAuth credentials configured.'];
  if (error?.code === 'SERVER_ERROR') return ['Something went wrong.', 'DevAtlas couldn’t complete your request. Please try again in a moment.'];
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

function AuthPicoBanner({ state, title, message, onTap }) {
  return (
    <div className="pico-inline-banner">
      <PicoSprite state={state} size={58} interactive onClick={onTap} />
      <div className="pico-inline-banner__copy">
        <strong>{title}</strong>
        <p>{message}</p>
      </div>
    </div>
  );
}

function getAuthPicoCue({ loading, hasError, activeField, emailValid, strongPassword, signup, tapped }) {
  if (loading) {
    return { state: 'lets_go_running', title: 'Checking your ticket…', message: signup ? 'Setting up your DevAtlas pass.' : 'Confirming your account session.' };
  }
  if (hasError) {
    return { state: 'disappointed', title: 'Let’s double-check that', message: 'Fix the highlighted details and try again.' };
  }
  if (activeField === 'password') {
    if (signup && strongPassword) {
      return { state: 'celebrating', title: 'Strong password!', message: 'Every security check is met — looking solid.' };
    }
    return { state: 'thinking', title: 'Privacy mode on', message: 'Pico is looking away while you type your password.' };
  }
  if (activeField === 'email' && emailValid) {
    return { state: 'pointing', title: 'Email looks good!', message: 'Ready for the next step whenever you are.' };
  }
  if (tapped) {
    return { state: 'ai_coach', title: 'Pico’s tip', message: signup ? 'Your account unlocks progress tracking, station quizzes, and saved routes.' : 'Welcome back! Your progress and bookmarked stations are waiting.' };
  }
  return {
    state: 'idle_hello',
    title: signup ? 'Welcome aboard!' : 'Good to see you!',
    message: signup ? 'Create your pass to save learning progress across stations.' : 'Sign in to pick up right at your last metro stop.',
  };
}

export function SignUpPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState({ email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeField, setActiveField] = useState(null);
  const [tapped, setTapped] = useState(false);
  const [cooldown, setCooldown] = useAuthCooldown();
  const { setSession } = useAuth();
  const authCue = getAuthPicoCue({
    loading,
    hasError: Boolean(alert || Object.keys(errors).length),
    activeField,
    emailValid: validateEmail(values.email),
    strongPassword: PASSWORD_RULES.every((rule) => rule.test(values.password)),
    signup: true,
    tapped,
  });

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
    if (values.password.length > 128 || !PASSWORD_RULES.every((rule) => rule.test(values.password))) nextErrors.password = 'Use 8–128 characters, including an uppercase letter, a lowercase letter, and a number.';
    if (values.confirmPassword !== values.password) nextErrors.confirmPassword = 'Passwords do not match.';
    setErrors(nextErrors);
    setAlert(null);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      const session = await register({ email: values.email, password: values.password });
      setSession(session);
      navigate(session.requiresOnboarding ? onboardingPath(safeReturnTo(searchParams.get('returnTo')) || '/') : safeReturnTo(searchParams.get('returnTo')) || '/', { replace: true });
    } catch (error) {
      const [title, message] = getErrorMessage(error);
      if (error.fields && typeof error.fields === 'object') setErrors((current) => ({ ...current, ...error.fields }));
      setAlert([error.code === 'REGISTRATION_REJECTED' ? 'We couldn’t create your account.' : title, error.code === 'REGISTRATION_REJECTED' ? error.message : message]);
      if (hasRetryDelay(error)) setCooldown(error.retryAfterSeconds || 60);
    } finally { setLoading(false); }
  }

  return (
    <SplitAuthPage signup>
      <FormHeading signup />
      <AuthPicoBanner {...authCue} onTap={() => setTapped((prev) => !prev)} />
      {alert && <AuthAlert title={alert[0]} message={alert[1]} />}
      <SocialButtons onChoose={chooseProvider} disabled={loading} />
      <SocialDivider />
      <form className="auth-form" onSubmit={submit} noValidate>
        <EmailField value={values.email} onFocus={() => setActiveField('email')} onBlur={() => setActiveField(null)} onChange={(event) => setValues({ ...values, email: event.target.value })} error={errors.email} />
        <PasswordField id="signup-password" value={values.password} onFocus={() => setActiveField('password')} onBlur={() => setActiveField(null)} onChange={(event) => setValues({ ...values, password: event.target.value })} error={errors.password} autoComplete="new-password" showRequirements />
        <PasswordField id="confirm-password" label="Confirm password" value={values.confirmPassword} onFocus={() => setActiveField('password')} onBlur={() => setActiveField(null)} onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} error={errors.confirmPassword} autoComplete="new-password" />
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
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeField, setActiveField] = useState(null);
  const [tapped, setTapped] = useState(false);
  const [cooldown, setCooldown] = useAuthCooldown();
  const { setSession } = useAuth();
  const authCue = getAuthPicoCue({
    loading,
    hasError: Boolean(alert || Object.keys(errors).length),
    activeField,
    emailValid: validateEmail(values.email),
    strongPassword: false,
    signup: false,
    tapped,
  });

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
      setAlert(getErrorMessage(error));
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
      setAlert(getErrorMessage(error));
      if (hasRetryDelay(error)) setCooldown(error.retryAfterSeconds || 60);
    } finally { setLoading(false); }
  }

  return (
    <SplitAuthPage>
      <FormHeading />
      <AuthPicoBanner {...authCue} onTap={() => setTapped((prev) => !prev)} />
      {alert && <AuthAlert title={alert[0]} message={alert[1]}>
        {alert[0] === 'Verify your email first.' && <Link className="auth-alert-link" to="/check-email" state={{ email: values.email }}>Go to Check your email</Link>}
      </AuthAlert>}
      <SocialButtons onChoose={chooseProvider} disabled={loading} />
      <SocialDivider />
      <form className="auth-form" onSubmit={submit} noValidate>
        <EmailField value={values.email} onFocus={() => setActiveField('email')} onBlur={() => setActiveField(null)} onChange={(event) => setValues({ ...values, email: event.target.value })} error={errors.email} />
        <PasswordField id="signin-password" value={values.password} onFocus={() => setActiveField('password')} onBlur={() => setActiveField(null)} onChange={(event) => setValues({ ...values, password: event.target.value })} error={errors.password} autoComplete="current-password" />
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

export function CheckEmailPage() {
  const location = useLocation();
  const initialEmail = location.state?.email || '';
  const originalEmail = useRef(initialEmail);
  const [email, setEmail] = useState(initialEmail);
  const [recovery, setRecovery] = useState(!initialEmail);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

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
      const result = await resendVerification(email);
      setMessage('If verification is required for this email, a new link will be sent.');
      setCooldown(result.retryAfterSeconds || 60);
    } catch (requestError) {
      setError(requestError.code === 'RATE_LIMITED' ? `Please wait before requesting another email. Try again in ${requestError.retryAfterSeconds || 60} seconds.` : requestError.message);
      if (requestError.code === 'RATE_LIMITED') setCooldown(requestError.retryAfterSeconds || 60);
    } finally { setLoading(false); }
  }

  function openMockLink() {
    const token = createMockVerificationToken(email);
    if (token) navigate(`/verify-email?token=${encodeURIComponent(token)}`);
  }

  return (
    <StandaloneCard>
      <h1>Check your <em>email</em></h1>
      <p className="auth-mail-lead">{recovery ? 'Enter the email address you used to register to request a new verification link.' : 'We sent a verification link to the email address below.'}</p>
      {recovery ? <><form className="auth-recovery-form" onSubmit={resend}><EmailField id="recovery-email" value={email} onChange={(event) => setEmail(event.target.value)} error={error === 'Enter the email address you used to register.' ? error : ''} /><p className="auth-mail-instructions">Open the link in your inbox to verify your account. Check your spam folder if you can’t find it.</p>
        {message && <div className="auth-inline-note" role="status">{message}</div>}
        {error && error !== 'Enter the email address you used to register.' && <AuthAlert title="Couldn’t request a new link." message={error} />}
        <button className="auth-submit auth-submit--outline" type="submit" disabled={loading || cooldown > 0}>{loading ? 'Sending…' : cooldown > 0 ? `Resend available in ${formatCountdown(cooldown)}` : message ? 'Resend verification email' : 'Send verification email'} <RefreshCw size={16} aria-hidden="true" /></button></form>
        {originalEmail.current && <button className="auth-text-button" type="button" onClick={() => { setEmail(originalEmail.current); setRecovery(false); setError(''); setMessage(''); setCooldown(0); }}>Back to verification email</button>}
      </> : <>
        <div className="auth-email-chip"><Mail size={17} aria-hidden="true" />{email}</div>
        <p className="auth-mail-instructions">Open the link in your inbox to verify your account. Check your spam folder if you can’t find it.</p>
        {message && <div className="auth-inline-note" role="status">{message}</div>}
        {error && <AuthAlert title="Couldn’t request a new link." message={error} />}
        {cooldown > 0 ? <>{!message && !error && <AuthAlert title="Please wait before resending." message="You can request another verification email after the cooldown ends." tone="neutral" />}<button className="auth-submit" disabled>Resend available in {formatCountdown(cooldown)}</button></> : <button className="auth-submit auth-submit--outline" onClick={resend} disabled={loading}>{loading ? 'Sending…' : 'Resend verification email'} <RefreshCw size={16} aria-hidden="true" /></button>}
        <button className="auth-text-button" type="button" onClick={() => { setRecovery(true); setError(''); setMessage(''); setCooldown(0); }}>Use a different email</button>
      </>}
      {isAuthMockEnabled && email && <button className="auth-dev-link" type="button" onClick={openMockLink}>Open mock verification link</button>}
      <Link className="auth-back-link" to="/sign-in"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link>
    </StandaloneCard>
  );
}

const VERIFY_COPY = {
  expired: ['Verification link expired.', 'This verification link is no longer valid. Request a new link to finish setting up your DevAtlas account.'],
  invalid: ['Invalid verification link.', 'This link is missing or invalid. Check the original email or request a new verification link.'],
  used: ['This link has already been used.', 'A used link does not confirm your email status. Request a new link to continue safely.'],
  rateLimited: ['Too many attempts.', 'Please wait before trying to verify your email again.'],
  serverError: ['We couldn’t verify your email.', 'Something went wrong while verifying your email. Please try again in a moment.'],
  networkError: ['Connection interrupted.', 'We couldn’t connect to DevAtlas to verify your email. Check your internet connection and try again.'],
  unavailable: ['Email verification is coming later.', 'This step is not connected to the API yet.'],
};

function verifyStatus(code) {
  if (code === 'VERIFICATION_TOKEN_EXPIRED') return 'expired';
  if (code === 'VERIFICATION_TOKEN_USED') return 'used';
  if (code === 'RATE_LIMITED') return 'rateLimited';
  if (code === 'NETWORK_ERROR') return 'networkError';
  if (code === 'SERVER_ERROR') return 'serverError';
  if (code === 'VERIFICATION_UNAVAILABLE') return 'unavailable';
  return 'invalid';
}

function readVerificationSuccess() {
  try {
    const value = window.sessionStorage.getItem('devatlas.emailVerificationSuccess');
    return value ? JSON.parse(value) : null;
  } catch { return null; }
}

export function VerifyEmailPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const token = searchParams.get('token');
  const savedResult = searchParams.get('result') === 'success' ? readVerificationSuccess() : null;
  const savedEmail = savedResult?.email || '';
  const [status, setStatus] = useState(token ? 'verifying' : savedResult ? 'success' : 'invalid');
  const [email, setEmail] = useState(savedEmail);
  const [remaining, setRemaining] = useState(45);
  const [attempt, setAttempt] = useState(0);
  const inFlight = useRef(null);
  const tokenRef = useRef(token);
  const navigate = useNavigate();

  const runVerification = useCallback(async () => {
    const currentToken = tokenRef.current;
    if (!currentToken) { setStatus('invalid'); return; }
    if (inFlight.current) return inFlight.current;

    setStatus('verifying');
    let verified = false;
    const request = verifyEmail(currentToken)
      .then((result) => {
        verified = true;
        const verifiedEmail = result.email || '';
        window.sessionStorage.setItem('devatlas.emailVerificationSuccess', JSON.stringify({ email: verifiedEmail }));
        setEmail(verifiedEmail);
        setStatus('success');
        setSearchParams({ result: 'success' }, { replace: true });
      })
      .catch((error) => { setEmail(getMockVerificationEmail(currentToken)); setStatus(verifyStatus(error.code)); })
      .finally(() => {
        inFlight.current = null;
        if (!verified) setSearchParams({}, { replace: true });
      });
    inFlight.current = request;
    return request;
  }, [setSearchParams]);

  useEffect(() => { if (tokenRef.current) runVerification(); }, [runVerification]);
  useEffect(() => {
    if (status !== 'rateLimited' || remaining <= 0) return undefined;
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining, status]);

  const copy = VERIFY_COPY[status];
  if (status === 'verifying') return <StandaloneCard state="pending"><h1>Verifying your <em>email…</em></h1><p className="auth-mail-lead">We’re confirming your email address.</p><div className="auth-progress" role="status">Please keep this page open.</div></StandaloneCard>;
  if (status === 'success') return <StandaloneCard state="success"><h1>Email <em>verified.</em></h1><p className="auth-mail-lead">Your email has been verified{email ? ` for ${email}` : ''}. Sign in to continue.</p><Link className="auth-submit" to="/sign-in">Go to sign in <ArrowRight size={17} aria-hidden="true" /></Link></StandaloneCard>;
  return (
    <StandaloneCard state={status === 'invalid' ? 'invalid' : 'error'}>
      <h1>{copy[0]}</h1><p className="auth-mail-lead">{copy[1]}</p>
      {status === 'rateLimited' ? <button className="auth-submit" disabled={remaining > 0} onClick={() => { setRemaining(45); setStatus('verifying'); setAttempt((value) => value + 1); runVerification(); }}>{remaining > 0 ? `Try again in ${formatCountdown(remaining)}` : 'Try again'}</button> : (status === 'serverError' || status === 'networkError') ? <button className="auth-submit" onClick={() => { setAttempt((value) => value + 1); runVerification(); }}>Try again <RefreshCw size={16} aria-hidden="true" /></button> : status === 'unavailable' ? null : <button className="auth-submit" onClick={() => navigate('/check-email', { state: { email } })}>Request a new link</button>}
      <Link className="auth-back-link" to="/sign-in"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link>
      {attempt > 0 && <span className="sr-only" aria-live="polite">Verification attempt {attempt + 1}</span>}
    </StandaloneCard>
  );
}
