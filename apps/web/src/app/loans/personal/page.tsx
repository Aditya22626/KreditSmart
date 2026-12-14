import { loanCategories } from '@/config/public-content';
import { LoanDetail } from '@/components/public/guide';
import { publicMetadata } from '@/lib/public-seo';
const found = loanCategories.find(entry => entry.slug === 'personal');
if (!found) throw new Error('Missing public content: personal');
const item = found;
export const metadata = publicMetadata(item.title, item.summary, '/loans/personal');
export default function Page() { return <LoanDetail item={item}/>; }
