import type { Metadata } from 'next';
const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
export const siteUrl = (() => { try { if (!configured) return null; const u = new URL(configured); return u.protocol === 'https:' && !u.username && !u.password && u.pathname === '/' && !u.search && !u.hash ? u.origin : null; } catch { return null; } })();
export const allowIndexing = Boolean(siteUrl && process.env.NEXT_PUBLIC_ENABLE_INDEXING === 'true');
export const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || '';
export function publicMetadata(title: string, description: string, path: string, index = true): Metadata {
  return { title, description, ...(siteUrl ? { alternates: { canonical: new URL(path, siteUrl).href } } : {}), robots: { index: allowIndexing && index, follow: allowIndexing && index }, openGraph: { title: `${title} | KreditSmart`, description, type: 'website', siteName: 'KreditSmart', ...(siteUrl ? { url: new URL(path, siteUrl).href, images: [{ url: new URL('/public-brand-card.png',siteUrl).href, width:1200,height:630,alt:'KreditSmart — Borrow smarter' }] } : {}) } };
}
