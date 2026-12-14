'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { catalogue, type Category, type Lender, type Page, type Product } from '@/lib/marketplace-api';
import { errorMessage } from '@/lib/auth-api';
import { Pagination, ProductCard } from './product-card';
const field = 'h-11 w-full rounded-lg border border-input bg-background px-3 text-sm';
function Browser({ initialCategory }: { initialCategory: string }) {
  const [filters, setFilters] = useState(() => new URLSearchParams(initialCategory ? { category: initialCategory } : {}).toString());
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [options, setOptions] = useState<{ categories: Category[]; lenders: Lender[] } | null>(null);
  const [optionError, setOptionError] = useState(false);
  const key = `${filters}|${page}|${revision}`;
  const [result, setResult] = useState<{ key: string; data?: Page<Product>; error?: string } | null>(null);
  useEffect(() => { let live = true; Promise.all([catalogue.categories(), catalogue.lenders()]).then(([categories, lenders]) => { if (live) { setOptions({ categories, lenders }); setOptionError(false); } }).catch(() => { if (live) setOptionError(true); }); return () => { live = false; }; }, [revision]);
  useEffect(() => { let live = true; const params = new URLSearchParams(filters); params.set('page', String(page)); catalogue.products(params.toString()).then(data => { if (live) setResult({ key, data }); }).catch(error => { if (live) setResult({ key, error: errorMessage(error, 'Could not load the loan catalogue.') }); }); return () => { live = false; }; }, [filters, page, key]);
  const current = result?.key === key ? result : null;
  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const data = new FormData(e.currentTarget); const params = new URLSearchParams(); for (const [k,v] of data) { const value = String(v).trim(); if (value) params.set(k, value); } setFilters(params.toString()); setPage(1); setRevision(r => r + 1); }
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand p-5 text-white"><div><h2 className="font-semibold">Source-reviewed catalogue</h2><p className="mt-1 text-sm text-mint">Published product information, not live quotes or eligibility decisions.</p></div><Button asChild variant="accent"><Link href="/loans">Read loan guides</Link></Button></div>
    <form onSubmit={submit} className="rounded-2xl border bg-card p-5"><h2 className="mb-4 flex items-center gap-2 font-semibold"><SlidersHorizontal aria-hidden="true" className="size-4"/> Refine your search</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="space-y-1 text-sm font-medium">Search<input className={field} name="q" maxLength={100} placeholder="Product or lender name"/></label>
        <label className="space-y-1 text-sm font-medium">Category<select className={field} name="category" defaultValue={initialCategory}><option value="">All categories</option>{initialCategory && !options?.categories.some(c => c.slug === initialCategory) && <option value={initialCategory}>{initialCategory}</option>}{options?.categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
        <label className="space-y-1 text-sm font-medium">Lender<select className={field} name="lender"><option value="">All lenders</option>{options?.lenders.map(l => <option key={l.slug} value={l.slug}>{l.name}</option>)}</select></label>
        <label className="space-y-1 text-sm font-medium">Institution type<select className={field} name="type"><option value="">All types</option><option value="BANK">Bank</option><option value="NBFC">NBFC</option><option value="OTHER">Other</option></select></label>
        <label className="space-y-1 text-sm font-medium">Loan amount (₹)<input className={field} name="amount" type="number" min={1} max={1000000000} step={1} placeholder="Optional"/></label>
        <label className="space-y-1 text-sm font-medium">Tenure (months)<input className={field} name="tenure" type="number" min={1} max={600} step={1} placeholder="Optional"/></label>
        <label className="space-y-1 text-sm font-medium">Sort by<select className={field} name="sort"><option value="name">Product name</option><option value="newest">Recently added</option><option value="amount">Highest recorded maximum amount</option></select></label>
      </div><p className="mt-3 text-xs text-muted-foreground">Amount and tenure filters exclude products with incomplete bounds. Matching a filter does not guarantee qualification.</p>
      {optionError && <p role="alert" className="mt-2 text-sm text-destructive">Some filter choices could not be loaded. Search or retry.</p>}
      <div className="mt-4 flex flex-wrap gap-2"><Button type="submit"><Search aria-hidden="true"/> Apply filters</Button><Button type="reset" variant="outline" onClick={() => { setFilters(initialCategory ? new URLSearchParams({ category: initialCategory }).toString() : ''); setPage(1); setRevision(r => r + 1); }}>Reset filters</Button></div>
    </form>
    <div aria-live="polite" aria-busy={!current}>{!current ? <p className="rounded-2xl border p-6 text-sm text-muted-foreground">Loading catalogue…</p> : current.error ? <div className="rounded-2xl border p-6"><p role="alert">{current.error}</p><Button className="mt-3" variant="outline" onClick={() => setRevision(r => r + 1)}>Retry</Button></div> : current.data && <><p className="mb-4 text-sm text-muted-foreground">{current.data.total} matching products · Coverage is limited.</p>{current.data.items.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{current.data.items.map(product => <ProductCard key={product.id} product={product}/>)}</div> : <div className="rounded-2xl border bg-card p-6"><h2 className="font-semibold">No matching reviewed products</h2><p className="mt-2 text-sm text-muted-foreground">Change filters or read our loan guides. Some categories are not yet populated.</p><Button asChild variant="outline" className="mt-4"><Link href="/loans">Explore loan categories</Link></Button></div>}<Pagination {...current.data} onPage={setPage}/></>}</div>
  </div>;
}
export function LoanCatalogue() { const params = useSearchParams(); const category = params.get('category') ?? ''; const safe = /^[a-z0-9-]{1,80}$/.test(category) ? category : ''; return <Browser key={safe} initialCategory={safe}/>; }
