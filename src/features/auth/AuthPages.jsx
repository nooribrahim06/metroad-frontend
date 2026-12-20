import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, CircleAlert, Eye, EyeOff, Github, KeyRound, LockKeyhole, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { confirmPasswordReset, createMockPasswordResetToken, createMockVerificationToken, isAuthMockEnabled, login, register, requestPasswordReset, resendVerification, startOAuth, verifyEmail } from './authService';
import { fixtureMocksEnabled } from '../../mocks/config';
import { useAuth } from './AuthProvider';
import { PicoAuthRig } from './PicoAuthRig';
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

const GREETING_DURATION_MS = 2600;
const IDLE_TIMEOUT_MS = 9500;
const SUCCESS_CELEBRATION_MS = 900;
const MIRROR_SPRING = { type: 'spring', stiffness: 280, damping: 28, mass: 0.9 };


function hasRetryDelay(error) {
  return error?.code === 'RATE_LIMITED' || error?.code === 'ACCOUNT_LOCKED';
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
  if (error?.code === 'ACCOUNT_DISABLED') return ['This account is disabled.', 'Contact Metroad support if you believe this is a mistake.'];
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
  if (error?.code === 'SERVER_ERROR' || error?.code === 'INTERNAL_SERVER_ERROR') return ['Something went wrong.', 'Metroad couldn’t complete your request. Please try again in a moment.'];
  return ['We couldn’t complete your request.', error?.message || 'Please try again in a moment.'];
}

function GoogleMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.37-2.29V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4 3.1C6.22 6.86 8.87 4.75 12 4.75Z" />
    </svg>
  );
}

function SocialButtons({ onChoose, disabled }) {
  return (
    <div className="auth-socials">
      <button type="button" onClick={() => onChoose('google')} disabled={disabled} className="auth-social-button">
        <GoogleMark />
        <span>Google</span>
      </button>
      <button type="button" onClick={() => onChoose('github')} disabled={disabled} className="auth-social-button">
        <Github size={17} aria-hidden="true" />
        <span>GitHub</span>
      </button>
    </div>
  );
}

function AuthAlert({ title, message, tone = 'error', children }) {
  return (
    <div className={`auth-alert auth-alert--${tone}`} role="alert">
      <CircleAlert size={18} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{message}</p>
        {children}
      </div>
    </div>
  );
}

