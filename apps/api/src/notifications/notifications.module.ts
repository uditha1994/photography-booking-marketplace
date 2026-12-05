import { Module } from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import { LogMailer, MAILER, MemoryMailer, SmtpMailer } from './mailer.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  providers: [
    {
      provide: MAILER,
      inject: [ENV],
      useFactory: (env: Env) => {
        if (env.NODE_ENV === 'test') return new MemoryMailer();
        if (env.SMTP_URL) return new SmtpMailer(env.SMTP_URL, env.MAIL_FROM);
        return new LogMailer();
      },
    },
    NotificationsService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
