import type { MetadataRoute } from 'next';
import { siteUrl, allowIndexing } from '@/lib/public-seo';
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: '*', allow: allowIndexing ? '/' : undefined, disallow: allowIndexing ? ['/dashboard','/login','/register','/verify-email','/forgot-password','/reset-password','/privacy','/terms','/contact'] : '/' }, ...(allowIndexing && siteUrl ? { sitemap: `${siteUrl}/sitemap.xml` } : {}) }; }
