import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { loanCategories, articles, lenders, faqs } from '../src/config/public-content.ts';
import { estimateEmi } from '../src/lib/public-finance.ts';

test('all guides and articles have unique slugs and matching static routes', () => {
  for (const [prefix, entries] of [['loans', loanCategories], ['learn', articles]]) {
    assert.equal(entries.length, 8);
    assert.equal(new Set(entries.map(x=>x.slug)).size, entries.length);
    for (const item of entries) {
      assert.match(item.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      const route = new URL(`../src/app/${prefix}/${item.slug}/page.tsx`, import.meta.url);
      assert.ok(existsSync(route));
      assert.ok(readFileSync(route, 'utf8').includes(`entry.slug === '${item.slug}'`));
      assert.ok(item.checklist.length >= 2);
    }
  }
});
test('directory has ten distinct HTTPS links and both banks and NBFCs', () => {
  assert.equal(lenders.length, 10);
  assert.equal(new Set(lenders.map(x=>x.url)).size, 10);
  for (const lender of lenders) assert.equal(new URL(lender.url).protocol, 'https:');
  assert.ok(lenders.some(x=>x.type==='NBFC'));
  assert.ok(lenders.some(x=>x.type==='Public sector bank'));
  assert.ok(lenders.some(x=>x.type==='Private sector bank'));
});
test('FAQ questions are distinct and populated', () => {
  assert.equal(faqs.length,12);
  assert.equal(new Set(faqs.map(x=>x.question)).size,faqs.length);
  for (const faq of faqs) assert.ok(faq.answer.length>10);
});
test('EMI reference case and total repayment', () => {
  const r=estimateEmi(500000,12,36);
  assert.ok(Math.abs(r.emi-16607.1549)<0.01);
  assert.ok(Math.abs(r.total-r.emi*36)<0.01);
  assert.ok(Math.abs(r.interest-(r.total-500000))<0.01);
});
test('zero interest, small rates and invalid inputs', () => {
  assert.deepEqual(estimateEmi(12000,0,12),{emi:1000,total:12000,interest:0});
  assert.ok(Number.isFinite(estimateEmi(12000,0.000001,12).emi));
  for (const args of [[0,12,36],[100,-1,36],[100,12,0],[100,12,1.5],[100,12,601],[NaN,12,36],[100,Infinity,12]]) assert.throws(()=>estimateEmi(...args),RangeError);
});
test('public indexing is opt-in and metadata excludes drafts', async () => {
  const saved = [process.env.NEXT_PUBLIC_SITE_URL, process.env.NEXT_PUBLIC_ENABLE_INDEXING];
  try {
    delete process.env.NEXT_PUBLIC_SITE_URL; delete process.env.NEXT_PUBLIC_ENABLE_INDEXING;
    const local = await import('../src/lib/public-seo.ts?local');
    assert.equal(local.allowIndexing,false);
    assert.equal(local.publicMetadata('Home','Description','/').robots.index,false);
    process.env.NEXT_PUBLIC_SITE_URL='https://example.com';process.env.NEXT_PUBLIC_ENABLE_INDEXING='true';
    const deployed=await import('../src/lib/public-seo.ts?deployed');
    assert.equal(deployed.allowIndexing,true);
    assert.equal(deployed.publicMetadata('Loans','Description','/loans').alternates.canonical,'https://example.com/loans');
    assert.equal(deployed.publicMetadata('Privacy','Description','/privacy',false).robots.index,false);
    process.env.NEXT_PUBLIC_SITE_URL='http://localhost:3000';
    const invalid=await import('../src/lib/public-seo.ts?invalid');assert.equal(invalid.allowIndexing,false);
  } finally { for (const [i,k] of ['NEXT_PUBLIC_SITE_URL','NEXT_PUBLIC_ENABLE_INDEXING'].entries()) { if(saved[i]===undefined) delete process.env[k]; else process.env[k]=saved[i]; } }
});
