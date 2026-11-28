import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { authEnv } from './auth-env';
@Injectable()
export class AuthMail {
  async send(email: string, purpose: 'VERIFY_EMAIL' | 'RESET_PASSWORD', token: string): Promise<void> {
    const env = authEnv();
    const verify = purpose === 'VERIFY_EMAIL';
    const link = `${env.web}/${verify ? 'verify-email' : 'reset-password'}#token=${encodeURIComponent(token)}`;
    const transport = createTransport({ host: env.smtpHost, port: env.smtpPort, secure: env.smtpSecure,
      requireTLS: env.production && !env.smtpSecure,
      ...(env.smtpUser ? { auth: { user: env.smtpUser, pass: env.smtpPass } } : {}),
      connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000 });
    try {
      await transport.sendMail({ from: env.smtpFrom, to: email,
        subject: verify ? 'Verify your KreditSmart email' : 'Reset your KreditSmart password',
        text: `Only continue if you personally requested this action.\n\n${link}\n\nThis single-use link expires in ${verify ? '24 hours' : '30 minutes'}. ${verify ? 'You will need the password you chose when registering. ' : ''}If you did not request it, ignore this message.` });
    } catch { throw new ServiceUnavailableException('Email delivery unavailable'); }
    finally { transport.close(); }
  }
}
