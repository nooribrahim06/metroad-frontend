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
import { CheckEmailPage, SignInPage, SignUpPage, VerifyEmailPage } from './AuthPages';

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

    expect(await screen.findByRole('heading', { name: /Check your email/i })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/check-email');
    expect(screen.getByText('new@example.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend available in/i })).toBeDisabled();
    expect(screen.getByRole('link', { name: /Back to sign in/i }))
      .toHaveAttribute('href', '/sign-in?returnTo=%2Flearning-map');
    expect(received).toEqual({ email: 'new@example.com', password: 'StrongPass1' });
    expect(getAuthSession()).toBeNull();
  });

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

    expect(await screen.findByRole('heading', { name: /Check your email/i })).toBeInTheDocument();
    expect(screen.getByText(/We couldn’t queue the original email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend verification email/i })).toBeEnabled();
    expect(getAuthSession()).toBeNull();
  });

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
    expect(await screen.findByRole('heading', { name: /Check your email/i })).toBeInTheDocument();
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

    expect(await screen.findByText('Onboarding destination')).toBeInTheDocument();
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

    expect(await screen.findByText('Learning map destination')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/learning-map');
  });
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
