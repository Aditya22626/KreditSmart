import { apiEnv } from '../config/api-env';

export function authEnv() {
  const base = apiEnv();
  const secret = process.env.AUTH_JWT_SECRET ?? '';
  if (!/^[a-f0-9]{64,}$/i.test(secret)) throw new Error('AUTH_JWT_SECRET must be at least 32 random bytes encoded as hex');
  const web = process.env.AUTH_WEB_ORIGIN ?? 'http://localhost:3000';
  const api = process.env.AUTH_API_ORIGIN ?? 'http://localhost:4000';
  for (const value of [web, api]) {
    const url = new URL(value);
    if (url.origin !== value || !['http:', 'https:'].includes(url.protocol)) throw new Error('Auth origin must be an exact HTTP(S) origin');
    if (base.mode === 'production' && url.protocol !== 'https:') throw new Error('Auth requires HTTPS in production');
  }
  if (!base.origins.includes(web)) throw new Error('AUTH_WEB_ORIGIN must be in API_CORS_ORIGINS');
  const googleId = process.env.GOOGLE_CLIENT_ID ?? '';
  const googleSecret = process.env.GOOGLE_CLIENT_SECRET ?? '';
  if (Boolean(googleId) !== Boolean(googleSecret)) throw new Error('Configure both Google credentials or neither');
  const smtpHost = process.env.SMTP_HOST ?? '127.0.0.1';
  const smtpPort = Number(process.env.SMTP_PORT ?? 1025);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) throw new Error('Invalid SMTP_PORT');
  const smtpUser = process.env.SMTP_USER ?? '';
  const smtpPass = process.env.SMTP_PASS ?? '';
  if (Boolean(smtpUser) !== Boolean(smtpPass)) throw new Error('Configure both SMTP credentials or neither');
  if (base.mode === 'production' && (!smtpUser || !process.env.SMTP_FROM)) throw new Error('Production requires authenticated SMTP and sender');
  return { secret, web, api, secure: base.mode === 'production' || api.startsWith('https:'), googleId, googleSecret,
    smtpHost, smtpPort, smtpUser, smtpPass, smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpFrom: process.env.SMTP_FROM ?? 'KreditSmart <no-reply@kreditsmart.test>', production: base.mode === 'production' };
}
