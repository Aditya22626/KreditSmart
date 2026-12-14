import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { databaseUrl } from '../src/database/database-env';

// Editorial snapshot, NOT a live quote. Do not advance this date without reviewing the sources.
const observedAt = new Date('2026-12-14T00:00:00.000Z');
const entries = [
  {
    lenderSlug: 'sbi', lenderName: 'State Bank of India', websiteUrl: 'https://sbi.bank.in/',
    slug: 'sbi-personal-loan', name: 'SBI Personal Loan',
    description: 'Personal borrowing for eligible salaried SBI salary-account customers.',
    source: 'https://sbi.bank.in/web/personal-banking/loans/personal-loans/sbi-personal-loan',
    rateSource: null, rate: null, rateType: 'UNKNOWN' as const,
    min: '100000', max: '5000000', minMonths: 6, maxMonths: 84,
    fee: 'Up to 1.50% of principal, subject to ₹1,000 minimum and ₹15,000 maximum, plus GST; concessions may apply.',
    eligibility: 'Eligible salary-package customers; net salary, employer category, debt obligations and credit assessment matter. Actual maximum depends on income and repayment capacity.',
  },
  {
    lenderSlug: 'hdfc-bank', lenderName: 'HDFC Bank', websiteUrl: 'https://www.hdfc.bank.in/',
    slug: 'hdfc-xpress-personal-loan', name: 'HDFC Xpress Personal Loan',
    description: 'Personal borrowing with a published salaried-customer rack rate. Individual pricing and eligibility vary.',
    source: 'https://www.hdfc.bank.in/personal-loan',
    rateSource: 'https://www.hdfc.bank.in/personal-loan/interest-rates-and-charges', rate: ['10.50', '24.00'], rateType: 'FIXED' as const,
    min: '25000', max: '10000000', minMonths: 12, maxMonths: 84,
    fee: 'Processing charges up to ₹6,500 plus GST. Stamp duty and other charges may also apply.',
    eligibility: 'Published rack rate applies to salaried borrowers. The lender determines actual eligibility, pricing and documentation.',
  },
  {
    lenderSlug: 'icici-bank', lenderName: 'ICICI Bank', websiteUrl: 'https://www.icici.bank.in/',
    slug: 'icici-personal-loan', name: 'ICICI Personal Loan',
    description: 'Unsecured personal borrowing with fixed-rate repayments; actual terms depend on the applicant.',
    source: 'https://www.icici.bank.in/personal-banking/loans/personal-loan',
    rateSource: 'https://www.icici.bank.in/personal-banking/loans/personal-loan/personal-loan-interest-rates', rate: ['10.25', '16.50'], rateType: 'FIXED' as const,
    min: null, max: '5000000', minMonths: null, maxMonths: 84,
    fee: 'Processing charge up to 2% of principal plus applicable taxes; the rate page describes it as non-refundable.',
    eligibility: 'Employment, income, credit profile and lender relationship may affect terms. Consult the official documentation and eligibility rules.',
  },
];
async function main() {
  const connectionString = databaseUrl(); const target = new URL(connectionString);
  if (process.env.NODE_ENV === 'production' || !['localhost','127.0.0.1','[::1]'].includes(target.hostname) || target.pathname !== '/kreditsmart') throw new Error('Local development database only');
  if (new Date() < observedAt) throw new Error('System date precedes the editorial review date');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await db.$transaction(async tx => {
      const category = await tx.loanCategory.findUniqueOrThrow({ where: { slug: 'personal' } });
      for (const item of entries) {
        if (await tx.loanProduct.findUnique({ where: { slug: item.slug } })) { console.log(`Skipped existing ${item.slug}`); continue; }
        const lender = await tx.lender.upsert({ where: { slug: item.lenderSlug }, create: { slug: item.lenderSlug, name: item.lenderName, type: 'BANK', websiteUrl: item.websiteUrl, isDemo: false }, update: {} });
        if (lender.isDemo) throw new Error('Cannot attach an actual product to a demo lender');
        const product = await tx.loanProduct.create({ data: { lenderId: lender.id, categoryId: category.id, slug: item.slug, name: item.name, description: item.description, status: 'DRAFT', isDemo: false, currency: 'INR', minAmount: item.min, maxAmount: item.max, minTenureMonths: item.minMonths, maxTenureMonths: item.maxMonths, rateType: item.rateType } });
        const source = await tx.productSource.create({ data: { productId: product.id, title: 'Official product page', url: item.source, status: 'VERIFIED', observedAt, verifiedAt: observedAt } });
        if (item.rateSource && item.rate) {
          const rateSource = await tx.productSource.create({ data: { productId: product.id, title: 'Official rates and charges', url: item.rateSource, status: 'VERIFIED', observedAt, verifiedAt: observedAt } });
          // Schema requires effectiveAt; where no effective date is stated use the observation date as ordering key, not a claimed lender effective date.
          await tx.rateSnapshot.create({ data: { productId: product.id, sourceId: rateSource.id, effectiveAt: observedAt, observedAt, minAnnualRate: item.rate[0], maxAnnualRate: item.rate[1] } });
        }
        await tx.loanFee.create({ data: { productId: product.id, type: 'PROCESSING', label: 'Processing charge', notes: item.fee } });
        await tx.eligibilityRule.create({ data: { productId: product.id, employmentTypes: [], notes: item.eligibility } });
        await tx.loanProduct.update({ where: { id: product.id }, data: { status: 'PUBLISHED' } });
        await tx.auditEvent.create({ data: { action: 'CATALOGUE_SEED_PUBLISH', entityType: 'LoanProduct', entityId: product.id } });
        console.log(`Published ${item.slug} (source ${source.id})`);
      }
    });
    console.log('Marketplace seed complete. Existing products were not overwritten.');
  } finally { await db.$disconnect(); }
}
main().catch((error: unknown) => { console.error('Marketplace seed failed:', error instanceof Error ? error.message : 'Unknown error'); process.exitCode = 1; });
