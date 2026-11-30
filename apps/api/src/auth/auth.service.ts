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
    if (user?.status === 'ACTIVE' && (purpose === 'VERIFY_EMAIL' ? !!user.passwordHash && !user.emailVerifiedAt : !!user.emailVerifiedAt)) {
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
    return this.db.$transaction(async tx => {
      const email = normalized(identity.email);
      const existing = await tx.authIdentity.findUnique({ where: { provider_providerSubject: { provider: 'google', providerSubject: identity.subject } }, include: { user: true } });
      let userId: string;
      if (existing) {
        const locked = await tx.user.updateMany({ where: { id: existing.userId, status: 'ACTIVE', email, emailVerifiedAt: { not: null } }, data: { updatedAt: new Date() } });
        if (!locked.count || !(await tx.authIdentity.findUnique({ where: { id: existing.id } }))) throw new UnauthorizedException();
        userId = existing.userId;
      } else {
        // Explicit linking is required even for a verified matching email.
        if (await tx.user.findUnique({ where: { email } })) throw new ConflictException();
        const user = await tx.user.create({ data: { email, displayName: identity.name.slice(0, 120), emailVerifiedAt: new Date(), identities: { create: { provider: 'google', providerSubject: identity.subject } } } });
        userId = user.id;
      }
      const refresh = opaqueToken();
      const row = await tx.authSession.create({ data: { userId, tokenHash: tokenHash(refresh), expiresAt: new Date(Date.now() + SESSION_MS) } });
      return this.tokens(userId, row.id, refresh, row.expiresAt);
    }).catch(e => { if (uniqueError(e)) throw new ConflictException(); throw e; });
  }
  async methods(p: Principal) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id: p.userId }, select: { passwordHash: true, identities: { where: { provider: 'google' }, select: { id: true } } } });
    return { password: !!user.passwordHash, google: user.identities.length > 0, googleEnabled: !!authEnv().googleId };
  }
  private async confirmedPassword(p: Principal, password: string) {
    const user = await this.db.user.findUnique({ where: { id: p.userId } });
    if (!user?.passwordHash || user.status !== 'ACTIVE' || !user.emailVerifiedAt || !(await passwordMatches(user.passwordHash, password))) throw new BadRequestException('Password confirmation failed');
    return user.passwordHash;
  }
  async beginGoogleLink(p: Principal, password: string, state: string) {
    const hash = await this.confirmedPassword(p, password);
    if ((await this.methods(p)).google) throw new ConflictException();
    // Separate audience from access JWTs. The intent is bound to the session, state and current password version.
    return this.jwt.signAsync({ sub: p.userId, sid: p.sessionId, state, version: tokenHash(hash) }, { secret: authEnv().secret, algorithm: 'HS256', issuer, audience: 'kreditsmart-google-link', expiresIn: 300 });
  }
  async finishGoogleLink(p: Principal, intent: string, state: string, identity: { subject: string; email: string }) {
    let claims: { sub: string; sid: string; state: string; version: string };
    try { claims = await this.jwt.verifyAsync(intent, { secret: authEnv().secret, algorithms: ['HS256'], issuer, audience: 'kreditsmart-google-link' }); }
    catch { throw new UnauthorizedException(); }
    if (claims.sub !== p.userId || claims.sid !== p.sessionId || claims.state !== state) throw new UnauthorizedException();
    await this.db.$transaction(async tx => {
      const user = await tx.user.findUnique({ where: { id: p.userId } });
      if (!user?.passwordHash || tokenHash(user.passwordHash) !== claims.version || user.email !== normalized(identity.email)) throw new UnauthorizedException();
      const now = new Date();
      const locked = await tx.user.updateMany({ where: { id: p.userId, passwordHash: user.passwordHash, email: normalized(identity.email), emailVerifiedAt: { not: null }, status: 'ACTIVE' }, data: { updatedAt: now } });
      if (!locked.count) throw new UnauthorizedException();
      const session = await tx.authSession.findFirst({ where: { id: p.sessionId, userId: p.userId, revokedAt: null, expiresAt: { gt: now } } });
      if (!session) throw new UnauthorizedException();
      if (await tx.authIdentity.findFirst({ where: { OR: [{ userId: p.userId, provider: 'google' }, { provider: 'google', providerSubject: identity.subject }] } })) throw new ConflictException();
      await tx.authIdentity.create({ data: { userId: p.userId, provider: 'google', providerSubject: identity.subject } });
    }).catch(e => { if (uniqueError(e)) throw new ConflictException(); throw e; });
    return { completed: true };
  }
  async changePassword(p: Principal, current: string, replacement: string) {
    const old = await this.confirmedPassword(p, current);
    if (current === replacement) throw new BadRequestException();
    const hash = await passwordHash(replacement);
    return this.credentialMutation(p, old, 'password', hash);
  }
  async unlinkGoogle(p: Principal, password: string) {
    const old = await this.confirmedPassword(p, password);
    return this.credentialMutation(p, old, 'unlink');
  }
  private async credentialMutation(p: Principal, old: string, kind: 'password' | 'unlink', replacement?: string) {
    const now = new Date();
    await this.db.$transaction(async tx => {
      const locked = await tx.user.updateMany({ where: { id: p.userId, passwordHash: old, status: 'ACTIVE', emailVerifiedAt: { not: null } }, data: { updatedAt: now } });
      if (!locked.count) throw new UnauthorizedException();
      if (!(await tx.authSession.findFirst({ where: { id: p.sessionId, userId: p.userId, revokedAt: null, expiresAt: { gt: now } } }))) throw new UnauthorizedException();
      if (kind === 'password') {
        await tx.user.update({ where: { id: p.userId }, data: { passwordHash: replacement! } });
        await tx.authActionToken.updateMany({ where: { userId: p.userId, usedAt: null }, data: { usedAt: now } });
      } else {
        const removed = await tx.authIdentity.deleteMany({ where: { userId: p.userId, provider: 'google' } });
        if (!removed.count) throw new BadRequestException();
      }
      await tx.authSession.updateMany({ where: { userId: p.userId, revokedAt: null }, data: { revokedAt: now } });
    });
    return { completed: true };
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
