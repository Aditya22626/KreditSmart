import type { MetadataRoute } from 'next';
import { articles, loanCategories } from '@/config/public-content';
import { siteUrl, allowIndexing } from '@/lib/public-seo';
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = siteUrl;

  if (!baseUrl || !allowIndexing) {
    return [];
  }

  const paths = [
    '/',
    '/loans',
    '/lenders',
    '/calculators',
    '/learn',
    '/faq',
    '/about',
    ...loanCategories.map((x) => `/loans/${x.slug}`),
    ...articles.map((x) => `/learn/${x.slug}`),
  ];

  return paths.map((path) => ({
    url: new URL(path, baseUrl).href,
  }));
}
