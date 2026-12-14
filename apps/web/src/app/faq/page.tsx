import { PublicPage } from '@/components/layout/public-page';
import { FaqDiscovery } from '@/components/public/discovery';
import { publicMetadata } from '@/lib/public-seo';

const title = "Frequently asked questions";
const description = "Find answers about KreditSmart, borrowing, accounts and privacy.";
export const metadata = publicMetadata(title, description, '/faq');
export default function Page() {return <PublicPage eyebrow="Help centre" title={title} description={description}><FaqDiscovery/></PublicPage>;}
