import { api } from '@/lib/auth-api';
export type Category = { slug: string; name: string; description: string };
export type Lender = { slug: string; name: string; type: 'BANK' | 'NBFC' | 'OTHER' };
export type Product = {
  id: string; slug: string; name: string; description: string; currency: string;
  lender: Lender & { websiteUrl: string | null }; category: Pick<Category, 'slug' | 'name'>;
  minAmount: string | null; maxAmount: string | null; minTenureMonths: number | null; maxTenureMonths: number | null;
  rateType: string; rate: { min: string; max: string; observedAt: string; sourceUrl: string } | null;
  fees: { label: string; type: string; fixedAmount: string | null; percentage: string | null; notes: string | null }[];
  eligibility: { minAge: number | null; maxAge: number | null; minMonthlyIncome: string | null; employmentTypes: string[]; notes: string | null } | null;
  sources: { url: string; title: string | null; verifiedAt: string }[];
};
export type Page<T> = { items: T[]; page: number; limit: number; total: number };
export type Saved = { productId: string; savedAt: string; product: Product | null };
export const catalogue = {
  categories: () => api<Category[]>('/marketplace/categories'),
  lenders: () => api<Lender[]>('/marketplace/lenders'),
  products: (params: string) => api<Page<Product>>(`/marketplace/products?${params}`),
  detail: (slug: string) => api<Product>(`/marketplace/products/${encodeURIComponent(slug)}`),
  saved: (page: number) => api<Page<Saved>>(`/saved-loans?page=${page}`, 'GET', undefined, true),
  status: (id: string) => api<{ saved: boolean }>(`/saved-loans/${encodeURIComponent(id)}`, 'GET', undefined, true),
  toggle: (id: string, save: boolean) => api<{ saved: boolean }>(`/saved-loans/${encodeURIComponent(id)}`, save ? 'PUT' : 'DELETE', undefined, true),
};
export const rupees = (value: string) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value));
export function range<T>(min: T | null, max: T | null, format: (v: T) => string) {
  if (min !== null && max !== null) return min === max ? format(min) : `${format(min)} – ${format(max)}`;
  if (max !== null) return `Up to ${format(max)}`;
  if (min !== null) return `From ${format(min)}`;
  return 'Not recorded';
}
export const reviewDate = (date: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(date));
