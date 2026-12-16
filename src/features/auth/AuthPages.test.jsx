import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { server } from '../../mocks/server';
import { apiUrl } from '../../shared/api/config';
import { setApiAccessToken } from '../../shared/api/client';
import { getAuthSession, setAuthSession } from '../../shared/auth/session';
import { AppRouter } from '../../app/router';
import { CheckEmailPage, ForgotPasswordPage, ResetPasswordPage, SignInPage, SignUpPage, VerifyEmailPage } from './AuthPages';

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

function renderRoutes(initialEntries, { strict = false } = {}) {
  const tree = (
    <MemoryRouter initialEntries={initialEntries}>
      <LocationProbe />
      <Routes>
        <Route path="/sign-up" element={<SignUpPage />} />
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/check-email" element={<CheckEmailPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/profile" element={<div>Onboarding destination</div>} />
        <Route path="/learning-map" element={<div>Learning map destination</div>} />
      </Routes>
    </MemoryRouter>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

function fillSignUp(email = 'new@example.com', password = 'StrongPass1') {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: /Create account/i }));
}

function fillSignIn(email = 'new@example.com', password = 'StrongPass1') {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));
}

describe('email registration lifecycle', () => {
  it('navigates to check-email without creating a session and starts the returned cooldown', async () => {
    const registration = {
      status: 'pending_email_verification',
      email: 'new@example.com',
      emailQueued: true,
      expiresAt: '2026-12-15T15:50:00.000Z',
      resendAfterSeconds: 60,
    };
    let received;
    server.use(http.post(apiUrl('/v1/auth/register'), async ({ request }) => {
      received = await request.json();
      return HttpResponse.json({ registration }, { status: 201 });
    }));

    setAuthSession(null);
    setApiAccessToken(null);
    renderRoutes([{ pathname: '/sign-up', search: '?returnTo=%2Flearning-map' }]);
    fillSignUp();

    expect(await screen.findByRole('heading', { name: /Check your email/i }, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/check-email');
    expect(screen.getByText('new@example.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend available in/i })).toBeDisabled();
    expect(screen.getByRole('link', { name: /Back to sign in/i }))
      .toHaveAttribute('href', '/sign-in?returnTo=%2Flearning-map');
    expect(received).toEqual({ email: 'new@example.com', password: 'StrongPass1' });
    expect(getAuthSession()).toBeNull();
  }, 15000);

  it('shows a queue failure notice and enables resend immediately when emailQueued is false', async () => {
    server.use(http.post(apiUrl('/v1/auth/register'), () => HttpResponse.json({
      registration: {
        status: 'pending_email_verification',
        email: 'new@example.com',
        emailQueued: false,
        expiresAt: null,
        resendAfterSeconds: 0,
      },
    }, { status: 201 })));

    setAuthSession(null);
    renderRoutes(['/sign-up']);
    fillSignUp();

    expect(await screen.findByRole('heading', { name: /Check your email/i }, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByText(/We couldn’t queue the original email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend verification email/i })).toBeEnabled();
    expect(getAuthSession()).toBeNull();
  }, 15000);

  it('offers sign-in when the email already exists', async () => {
    server.use(http.post(apiUrl('/v1/auth/register'), () => HttpResponse.json({
      error: { code: 'EMAIL_ALREADY_EXISTS', message: 'An account with this email already exists.' },
    }, { status: 409 })));

    renderRoutes(['/sign-up']);
    fillSignUp();

    expect(await screen.findByText('An account already exists.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sign in instead/i }).getAttribute('href')).toContain('/sign-in?');
    expect(getAuthSession()).toBeNull();
  });
});

describe('email verification screen', () => {
  it('confirms a real token once in StrictMode, removes it from the URL, and links to sign-in', async () => {
    let calls = 0;
    server.use(http.post(apiUrl('/v1/auth/email-verification/confirm'), async () => {
      calls += 1;
      await delay(20);
      return HttpResponse.json({
        emailVerification: { emailVerified: true, verifiedAt: '2026-12-14T15:50:00.000Z' },
      });
    }));

    setAuthSession(null);
    setApiAccessToken(null);
    renderRoutes([{ pathname: '/verify-email', search: '?token=opaque-token' }], { strict: true });

    expect(await screen.findByRole('heading', { name: /Email verified/i })).toBeInTheDocument();
    expect(calls).toBe(1);
    expect(screen.getByTestId('location')).not.toHaveTextContent('opaque-token');
    expect(screen.getByRole('link', { name: /Go to sign in/i })).toHaveAttribute('href', '/sign-in');
    expect(getAuthSession()).toBeNull();
  });

  it('renders one safe recovery state for an invalid, expired, used, or superseded token', async () => {
    server.use(http.post(apiUrl('/v1/auth/email-verification/confirm'), () => HttpResponse.json({
      error: {
        code: 'INVALID_EMAIL_VERIFICATION_TOKEN',
        message: 'The verification link is invalid or has expired.',
      },
    }, { status: 400 })));

    renderRoutes([{ pathname: '/verify-email', search: '?token=opaque-token' }]);

    expect(await screen.findByRole('heading', { name: /Verification link invalid or expired/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Request a new link/i })).toBeInTheDocument();
    expect(screen.queryByText(/already been used/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).not.toHaveTextContent('opaque-token');
  });

  it('renders an account-disabled state without offering repeated confirmation', async () => {
    server.use(http.post(apiUrl('/v1/auth/email-verification/confirm'), () => HttpResponse.json({
      error: { code: 'ACCOUNT_DISABLED', message: 'This account has been disabled.' },
    }, { status: 403 })));

    renderRoutes([{ pathname: '/verify-email', search: '?token=opaque-token' }]);

    expect(await screen.findByRole('heading', { name: /This account is disabled/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Request a new link/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Try again/i })).not.toBeInTheDocument();
  });

  it('keeps the token in memory for a retry after a network failure without concurrent requests', async () => {
    let calls = 0;
    server.use(http.post(apiUrl('/v1/auth/email-verification/confirm'), async () => {
      calls += 1;
      if (calls === 1) return HttpResponse.error();
      await delay(20);
      return HttpResponse.json({
        emailVerification: { emailVerified: true, verifiedAt: '2026-12-14T15:50:00.000Z' },
      });
    }));

    setAuthSession(null);
    renderRoutes([{ pathname: '/verify-email', search: '?token=opaque-token' }], { strict: true });

    expect(await screen.findByRole('heading', { name: /Connection interrupted/i })).toBeInTheDocument();
    expect(screen.getByText(/retry with the same link/i)).toBeInTheDocument();
    expect(calls).toBe(1);
    const retry = screen.getByRole('button', { name: /Try again/i });
    fireEvent.click(retry);
    fireEvent.click(retry);
    expect(await screen.findByRole('heading', { name: /Email verified/i })).toBeInTheDocument();
    expect(calls).toBe(2);
  });
});

describe('resend and sign-in recovery', () => {
  it('sends a public resend request and shows generic copy with client-side cooldown', async () => {
    let received;
    let authorization;
    server.use(http.post(apiUrl('/v1/auth/email-verification/request'), async ({ request }) => {
      received = await request.json();
      authorization = request.headers.get('Authorization');
      return HttpResponse.json({
        message: 'If the account requires verification, an email will be sent.',
      }, { status: 202 });
    }));

    setAuthSession(null);
    setApiAccessToken(null);
    renderRoutes([{
      pathname: '/check-email',
      state: { email: 'new@example.com', emailQueued: true, resendAfterSeconds: 0, returnTo: '/learning-map' },
    }]);

    fireEvent.click(screen.getByRole('button', { name: /Resend verification email/i }));
    expect(await screen.findByText('If this account requires verification, a new link will be sent.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend available in/i })).toBeDisabled();
    expect(received).toEqual({ email: 'new@example.com' });
    expect(authorization).toBeNull();
  });

  it('maps EMAIL_NOT_VERIFIED to a check-email link carrying the attempted email', async () => {
    server.use(http.post(apiUrl('/v1/auth/login'), () => HttpResponse.json({
      error: { code: 'EMAIL_NOT_VERIFIED', message: 'Verify your email address before signing in.' },
    }, { status: 403 })));

    renderRoutes(['/sign-in']);
    fillSignIn('learner@example.com');

    expect(await screen.findByText('Verify your email first.')).toBeInTheDocument();
    const recoveryLink = screen.getByRole('link', { name: /Go to Check your email/i });
    expect(recoveryLink).toHaveAttribute('href', '/check-email');
    fireEvent.click(recoveryLink);
    expect(await screen.findByRole('heading', { name: /Check your email/i }, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByText('learner@example.com')).toBeInTheDocument();
    expect(getAuthSession()).toBeNull();
  });

  it('establishes a session after verified login and routes to onboarding when hasProfile is false', async () => {
    server.use(http.post(apiUrl('/v1/auth/login'), () => HttpResponse.json({
      accessToken: 'login-token',
      user: {
        userId: 'learner-2', role: 'learner', email: 'new@example.com',
        emailVerified: true, hasProfile: false,
      },
    })));

    setAuthSession(null);
    renderRoutes(['/sign-in?returnTo=%2Flearning-map']);
    fillSignIn();

    expect(await screen.findByText('Onboarding destination', {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/profile');
    expect(getAuthSession()).toMatchObject({ userId: 'learner-2', accessToken: 'login-token' });
  });

  it('routes to the requested destination after verified login when hasProfile is true', async () => {
    server.use(http.post(apiUrl('/v1/auth/login'), () => HttpResponse.json({
      accessToken: 'login-token',
      user: {
        userId: 'learner-3', role: 'learner', email: 'returning@example.com',
        emailVerified: true, hasProfile: true,
      },
    })));

    setAuthSession(null);
    renderRoutes(['/sign-in?returnTo=%2Flearning-map']);
    fillSignIn('returning@example.com');

    expect(await screen.findByText('Learning map destination', {}, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/learning-map');
  });
});

describe('forgot password screen', () => {
  it('links from sign-in to the forgot-password screen with the required copy and back link', async () => {
    renderRoutes(['/sign-in']);
    const forgotLink = screen.getByRole('link', { name: 'Forgot password?' });
    expect(forgotLink).toHaveAttribute('href', '/forgot-password');
    fireEvent.click(forgotLink);

    expect(await screen.findByRole('heading', { level: 2, name: /Forgot your password\?/i })).toBeInTheDocument();
    expect(screen.getByText("Enter your registered email address and we'll send you a password reset link if an account exists.")).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to Login/i })).toHaveAttribute('href', '/sign-in');
    expect(screen.getByTestId('location')).toHaveTextContent('/forgot-password');
  });

  it('validates required, format, and maximum length before sending', async () => {
    let calls = 0;
    server.use(http.post(apiUrl('/v1/auth/password-reset/request'), () => {
      calls += 1;
      return HttpResponse.json({ message: 'Accepted.' }, { status: 202 });
    }));
    renderRoutes(['/forgot-password']);
    const submit = screen.getByRole('button', { name: /Send reset link/i });
    const email = screen.getByLabelText('Email address');

    fireEvent.click(submit);
    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument();

    fireEvent.change(email, { target: { value: 'not-an-email' } });
    fireEvent.click(submit);
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();

    fireEvent.change(email, { target: { value: `${'a'.repeat(310)}@example.com` } });
    fireEvent.click(submit);
    expect(await screen.findByText('Email cannot exceed 320 characters.')).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('always shows the generic confirmation after a 202 without leaking account state', async () => {
    let received;
    let authorization;
    server.use(http.post(apiUrl('/v1/auth/password-reset/request'), async ({ request }) => {
      received = await request.json();
      authorization = request.headers.get('Authorization');
      return HttpResponse.json({ message: 'A different server message.' }, { status: 202 });
    }));

    setAuthSession(null);
    setApiAccessToken('stale-token');
    renderRoutes(['/forgot-password']);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'missing@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Send reset link/i }));

    expect(await screen.findByText('If an account exists with this email, a password reset link will be sent. Please check your inbox.')).toBeInTheDocument();
    expect(received).toEqual({ email: 'missing@example.com' });
    expect(authorization).toBeNull();
    expect(screen.queryByText(/A different server message/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/doesn’t exist|does not exist|disabled/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to Login/i })).toHaveAttribute('href', '/sign-in');
    setApiAccessToken(null);
  });

  it('shows a backend validation error instead of the confirmation', async () => {
    let calls = 0;
    server.use(http.post(apiUrl('/v1/auth/password-reset/request'), () => {
      calls += 1;
      return HttpResponse.json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request body.',
          details: [{ path: 'body.email', message: 'Email was rejected by the server.' }],
        },
      }, { status: 400 });
    }));

    renderRoutes(['/forgot-password']);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'new@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Send reset link/i }));

    expect(await screen.findByText('Email was rejected by the server.')).toBeInTheDocument();
    expect(screen.queryByText('If an account exists with this email, a password reset link will be sent. Please check your inbox.')).not.toBeInTheDocument();
    expect(calls).toBe(1);
    expect(screen.getByRole('button', { name: /Send reset link/i })).toBeEnabled();
  });

  it('shows a rate-limit cooldown and a generic server error on forgot-password requests', async () => {
    server.use(http.post(apiUrl('/v1/auth/password-reset/request'), () => HttpResponse.json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again later.',
        details: { retryAfterSeconds: 30 },
      },
    }, { status: 429 })));
    const first = renderRoutes(['/forgot-password']);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'new@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Send reset link/i }));
    expect(await screen.findByText('Too many attempts.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try again in 00:30/i })).toBeDisabled();
    first.unmount();

    server.use(http.post(apiUrl('/v1/auth/password-reset/request'), () => HttpResponse.json({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong.' },
    }, { status: 500 })));
    renderRoutes(['/forgot-password']);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'new@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Send reset link/i }));
    expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
    expect(screen.getByText(/DevAtlas couldn’t complete your request/)).toBeInTheDocument();
  });
});

describe('reset password screen', () => {
  function fillReset(newPassword = 'NewStrongPass1', confirmPassword = newPassword) {
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: newPassword } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: confirmPassword } });
    fireEvent.click(screen.getByRole('button', { name: /^Reset password$/i }));
  }

  it('shows an invalid-link state when the token is missing', () => {
    renderRoutes(['/reset-password']);
    expect(screen.getByRole('heading', { name: /Invalid reset link/i })).toBeInTheDocument();
    expect(screen.getByText(/missing its token/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Request a new reset link/i })).toHaveAttribute('href', '/forgot-password');
  });

  it('strips the token from the URL, shows password requirements, toggles visibility, and validates locally', async () => {
    let calls = 0;
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => {
      calls += 1;
      return HttpResponse.json({ passwordReset: { completed: true, resetAt: '2026-12-16T15:30:00.000Z' } });
    }));

    renderRoutes([{ pathname: '/reset-password', search: '?token=opaque-reset-token' }]);
    expect(screen.getByTestId('location')).toHaveTextContent('/reset-password');
    expect(screen.getByTestId('location')).not.toHaveTextContent('opaque-reset-token');
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('At least one lowercase letter')).toBeInTheDocument();
    expect(screen.getByText('At least one uppercase letter')).toBeInTheDocument();
    expect(screen.getByText('At least one number')).toBeInTheDocument();
    expect(screen.getByText('At most 128 characters')).toBeInTheDocument();

    const newPassword = screen.getByLabelText('New password');
    expect(newPassword).toHaveAttribute('type', 'password');
    const showPassword = screen.getByRole('button', { name: 'Show new password' });
    fireEvent.click(showPassword);
    expect(newPassword).toHaveAttribute('type', 'text');
    fireEvent.click(showPassword);
    expect(newPassword).toHaveAttribute('type', 'password');

    fireEvent.change(newPassword, { target: { value: 'NewStrongPass1' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'DifferentPass1' } });
    fireEvent.click(screen.getByRole('button', { name: /^Reset password$/i }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();

    fillReset('weak', 'weak');
    expect(await screen.findByText(/Use 8–128 characters/)).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('submits only token and newPassword publicly, shows success, and returns to login without a session', async () => {
    let received;
    let authorization;
    let calls = 0;
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), async ({ request }) => {
      calls += 1;
      received = await request.json();
      authorization = request.headers.get('Authorization');
      return HttpResponse.json({ passwordReset: { completed: true, resetAt: '2026-12-16T15:30:00.000Z' } });
    }));

    const token = `reset-${'a'.repeat(40)}`;
    setAuthSession(null);
    setApiAccessToken('stale-token');
    renderRoutes([{ pathname: '/reset-password', search: `?token=${token}` }]);
    fillReset();

    expect(await screen.findByText('Your password has been successfully reset!')).toBeInTheDocument();
    expect(calls).toBe(1);
    expect(received).toEqual({ token, newPassword: 'NewStrongPass1' });
    expect(received).not.toHaveProperty('confirmPassword');
    expect(authorization).toBeNull();
    expect(getAuthSession()).toBeNull();
    expect(screen.getByTestId('location')).not.toHaveTextContent(token);

    fireEvent.click(screen.getByRole('button', { name: /Back to Login/i }));
    expect(await screen.findByRole('heading', { level: 2, name: /Sign in/i })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/sign-in');
    expect(getAuthSession()).toBeNull();
    setApiAccessToken(null);
  });

  it('maps invalid or expired reset tokens to one recovery state', async () => {
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      error: { code: 'INVALID_PASSWORD_RESET_TOKEN', message: 'Password reset token is invalid or expired.' },
    }, { status: 400 })));

    renderRoutes([{ pathname: '/reset-password', search: '?token=opaque-reset-token' }]);
    fillReset();

    expect(await screen.findByRole('heading', { name: /Reset link invalid or expired/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Request a new reset link/i })).toHaveAttribute('href', '/forgot-password');
    expect(screen.getByTestId('location')).not.toHaveTextContent('opaque-reset-token');
  });

  it('maps token validation failures to the invalid-link state and reports disabled accounts', async () => {
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request body.',
        details: [{ path: 'body.token', message: 'Password reset token is invalid.' }],
      },
    }, { status: 400 })));
    const tokenFailure = renderRoutes([{ pathname: '/reset-password', search: '?token=short' }]);
    fillReset();
    expect(await screen.findByRole('heading', { name: /Reset link invalid or expired/i })).toBeInTheDocument();
    tokenFailure.unmount();

    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      error: { code: 'ACCOUNT_DISABLED', message: 'This account has been disabled.' },
    }, { status: 403 })));
    renderRoutes([{ pathname: '/reset-password', search: '?token=opaque-reset-token' }]);
    fillReset();
    expect(await screen.findByRole('heading', { name: /This account is disabled/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Request a new reset link/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Password resets are unavailable for disabled accounts/i)).toBeInTheDocument();
    expect(screen.queryByText(/Grab a new one/i)).not.toBeInTheDocument();
  }, 15000);

  it('shows backend validation errors, rate-limit cooldowns, and generic server errors', async () => {
    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request body.',
        details: [{ path: 'body.newPassword', message: 'Password was rejected by the server.' }],
      },
    }, { status: 400 })));
    const validation = renderRoutes([{ pathname: '/reset-password', search: '?token=opaque-reset-token' }]);
    fillReset();
    expect(await screen.findByText('Password was rejected by the server.')).toBeInTheDocument();
    validation.unmount();

    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again later.',
        details: { retryAfterSeconds: 25 },
      },
    }, { status: 429 })));
    const limited = renderRoutes([{ pathname: '/reset-password', search: '?token=opaque-reset-token' }]);
    fillReset();
    expect(await screen.findByText('Too many attempts.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try again in 00:25/i })).toBeDisabled();
    limited.unmount();

    server.use(http.post(apiUrl('/v1/auth/password-reset/confirm'), () => HttpResponse.json({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Something went wrong.' },
    }, { status: 500 })));
    renderRoutes([{ pathname: '/reset-password', search: '?token=opaque-reset-token' }]);
    fillReset();
    expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Reset password$/i })).toBeEnabled();
  }, 15000);
});

describe('legacy auth routes', () => {
  it('redirects /register to /sign-up with a safe returnTo and drops unsafe destinations', async () => {
    window.history.pushState({}, '', '/register?returnTo=%2Flearning-map');
    const first = render(<AppRouter />);
    expect(await screen.findByRole('heading', { level: 2, name: /Create your account/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/sign-up');
    expect(new URLSearchParams(window.location.search).get('returnTo')).toBe('/learning-map');
    first.unmount();

    window.history.pushState({}, '', '/login?returnTo=https%3A%2F%2Fevil.test');
    render(<AppRouter />);
    expect(await screen.findByRole('heading', { level: 2, name: /Sign in/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/sign-in');
    expect(window.location.search).toBe('');
  });
});
