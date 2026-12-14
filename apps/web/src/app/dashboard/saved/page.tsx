export const instant = false;
import type { Metadata } from 'next';
import { SavedLoans } from '@/components/marketplace/saved';
export const metadata: Metadata = { title: 'Saved loans', robots: { index: false, follow: false } };
export default function Page() { return <SavedLoans/>; }
