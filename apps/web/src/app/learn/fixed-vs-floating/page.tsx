import { articles } from '@/config/public-content';
import { ArticleDetail } from '@/components/public/guide';
import { publicMetadata } from '@/lib/public-seo';
const found = articles.find(entry => entry.slug === 'fixed-vs-floating');
if (!found) throw new Error('Missing public content: fixed-vs-floating');
const item = found;
export const metadata = publicMetadata(item.title, item.summary, '/learn/fixed-vs-floating');
export default function Page() { return <ArticleDetail item={item}/>; }
