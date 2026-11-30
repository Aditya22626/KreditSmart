import { Injectable, NotFoundException, UnauthorizedException, ConflictException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { authEnv } from './auth-env';
import { opaqueToken } from './auth.crypto';
import { cookieOptions, readCookie, STATE, VERIFIER, ACCESS, setSessionCookies } from './auth.cookies';
import { AuthService, type Principal } from './auth.service';
const path = '/api/v1/auth/google';
const LINK = 'ks_oauth_link';
function equal(a: string, b: string) { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); }
@Injectable()
export class GoogleService {
  constructor(private readonly auth: AuthService) {}
  private authorization(res: Response, state: string, intent?: string) {
    const env = authEnv();
    if (!env.googleId) throw new NotFoundException();
    const verifier = opaqueToken();
    const options = { ...cookieOptions(path), maxAge: 300000 };
    res.cookie(STATE, state, options);
    res.cookie(VERIFIER, verifier, options);
    if (intent) res.cookie(LINK, intent, options); else res.clearCookie(LINK, cookieOptions(path));
    const params = new URLSearchParams({ client_id: env.googleId, redirect_uri: `${env.api}${path}/callback`, response_type: 'code', scope: 'openid email profile', state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', prompt: 'select_account' });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }
  start(res: Response) { res.redirect(this.authorization(res, `login.${opaqueToken()}`)); }
  async startLink(p: Principal, password: string, res: Response) {
    if (!authEnv().googleId) throw new NotFoundException();
    const state = `link.${opaqueToken()}`;
    const intent = await this.auth.beginGoogleLink(p, password, state);
    return { url: this.authorization(res, state, intent) };
  }
  async callback(req: Request, res: Response) {
    const env = authEnv();
    const state = readCookie(req, STATE); const verifier = readCookie(req, VERIFIER); const intent = readCookie(req, LINK);
    const linking = state?.startsWith('link.') === true;
    for (const name of [STATE, VERIFIER, LINK]) res.clearCookie(name, cookieOptions(path));
    let stage = 'state-validation';
    try {
      if (!env.googleId || !state || !verifier || !/^(login|link)\.[A-Za-z0-9_-]{43}$/.test(state) || typeof req.query.state !== 'string' || !equal(state, req.query.state) || typeof req.query.code !== 'string' || (linking && !intent)) throw new UnauthorizedException();
      stage = 'token-exchange';
      const redirect = `${env.api}${path}/callback`;
      const client = new OAuth2Client(env.googleId, env.googleSecret, redirect);
      const { tokens } = await client.getToken({ code: req.query.code, codeVerifier: verifier, redirect_uri: redirect });
      if (!tokens.id_token) throw new UnauthorizedException();
      stage = 'identity-verification';
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: env.googleId });
      const user = ticket.getPayload();
      if (!user?.sub || !user.email || !user.email_verified || !(user.email.toLowerCase().endsWith('@gmail.com') || user.hd)) throw new UnauthorizedException();
      stage = 'account-and-session';
      if (linking) {
        const principal = await this.auth.authenticate(readCookie(req, ACCESS));
        await this.auth.finishGoogleLink(principal, intent!, state, { subject: user.sub, email: user.email });
        res.redirect(`${env.web}/dashboard/profile?google=linked`); return;
      }
      const session = await this.auth.googleLogin({ subject: user.sub, email: user.email, name: user.name ?? 'Google user' });
      setSessionCookies(res, session.access, session.refresh, session.expiresAt);
      res.redirect(`${env.web}/dashboard`);
    } catch (error: unknown) {
      if (!env.production) console.error('[Google OAuth Error]', { stage, name: error instanceof Error ? error.name : 'UnknownError' });
      const result = error instanceof ConflictException ? 'conflict' : 'failed';
      res.redirect(linking ? `${env.web}/dashboard/profile?google=failed` : `${env.web}/login?google=${result}`);
    }
  }
}
