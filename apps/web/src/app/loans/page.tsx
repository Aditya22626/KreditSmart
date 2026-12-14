import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { PublicPage } from '@/components/layout/public-page';
import { LoanDiscovery } from '@/components/public/discovery';
import { publicMetadata } from '@/lib/public-seo';

const title = "Explore loan categories";
const description = "Start with your purpose, understand collateral and eligibility considerations, then compare official lender terms.";
export const metadata = publicMetadata(title, description, '/loans');
export default function Page() {return <PublicPage eyebrow="Loan discovery" title={title} description={description}><section className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand p-5 text-white"><div><h2 className="font-semibold">Browse actual lender products</h2><p className="mt-1 text-sm text-mint">Discover source-reviewed products and save your shortlist.</p></div><Button asChild variant="accent"><Link href="/marketplace">Open marketplace</Link></Button></section><LoanDiscovery/></PublicPage>;}
