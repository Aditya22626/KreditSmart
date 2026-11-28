import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthForm } from '@/components/auth/auth-form';
export const metadata: Metadata = { title: 'Forgot your password?', referrer: 'no-referrer' };
export default function Page() { return <AuthShell title='Forgot your password?' subtitle='Enter your account email to request a secure reset link.'><AuthForm mode="forgot"/></AuthShell>; }
