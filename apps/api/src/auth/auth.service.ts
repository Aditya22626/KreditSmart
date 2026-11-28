import { Injectable, UnauthorizedException, BadRequestException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../database/prisma.service';
import { authEnv } from './auth-env';
import { AuthMail } from './auth.mail';
import { opaqueToken, tokenHash, passwordHash, passwordMatches } from './auth.crypto';
import { ACCESS_MS, SESSION_MS } from './auth.cookies';
import type { LoginDto, RegisterDto } from './auth.dto';
import type { AuthActionPurpose } from '../generated/prisma/enums';

export const publicUser = { id: true, email: true, displayName: true, role: true, emailVerifiedAt: true, createdAt: true } as const;
export type Principal = { userId: string; sessionId: string; role: 'USER' | 'ADMIN' };
const normalized = (email: string) => email.trim().toLowerCase();
const uniqueError = (e: unknown) => typeof e === 'object' && e !== null && 'code' in e && e.code === 'P2002';
const issuer = 'kreditsmart-api';
const audience = 'kreditsmart-web';
@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;
  constructor(private readonly db: PrismaService, private readonly jwt: JwtService, private readonly mail: AuthMail) {}
  async register(dto: RegisterDto) {
    const email = normalized(dto.email);
    const hash = await passwordHash(dto.password);
    let id: string;
    try {
      const user = await this.db.user.create({ data: { email, displayName: dto.displayName.trim(), passwordHash: hash }, select: { id: true } });
      id = user.id;
    } catch (e) { if (uniqueError(e)) return { accepted: true }; throw e; }
    await this.issueAction(id, email, 'VERIFY_EMAIL');
    return { accepted: true };
  }
  private async issueAction(userId: string, email: string, purpose: AuthActionPurpose) {
    const token = opaqueToken();
    const ttl = purpose === 'VERIFY_EMAIL' ? 86400000 : 1800000;
    await this.db.authActionToken.create({ data: { userId, purpose, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + ttl) } });
    await this.mail.send(email, purpose, token);
  }
  async requestAction(email: string, purpose: AuthActionPurpose) {
    const user = await this.db.user.findUnique({ where: { email: normalized(email) } });
    if (user?.status === 'ACTIVE' && user.passwordHash && (purpose === 'VERIFY_EMAIL' ? !user.emailVerifiedAt : !!user.emailVerifiedAt)) {
      await this.issueAction(user.id, user.email, purpose);
    }
    return { accepted: true };
  }
  async consumeAction(token: string, purpose: AuthActionPurpose, password?: string) {
    const now = new Date();
    const hash = purpose === 'RESET_PASSWORD' && password !== undefined ? await passwordHash(password) : undefined;
    await this.db.$transaction(async tx => {
      const row = await tx.authActionToken.findUnique({ where: { tokenHash: tokenHash(token) }, include: { user: true } });
      if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt <= now || row.user.status !== 'ACTIVE') throw new BadRequestException();
      if (purpose === 'VERIFY_EMAIL' && (!password || !row.user.passwordHash || !(await passwordMatches(row.user.passwordHash, password)))) throw new BadRequestException();
      // Serialize competing actions for the same account using a row update before consuming the token.
      const locked = await tx.user.updateMany({ where: { id: row.userId, status: 'ACTIVE' }, data: { updatedAt: now } });
      if (!locked.count) throw new BadRequestException();
      const consumed = await tx.authActionToken.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (!consumed.count) throw new BadRequestException();
      if (purpose === 'VERIFY_EMAIL') {
        await tx.user.updateMany({ where: { id: row.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } });
      } else {
        if (!hash) throw new BadRequestException();
        await tx.user.update({ where: { id: row.userId }, data: { passwordHash: hash } });
        await tx.authSession.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: now } });
      }
      await tx.authActionToken.updateMany({ where: { userId: row.userId, purpose, usedAt: null }, data: { usedAt: now } });
    });
    return { completed: true };
  }
  async login(dto: LoginDto) {
    const user = await this.db.user.findUnique({ where: { email: normalized(dto.email) } });
    const hash = user?.passwordHash ?? await (this.dummyHash ??= passwordHash(opaqueToken()));
    const match = await passwordMatches(hash, dto.password);
    if (!user?.passwordHash || !match || user.status !== 'ACTIVE' || !user.emailVerifiedAt) throw new UnauthorizedException();
    return this.db.$transaction(async tx => {
      const locked = await tx.user.updateMany({ where: { id: user.id, passwordHash: user.passwordHash, status: 'ACTIVE' }, data: { updatedAt: new Date() } });
      if (!locked.count) throw new UnauthorizedException();
      const refresh = opaqueToken();
      const expiresAt = new Date(Date.now() + SESSION_MS);
      const row = await tx.authSession.create({ data: { userId: user.id, tokenHash: tokenHash(refresh), expiresAt } });
      return this.tokens(row.userId, row.id, refresh, row.expiresAt);
    });
  }
  async googleLogin(identity: { subject: string; email: string; name: string }) {
    const userId = await this.db.$transaction(async tx => {
      const existing = await tx.authIdentity.findUnique({ where: { provider_providerSubject: { provider: 'google', providerSubject: identity.subject } }, include: { user: true } });
      if (existing) {
        if (existing.user.status !== 'ACTIVE' || !existing.user.emailVerifiedAt || existing.user.email !== normalized(identity.email)) throw new UnauthorizedException();
        return existing.userId;
      }
      // Never silently link a Google identity to an existing password account.
      const email = normalized(identity.email);
      if (await tx.user.findUnique({ where: { email } })) throw new ConflictException();
      const user = await tx.user.create({ data: { email, displayName: identity.name.slice(0, 120), emailVerifiedAt: new Date(), identities: { create: { provider: 'google', providerSubject: identity.subject } } } });
      return user.id;
    }).catch(e => { if (uniqueError(e)) throw new ConflictException(); throw e; });
    return this.newSession(userId);
  }
  private async newSession(userId: string) {
    const refresh = opaqueToken();
    const row = await this.db.authSession.create({ data: { userId, tokenHash: tokenHash(refresh), expiresAt: new Date(Date.now() + SESSION_MS) } });
    return this.tokens(userId, row.id, refresh, row.expiresAt);
  }
  private async tokens(userId: string, sessionId: string, refresh: string, expiresAt: Date) {
    const access = await this.jwt.signAsync({ sub: userId, sid: sessionId }, { secret: authEnv().secret, algorithm: 'HS256', issuer, audience, expiresIn: ACCESS_MS / 1000 });
    return { access, refresh, expiresAt };
  }
  async refresh(token?: string) {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new UnauthorizedException();
    const oldHash = tokenHash(token);
    const now = new Date();
    const row = await this.db.authSession.findUnique({ where: { tokenHash: oldHash }, include: { user: true } });
    if (!row || row.revokedAt || row.expiresAt <= now || row.user.status !== 'ACTIVE' || !row.user.emailVerifiedAt) throw new UnauthorizedException();
    const refresh = opaqueToken();
    const changed = await this.db.authSession.updateMany({ where: { id: row.id, tokenHash: oldHash, revokedAt: null, expiresAt: { gt: now } }, data: { tokenHash: tokenHash(refresh) } });
    if (!changed.count) throw new UnauthorizedException();
    return this.tokens(row.userId, row.id, refresh, row.expiresAt);
  }
  async authenticate(token?: string): Promise<Principal> {
    if (!token || token.length > 2048) throw new UnauthorizedException();
    let claims: { sub: string; sid: string };
    try { claims = await this.jwt.verifyAsync(token, { secret: authEnv().secret, algorithms: ['HS256'], issuer, audience }); }
    catch { throw new UnauthorizedException(); }
    if (typeof claims.sub !== 'string' || typeof claims.sid !== 'string') throw new UnauthorizedException();
    const session = await this.db.authSession.findUnique({ where: { id: claims.sid }, include: { user: true } });
    if (!session || session.userId !== claims.sub || session.revokedAt || session.expiresAt <= new Date() || session.user.status !== 'ACTIVE' || !session.user.emailVerifiedAt) throw new UnauthorizedException();
    return { userId: session.userId, sessionId: session.id, role: session.user.role };
  }
  async logout(refresh?: string, access?: string) {
    if (refresh) await this.db.authSession.updateMany({ where: { tokenHash: tokenHash(refresh), revokedAt: null }, data: { revokedAt: new Date() } });
    if (access) {
      const principal = await this.authenticate(access).catch(e => { if (e instanceof UnauthorizedException) return null; throw e; });
      if (principal) await this.revoke(principal, principal.sessionId);
    }
    return { completed: true };
  }
  me(p: Principal) { return this.db.user.findUniqueOrThrow({ where: { id: p.userId }, select: publicUser }); }
  async sessions(p: Principal) {
    const rows = await this.db.authSession.findMany({ where: { userId: p.userId, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' }, select: { id: true, createdAt: true, expiresAt: true } });
    return rows.map(row => ({ ...row, current: row.id === p.sessionId }));
  }
  async revoke(p: Principal, id: string) {
    await this.db.authSession.updateMany({ where: { id, userId: p.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    return { completed: true };
  }
}
