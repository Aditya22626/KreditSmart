import { PublicPage } from '@/components/layout/public-page';
import { LoanDiscovery } from '@/components/public/discovery';
import { publicMetadata } from '@/lib/public-seo';

const title = "Explore loan categories";
const description = "Start with your purpose, understand collateral and eligibility considerations, then compare official lender terms.";
export const metadata = publicMetadata(title, description, '/loans');
export default function Page() {return <PublicPage eyebrow="Loan discovery" title={title} description={description}><LoanDiscovery/></PublicPage>;}