function EmailField({ value, onChange, onFocus, onBlur, error, id = 'email', autoComplete = 'email' }) {
  return (
    <div className={`auth-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>Email address</label>
      <div className="auth-input-wrap">
        <Mail size={17} aria-hidden="true" />
        <input
          id={id}
          required
          type="email"
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder="you@example.com"
        />
      </div>
      {error && <p role="alert" className="auth-field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

function PasswordField({
  id,
  label = 'Password',
  value,
  visible: controlledVisible,
  onToggleVisible,
  onChange,
  onFocus,
  onBlur,
  error,
  autoComplete,
  showRequirements = false,
}) {
  const [localVisible, setLocalVisible] = useState(false);
  const visible = controlledVisible ?? localVisible;
  const metCount = PASSWORD_RULES.filter((rule) => rule.test(value)).length;
  return (
    <div className={`auth-field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="auth-input-wrap">
        <LockKeyhole size={17} aria-hidden="true" />
        <input
          id={id}
          required
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : showRequirements ? `${id}-requirements` : undefined}
          placeholder="Enter your password"
        />
        <button
          className="auth-reveal"
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onToggleVisible ?? (() => setLocalVisible((value) => !value))}
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {showRequirements && (
        <div className="auth-password-meter" id={`${id}-requirements`}>
          <div className="auth-password-bars" aria-hidden="true">
            {PASSWORD_RULES.map((rule, index) => (
              <span key={rule.label} className={index < metCount ? 'is-filled' : ''} />
            ))}
          </div>
          <ul className="auth-password-rules">
            {PASSWORD_RULES.map((rule) => (
              <li key={rule.label} className={rule.test(value) ? 'is-met' : ''}>
                {rule.test(value) ? <Check size={12} /> : <span />} {rule.label}
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p role="alert" className="auth-field-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

function getStageSpeech({ mood, isSignup, emailValid, strongPassword, booped }) {
  if (booped) {
    return {
      title: 'Chirp! Ready for takeoff',
      message: isSignup ? 'Every station on the map starts with one pass.' : 'Pico has your seat saved on the express line.',
    };
  }
  switch (mood) {
    case 'success':
      return {
        title: 'All aboard!',
        message: isSignup ? 'Your Metroad pass is minted. Taking you in…' : 'Welcome back! Rolling into your roadmap…',
      };
    case 'loading':
      return {
        title: 'Checking your ticket…',
        message: isSignup ? 'Setting up your Metroad pass.' : 'Confirming your account session.',
      };
    case 'error':
      return {
        title: 'Let’s double-check that',
        message: 'Something didn’t match — fix the highlighted fields and try again.',
      };
    case 'peeking':
      return {
        title: 'Just a quick peek!',
        message: 'One eye open — make sure nobody is looking over your shoulder.',
      };
    case 'eyes_closed':
      if (isSignup && strongPassword) {
        return {
          title: 'Strong password!',
          message: 'Privacy mode on — every security check is met.',
        };
      }
      return {
        title: 'Privacy mode on',
        message: 'Pico closed his eyes while you type your password.',
      };
    case 'typing_email':
      return {
        title: emailValid ? 'Email looks great!' : 'Reading along…',
        message: emailValid ? 'Ready for the next step whenever you are.' : 'Type the email you want on your Metroad pass.',
      };
    case 'idle':
      return {
        title: 'Still there? *yawn*',
        message: 'Take your time — Pico will wake up as soon as you move.',
      };
    case 'greeting':
    case 'cursor':
    default:
      return {
        title: isSignup ? 'Welcome aboard!' : 'Good to see you!',
        message: isSignup
          ? 'Create your pass to unlock roadmaps, quizzes, and salary insights.'
          : 'Sign in to pick up right at your last metro stop.',
      };
  }
}

function MetroTrackStrip() {
  return (
    <div className="auth-metro-strip" aria-hidden="true">
      <div className="auth-metro-rail">
        <span className="auth-metro-dot" style={{ '--dot-color': 'var(--career-backend)' }} title="Backend" />
        <span className="auth-metro-dot" style={{ '--dot-color': 'var(--career-frontend)' }} title="Frontend" />
        <span className="auth-metro-dot" style={{ '--dot-color': 'var(--career-devops)' }} title="DevOps" />
        <span className="auth-metro-dot" style={{ '--dot-color': 'var(--career-ai)' }} title="AI / ML" />
      </div>
      <span className="auth-metro-caption">4 career lines · live salary data · interactive roadmaps</span>
    </div>
  );
}

export function AuthPortal({ forcedMode = null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { setSession } = useAuth();

  const isSignup = forcedMode ? forcedMode === 'signup' : location.pathname === '/sign-up';
  const mode = isSignup ? 'signup' : 'signin';

  const [values, setValues] = useState({ email: location.state?.email || '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [succeeded, setSucceeded] = useState(false);

  const [activeField, setActiveField] = useState(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [showGreeting, setShowGreeting] = useState(true);
  const [isIdle, setIsIdle] = useState(false);
  const [boopTick, setBoopTick] = useState(0);
  const [swapTick, setSwapTick] = useState(0);
  const [booped, setBooped] = useState(false);
  const [cooldown, setCooldown] = useAuthCooldown();
  const [isDesktopSplit, setIsDesktopSplit] = useState(() => (
    typeof window === 'undefined' || typeof window.matchMedia !== 'function'
      ? true
      : window.matchMedia('(min-width: 861px)').matches
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(min-width: 861px)');
    const sync = () => setIsDesktopSplit(media.matches);
    sync();
    media.addEventListener?.('change', sync);
    return () => media.removeEventListener?.('change', sync);
  }, []);

  const celebrationTimerRef = useRef(null);
  const prevModeRef = useRef(mode);

  // Reset transient form feedback & trigger mirror hop when switching between Sign In & Sign Up
  useEffect(() => {
    setErrors({});
    setAlert(null);
    setPasswordVisible(false);
    setConfirmVisible(false);
    setActiveField(null);
    setBooped(false);

    if (prevModeRef.current !== mode) {
      prevModeRef.current = mode;
      setValues(({ email }) => ({ email, password: '', confirmPassword: '' }));
      setSwapTick((n) => n + 1);
    }
  }, [mode]);

  // Initial greeting wave on mount
  useEffect(() => {
    const timer = window.setTimeout(() => setShowGreeting(false), GREETING_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, []);

  // Cleanup any pending navigation timer on unmount
  useEffect(() => () => {
    if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
  }, []);

  // Idle inactivity detection -> Pico yawns after IDLE_TIMEOUT_MS
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let idleTimer = null;

    const wakeUp = () => {
      setIsIdle(false);
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => setIsIdle(true), IDLE_TIMEOUT_MS);
    };

    wakeUp();
    const events = ['pointermove', 'pointerdown', 'keydown', 'focusin'];
    events.forEach((evt) => window.addEventListener(evt, wakeUp, { passive: true }));
    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      events.forEach((evt) => window.removeEventListener(evt, wakeUp));
    };
  }, []);

  const emailValid = validateEmail(values.email);
  const strongPassword = PASSWORD_RULES.every((rule) => rule.test(values.password));
  const hasError = Boolean(alert || Object.keys(errors).length);

  const anyPasswordVisible = passwordVisible || confirmVisible;
  const activePasswordFocused = activeField === 'password' || activeField === 'confirmPassword';

  // Derive single authoritative Pico state
  let picoMood = 'cursor';
  if (succeeded) {
    picoMood = 'success';
  } else if (loading) {
    picoMood = 'loading';
  } else if (anyPasswordVisible) {
    picoMood = 'peeking';
  } else if (activePasswordFocused) {
    picoMood = 'eyes_closed';
  } else if (hasError) {
    picoMood = 'error';
  } else if (activeField === 'email') {
    picoMood = 'typing_email';
  } else if (isIdle) {
    picoMood = 'idle';
  } else if (showGreeting) {
    picoMood = 'greeting';
  }

  const speech = getStageSpeech({ mood: picoMood, isSignup, emailValid, strongPassword, booped });
  const emailProgress = Math.min(1, values.email.length / 28);

  const returnTarget = safeReturnTo(searchParams.get('returnTo'));
  const returnQuery = returnTarget ? `?${new URLSearchParams({ returnTo: returnTarget })}` : '';
  const signInHref = `/sign-in${returnQuery}`;
  const signUpHref = `/sign-up${returnQuery}`;
  const switchState = location.state?.from ? { from: location.state.from } : null;

  function handleFieldChange(field, nextValue) {
    setBooped(false);
    setAlert(null);
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  }

  function handleFieldFocus(field) {
    setShowGreeting(false);
    setBooped(false);
    setActiveField(field);
  }

  function handleBoop() {
    setShowGreeting(false);
    setIsIdle(false);
    setBoopTick((n) => n + 1);
    setBooped((prev) => !prev);
  }


  async function completeWithCelebration(session) {
    const from = location.state?.from;
    const resolvedReturn =
      returnTarget ||
      safeReturnTo(from ? from.pathname + (from.search || '') : null) ||
      '/';
    const hasExplicitReturn = Boolean(returnTarget || (from && safeReturnTo(from.pathname + (from.search || ''))));
    const postLoginReturn = !hasExplicitReturn && session.user?.role === 'advisor' ? '/advisor' : resolvedReturn;
    const destination = session.requiresOnboarding ? onboardingPath(postLoginReturn) : postLoginReturn;

    const isTestEnv = import.meta.env.MODE === 'test';
    const reduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (isTestEnv || reduced) {
      setSession(session);
      navigate(destination, { replace: true });
      return;
    }

    setSucceeded(true);
    await new Promise((resolve) => {
      celebrationTimerRef.current = window.setTimeout(resolve, SUCCESS_CELEBRATION_MS);
    });
    setSession(session);
    navigate(destination, { replace: true });
  }

  async function chooseProvider(provider) {
    setAlert(null);
    setErrors({});
    setBooped(false);
    setLoading(true);
    try {
      const outcome = searchParams.get('oauth') || 'success';
      const session = await startOAuth(provider, outcome);
      if (session?.redirecting) return;
      await completeWithCelebration(session);
    } catch (error) {
      setAlert([...getErrorMessage(error), error.code]);
      if (hasRetryDelay(error)) setCooldown(error.retryAfterSeconds || 60);
    } finally {
      setLoading(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (loading || succeeded || cooldown > 0) return;
    setBooped(false);
    const nextErrors = {};
    if (!validateEmail(values.email)) nextErrors.email = 'Enter a valid email address.';
    if (isSignup) {
      if (values.password.length > 128 || !strongPassword) {
        nextErrors.password = 'Use 8–128 characters, including uppercase, lowercase, and a number.';
      }
      if (values.confirmPassword !== values.password) {
        nextErrors.confirmPassword = 'Passwords do not match.';
      }
    } else if (!values.password) {
      nextErrors.password = 'Enter your password.';
    }

    setErrors(nextErrors);
    setAlert(null);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      const credentials = { email: values.email.trim(), password: values.password };
      if (isSignup) {
        const { email, emailQueued, expiresAt, resendAfterSeconds } = await register(credentials);
        navigate('/check-email', {
          replace: true,
          state: { email, emailQueued, expiresAt, resendAfterSeconds, returnTo: returnTarget },
        });
        return;
      }
      const session = await login(credentials);
      await completeWithCelebration(session);
    } catch (error) {
      if (error.fields && typeof error.fields === 'object') setErrors((current) => ({ ...current, ...error.fields }));
      setAlert([...getErrorMessage(error), error.code]);

      if (hasRetryDelay(error)) setCooldown(error.retryAfterSeconds || 60);
    } finally {
      setLoading(false);
    }
  }

  return (
    <LayoutGroup>
      <div className={`auth-split${isSignup ? ' is-mirrored' : ''}`}>
        {/* Interactive Stage (Left on Sign in, Mirrored Right on Create account) */}
        <motion.aside
          layout={isDesktopSplit ? 'position' : false}
          transition={{ layout: MIRROR_SPRING }}
          className="auth-stage"
          aria-label="Metroad welcome stage"
        >
          <div className="auth-stage__copy">
            <p className="auth-eyebrow">METROAD CAREER PASS</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`copy-${mode}`}
                initial={{ opacity: 0, x: isSignup ? 14 : -14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: isSignup ? -14 : 14 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <h1>
                  {isSignup ? (
                    <>Start your <em>next chapter.</em></>
                  ) : (
                    <>Welcome <em>back.</em></>
                  )}
                </h1>
                <p className="auth-stage__lead">
                  {isSignup
                    ? 'One pass for learning roadmaps, live salary benchmarks, and verified skills.'
                    : 'Your roadmap progress, saved stations, and career insights are ready.'}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="auth-stage__mascot">
            <PicoAuthRig
              mood={picoMood}
              emailProgress={emailProgress}
              boopTick={boopTick}
              swapTick={swapTick}
              mirrored={isSignup}
              onBoop={handleBoop}
            />
            <motion.div
              key={`${picoMood}-${speech.title}`}
              className={`auth-speech-bubble auth-speech-bubble--${picoMood}`}
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              aria-live="polite"
            >
              <strong>{speech.title}</strong>
              <p>{speech.message}</p>
            </motion.div>
          </div>

          <MetroTrackStrip />
        </motion.aside>

        {/* Form Panel (Right on Sign in, Mirrored Left on Create account) */}
        <motion.section
          layout={isDesktopSplit ? 'position' : false}
          transition={{ layout: MIRROR_SPRING }}
          className="auth-form-panel"
          aria-label={isSignup ? 'Create account' : 'Sign in'}
        >
          <div className="auth-form-inner">
            <nav className="auth-mode-tabs" aria-label="Authentication mode">
              <Link
                to={signInHref} state={switchState}
                className={`auth-mode-tab${!isSignup ? ' is-active' : ''}`}
                aria-current={!isSignup ? 'page' : undefined}
              >
                {!isSignup && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    className="auth-mode-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span>Sign in</span>
              </Link>
              <Link
                to={signUpHref} state={switchState}
                className={`auth-mode-tab${isSignup ? ' is-active' : ''}`}
                aria-current={isSignup ? 'page' : undefined}
              >
                {isSignup && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    className="auth-mode-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span>Create account</span>
              </Link>
            </nav>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                className="auth-form-stage"
                initial={isDesktopSplit ? { opacity: 0, x: isSignup ? -16 : 16 } : { opacity: 0, y: 6 }}
                animate={isDesktopSplit ? { opacity: 1, x: 0 } : { opacity: 1, y: 0 }}
                exit={isDesktopSplit ? { opacity: 0, x: isSignup ? 16 : -16 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <header className="auth-form-heading">
                  <h2>{isSignup ? <>Create your <em>account</em></> : <>Sign <em>in</em></>}</h2>
                  <p>
                    {isSignup
                      ? 'Join Metroad and start mapping your career move.'
                      : 'Enter your credentials to pick up where you left off.'}
                  </p>
                </header>

                {alert && <AuthAlert title={alert[0]} message={alert[1]}>
                  {alert[2] === 'EMAIL_NOT_VERIFIED' && <Link className="auth-alert-link" to="/check-email" state={{ email: values.email, returnTo: returnTarget }}>Go to Check your email</Link>}
                  {alert[2] === 'EMAIL_ALREADY_EXISTS' && <Link className="auth-alert-link" to={`/sign-in?${new URLSearchParams({ returnTo: returnTarget || '/' })}`} state={{ ...switchState, email: values.email }}>Sign in instead</Link>}
                </AuthAlert>}

                <SocialButtons onChoose={chooseProvider} disabled={loading || succeeded} />

                <div className="auth-divider"><span>or continue with email</span></div>

                <form className="auth-form" onSubmit={submit} noValidate>
                  <EmailField
                    id={`${mode}-email`}
                    value={values.email}
                    onFocus={() => handleFieldFocus('email')}
                    onBlur={() => setActiveField((prev) => (prev === 'email' ? null : prev))}
                    onChange={(event) => handleFieldChange('email', event.target.value)}
                    error={errors.email}
                  />

                  <PasswordField
                    id={isSignup ? 'signup-password' : 'signin-password'}
                    value={values.password}
                    visible={passwordVisible}
                    onToggleVisible={() => {
                      setShowGreeting(false);
                      setPasswordVisible((v) => !v);
                    }}
                    onFocus={() => handleFieldFocus('password')}
                    onBlur={() => setActiveField((prev) => (prev === 'password' ? null : prev))}
                    onChange={(event) => handleFieldChange('password', event.target.value)}
                    error={errors.password}
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    showRequirements={isSignup}
                  />

                  {!isSignup && <div className="auth-forgot-row"><Link to={`/forgot-password${returnQuery}`}>Forgot password?</Link></div>}
                  {isSignup && (
                    <PasswordField
                      id="confirm-password"
                      label="Confirm password"
                      value={values.confirmPassword}
                      visible={confirmVisible}
                      onToggleVisible={() => {
                        setShowGreeting(false);
                        setConfirmVisible((v) => !v);
                      }}
                      onFocus={() => handleFieldFocus('confirmPassword')}
                      onBlur={() => setActiveField((prev) => (prev === 'confirmPassword' ? null : prev))}
                      onChange={(event) => handleFieldChange('confirmPassword', event.target.value)}
                      error={errors.confirmPassword}
                      autoComplete="new-password"
                    />
                  )}

                  <button
                    className="auth-submit"
                    type="submit"
                    disabled={loading || succeeded || cooldown > 0}
                  >
                    {succeeded
                      ? 'Welcome aboard!'
                      : loading
                        ? (isSignup ? 'Creating account…' : 'Signing in…')
                        : cooldown > 0
                          ? `Try again in ${formatCountdown(cooldown)}`
                          : (isSignup ? 'Create account' : 'Sign in')}
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                </form>

                <p className="auth-switch">
                  {isSignup ? 'Already have an account?' : 'New to Metroad?'}{' '}
                  <Link to={isSignup ? signInHref : signUpHref} state={switchState}>{isSignup ? 'Sign in' : 'Create an account'}</Link>
                </p>
                <p className="auth-guest-link">
                  Or <Link to="/">continue as a guest</Link>
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.section>
      </div>
    </LayoutGroup>

  );
}

export function SignUpPage() {
  return <AuthPortal forcedMode="signup" />;
}

export function SignInPage() {
  return <AuthPortal forcedMode="signin" />;
}

function AuthSplitStage({
  eyebrow,
  heading,
  lead,
  mood,
  speech,
  boopSpeech,
  emailProgress = 0,
  panelKey,
  panelLabel,
  badge,
  children,
}) {
  const [boopTick, setBoopTick] = useState(0);
  const [booped, setBooped] = useState(false);
  const isTestEnv = import.meta.env.MODE === 'test';
  const activeSpeech = booped && boopSpeech ? boopSpeech : speech;

  useEffect(() => {
    setBooped(false);
  }, [mood, panelKey]);

  function handleBoop() {
    setBoopTick((n) => n + 1);
    setBooped((prev) => !prev);
  }

  return (
    <div className="auth-split auth-split--flow">
      <aside className="auth-stage" aria-label={eyebrow}>
        <div className="auth-stage__copy">
          <p className="auth-eyebrow">{eyebrow}</p>
          <h1>{heading}</h1>
          <p className="auth-stage__lead">{lead}</p>
        </div>

        <div className="auth-stage__mascot">
          <PicoAuthRig
            mood={mood}
            emailProgress={emailProgress}
            boopTick={boopTick}
            onBoop={handleBoop}
          />
          <motion.div
            key={`${mood}-${activeSpeech.title}`}
            className={`auth-speech-bubble auth-speech-bubble--${mood}`}
            initial={isTestEnv ? false : { opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: isTestEnv ? 0 : 0.22, ease: 'easeOut' }}
            aria-live="polite"
          >
            <strong>{activeSpeech.title}</strong>
            <p>{activeSpeech.message}</p>
          </motion.div>
        </div>

        <MetroTrackStrip />
      </aside>

      <section className="auth-form-panel auth-form-panel--flow" aria-label={panelLabel}>
        <div className="auth-form-inner auth-form-inner--flow">
          {badge && <div className={`auth-flow-badge auth-flow-badge--${badge.tone || 'neutral'}`}>{badge.icon}<span>{badge.label}</span></div>}
          {isTestEnv ? (
            <div className="auth-form-stage">{children}</div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={panelKey}
                className="auth-form-stage"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </section>
    </div>
  );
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
    const returnTarget = safeReturnTo(new URLSearchParams(location.search).get('returnTo'));
    const destination = returnTarget || (session.user?.role === 'advisor' ? '/advisor' : '/');
    navigate(session.requiresOnboarding ? onboardingPath(destination) : destination, { replace: true });
  }, [providerError, loading, session, navigate, location.search]);

  return (
    <AuthSplitStage
      eyebrow="METROAD EXPRESS CHECK-IN"
      heading={error ? <>Ticket <em>issue.</em></> : <>Boarding in <em>progress.</em></>}
      lead="Pico is validating your provider pass at the station gate."
      mood={error ? 'error' : 'loading'}
      panelKey={error ? 'oauth-error' : 'oauth-loading'}
      panelLabel="Provider sign-in status"
      speech={error
        ? { title: 'Gate wouldn’t open', message: 'No problem — head back and try signing in again.' }
        : { title: 'Checking your ticket…', message: 'Confirming your OAuth pass with the station master.' }}
      boopSpeech={{ title: 'Chirp! Almost there', message: 'Tap back to sign in anytime if you want to switch methods.' }}
      badge={error
        ? { icon: <CircleAlert size={14} aria-hidden="true" />, label: 'Provider sign-in failed', tone: 'error' }
        : { icon: <RefreshCw size={14} aria-hidden="true" />, label: 'Confirming session', tone: 'neutral' }}
    >
      {error ? (
        <>
          <header className="auth-form-heading">
            <h2>Sign-in <em>failed.</em></h2>
            <p>{error}</p>
          </header>
          <Link className="auth-submit" to="/sign-in">Back to sign in <ArrowRight size={17} aria-hidden="true" /></Link>
        </>
      ) : (
        <>
          <header className="auth-form-heading">
            <h2>Finishing your <em>sign in…</em></h2>
            <p>We’re confirming your account with Metroad.</p>
          </header>
          <div className="auth-progress" role="status">Please keep this page open.</div>
        </>
      )}
    </AuthSplitStage>
  );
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
        setError('Metroad couldn’t request a new link right now. Please try again in a moment.');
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

  const picoMood = loading ? 'loading' : error ? 'error' : message ? 'success' : 'verify_contract';
  const speech = loading
    ? { title: 'Dispatching scroll…', message: 'Pico is sealing a fresh verification link for your inbox.' }
    : error
      ? { title: 'Hold on, inspector!', message: 'Something tripped up the dispatch — check the note and try again.' }
      : message
        ? { title: 'Fresh scroll sent!', message: 'Check your inbox (and spam!) — Pico added an extra wax seal.' }
        : queueFailed
          ? { title: 'Carrier pigeon got lost!', message: 'Your pass was drafted, just hit resend so Pico sends a fresh copy.' }
          : { title: 'Contract ready for signature!', message: 'Pico double-checked the fine print — click the link in your email to seal the deal.' };

  return (
    <AuthSplitStage
      eyebrow="METROAD VERIFICATION DESK"
      heading={<>Sign your <em>pass.</em></>}
      lead="One quick email confirmation and Pico stamps your career contract official."
      mood={picoMood}
      speech={speech}
      boopSpeech={{ title: 'Chirp! Official business', message: 'Zero hidden clauses, 100% career XP. Just confirm your email to board!' }}
      emailProgress={recovery ? Math.min(1, email.length / 28) : 0}
      panelKey={recovery ? 'check-recovery' : 'check-chip'}
      panelLabel="Check your email"
      badge={{ icon: <Mail size={14} aria-hidden="true" />, label: 'Pending email verification', tone: message ? 'success' : 'neutral' }}
    >
      <header className="auth-form-heading">
        <h2>Check your <em>email</em></h2>
        <p>{lead}</p>
      </header>
      {queueFailed && <AuthAlert title="We couldn’t queue the original email." message="Your account was created, but we couldn’t queue the first verification message. Request a new link now." tone="neutral" />}
      {recovery ? (
        <>
          <form className="auth-recovery-form" onSubmit={resend}>
            <EmailField
              id="recovery-email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) setError('');
              }}
              error={error === 'Enter the email address you used to register.' ? error : ''}
            />
            <p className="auth-mail-instructions">Open the link in your inbox to verify your account. Check your spam folder if you can’t find it.</p>
            {message && <div className="auth-inline-note" role="status">{message}</div>}
            {error && error !== 'Enter the email address you used to register.' && <AuthAlert title="Couldn’t request a new link." message={error} />}
            <button className="auth-submit auth-submit--outline" type="submit" disabled={loading || cooldown > 0}>
              {loading ? 'Sending…' : cooldown > 0 ? `Resend available in ${formatCountdown(cooldown)}` : message ? 'Resend verification email' : 'Send verification email'}
              <RefreshCw size={16} aria-hidden="true" />
            </button>
          </form>
          {originalEmail.current && (
            <button className="auth-text-button" type="button" onClick={() => { setEmail(originalEmail.current); setRecovery(false); setError(''); setMessage(''); }}>
              Back to verification email
            </button>
          )}
        </>
      ) : (
        <>
          <div className="auth-email-chip"><Mail size={16} aria-hidden="true" />{email}</div>
          <p className="auth-mail-instructions">Open the link in your inbox to verify your account. Check your spam folder if you can’t find it.</p>
          {message && <div className="auth-inline-note" role="status">{message}</div>}
          {error && <AuthAlert title="Couldn’t request a new link." message={error} />}
          {cooldown > 0 ? (
            <>
              {!message && !error && (
                <AuthAlert
                  title="Please wait before resending."
                  message="You can request another verification email after the cooldown ends."
                  tone="neutral"
                />
              )}
              <button className="auth-submit" disabled>Resend available in {formatCountdown(cooldown)}</button>
            </>
          ) : (
            <button className="auth-submit auth-submit--outline" onClick={resend} disabled={loading}>
              {loading ? 'Sending…' : 'Resend verification email'} <RefreshCw size={16} aria-hidden="true" />
            </button>
          )}
          <div className="auth-flow-links">
            <button className="auth-text-button" type="button" onClick={() => { setRecovery(true); setError(''); setMessage(''); setCooldown(0); setQueueFailed(false); }}>
              Use a different email
            </button>
            {(isAuthMockEnabled || fixtureMocksEnabled) && email && (
              <button className="auth-dev-link" type="button" onClick={openMockLink}>Open mock verification link</button>
            )}
          </div>
        </>
      )}
      {recovery && (isAuthMockEnabled || fixtureMocksEnabled) && email && (
        <button className="auth-dev-link" type="button" onClick={openMockLink}>Open mock verification link</button>
      )}
      <Link className="auth-back-link" to={signInPath}><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link>
    </AuthSplitStage>
  );
}

const VERIFY_COPY = {
  invalid: ['Verification link invalid or expired.', 'This verification link is invalid or has expired. Request a new verification email and use the newest link.'],
  disabled: ['This account is disabled.', 'This account has been disabled, so this verification link can’t be used. Contact Metroad support if you think this is a mistake.'],
  rateLimited: ['Too many attempts.', 'Please wait before trying to verify your email again.'],
  serverError: ['We couldn’t verify your email.', 'Something went wrong while verifying your email. Please try again in a moment.'],
  networkError: ['Connection interrupted.', 'We couldn’t connect to Metroad to verify your email. Check your internet connection and try again.'],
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
  const tokenParam = searchParams.get('token');
  const tokenRef = useRef(tokenParam);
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
      })
      .catch((error) => {
        const nextStatus = verifyStatus(error.code);
        if (!['rateLimited', 'serverError', 'networkError'].includes(nextStatus)) tokenRef.current = null;
        if (nextStatus === 'rateLimited') setRemaining(Math.max(1, Number(error.retryAfterSeconds) || 45));
        setStatus(nextStatus);
      })
      .finally(() => { inFlight.current = null; });
    inFlight.current = request;
    return request;
  }, []);

  useEffect(() => {
    if (tokenParam && !startedRef.current) {
      startedRef.current = true;
      tokenRef.current = tokenParam;
      setSearchParams({}, { replace: true });
      runVerification();
    } else if (tokenParam && startedRef.current && !inFlight.current && tokenParam !== tokenRef.current) {
      tokenRef.current = tokenParam;
      setSearchParams({}, { replace: true });
      runVerification();
    }
  }, [tokenParam, runVerification, setSearchParams]);

  useEffect(() => {
    if (status !== 'rateLimited' || remaining <= 0) return undefined;
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining, status]);

  const copy = VERIFY_COPY[status];
  const mood = status === 'verifying' ? 'verify_contract' : status === 'success' ? 'success' : 'error';
  const speech = status === 'verifying'
    ? { title: 'Inspecting the wax seal…', message: 'Pico is reading every line of your verification contract with his trusty loupe.' }
    : status === 'success'
      ? { title: 'Stamped & sealed!', message: 'Your Metroad contract is officially approved — hop onto the express line!' }
      : status === 'rateLimited'
        ? { title: 'Whoa, slow down!', message: 'Even Pico’s stamp arm needs a quick breather before trying again.' }
        : status === 'disabled'
          ? DISABLED_ACCOUNT_SPEECH
          : status === 'networkError' || status === 'serverError'
            ? { title: 'Let’s try again', message: 'Keep this page open. You can retry with the same link.' }
            : { title: 'Hmm, smudge on the scroll!', message: 'This verification link looks expired or already stamped. Grab a fresh one!' };

  return (
    <AuthSplitStage
      eyebrow="METROAD PASS INSPECTION"
      heading={status === 'success' ? <>Contract <em>verified!</em></> : status === 'verifying' ? <>Checking the <em>fine print.</em></> : <>Link needs <em>attention.</em></>}
      lead={status === 'success'
        ? 'Your email is officially verified and ready for boarding.'
        : 'Pico inspects your verification scroll to keep your Metroad account safe.'}
      mood={mood}
      speech={speech}
      boopSpeech={{ title: 'Stamp of approval!', message: 'Every verified learner gets full access to quizzes, progress, and roadmaps.' }}
      panelKey={`verify-${status}`}
      panelLabel="Email verification"
      badge={status === 'success'
        ? { icon: <ShieldCheck size={14} aria-hidden="true" />, label: 'Verified account', tone: 'success' }
        : status === 'verifying'
          ? { icon: <RefreshCw size={14} aria-hidden="true" />, label: 'Verifying link', tone: 'neutral' }
          : { icon: <CircleAlert size={14} aria-hidden="true" />, label: 'Verification notice', tone: 'error' }}
    >
      {status === 'verifying' ? (
        <>
          <header className="auth-form-heading">
            <h2>Verifying your <em>email…</em></h2>
            <p>We’re confirming your email address.</p>
          </header>
          <div className="auth-progress" role="status">Please keep this page open.</div>
        </>
      ) : status === 'success' ? (
        <>
          <header className="auth-form-heading">
            <h2>Email <em>verified.</em></h2>
            <p>Your email has been verified. Sign in to continue.</p>
          </header>
          <Link className="auth-submit" to="/sign-in">Go to sign in <ArrowRight size={17} aria-hidden="true" /></Link>
        </>
      ) : (
        <>
          <header className="auth-form-heading">
            <h2>{copy[0]}</h2>
            <p>{copy[1]}</p>
          </header>
          {status === 'rateLimited' ? (
            <button className="auth-submit" disabled={remaining > 0} onClick={() => { setRemaining(45); setAttempt((value) => value + 1); runVerification(); }}>
              {remaining > 0 ? `Try again in ${formatCountdown(remaining)}` : 'Try again'}
            </button>
          ) : (status === 'serverError' || status === 'networkError') ? (
            <button className="auth-submit" onClick={() => { setAttempt((value) => value + 1); runVerification(); }}>
              Try again <RefreshCw size={16} aria-hidden="true" />
            </button>
          ) : status === 'disabled' ? null : (
            <button className="auth-submit" onClick={() => navigate('/check-email')}>Request a new link <ArrowRight size={16} aria-hidden="true" /></button>
          )}
          <Link className="auth-back-link" to="/sign-in"><ArrowLeft size={15} aria-hidden="true" /> Back to sign in</Link>
          {attempt > 0 && <span className="sr-only" aria-live="polite">Verification attempt {attempt + 1}</span>}
        </>
      )}
    </AuthSplitStage>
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
  const [activeField, setActiveField] = useState(null);
  const [cooldown, setCooldown] = useAuthCooldown();

  async function submit(event) {
    event.preventDefault();
    if (loading || cooldown > 0) return;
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

  const hasError = Boolean(alert || errors.email);
  const mood = loading
    ? 'loading'
    : submitted
      ? 'verify_contract'
      : hasError
        ? 'error'
        : activeField === 'email'
          ? 'typing_email'
          : 'reset_key';

  const speech = loading
    ? { title: 'Cutting a spare key…', message: 'Pico is checking with the station locksmith right now.' }
    : submitted
      ? { title: 'Key voucher dispatched!', message: 'Open the reset link from your inbox to forge a shiny new password.' }
      : hasError
        ? { title: 'Let’s double-check that', message: 'Fix the highlighted email address so Pico knows where to send the key.' }
        : activeField === 'email'
          ? { title: validateEmail(values.email) ? 'Email looks solid!' : 'Reading along…', message: 'Type the email linked to your Metroad pass.' }
          : { title: 'Need a spare key?', message: 'No stress — Pico keeps the golden station master key right here!' };

  return (
    <AuthSplitStage
      eyebrow="METROAD LOCKSMITH DESK"
      heading={submitted ? <>Spare key <em>on the way.</em></> : <>Lost your <em>station key?</em></>}
      lead="Enter your email and Pico will safely dispatch a single-use password reset link."
      mood={mood}
      speech={speech}
      boopSpeech={{ title: 'Clink-clink! Master key', message: 'Reset links expire automatically and never leak whether an email exists.' }}
      emailProgress={Math.min(1, values.email.length / 28)}
      panelKey={submitted ? 'forgot-sent' : 'forgot-form'}
      panelLabel="Forgot password"
      badge={{ icon: <KeyRound size={14} aria-hidden="true" />, label: submitted ? 'Reset link requested' : 'Password recovery', tone: submitted ? 'success' : 'neutral' }}
    >
      {submitted ? (
        <>
          <header className="auth-form-heading">
            <h2>Check your <em>inbox</em></h2>
            <p>{RESET_PASSWORD_CONFIRMATION}</p>
          </header>
          {(isAuthMockEnabled || fixtureMocksEnabled) && values.email && (
            <button className="auth-dev-link" type="button" onClick={openMockResetLink}>Open mock reset link</button>
          )}
          <Link className="auth-back-link" to={signInPath}><ArrowLeft size={15} aria-hidden="true" /> Back to Login</Link>
        </>
      ) : (
        <>
          <header className="auth-form-heading">
            <h2>Forgot your <em>password?</em></h2>
            <p>Enter your registered email address and we'll send you a password reset link if an account exists.</p>
          </header>
          {alert && <AuthAlert title={alert[0]} message={alert[1]} />}
          <form className="auth-form" onSubmit={submit} noValidate>
            <EmailField
              value={values.email}
              onFocus={() => setActiveField('email')}
              onBlur={() => setActiveField((prev) => (prev === 'email' ? null : prev))}
              onChange={(event) => {
                setAlert(null);
                setValues({ email: event.target.value });
                if (errors.email) setErrors({});
              }}
              error={errors.email}
            />
            <button className="auth-submit" type="submit" disabled={loading || cooldown > 0}>
              {loading ? 'Sending…' : cooldown > 0 ? `Try again in ${formatCountdown(cooldown)}` : 'Send reset link'}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
          <Link className="auth-back-link" to={signInPath}><ArrowLeft size={15} aria-hidden="true" /> Back to Login</Link>
        </>
      )}
    </AuthSplitStage>
  );
}

const RESET_STATUS_COPY = {
  missing: ['Invalid reset link.', 'This password reset link is missing its token. Request a new link to reset your password.'],
  invalid: ['Reset link invalid or expired.', 'This password reset link is invalid, has expired, or has already been used. Request a new link to reset your password.'],
  disabled: ['This account is disabled.', 'This account has been disabled, so this password reset link can’t be used. Contact Metroad support if you think this is a mistake.'],
};

const DISABLED_ACCOUNT_SPEECH = {
  title: 'Account disabled',
  message: 'Contact Metroad support if you think this is a mistake.',
};

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTokenParam = (searchParams.get('token') || '').trim() || null;
  const tokenRef = useRef(rawTokenParam);
  const [status, setStatus] = useState(tokenRef.current ? 'form' : 'missing');
  const [values, setValues] = useState({ newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useAuthCooldown();
  const [activeField, setActiveField] = useState(null);
  const [newPasswordVisible, setNewPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const hasTokenParam = searchParams.has('token');

  useEffect(() => {
    if (rawTokenParam && rawTokenParam !== tokenRef.current) {
      tokenRef.current = rawTokenParam;
      setStatus('form');
      setErrors({});
      setAlert(null);
    }
    if (hasTokenParam) setSearchParams({}, { replace: true });
  }, [hasTokenParam, rawTokenParam, setSearchParams]);

  function handleFieldChange(field, nextValue) {
    setAlert(null);
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (loading || cooldown > 0) return;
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

  const anyVisible = newPasswordVisible || confirmVisible;
  const anyFocused = activeField === 'newPassword' || activeField === 'confirmPassword';
  const hasFormError = Boolean(alert || Object.keys(errors).length);
  const strongPassword = PASSWORD_RULES.every((rule) => rule.test(values.newPassword));

  let mood = 'reset_key';
  if (status === 'success') mood = 'success';
  else if (status === 'missing' || status === 'invalid' || status === 'disabled') mood = 'error';
  else if (loading) mood = 'loading';
  else if (anyVisible) mood = 'peeking';
  else if (anyFocused) mood = 'eyes_closed';
  else if (hasFormError) mood = 'error';

  const speech = status === 'success'
    ? { title: 'New lock installed!', message: 'Your old key is retired — sign in with your fresh password!' }
    : status === 'disabled' ? DISABLED_ACCOUNT_SPEECH
    : (status === 'missing' || status === 'invalid')
      ? { title: 'That key won’t turn!', message: 'This reset link is invalid, expired, or already used. Grab a new one!' }
      : loading
        ? { title: 'Forging your new lock…', message: 'Securing your account with your new password.' }
        : anyVisible
          ? { title: 'Just a quick peek!', message: 'Make sure both passwords match — nobody else is looking!' }
          : anyFocused
            ? strongPassword
              ? { title: 'Rock-solid password!', message: 'Privacy mode on — every security rule is checked off!' }
              : { title: 'Privacy mode on', message: 'Pico closed his eyes while you set your new password.' }
            : hasFormError
              ? { title: 'Check the highlighted lines', message: 'Fix the password fields and Pico will lock it right in.' }
              : { title: 'Time for a fresh lock!', message: 'Pick a strong new password — Pico won’t peek while you type!' };

  return (
    <AuthSplitStage
      eyebrow="METROAD SECURITY VAULT"
      heading={status === 'success' ? <>All <em>unlocked!</em></> : status === 'form' ? <>Forge a <em>new key.</em></> : status === 'disabled' ? <>Account <em>disabled.</em></> : <>Reset link <em>unavailable.</em></>}
      lead={status === 'success'
        ? 'Your new password is active. Head back to sign in whenever you’re ready.'
        : status === 'disabled' ? 'Password resets are unavailable for disabled accounts.'
        : 'Single-use reset tokens keep your account protected from start to finish.'}
      mood={mood}
      speech={speech}
      boopSpeech={{ title: 'Chirp! Lock tight', message: 'Pico covers his eyes automatically whenever you focus a password field.' }}
      panelKey={`reset-${status}`}
      panelLabel="Reset password"
      badge={status === 'success'
        ? { icon: <ShieldCheck size={14} aria-hidden="true" />, label: 'Password updated', tone: 'success' }
        : status === 'form'
          ? { icon: <KeyRound size={14} aria-hidden="true" />, label: 'Set new password', tone: 'neutral' }
          : { icon: <CircleAlert size={14} aria-hidden="true" />, label: 'Reset link notice', tone: 'error' }}
    >
      {status === 'success' ? (
        <>
          <header className="auth-form-heading">
            <h2>Password <em>reset!</em></h2>
            <p>Your password has been successfully reset!</p>
          </header>
          <button className="auth-submit" type="button" onClick={() => navigate('/sign-in')}>
            Back to Login <ArrowRight size={17} aria-hidden="true" />
          </button>
        </>
      ) : (status === 'missing' || status === 'invalid' || status === 'disabled') ? (
        <>
          <header className="auth-form-heading">
            <h2>{RESET_STATUS_COPY[status][0]}</h2>
            <p>{RESET_STATUS_COPY[status][1]}</p>
          </header>
          {status !== 'disabled' && (
            <Link className="auth-submit" to="/forgot-password">
              Request a new reset link <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
          <Link className="auth-back-link" to="/sign-in"><ArrowLeft size={15} aria-hidden="true" /> Back to Login</Link>
        </>
      ) : (
        <>
          <header className="auth-form-heading">
            <h2>Choose a <em>new password.</em></h2>
            <p>Enter and confirm your new password to secure your Metroad account.</p>
          </header>
          {alert && <AuthAlert title={alert[0]} message={alert[1]} />}
          <form className="auth-form" onSubmit={submit} noValidate>
            <PasswordField
              id="reset-new-password"
              label="New password"
              value={values.newPassword}
              visible={newPasswordVisible}
              onToggleVisible={() => setNewPasswordVisible((v) => !v)}
              onFocus={() => setActiveField('newPassword')}
              onBlur={() => setActiveField((prev) => (prev === 'newPassword' ? null : prev))}
              onChange={(event) => handleFieldChange('newPassword', event.target.value)}
              error={errors.newPassword}
              autoComplete="new-password"
              showRequirements
            />
            <PasswordField
              id="reset-confirm-password"
              label="Confirm password"
              value={values.confirmPassword}
              visible={confirmVisible}
              onToggleVisible={() => setConfirmVisible((v) => !v)}
              onFocus={() => setActiveField('confirmPassword')}
              onBlur={() => setActiveField((prev) => (prev === 'confirmPassword' ? null : prev))}
              onChange={(event) => handleFieldChange('confirmPassword', event.target.value)}
              error={errors.confirmPassword}
              autoComplete="new-password"
            />
            <button className="auth-submit" type="submit" disabled={loading || cooldown > 0}>
              {loading ? 'Resetting password…' : cooldown > 0 ? `Try again in ${formatCountdown(cooldown)}` : 'Reset password'}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
          <Link className="auth-back-link" to="/sign-in"><ArrowLeft size={15} aria-hidden="true" /> Back to Login</Link>
        </>
      )}
    </AuthSplitStage>
  );
}
