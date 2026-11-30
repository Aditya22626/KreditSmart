"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, type Account } from '@/lib/auth-api';
export type SessionState = { status: 'checking' | 'guest' | 'unavailable' } | { status: 'authenticated'; account: Account };
type AuthContextValue = { session: SessionState; check: (force?: boolean) => Promise<void>; signedOut: () => void };
const AuthContext = createContext<AuthContextValue | null>(null);
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('Missing AuthProvider'); return value; }
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({ status: 'checking' });
  const generation = useRef(0);
  const pending = useRef<Promise<void> | null>(null);
  const check = useCallback((force = false) => {
    if (pending.current && !force) return pending.current;
    const version = ++generation.current;
    const task = api<Account>('/users/me', 'GET', undefined, true).then(account => {
      if (version === generation.current) setSession({ status: 'authenticated', account });
    }).catch(error => {
      if (version === generation.current) setSession({ status: error instanceof ApiError && error.status === 401 ? 'guest' : 'unavailable' });
    }).finally(() => { if (version === generation.current) pending.current = null; });
    pending.current = task; return task;
  }, []);
  const signedOut = useCallback(() => { generation.current++; pending.current = null; setSession({ status: 'guest' }); }, []);
  useEffect(() => {
    const initial = window.setTimeout(() => { void check(); }, 0);
    const visible = () => { if (document.visibilityState === 'visible') void check(); };
    const interval = window.setInterval(visible, 60000);
    window.addEventListener('focus', visible); window.addEventListener('pageshow', visible); document.addEventListener('visibilitychange', visible);
    return () => { window.clearTimeout(initial); window.clearInterval(interval); window.removeEventListener('focus', visible); window.removeEventListener('pageshow', visible); document.removeEventListener('visibilitychange', visible); generation.current++; pending.current = null; };
  }, [check]);
  const value = useMemo(() => ({ session, check, signedOut }), [session, check, signedOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
