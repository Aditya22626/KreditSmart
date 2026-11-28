import type { Request, Response, CookieOptions } from 'express';
import { authEnv } from './auth-env';
export const ACCESS_MS = 10 * 60 * 1000;
export const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
export const ACCESS = 'ks_access';
export const REFRESH = 'ks_refresh';
export const STATE = 'ks_oauth_state';
export const VERIFIER = 'ks_oauth_verifier';
export function readCookie(req: Request, name: string): string | undefined {
  const matches = (req.headers.cookie ?? '').split(';').map(v => v.trim()).filter(v => v.startsWith(`${name}=`));
  if (matches.length !== 1) return undefined;
  try { return decodeURIComponent(matches[0].slice(name.length + 1)); } catch { return undefined; }
}
export function cookieOptions(path = '/api/v1'): CookieOptions {
  return { httpOnly: true, secure: authEnv().secure, sameSite: 'lax', path };
}
export function setSessionCookies(res: Response, access: string, refresh: string, expiresAt: Date) {
  res.cookie(ACCESS, access, { ...cookieOptions(), maxAge: ACCESS_MS });
  res.cookie(REFRESH, refresh, { ...cookieOptions(), maxAge: Math.max(0, expiresAt.getTime() - Date.now()) });
}
export function clearSessionCookies(res: Response) {
  res.clearCookie(ACCESS, cookieOptions()); res.clearCookie(REFRESH, cookieOptions());
}
