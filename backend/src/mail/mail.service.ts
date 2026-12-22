import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

export type MailResult = { sent: true } | { sent: false; reason: 'not_configured' | 'no_address' | 'failed' };

export interface StaffLogin {
  to?: string;
  name: string;
  username: string;
  phone?: string;
  password: string;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport?: Transporter;
  private readonly from?: string;
  private readonly appUrl: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    const user = config.get<string>('SMTP_USER');
    const port = Number(config.get('SMTP_PORT') || 465);
    this.appUrl = config.get<string>('APP_URL') || 'http://localhost:5173';
    this.from = config.get<string>('MAIL_FROM') || user;
    if (!host || !this.from) {
      this.logger.warn('SMTP is not set up in .env, so staff logins are not emailed');
      return;
    }
    this.transport = createTransport({
      host,
      port,
      secure: port === 465,
      auth: user ? { user, pass: config.get<string>('SMTP_PASS') } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  /** Never throws: a failed email must not undo the staff account. */
  async sendStaffLogin(login: StaffLogin): Promise<MailResult> {
    if (!this.transport) return { sent: false, reason: 'not_configured' };
    if (!login.to) return { sent: false, reason: 'no_address' };

    const rows: [string, string][] = [
      ['Username', login.username],
      ...(login.phone ? [['Phone', login.phone] as [string, string]] : []),
      ['Password', login.password],
    ];
    try {
      await this.transport.sendMail({
        from: this.from,
        to: login.to,
        subject: 'Your Yasir Town CRM login',
        text: [
          `Assalam-o-Alaikum ${login.name},`,
          'Your CRM account is ready. Log in with your username or phone number.',
          rows.map(([label, value]) => `${label}: ${value}`).join('\n'),
          `Open the CRM: ${this.appUrl}`,
          'Do not share this password with anyone.',
        ].join('\n\n'),
        html: `<div style="font:16px/1.6 Arial,sans-serif;color:#10231c;max-width:480px">
<p>Assalam-o-Alaikum <b>${escapeHtml(login.name)}</b>,</p>
<p>Your CRM account is ready. Log in with your username or phone number.</p>
<table style="background:#f4f7f5;border-radius:12px;padding:12px 16px">${rows
          .map(([label, value]) => `<tr><td style="color:#5d6f68;padding-right:16px">${label}</td><td><b>${escapeHtml(value)}</b></td></tr>`)
          .join('')}</table>
<p><a href="${escapeHtml(this.appUrl)}" style="display:inline-block;background:#0d5a42;color:#fff;padding:10px 20px;border-radius:10px;text-decoration:none">Open the CRM</a></p>
<p style="color:#5d6f68">Do not share this password with anyone.</p></div>`,
      });
      return { sent: true };
    } catch (error) {
      this.logger.error(`Staff login email failed: ${(error as Error).message}`);
      return { sent: false, reason: 'failed' };
    }
  }
}
