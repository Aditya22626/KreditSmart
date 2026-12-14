import { articles } from '@/config/public-content';
import { ArticleDetail } from '@/components/public/guide';
import { publicMetadata } from '@/lib/public-seo';
const found = articles.find(entry => entry.slug === 'credit-score-basics');
if (!found) throw new Error('Missing public content: credit-score-basics');
const item = found;
export const metadata = publicMetadata(item.title, item.summary, '/learn/credit-score-basics');
export default function Page() { return <ArticleDetail item={item}/>; }
