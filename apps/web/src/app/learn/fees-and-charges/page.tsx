import { articles } from '@/config/public-content';
import { ArticleDetail } from '@/components/public/guide';
import { publicMetadata } from '@/lib/public-seo';
const found = articles.find(entry => entry.slug === 'fees-and-charges');
if (!found) throw new Error('Missing public content: fees-and-charges');
const item = found;
export const metadata = publicMetadata(item.title, item.summary, '/learn/fees-and-charges');
export default function Page() { return <ArticleDetail item={item}/>; }
