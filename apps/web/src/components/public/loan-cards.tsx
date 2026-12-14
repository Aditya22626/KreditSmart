import Link from 'next/link';
import { ArrowUpRight, Wallet, House, GraduationCap, Car, BriefcaseBusiness, Gem, Bike, Building2 } from 'lucide-react';
import type { LoanGuide } from '@/config/public-content';
const icons = { Wallet, House, GraduationCap, Car, BriefcaseBusiness, Gem, Bike, Building2 };
export function LoanCard({ item }: { item: LoanGuide }) {
  const Icon = icons[item.icon as keyof typeof icons] ?? Wallet;
  return <Link href={`/loans/${item.slug}`} className="group flex h-full flex-col rounded-2xl border bg-card p-5 transition-colors hover:border-brand-light focus-visible:outline-ring sm:p-6"><div className="flex items-start justify-between gap-3"><span className="grid size-12 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Icon className="size-6" aria-hidden="true"/></span><span className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground">{item.security}</span></div><h3 className="mt-5 text-lg font-semibold">{item.title}</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{item.summary}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-light dark:text-primary">Read guide <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true"/></span></Link>;
}
