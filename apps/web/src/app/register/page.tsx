import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthForm } from '@/components/auth/auth-form';
export const metadata: Metadata = { title: 'Create your account', referrer: 'no-referrer' };
export default function Page() { return <AuthShell title='Create your account' subtitle='Start planning your financial future with KreditSmart.'><AuthForm mode="register"/></AuthShell>; }
