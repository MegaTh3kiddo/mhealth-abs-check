import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScanStatus } from '@prisma/client';
import Redis from 'ioredis';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { ClamavService } from '../storage/clamav.service';
import { StorageService } from '../storage/storage.service';

export interface EmailJobPayload {
  to: string;
  subject: string;
  html: string;
}

export interface ScanJobPayload {
  fileId: string;
  tenantId: string;
  attempt: number;
}

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private redis: Redis | null = null;
  private transporter: nodemailer.Transporter | null = null;
  private workerTimer: NodeJS.Timeout | null = null;
  private readonly emailQueueKey = 'peer_review:email_queue';
  private readonly scanQueueKey = 'peer_review:scan_queue';

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly clamav: ClamavService,
  ) {}

  onModuleInit() {
    const redisUrl = this.config.get<string>('REDIS_URL', 'redis://localhost:6379');
    this.redis = new Redis(redisUrl, { maxRetriesPerRequest: 3 });
    this.redis.on('error', (err) => this.logger.warn(`Redis error: ${err.message}`));

    const smtpHost = this.config.get<string>('SMTP_HOST');
    if (smtpHost) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number(this.config.get<string>('SMTP_PORT', '1025')),
        secure: this.config.get<string>('SMTP_SECURE', 'false') === 'true',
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
      void this.processNextScanJob();
    }, 1000);
  }

  onModuleDestroy() {
    if (this.workerTimer) clearInterval(this.workerTimer);
    if (this.redis) void this.redis.quit();
  }

  async enqueueEmail(payload: EmailJobPayload): Promise<void> {
    if (!this.redis) {
      throw new Error('Redis queue is not initialized');
    }
    await this.redis.rpush(this.emailQueueKey, JSON.stringify(payload));
  }

  async enqueueFileScan(fileId: string, tenantId: string, attempt = 1): Promise<void> {
    if (!this.redis) {
      throw new Error('Redis queue is not initialized');
    }
    await this.redis.rpush(this.scanQueueKey, JSON.stringify({ fileId, tenantId, attempt }));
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

  async processNextScanJob() {
    if (!this.redis) return;
    let raw: string | null = null;
    try {
      raw = await this.redis.lpop(this.scanQueueKey);
    } catch {
      return;
    }
    if (!raw) return;

    const job = JSON.parse(raw) as ScanJobPayload;
    const file = await this.prisma.articleFile.findUnique({ where: { id: job.fileId } });
    if (!file) return;

    await this.prisma.articleFile.update({
      where: { id: file.id },
      data: { scanStatus: ScanStatus.SCANNING },
    });

    try {
      const buffer = await this.storage.getObjectBuffer(file.storageKey);
      const result = await this.clamav.scanBuffer(buffer);

      if (result.clean) {
        await this.prisma.$transaction([
          this.prisma.articleFile.update({
            where: { id: file.id },
            data: {
              scanStatus: ScanStatus.CLEAN,
              isScanned: true,
              scanClean: true,
              scanEngine: 'ClamAV',
              scanDetail: result.rawResponse,
              scannedAt: new Date(),
            },
          }),
          this.prisma.fileScanLog.create({
            data: {
              fileId: file.id,
              tenantId: job.tenantId,
              status: ScanStatus.CLEAN,
              engine: 'ClamAV',
              attempts: job.attempt,
            },
          }),
        ]);
      } else {
        const quarantineKey = await this.storage.moveToQuarantine(file.storageKey, file.id);
        await this.prisma.$transaction([
          this.prisma.articleFile.update({
            where: { id: file.id },
            data: {
              scanStatus: ScanStatus.INFECTED,
              isScanned: true,
              scanClean: false,
              scanEngine: 'ClamAV',
              scanDetail: result.threatName || result.rawResponse,
              quarantineKey,
              scannedAt: new Date(),
            },
          }),
          this.prisma.fileScanLog.create({
            data: {
              fileId: file.id,
              tenantId: job.tenantId,
              status: ScanStatus.INFECTED,
              engine: 'ClamAV',
              threatName: result.threatName,
              attempts: job.attempt,
            },
          }),
          this.prisma.auditLog.create({
            data: {
              tenantId: job.tenantId,
              userId: file.uploadedById,
              action: 'FILE_QUARANTINED_MALWARE',
              entityType: 'ArticleFile',
              entityId: file.id,
              metadata: { threatName: result.threatName, quarantineKey },
            },
          }),
        ]);
      }
    } catch (err) {
      const errMsg = (err as Error).message;
      const maxAttempts = 3;
      await this.prisma.fileScanLog.create({
        data: {
          fileId: file.id,
          tenantId: job.tenantId,
          status: ScanStatus.FAILED,
          engine: 'ClamAV',
          attempts: job.attempt,
          errorMessage: errMsg,
        },
      });

      if (job.attempt < maxAttempts) {
        setTimeout(() => {
          void this.enqueueFileScan(job.fileId, job.tenantId, job.attempt + 1);
        }, 2000 * job.attempt);
      } else {
        await this.prisma.articleFile.update({
          where: { id: file.id },
          data: {
            scanStatus: ScanStatus.FAILED,
            isScanned: false,
            scanClean: false,
            scanEngine: 'ClamAV',
            scanDetail: errMsg,
          },
        });
      }
    }
  }

  private async processNextEmailJob() {
    if (!this.redis) return;
    try {
      const raw = await this.redis.lpop(this.emailQueueKey);
      if (!raw) return;
      const job = JSON.parse(raw) as EmailJobPayload;
      await this.sendEmailNow(job);
    } catch {
      // ignore transient poll error
    }
  }

  private async sendEmailNow(payload: EmailJobPayload) {
    if (!this.transporter) {
      this.logger.warn(`SMTP_HOST not configured; skipping email to ${payload.to}`);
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
