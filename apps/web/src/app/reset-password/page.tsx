import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { AuthForm } from '@/components/auth/auth-form';
export const metadata: Metadata = { title: 'Choose a new password', referrer: 'no-referrer' };
export default function Page() { return <AuthShell title='Choose a new password' subtitle='Use your single-use reset link to secure your account.'><AuthForm mode="reset"/></AuthShell>; }
