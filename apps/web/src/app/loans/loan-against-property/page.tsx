import { loanCategories } from '@/config/public-content';
import { LoanDetail } from '@/components/public/guide';
import { publicMetadata } from '@/lib/public-seo';
const found = loanCategories.find(entry => entry.slug === 'loan-against-property');
if (!found) throw new Error('Missing public content: loan-against-property');
const item = found;
export const metadata = publicMetadata(item.title, item.summary, '/loans/loan-against-property');
export default function Page() { return <LoanDetail item={item}/>; }
