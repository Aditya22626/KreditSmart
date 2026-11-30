export const instant = false;
import type { Metadata } from 'next';
import { AccountProfile } from '@/components/auth/account-profile';
export const metadata: Metadata = { title: 'Account & security' };
export default function Page() { return <AccountProfile/>; }
