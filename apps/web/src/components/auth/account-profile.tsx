'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SignInMethods } from './sign-in-methods';
import { useAuth } from './auth-provider';
import { useAccount } from './dashboard-auth';
import { api, type Session, errorMessage } from '@/lib/auth-api';
import { Button } from '@/components/ui/button';
export function AccountProfile() {
  const account = useAccount(); const router = useRouter(); const { signedOut } = useAuth();
  const [sessions,setSessions] = useState<Session[] | null>(null); const [error,setError] = useState(''); const [busy,setBusy] = useState<string | null>(null);
  useEffect(() => { let active = true; void api<Session[]>('/auth/sessions','GET',undefined,true).then(s=>{if(active)setSessions(s);}).catch(e=>{if(active)setError(errorMessage(e));}); return ()=>{active=false;}; }, []);
  async function revoke(session: Session) { setBusy(session.id);setError('');try { await api(`/auth/sessions/${session.id}`,'DELETE',undefined,true); if(session.current){signedOut();router.replace('/login');}else setSessions(old=>old?.filter(s=>s.id!==session.id)??null); } catch(e){setError(errorMessage(e));}finally{setBusy(null);} }
  return <div className="space-y-6"><div><p className="eyebrow">Your account</p><h1 className="mt-2 text-3xl font-semibold">Profile &amp; security</h1></div><section className="space-y-3 rounded-2xl border bg-card p-6"><h2 className="text-xl font-semibold">Account details</h2><p className="text-sm">Name: {account.displayName || 'Not provided'}</p><p className="break-all text-sm">Email: {account.email}</p><p className="text-sm">Role: {account.role}</p><p className="text-sm text-muted-foreground">Financial profile collection will be added in a later phase.</p></section><SignInMethods/><section className="space-y-4 rounded-2xl border bg-card p-6"><h2 className="text-xl font-semibold">Active sessions</h2>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{sessions===null&&!error&&<p role="status">Loading sessions…</p>}{sessions?.map(s=><div key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"><div><p className="text-sm font-medium">{s.current?'Current session':'Other session'}</p><p className="text-xs text-muted-foreground">Expires {new Date(s.expiresAt).toLocaleString()}</p></div><Button variant="outline" size="sm" disabled={busy!==null} onClick={()=>revoke(s)}>{busy===s.id?'Revoking…':'Revoke'}</Button></div>)}</section></div>;
}
