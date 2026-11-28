'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, type Account, errorMessage } from '@/lib/auth-api';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
const AccountContext = createContext<Account | null>(null);
export function useAccount() { const account = useContext(AccountContext); if (!account) throw new Error('Missing account context'); return account; }
export function DashboardAuth({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const check = () => { void api<Account>('/users/me', 'GET', undefined, true).then(a => { if (active) { setAccount(a); setError(''); } }).catch(e => { if (!active) return; setAccount(null); if (e instanceof ApiError && e.status === 401) router.replace('/login'); else setError(errorMessage(e)); }); };
    check();
    const timer = window.setInterval(check, 60000);
    window.addEventListener('focus', check);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', check); };
  }, [router]);
  if (!account) return <main className="grid min-h-screen place-items-center p-6"><div className="max-w-sm space-y-4 rounded-2xl border bg-card p-8 text-center"><p role="status">{error || 'Checking your session…'}</p>{error && <Button onClick={() => window.location.reload()}>Retry</Button>}</div></main>;
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}
export function AccountHeader() {
  const account = useAccount(); const router = useRouter(); const [busy,setBusy] = useState(false); const [error,setError] = useState('');
  async function logout() { setBusy(true); setError(''); try { await api('/auth/logout','POST'); router.replace('/login'); } catch(e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  return <><div className="min-w-0"><p className="truncate text-sm font-semibold">{account.displayName || account.email}</p><p className="text-xs text-muted-foreground">{account.role === 'ADMIN' ? 'Administrator' : 'Verified account'}</p>{error && <p role="alert" className="text-xs text-destructive">{error}</p>}</div><div className="flex items-center gap-2"><ThemeToggle/><Button variant="outline" size="sm" disabled={busy} onClick={logout}>{busy ? 'Signing out…' : 'Sign out'}</Button></div></>;
}
