import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import * as nodemailer from 'nodemailer';

export interface EmailJobPayload {
  to: string;
  subject: string;
  html: string;
}

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private redis: Redis | null = null;
  private transporter: nodemailer.Transporter | null = null;
  private workerTimer: NodeJS.Timeout | null = null;
  private readonly queueKey = 'peer_review:email_queue';

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    const redisUrl = this.config.get<string>('REDIS_URL', 'redis://localhost:6379');
    try {
      this.redis = new Redis(redisUrl, { maxRetriesPerRequest: 2, lazyConnect: true });
      this.redis.on('error', (err) => this.logger.warn(`Redis error: ${err.message}`));
    } catch (err) {
      this.logger.warn(`Redis disabled: ${(err as Error).message}`);
    }

    const smtpHost = this.config.get<string>('SMTP_HOST');
    if (smtpHost) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(this.config.get<string>('SMTP_PORT', '1025')),
        secure: false,
        auth: this.config.get<string>('SMTP_USER')
          ? {
              user: this.config.get<string>('SMTP_USER'),
              pass: this.config.get<string>('SMTP_PASS'),
            }
          : undefined,
      });
    }

    this.workerTimer = setInterval(() => {
      void this.processNextEmailJob();
    }, 2000);
  }

  onModuleDestroy() {
    if (this.workerTimer) clearInterval(this.workerTimer);
    if (this.redis) void this.redis.quit();
  }

  async enqueueEmail(payload: EmailJobPayload): Promise<void> {
    if (!this.redis) {
      throw new Error('Redis queue is not initialized');
    }
    await this.redis.rpush(this.queueKey, JSON.stringify(payload));
  }

  async checkHealth(): Promise<{ ok: boolean; error?: string }> {
    if (!this.redis) return { ok: false, error: 'Redis client not initialized' };
    try {
      const pong = await this.redis.ping();
      return { ok: pong === 'PONG' };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  private async processNextEmailJob() {
    if (!this.redis) return;
    try {
      const raw = await this.redis.lpop(this.queueKey);
      if (!raw) return;
      const job = JSON.parse(raw) as EmailJobPayload;
      await this.sendEmailNow(job);
    } catch {
      // ignore transient poll error
    }
  }

  private async sendEmailNow(payload: EmailJobPayload) {
    if (!this.transporter) {
      this.logger.log(`[DEV EMAIL] To=${payload.to} Subject="${payload.subject}"`);
      return;
    }
    try {
      await this.transporter.sendMail({
        from: this.config.get<string>('SMTP_FROM', 'noreply@academic-review.local'),
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
      });
    } catch (err) {
      this.logger.warn(`SMTP send failed for ${payload.to}: ${(err as Error).message}`);
    }
  }
}
