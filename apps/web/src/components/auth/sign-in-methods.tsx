"use client";
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api, ApiError, errorMessage } from '@/lib/auth-api';
import { useAuth } from './auth-provider';
type Methods = { password: boolean; google: boolean; googleEnabled: boolean };
type Action = 'link' | 'unlink' | 'change' | 'set';
const field = 'mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring';
export function SignInMethods() {
  const [methods, setMethods] = useState<Methods | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const router = useRouter(); const { signedOut } = useAuth();
  useEffect(() => {
    let active = true;
    void api<Methods>('/auth/methods', 'GET', undefined, true).then(data => { if (active) setMethods(data); }).catch(e => { if (active) setError(errorMessage(e)); });
    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href); const result = url.searchParams.get('google');
      if (result) { if (result === 'linked') setNotice('Google connected successfully.'); else setError('Google was not connected. Select the matching email and try again.'); url.searchParams.delete('google'); window.history.replaceState(null, '', url.pathname + url.search + url.hash); }
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [retry]);
  function choose(next: Action) { setAction(next); setError(''); setNotice(''); }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!action || busy) return;
    const data = new FormData(e.currentTarget); const password = String(data.get('password') ?? ''); const newPassword = String(data.get('newPassword') ?? '');
    if (action === 'change' && newPassword !== String(data.get('confirm') ?? '')) { setError('New passwords do not match.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      if (action === 'link') { const result = await api<{ url: string }>('/auth/google/link', 'POST', { password }, true); const url = new URL(result.url); if (url.origin !== 'https://accounts.google.com') throw new Error('Unexpected OAuth URL'); window.location.assign(url.href); return; }
      if (action === 'set') { await api('/auth/set-password', 'POST', undefined, true); setNotice('Check your verified email for a password setup link. Setting a password signs out existing sessions.'); setAction(null); return; }
      await api(action === 'unlink' ? '/auth/google/unlink' : '/auth/change-password', 'POST', action === 'change' ? { password, newPassword } : { password }, true);
      signedOut(); router.replace('/login');
    } catch(e) { setError(e instanceof ApiError && e.status === 400 ? 'Check your current password and choose a different new password if applicable.' : errorMessage(e, 'Could not update this sign-in method. Try again.')); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 rounded-2xl border bg-card p-6" aria-labelledby="methods-title">
    <div><p className="eyebrow">Account protection</p><h2 id="methods-title" className="mt-2 text-xl font-semibold">Sign-in methods</h2><p className="mt-1 text-sm text-muted-foreground">Manage the ways you access the same KreditSmart account.</p></div>
    {!methods && !error && <p role="status" className="text-sm">Loading sign-in methods…</p>}
    {!methods && error && <Button variant="outline" onClick={() => { setError(''); setRetry(v => v + 1); }}>Retry</Button>}
    {methods && <><div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><div className="flex items-center gap-3"><KeyRound className="size-5 text-brand-light"/><div><p className="font-medium">Email &amp; password</p><p className="text-sm text-muted-foreground">{methods.password ? 'Password configured' : 'No password configured'}</p></div></div><Button variant="outline" disabled={busy} onClick={() => choose(methods.password ? 'change' : 'set')}>{methods.password ? 'Change password' : 'Set password'}</Button></div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><div className="flex items-center gap-3"><ShieldCheck className="size-5 text-brand-light"/><div><p className="font-medium">Google</p><p className="text-sm text-muted-foreground">{methods.google ? 'Connected' : methods.googleEnabled ? 'Not connected' : 'Not configured'}</p></div></div><Button variant="outline" disabled={busy || !methods.password || (!methods.google && !methods.googleEnabled)} onClick={() => choose(methods.google ? 'unlink' : 'link')}>{methods.google ? 'Disconnect Google' : 'Connect Google'}</Button></div>
    {!methods.password && <p className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">Set a password using your verified email before disconnecting Google.</p>}</>}
    {action && <form key={action} onSubmit={submit} className="space-y-3 rounded-xl border p-4"><h3 className="font-semibold">{({link:'Connect Google', unlink:'Disconnect Google', change:'Change password', set:'Set password'})[action]}</h3>
      <p className="text-sm text-muted-foreground">{action === 'link' ? 'Confirm your current password, then select the Google account with the same email.' : action === 'set' ? 'We will send a single-use link to your verified email.' : 'For your security, this change signs out all active sessions.'}</p>
      {action !== 'set' && <label className="block text-sm font-medium">Current password<input name="password" className={field} type="password" autoComplete="current-password" required maxLength={128}/></label>}
      {action === 'change' && <><label className="block text-sm font-medium">New password<input name="newPassword" className={field} type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label><label className="block text-sm font-medium">Confirm new password<input name="confirm" className={field} type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label></>}
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? 'Please wait…' : action === 'set' ? 'Send setup email' : 'Confirm'}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => { setAction(null); setError(''); }}>Cancel</Button></div></form>}
    {notice && <p role="status" className="rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">{notice}</p>}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}
