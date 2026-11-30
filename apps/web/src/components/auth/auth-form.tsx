'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useAuth } from './auth-provider';
import { API, api, errorMessage } from '@/lib/auth-api';

type Mode = 'login' | 'register' | 'forgot' | 'verify' | 'reset';
const field = 'mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring';
export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { check, signedOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [google, setGoogle] = useState(false);
  const [token, setToken] = useState('');
  useEffect(() => {
    const id = window.setTimeout(() => {
    if (mode === 'login' || mode === 'register') {
      void api<{googleEnabled:boolean}>('/auth/options').then(data => setGoogle(data.googleEnabled)).catch(() => {});
      if (mode === 'login') { const result = new URLSearchParams(window.location.search).get('google'); if (result === 'conflict') setError('Sign in with your existing password, then connect Google in Profile & security.'); else if (result === 'failed') setError('Google sign-in failed. Please try again.'); }
    }
    if (mode === 'verify' || mode === 'reset') {
      setToken(new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '');
      if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
    }
    }, 0);
    return () => window.clearTimeout(id);
  }, [mode]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy) return;
    const form = new FormData(e.currentTarget);
    setBusy(true); setError(''); setMessage('');
    const email = String(form.get('email') ?? '').trim(); const password = String(form.get('password') ?? '');
    try {
      if (mode === 'login') { await api('/auth/login', 'POST', { email, password }); await check(true); router.replace('/dashboard'); }
      if (mode === 'register') { await api('/auth/register', 'POST', { email, password, displayName: String(form.get('displayName') ?? '').trim() }); setMessage('If registration is available, a verification link has been sent. Check your inbox, then sign in.'); }
      if (mode === 'forgot') { await api('/auth/forgot-password', 'POST', { email }); setMessage('If the address is eligible, a reset link has been sent.'); }
      if (mode === 'verify') { await api('/auth/verify-email', 'POST', { token: token || String(form.get('token') ?? ''), password }); setToken(''); setMessage('Email verified. You can now sign in.'); }
      if (mode === 'reset') { await api('/auth/reset-password', 'POST', { token: token || String(form.get('token') ?? ''), password }); setToken(''); signedOut(); setMessage('Password updated. Sign in again with your new password.'); }
    } catch (e) { setError(errorMessage(e, mode === 'login' ? 'Sign-in failed. Check your credentials and verify your email first.' : mode === 'verify' || mode === 'reset' ? 'The link may be invalid or expired. Request a new one.' : 'Check your details and try again.')); }
    finally { setBusy(false); }
  }
  async function resend(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy) return;
    const email = String(new FormData(e.currentTarget).get('email') ?? '').trim();
    setBusy(true); setError(''); setMessage('');
    try { await api('/auth/resend-verification', 'POST', {email}); setMessage('If the address is eligible, a verification link has been sent.'); }
    catch(e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  const emailNeeded = ['login','register','forgot'].includes(mode);
  const passwordNeeded = ['login','register','reset','verify'].includes(mode);
  const tokenNeeded = ['verify','reset'].includes(mode);
  const labels = { login:'Sign in', register:'Create account', forgot:'Send reset link', verify:'Verify email', reset:'Update password' };
  return <div className="space-y-5"><form onSubmit={submit} className="space-y-4">
    {mode === 'register' && <label className="block text-sm font-medium">Full name<input className={field} name="displayName" autoComplete="name" required minLength={2} maxLength={120}/></label>}
    {emailNeeded && <label className="block text-sm font-medium">Email address<input className={field} name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
    {tokenNeeded && !token && <label className="block text-sm font-medium">Verification or reset token<input className={field} name="token" autoComplete="off" required pattern="[A-Za-z0-9_-]{43}"/></label>}
    {passwordNeeded && <label className="block text-sm font-medium">{mode === 'reset' ? 'New password' : mode === 'verify' ? 'Password chosen at registration' : 'Password'}<input className={field} name="password" type="password" autoComplete={mode === 'login' || mode === 'verify' ? 'current-password' : 'new-password'} required minLength={mode === 'login' ? 1 : 12} maxLength={128}/>{mode !== 'login' && <span className="mt-1 block text-xs text-muted-foreground">Use at least 12 characters.</span>}</label>}
    {mode === 'login' && <Link className="block text-right text-sm font-semibold text-primary underline-offset-4 hover:underline" href="/forgot-password">Forgot password?</Link>}
    <Button className="w-full" type="submit" disabled={busy}>{busy ? 'Please wait…' : labels[mode]}</Button>
  </form>
  {error && <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
  {message && <p role="status" className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">{message}</p>}
  {google && (mode === 'login' || mode === 'register') && <><div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border"/>or<span className="h-px flex-1 bg-border"/></div><Button asChild variant="outline" className="w-full"><a href={`${API}/auth/google`}>Continue with Google</a></Button></>}
  <p className="text-center text-sm text-muted-foreground">{mode === 'login' ? <>New to KreditSmart? <Link className="font-semibold text-primary underline" href="/register">Create account</Link></> : <Link className="font-semibold text-primary underline" href="/login">Back to sign in</Link>}</p>
  {(mode === 'login' || mode === 'register' || mode === 'verify') && <details className="border-t pt-4 text-sm"><summary className="cursor-pointer font-medium">Resend verification email</summary><form onSubmit={resend} className="mt-3 space-y-3"><label className="block">Email address<input className={field} name="email" type="email" required maxLength={254}/></label><Button type="submit" variant="outline" className="w-full" disabled={busy}>Resend link</Button></form></details>}
  </div>;
}
