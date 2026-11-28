import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthForm } from '@/components/auth/auth-form';
export const metadata: Metadata = { title: 'Welcome back', referrer: 'no-referrer' };
export default function Page() { return <AuthShell title='Welcome back' subtitle='Sign in to your private workspace.'><AuthForm mode="login"/></AuthShell>; }
