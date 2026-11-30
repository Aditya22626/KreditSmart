"use client";
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api, errorMessage } from '@/lib/auth-api';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { useAuth } from './auth-provider';
export function useAccount() { const { session } = useAuth(); if (session.status !== 'authenticated') throw new Error('Missing authenticated account'); return session.account; }
export function DashboardAuth({ children }: { children: ReactNode }) {
  const router = useRouter(); const { session, check } = useAuth();
  useEffect(() => { if (session.status === 'guest') router.replace('/login'); }, [session.status, router]);
  if (session.status !== 'authenticated') return <main className="grid min-h-screen place-items-center p-6"><div className="max-w-sm space-y-4 rounded-2xl border bg-card p-8 text-center"><p role="status">{session.status === 'unavailable' ? 'Could not check your session.' : session.status === 'guest' ? 'Redirecting to sign in…' : 'Checking your session…'}</p>{session.status === 'unavailable' && <Button onClick={() => void check(true)}>Retry</Button>}</div></main>;
  return <>{children}</>;
}
export function AccountHeader() {
  const account = useAccount(); const { signedOut } = useAuth(); const router = useRouter(); const [busy,setBusy] = useState(false); const [error,setError] = useState('');
  async function logout() { setBusy(true); setError(''); try { await api('/auth/logout','POST'); signedOut(); router.replace('/login'); } catch(e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  return <><div className="min-w-0"><p className="truncate text-sm font-semibold">{account.displayName || account.email}</p><p className="text-xs text-muted-foreground">{account.role === 'ADMIN' ? 'Administrator' : 'Verified account'}</p>{error && <p role="alert" className="text-xs text-destructive">{error}</p>}</div><div className="flex items-center gap-2"><ThemeToggle/><Button variant="outline" size="sm" disabled={busy} onClick={logout}>{busy ? 'Signing out…' : 'Sign out'}</Button></div></>;
}
