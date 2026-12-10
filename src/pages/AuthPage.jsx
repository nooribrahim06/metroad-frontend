import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PageContainer } from '../shared/components';
import { signInWithEmail } from '../shared/auth/backendAuth';
import './auth.css';

export default function AuthPage({ register = false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const requested = params.get('returnTo');
  const returnTo = requested?.startsWith('/') && !requested.startsWith('//') && !requested.includes('\\') ? requested : '/learning-map';
  const mutation = useMutation({
    mutationFn: () => signInWithEmail(email, password, register),
    onSuccess: user => navigate(register && !user.hasProfile ? '/profile' : returnTo, { replace: true }),
  });
  const otherPath = `${register ? '/login' : '/register'}?${new URLSearchParams({ returnTo })}`;
  return <PageContainer className="auth-page"><section className="auth-card" aria-labelledby="auth-heading">
    <p className="auth-eyebrow">Your DevAtlas account</p><h1 id="auth-heading">{register ? 'Create an account' : 'Welcome back'}</h1>
    <p>{register ? 'Save your quiz progress and help improve the learning map.' : 'Sign in to continue your learning journey.'}</p>
    <form onSubmit={event => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
      <fieldset disabled={mutation.isPending}>
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={320} value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : 1} maxLength={128} pattern={register ? '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}' : undefined} value={password} onChange={event => setPassword(event.target.value)} /></label>
        {register && <small>At least 8 characters, including uppercase, lowercase, and a number.</small>}
      </fieldset>
      {mutation.isError && <p className="auth-error" role="alert">{mutation.error.message}</p>}
      <button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
    </form>
    <p>{register ? 'Already have an account?' : 'New to DevAtlas?'} <Link to={otherPath}>{register ? 'Sign in' : 'Create an account'}</Link></p>
    <Link to="/learning-map">Explore the learning map</Link>
  </section></PageContainer>;
}
