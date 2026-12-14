import { loanCategories } from '@/config/public-content';
import { LoanDetail } from '@/components/public/guide';
import { publicMetadata } from '@/lib/public-seo';
const found = loanCategories.find(entry => entry.slug === 'gold');
if (!found) throw new Error('Missing public content: gold');
const item = found;
export const metadata = publicMetadata(item.title, item.summary, '/loans/gold');
export default function Page() { return <LoanDetail item={item}/>; }
