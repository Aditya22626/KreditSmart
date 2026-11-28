import type { Metadata } from 'next';
import { AccountProfile } from '@/components/auth/account-profile';
export const metadata: Metadata = { title: 'Account & security' };
export default function Page() { return <AccountProfile/>; } export const instant = false;
