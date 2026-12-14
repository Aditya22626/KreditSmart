import { Suspense } from 'react';
import { PublicPage } from '@/components/layout/public-page';
import { LoanCatalogue } from '@/components/marketplace/catalogue';
import { publicMetadata } from '@/lib/public-seo';
export const metadata = publicMetadata('Loan marketplace', 'Research source-reviewed loans and their published terms.', '/marketplace', false);
export default function Page() { return <PublicPage eyebrow="Loan marketplace" title="Find loans worth researching" description="Search the catalogue by lender, category, amount and repayment tenure. Published terms are not a credit decision."><Suspense fallback={<p role="status">Loading marketplace…</p>}><LoanCatalogue/></Suspense></PublicPage>; }
