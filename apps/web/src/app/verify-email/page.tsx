import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthForm } from '@/components/auth/auth-form';
export const metadata: Metadata = { title: 'Verify your email', referrer: 'no-referrer' };
export default function Page() { return <AuthShell title='Verify your email' subtitle='Confirm your address to activate password sign-in.'><AuthForm mode="verify"/></AuthShell>; }
