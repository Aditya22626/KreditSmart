'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth/auth-provider';
import { errorMessage } from '@/lib/auth-api';
import { catalogue, type Page, type Saved } from '@/lib/marketplace-api';
import { Pagination, ProductCard } from './product-card';
function List() {
  const [page,setPage] = useState(1); const [revision,setRevision] = useState(0); const [result,setResult] = useState<{ key: string; data?: Page<Saved>; error?: string } | null>(null); const [busy,setBusy] = useState<string | null>(null); const [error,setError] = useState('');
  const key = `${page}:${revision}`; const current = result?.key === key ? result : null;
  useEffect(() => { let live = true; catalogue.saved(page).then(data => { if (live) setResult({ key, data }); }).catch(e => { if (live) setResult({ key, error: errorMessage(e, 'Could not load saved loans.') }); }); return () => { live = false; }; }, [page,key]);
  async function remove(id: string) { setBusy(id); setError(''); try { await catalogue.toggle(id,false); if (current?.data?.items.length === 1 && page > 1) setPage(page-1); setRevision(r=>r+1); } catch(e) { setError(errorMessage(e,'Could not remove saved loan.')); } finally { setBusy(null); } }
  return <div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-semibold">Saved loans</h1><p className="mt-2 text-sm text-muted-foreground">Your private shortlist, saved to your KreditSmart account.</p></div><Button asChild><Link href="/marketplace">Browse marketplace</Link></Button></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}{!current ? <p role="status">Loading saved loans…</p> : current.error ? <div><p role="alert">{current.error}</p><Button variant="outline" onClick={()=>setRevision(r=>r+1)}>Retry</Button></div> : current.data && <>{current.data.items.length ? <div className="grid gap-4 lg:grid-cols-2">{current.data.items.map(row=><div key={row.productId} className="space-y-2">{row.product ? <ProductCard product={row.product}/> : <div className="rounded-2xl border bg-card p-5"><h2 className="font-semibold">Unavailable product</h2><p className="mt-2 text-sm text-muted-foreground">This saved product is no longer published or its source review expired.</p></div>}<Button variant="outline" disabled={busy!==null} onClick={()=>void remove(row.productId)}>{busy===row.productId?'Removing…':'Remove bookmark'}</Button></div>)}</div> : <div className="rounded-2xl border bg-card p-6"><h2 className="font-semibold">No saved products on this page</h2><p className="mt-2 text-sm text-muted-foreground">Open a product in the marketplace and select Save loan.</p></div>}<Pagination {...current.data} onPage={setPage} busy={busy!==null}/></>}</div>;
}
export function SavedLoans() { const { session } = useAuth(); return session.status === 'authenticated' ? <List key={session.account.id}/> : <p role="status">Checking account…</p>; }
