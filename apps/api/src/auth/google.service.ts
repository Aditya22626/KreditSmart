import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { OAuth2Client } from 'google-auth-library';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

import { authEnv } from './auth-env';
import { opaqueToken } from './auth.crypto';

import {
  cookieOptions,
  readCookie,
  STATE,
  VERIFIER,
  setSessionCookies,
} from './auth.cookies';

import { AuthService } from './auth.service';

const path = '/api/v1/auth/google';

function equal(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);

  return x.length === y.length && timingSafeEqual(x, y);
}

@Injectable()
export class GoogleService {
  constructor(private readonly auth: AuthService) {}

  start(res: Response) {
    const env = authEnv();

    if (!env.googleId) {
      throw new NotFoundException();
    }

    const state = opaqueToken();
    const verifier = opaqueToken();

    res.cookie(STATE, state, {
      ...cookieOptions(path),
      maxAge: 600000,
    });

    res.cookie(VERIFIER, verifier, {
      ...cookieOptions(path),
      maxAge: 600000,
    });

    const params = new URLSearchParams({
      client_id: env.googleId,
      redirect_uri: `${env.api}${path}/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: createHash('sha256')
        .update(verifier)
        .digest('base64url'),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });

    res.redirect(
      `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
    );
  }

  async callback(req: Request, res: Response) {
    const env = authEnv();

    const state = readCookie(req, STATE);
    const verifier = readCookie(req, VERIFIER);

    res.clearCookie(STATE, cookieOptions(path));
    res.clearCookie(VERIFIER, cookieOptions(path));

    let stage = 'state-validation';

    try {
      if (
        !env.googleId ||
        !state ||
        !verifier ||
        typeof req.query.state !== 'string' ||
        !equal(state, req.query.state) ||
        typeof req.query.code !== 'string'
      ) {
        throw new UnauthorizedException();
      }

      stage = 'token-exchange';

      const redirect = `${env.api}${path}/callback`;

      const client = new OAuth2Client(
        env.googleId,
        env.googleSecret,
        redirect,
      );

      const { tokens } = await client.getToken({
        code: req.query.code,
        codeVerifier: verifier,
        redirect_uri: redirect,
      });

      if (!tokens.id_token) {
        throw new UnauthorizedException();
      }

      stage = 'identity-verification';

      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token,
        audience: env.googleId,
      });

      const user = ticket.getPayload();

      if (
        !user?.sub ||
        !user.email ||
        !user.email_verified ||
        !(
          user.email.toLowerCase().endsWith('@gmail.com') ||
          user.hd
        )
      ) {
        throw new UnauthorizedException();
      }

      stage = 'account-and-session';

      const session = await this.auth.googleLogin({
        subject: user.sub,
        email: user.email,
        name: user.name ?? 'Google user',
      });

      stage = 'session-cookies';

      setSessionCookies(
        res,
        session.access,
        session.refresh,
        session.expiresAt,
      );

      res.redirect(`${env.web}/dashboard`);
    } catch (error: unknown) {
      if (!env.production) {
        console.error('[Google OAuth Error]', {
          stage,
          name:
            error instanceof Error
              ? error.name
              : 'UnknownError',
        });
      }

      res.redirect(`${env.web}/login?google=failed`);
    }
  }
}