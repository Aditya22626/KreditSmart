import { articles } from '@/config/public-content';
import { ArticleDetail } from '@/components/public/guide';
import { publicMetadata } from '@/lib/public-seo';
const found = articles.find(entry => entry.slug === 'emi-explained');
if (!found) throw new Error('Missing public content: emi-explained');
const item = found;
export const metadata = publicMetadata(item.title, item.summary, '/learn/emi-explained');
export default function Page() { return <ArticleDetail item={item}/>; }
