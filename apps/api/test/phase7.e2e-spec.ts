import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/config/configure-app';
import { PrismaService } from '../src/database/prisma.service';
import { databaseUrl } from '../src/database/database-env';
import { AuthService } from '../src/auth/auth.service';
import { authEnv } from '../src/auth/auth-env';
import { ACCESS } from '../src/auth/auth.cookies';

describe('Phase 7 marketplace', () => {
  let app: INestApplication;
  let db: PrismaService;
  let origin: string;
  let cookieA: string;
  let cookieB: string;
  let productId: string;
  const key = `p7-${randomUUID()}`;
  const emailA = `${key}-a@gmail.com`, emailB = `${key}-b@gmail.com`;
  beforeAll(async () => {
    const env = authEnv(); const target = new URL(databaseUrl());
    if (env.production || !['localhost','127.0.0.1','[::1]'].includes(target.hostname) || target.pathname !== '/kreditsmart') throw new Error('Local development database only');
    origin = env.web;
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    db = mod.get(PrismaService); const auth = mod.get(AuthService);
    app = mod.createNestApplication(); configureApp(app); await app.init();
    const category = await db.loanCategory.findUniqueOrThrow({ where: { slug: 'personal' } });
    const lender = await db.lender.create({ data: { slug: key, name: key, type: 'BANK', isDemo: false } });
    const demoLender = await db.lender.create({ data: { slug: `${key}-demo`, name: key, type: 'BANK', isDemo: true } });
    const now = new Date(); const stale = new Date(now.getTime()-40*86400000);
    for (const kind of ['public', 'draft', 'stale', 'demo', 'demo-lender'] as const) {
      const product = await db.loanProduct.create({ data: { slug: `${key}-${kind}`, name: `${key} ${kind}`, description: 'Temporary local test record', lenderId: kind === 'demo-lender' ? demoLender.id : lender.id, categoryId: category.id, status: kind === 'draft' || kind === 'demo' ? 'DRAFT' : 'PUBLISHED', isDemo: kind === 'demo', minAmount: '10000', maxAmount: '100000', minTenureMonths: 6, maxTenureMonths: 24 } });
      const when = kind === 'stale' ? stale : now;
      const source = await db.productSource.create({ data: { productId: product.id, url: 'https://example.test/product', status: 'VERIFIED', observedAt: when, verifiedAt: when } });
      if (kind === 'public') {
        productId = product.id;
        await db.rateSnapshot.create({ data: { productId, sourceId: source.id, minAnnualRate: '12', maxAnnualRate: '14', effectiveAt: now, observedAt: now } });
      }
    }
    cookieA = `${ACCESS}=${(await auth.googleLogin({ subject: randomUUID(), email: emailA, name: 'Marketplace A' })).access}`;
    cookieB = `${ACCESS}=${(await auth.googleLogin({ subject: randomUUID(), email: emailB, name: 'Marketplace B' })).access}`;
  });
  afterAll(async () => { try { if (db) {
    await db.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
    await db.rateSnapshot.deleteMany({ where: { product: { slug: { startsWith: key } } } });
    await db.loanProduct.deleteMany({ where: { slug: { startsWith: key } } });
    await db.lender.deleteMany({ where: { slug: { in: [key, `${key}-demo`] } } });
  } } finally { if (app) await app.close(); } });
  it('validates filters, hides stale/draft/demo products, serializes rates and paginates', async () => {
    const server = app.getHttpServer();
    const result = await request(server).get('/api/v1/marketplace/products').query({ q: key, amount: 50000, tenure: 12, page: 1, limit: 1 }).expect(200);
    expect(result.body.data.total).toBe(1);
    expect(result.body.data.items[0]).toMatchObject({ id: productId, rate: { min: '12', max: '14' } });
    await request(server).get('/api/v1/marketplace/products').query({ limit: 100 }).expect(400);
    await request(server).get('/api/v1/marketplace/products').query({ role: 'ADMIN' }).expect(400);
    const empty = await request(server).get('/api/v1/marketplace/products').query({ q: key, amount: 200000 }).expect(200);
    expect(empty.body.data.total).toBe(0);
    for (const kind of ['draft','stale','demo','demo-lender']) await request(server).get(`/api/v1/marketplace/products/${key}-${kind}`).expect(404);
    await request(server).get(`/api/v1/marketplace/products/${key}-public`).expect(200);
  });
  it('requires login and trusted origin, preserves owner isolation, saves idempotently, removes safely', async () => {
    const server = app.getHttpServer(); const url = `/api/v1/saved-loans/${productId}`;
    await request(server).get('/api/v1/saved-loans').expect(401);
    await request(server).put(url).set('Cookie',cookieA).set('Origin','https://invalid.example').expect(403);
    for (let i=0; i<2; i++) await request(server).put(url).set('Cookie',cookieA).set('Origin',origin).expect(200);
    const a = await request(server).get('/api/v1/saved-loans').set('Cookie',cookieA).expect(200);
    expect(a.body.data.total).toBe(1); expect(a.body.data.items[0].productId).toBe(productId);
    const b = await request(server).get('/api/v1/saved-loans').set('Cookie',cookieB).expect(200);
    expect(b.body.data.total).toBe(0);
    await request(server).delete(url).set('Cookie',cookieB).set('Origin',origin).expect(200);
    expect((await request(server).get(url).set('Cookie',cookieA).expect(200)).body.data.saved).toBe(true);
    await db.loanProduct.update({ where: { id: productId }, data: { status: 'ARCHIVED' } });
    expect((await request(server).get('/api/v1/saved-loans').set('Cookie',cookieA).expect(200)).body.data.items[0].product).toBeNull();
    await request(server).delete(url).set('Cookie',cookieA).set('Origin',origin).expect(200);
    expect((await request(server).get(url).set('Cookie',cookieA).expect(200)).body.data.saved).toBe(false);
  });
});
