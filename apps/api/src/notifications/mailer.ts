import { Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(email: OutgoingEmail): Promise<void>;
  close(): void;
}

export const MAILER = Symbol('MAILER');

/** Sends through any SMTP server: Mailpit locally, a provider in production. */
export class SmtpMailer implements Mailer {
  private readonly transport: Transporter;

  constructor(
    url: string,
    private readonly from: string,
  ) {
    this.transport = createTransport(url);
  }

  async send(email: OutgoingEmail): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...email });
  }

  close(): void {
    this.transport.close();
  }
}

/** For a machine with no mail server: says what would have been sent. */
export class LogMailer implements Mailer {
  private readonly logger = new Logger('Email');

  async send(email: OutgoingEmail): Promise<void> {
    this.logger.log(`To ${email.to}: ${email.subject}`);
  }

  close(): void {}
}

/** Keeps sent email in memory, for tests. Set `failNext` to simulate an outage. */
export class MemoryMailer implements Mailer {
  readonly sent: OutgoingEmail[] = [];
  failNext = 0;

  async send(email: OutgoingEmail): Promise<void> {
    if (this.failNext > 0) {
      this.failNext -= 1;
      throw new Error('Mail server did not answer');
    }
    this.sent.push(email);
  }

  close(): void {}
}
