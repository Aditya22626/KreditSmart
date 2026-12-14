import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CacheService } from '../cache/cache.service';
import { LoanQuery, PageQuery } from './marketplace.dto';

// Source review is editorial, not automatic or a lender endorsement.
export const REVIEW_DAYS = 30;
const cutoff = (now: Date) => new Date(now.getTime() - REVIEW_DAYS * 86400000);
const reviewed = (now: Date): Prisma.ProductSourceWhereInput => ({
  status: 'VERIFIED', verifiedAt: { gte: cutoff(now), lte: now },
});
export function visibleProducts(now: Date): Prisma.LoanProductWhereInput {
  return { status: 'PUBLISHED', isDemo: false, currency: 'INR', lender: { isDemo: false }, sources: { some: reviewed(now), every: reviewed(now) } };
}
const include = {
  lender: { select: { slug: true, name: true, type: true, websiteUrl: true } },
  category: { select: { slug: true, name: true } },
  sources: { where: { status: 'VERIFIED' }, orderBy: { verifiedAt: 'desc' } },
  rateSnapshots: { orderBy: { effectiveAt: 'desc' }, take: 1, include: { source: true } },
  fees: { orderBy: { label: 'asc' } }, eligibility: true,
} satisfies Prisma.LoanProductInclude;
type ProductRow = Prisma.LoanProductGetPayload<{ include: typeof include }>;
function https(url: string | null): string | null {
  try { if (!url) return null; const value = new URL(url); return value.protocol === 'https:' && !value.username && !value.password ? value.href : null; } catch { return null; }
}
function fresh(date: Date | null, now: Date) { return date !== null && date >= cutoff(now) && date <= now; }
export function serializeProduct(row: ProductRow, now: Date) {
  const sources = row.sources.filter(s => fresh(s.verifiedAt, now) && https(s.url)).map(s => ({ url: https(s.url)!, title: s.title, verifiedAt: s.verifiedAt!.toISOString() }));
  const rate = row.rateSnapshots[0];
  const validRate = rate && rate.source?.status === 'VERIFIED' && fresh(rate.source.verifiedAt, now) && fresh(rate.observedAt, now) && rate.effectiveAt <= now && sources.some(s => s.url === https(rate.source!.url));
  return {
    id: row.id, slug: row.slug, name: row.name, description: row.description, currency: row.currency,
    lender: { ...row.lender, websiteUrl: https(row.lender.websiteUrl) }, category: row.category,
    minAmount: row.minAmount?.toString() ?? null, maxAmount: row.maxAmount?.toString() ?? null,
    minTenureMonths: row.minTenureMonths, maxTenureMonths: row.maxTenureMonths, rateType: row.rateType,
    rate: validRate ? { min: rate.minAnnualRate.toString(), max: rate.maxAnnualRate.toString(), observedAt: rate.observedAt.toISOString(), sourceUrl: https(rate.source!.url)! } : null,
    fees: row.fees.map(f => ({ label: f.label, type: f.type, fixedAmount: f.fixedAmount?.toString() ?? null, percentage: f.percentage?.toString() ?? null, notes: f.notes })),
    eligibility: row.eligibility ? { minAge: row.eligibility.minAge, maxAge: row.eligibility.maxAge, minMonthlyIncome: row.eligibility.minMonthlyIncome?.toString() ?? null, employmentTypes: row.eligibility.employmentTypes, notes: row.eligibility.notes } : null,
    sources,
  };
}
@Injectable()
export class MarketplaceService {
  constructor(private readonly db: PrismaService, private readonly cache: CacheService) {}
  async categories() {
    type Category = { slug: string; name: string; description: string };
    const key = 'marketplace:categories';
    const hit = await this.cache.get<Category[]>(key); if (hit) return hit;
    const rows = await this.db.loanCategory.findMany({ orderBy: { name: 'asc' }, select: { slug: true, name: true, description: true } });
    await this.cache.set(key, rows, 300); return rows;
  }
  lenders() {
    return this.db.lender.findMany({ where: { isDemo: false, products: { some: visibleProducts(new Date()) } }, orderBy: { name: 'asc' }, select: { slug: true, name: true, type: true } });
  }
  async list(query: LoanQuery) {
    const now = new Date(); const q = query.q?.trim();
    const where: Prisma.LoanProductWhereInput = {
      ...visibleProducts(now),
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { lender: { name: { contains: q, mode: 'insensitive' } } }, { description: { contains: q, mode: 'insensitive' } }] } : {}),
      ...(query.category ? { category: { slug: query.category } } : {}),
      lender: { isDemo: false, ...(query.lender ? { slug: query.lender } : {}), ...(query.type ? { type: query.type } : {}) },
      ...(query.amount !== undefined ? { minAmount: { lte: query.amount }, maxAmount: { gte: query.amount } } : {}),
      ...(query.tenure !== undefined ? { minTenureMonths: { lte: query.tenure }, maxTenureMonths: { gte: query.tenure } } : {}),
    };
    const orderBy: Prisma.LoanProductOrderByWithRelationInput[] = query.sort === 'newest' ? [{ createdAt: 'desc' }, { id: 'asc' }] : query.sort === 'amount' ? [{ maxAmount: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }] : [{ name: 'asc' }, { id: 'asc' }];
    const [total, rows] = await this.db.$transaction([this.db.loanProduct.count({ where }), this.db.loanProduct.findMany({ where, orderBy, skip: (query.page - 1) * query.limit, take: query.limit, include })]);
    return { items: rows.map(row => serializeProduct(row, now)), total, page: query.page, limit: query.limit };
  }
  async detail(slug: string) {
    const now = new Date(); const row = await this.db.loanProduct.findFirst({ where: { ...visibleProducts(now), slug }, include });
    if (!row) throw new NotFoundException(); return serializeProduct(row, now);
  }
  async saved(userId: string, query: PageQuery) {
    const now = new Date();
    const where = { userId };
    const [total, saved] = await this.db.$transaction([this.db.savedLoan.count({ where }), this.db.savedLoan.findMany({ where, orderBy: [{ createdAt: 'desc' }, { productId: 'asc' }], skip: (query.page - 1) * query.limit, take: query.limit, select: { productId: true, createdAt: true } })]);
    const rows = await this.db.loanProduct.findMany({ where: { ...visibleProducts(now), id: { in: saved.map(s => s.productId) } }, include });
    const products = new Map(rows.map(row => [row.id, serializeProduct(row, now)]));
    return { items: saved.map(s => ({ productId: s.productId, savedAt: s.createdAt.toISOString(), product: products.get(s.productId) ?? null })), total, page: query.page, limit: query.limit };
  }
  async isSaved(userId: string, productId: string) {
    return { saved: !!await this.db.savedLoan.findUnique({ where: { userId_productId: { userId, productId } }, select: { productId: true } }) };
  }
  async save(userId: string, productId: string) {
    await this.db.$transaction(async tx => {
      const row = await tx.loanProduct.findFirst({ where: { ...visibleProducts(new Date()), id: productId }, select: { id: true } });
      if (!row) throw new NotFoundException();
      await tx.savedLoan.createMany({ data: [{ userId, productId }], skipDuplicates: true });
    });
    return { saved: true };
  }
  async remove(userId: string, productId: string) {
    await this.db.savedLoan.deleteMany({ where: { userId, productId } }); return { saved: false };
  }
}
