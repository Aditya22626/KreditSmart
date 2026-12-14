import Link from 'next/link';
import { ArrowRight, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { range, reviewDate, rupees, type Product } from '@/lib/marketplace-api';
export function ProductCard({ product: p }: { product: Product }) {
  return <article className="flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition-colors hover:border-brand-light sm:p-6">
    <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Landmark aria-hidden="true" className="size-5"/></span><div><p className="text-xs font-medium text-muted-foreground">{p.lender.name} · {p.category.name}</p><h2 className="mt-1 text-lg font-semibold leading-snug">{p.name}</h2></div></div>
    <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{p.description}</p>
    <div className="mt-5 rounded-xl bg-secondary p-4 text-secondary-foreground"><p className="text-xs font-medium">Published annual interest range</p><p className="mt-1 text-xl font-semibold">{p.rate ? range(p.rate.min, p.rate.max, v => `${Number(v)}%`) : 'Check lender'}</p><p className="mt-1 text-xs">{p.rate ? `Observed ${reviewDate(p.rate.observedAt)} · Not APR` : 'No recent rate range recorded'}</p></div>
    <dl className="my-4 space-y-2 text-sm"><div><dt className="text-xs text-muted-foreground">Advertised amount</dt><dd className="font-medium">{range(p.minAmount, p.maxAmount, rupees)}</dd></div><div><dt className="text-xs text-muted-foreground">Advertised tenure</dt><dd className="font-medium">{range(p.minTenureMonths, p.maxTenureMonths, n => `${n} months`)}</dd></div></dl>
    <Button asChild variant="outline" className="mt-auto w-full"><Link href={`/marketplace/product?slug=${encodeURIComponent(p.slug)}`}>View terms and sources <ArrowRight aria-hidden="true"/></Link></Button>
  </article>;
}
export function Pagination({ page, total, limit, onPage, busy }: { page: number; total: number; limit: number; onPage: (page: number) => void; busy?: boolean }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Page {page} of {pages} · {total} results</p><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || busy} onClick={() => onPage(page - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={page >= pages || busy} onClick={() => onPage(page + 1)}>Next</Button></div></div>;
}
