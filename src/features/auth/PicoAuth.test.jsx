import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { server } from '../../mocks/server';
import { apiUrl } from '../../shared/api/config';
import { AuthProvider } from './AuthProvider';
import { AuthLayout } from './AuthLayout';
import { AuthPortal, CheckEmailPage, ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from './AuthPages';

function renderAuth(initialPath = '/sign-in') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/sign-in" element={<AuthPortal />} />
            <Route path="/sign-up" element={<AuthPortal />} />
            <Route path="/check-email" element={<CheckEmailPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>
          <Route path="/" element={<div>Home destination</div>} />
          <Route path="/profile" element={<div>Onboarding profile</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('AuthPortal and interactive Pico mascot', () => {
  beforeEach(() => {
    server.use(
      http.post(apiUrl('/v1/auth/refresh'), () => HttpResponse.json({ message: 'Guest' }, { status: 401 })),
    );
  });

  it('transitions Pico across greeting, typing_email, eyes_closed, peeking, error, and loading states', async () => {
    const user = userEvent.setup({ delay: null });
    renderAuth('/sign-in');

    const pico = screen.getByRole('button', { name: 'Interactive Pico mascot' });
    expect(pico).toHaveAttribute('data-pico-mood', 'greeting');

    const emailInput = screen.getByLabelText('Email address');
    await user.click(emailInput);
    expect(pico).toHaveAttribute('data-pico-mood', 'typing_email');
    await user.type(emailInput, 'dev@devatlas.io');

    const passwordInput = screen.getByLabelText('Password');
    await user.click(passwordInput);
    expect(pico).toHaveAttribute('data-pico-mood', 'eyes_closed');

    const toggleVisibility = screen.getByRole('button', { name: 'Show password' });
    await user.click(toggleVisibility);
    expect(pico).toHaveAttribute('data-pico-mood', 'peeking');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(pico).toHaveAttribute('data-pico-mood', 'eyes_closed');

    // Clear focus & submit empty password to trigger error mood
    await user.click(pico);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(pico).toHaveAttribute('data-pico-mood', 'error');
    expect(passwordInput).toHaveAccessibleDescription('Enter your password.');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your password.');

    // Deferred login request triggers loading pocket-watch state
    let resolveLogin;
    server.use(
      http.post(apiUrl('/v1/auth/login'), () => new Promise((resolve) => {
        resolveLogin = resolve;
      })),
    );

    await user.type(passwordInput, 'DevAtlas123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(pico).toHaveAttribute('data-pico-mood', 'loading'));

    await act(async () => {
      resolveLogin(
        HttpResponse.json({
          accessToken: 'tok-1',
          user: { userId: 'u-1', email: 'dev@devatlas.io', emailVerified: true, hasProfile: true, role: 'learner' },
        }),
      );
    });

    await waitFor(() => expect(screen.getByText('Home destination')).toBeInTheDocument());
  }, 15000);

  it('switches cleanly between Sign in and Create account modes and mirrors the layout', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = renderAuth('/sign-in');

    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'dev@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'previous' } });
    expect(container.querySelector('.auth-split')).not.toHaveClass('is-mirrored');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Sign in');
    await user.click(screen.getByRole('link', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Create your account'));
    expect(container.querySelector('.auth-split')).toHaveClass('is-mirrored');
    const confirmInput = screen.getByLabelText('Confirm password');
    expect(confirmInput).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Email address')).toHaveValue('dev@example.com');
    expect(screen.getByRole('button', { name: 'Show confirm password' })).toBeInTheDocument();

    // Toggling Show Password on Password keeps Pico peeking even when Confirm password is focused
    const showPasswordBtn = screen.getByRole('button', { name: 'Show password' });
    await user.click(showPasswordBtn);
    await user.click(confirmInput);
    expect(screen.getByRole('button', { name: 'Interactive Pico mascot' })).toHaveAttribute('data-pico-mood', 'peeking');
  });

  it('returns to the protected page after switching from registration to sign in', async () => {
    server.use(
      http.post(apiUrl('/v1/auth/login'), () => HttpResponse.json({
        accessToken: 'tok-2',
        user: { userId: 'u-2', email: 'dev@example.com', hasProfile: true, role: 'learner' },
      })),
    );
    renderAuth({ pathname: '/sign-up', state: { from: { pathname: '/profile' } } });
    fireEvent.click(screen.getAllByRole('link', { name: 'Sign in' })[0]);
    const submit = await screen.findByRole('button', { name: 'Sign in' });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'dev@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'DevAtlas123!' } });
    fireEvent.click(submit);
    expect(await screen.findByText('Onboarding profile', {}, { timeout: 8000 })).toBeInTheDocument();
  });

  it('enters idle yawn state after inactivity and wakes on user interaction', () => {
    vi.useFakeTimers();
    renderAuth('/sign-in');

    const pico = screen.getByRole('button', { name: 'Interactive Pico mascot' });
    expect(pico).toHaveAttribute('data-pico-mood', 'greeting');

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(pico).toHaveAttribute('data-pico-mood', 'cursor');

    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(pico).toHaveAttribute('data-pico-mood', 'idle');

    act(() => {
      fireEvent.pointerMove(window, { clientX: 120, clientY: 80 });
    });
    expect(pico).toHaveAttribute('data-pico-mood', 'cursor');
    vi.useRealTimers();
  });

  it('shows Pico inspecting a contract on check-email/verify-email and holding a key on forgot/reset password', async () => {
    const user = userEvent.setup({ delay: null });

    const checkView = renderAuth({ pathname: '/check-email', state: { email: 'new@example.com' } });
    expect(screen.getByRole('button', { name: 'Interactive Pico mascot' })).toHaveAttribute('data-pico-mood', 'verify_contract');
    await user.click(screen.getByRole('button', { name: 'Interactive Pico mascot' }));
    expect(screen.getByText(/Official business/i)).toBeInTheDocument();
    checkView.unmount();

    server.use(http.post(apiUrl('/v1/auth/email-verification/confirm'), () => HttpResponse.json({
      emailVerification: { emailVerified: true, verifiedAt: '2026-12-16T20:00:00.000Z' },
    })));
    const verifyView = renderAuth('/verify-email?token=opaque-token');
    expect(await screen.findByRole('heading', { name: /Email verified/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Interactive Pico mascot' })).toHaveAttribute('data-pico-mood', 'success');
    verifyView.unmount();

    const forgotView = renderAuth('/forgot-password');
    expect(screen.getByRole('button', { name: 'Interactive Pico mascot' })).toHaveAttribute('data-pico-mood', 'reset_key');
    forgotView.unmount();

    renderAuth('/reset-password?token=opaque-reset-token');
    const pico = screen.getByRole('button', { name: 'Interactive Pico mascot' });
    expect(pico).toHaveAttribute('data-pico-mood', 'reset_key');
    await user.click(screen.getByLabelText('New password'));
    expect(pico).toHaveAttribute('data-pico-mood', 'eyes_closed');
    await user.click(screen.getByRole('button', { name: 'Show new password' }));
    expect(pico).toHaveAttribute('data-pico-mood', 'peeking');
  });
});
