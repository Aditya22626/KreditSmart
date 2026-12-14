import { Suspense } from 'react';
import { PublicPage } from '@/components/layout/public-page';
import { ProductDetail } from '@/components/marketplace/detail';
import { publicMetadata } from '@/lib/public-seo';
export const metadata = publicMetadata('Loan product details', 'Review loan terms, charges and official sources.', '/marketplace/product', false);
export default function Page() { return <PublicPage eyebrow="Product research" title="Understand the terms" description="Review recorded information, then verify the actual offer directly with the lender."><Suspense fallback={<p role="status">Loading product…</p>}><ProductDetail/></Suspense></PublicPage>; }
