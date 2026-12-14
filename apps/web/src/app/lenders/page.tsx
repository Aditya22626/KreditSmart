import { PublicPage } from '@/components/layout/public-page';
import { LenderDiscovery } from '@/components/public/discovery';
import { publicMetadata } from '@/lib/public-seo';
import { sources } from '@/config/public-content';
const title = "Bank & NBFC directory";
const description = "Explore a reference list of official lender websites in India. No rankings, partnerships or live offers are implied.";
export const metadata = publicMetadata(title, description, '/lenders');
export default function Page() {return <PublicPage eyebrow="Lender research" title={title} description={description}><LenderDiscovery/><div className="mt-8 rounded-xl border bg-secondary p-5 text-sm leading-relaxed text-secondary-foreground"><h2 className="font-semibold">Directory methodology</h2><p className="mt-2">Selected examples, not a complete register. Bank links are referenced from the RBI bank directory; NBFC classification and websites are referenced from RBI and the institutions. Verify the actual domain and product terms independently before entering information.</p><div className="mt-3 flex flex-wrap gap-x-4 gap-y-2"><a className="underline" href={sources.bankDirectory} target="_blank" rel="noopener noreferrer">RBI bank list</a><a className="underline" href={sources.nbfcDirectory} target="_blank" rel="noopener noreferrer">RBI NBFC reference</a></div></div></PublicPage>;}
