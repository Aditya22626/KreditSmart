import { PublicPage } from '@/components/layout/public-page';
import { ArticleDiscovery } from '@/components/public/discovery';
import { publicMetadata } from '@/lib/public-seo';

const title = "Financial education centre";
const description = "Short, practical guides to borrowing costs, repayment, credit and financial safety.";
export const metadata = publicMetadata(title, description, '/learn');
export default function Page() {return <PublicPage eyebrow="The KreditSmart learning centre" title={title} description={description}><ArticleDiscovery/></PublicPage>;}
