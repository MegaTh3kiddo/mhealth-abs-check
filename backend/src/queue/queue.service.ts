import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScanStatus } from '@prisma/client';
import Redis from 'ioredis';
import * as nodemailer from 'nodemailer';
import { decryptSecret, encryptSecret, escapeHtml, sanitizeEmailHeader, sha256Hex } from '../common/utils/crypto.util';
import { PrismaService } from '../prisma/prisma.service';
import { ClamavService } from '../storage/clamav.service';
import { StorageService } from '../storage/storage.service';

export type EmailEventType =
  | 'USER_CREATED'
  | 'ADMIN_PASSWORD_RESET'
  | 'AUTH_PASSWORD_RESET'
  | 'AUTH_VERIFICATION'
  | 'REVIEW_INVITATION'
  | 'REVIEW_REMINDER'
  | 'REVIEW_REOPENED'
  | 'EDITORIAL_DECISION'
  | 'ARTICLE_SUBMITTED'
  | 'TEST_EMAIL'
  | 'GENERIC';

export const DEFAULT_EMAIL_EVENTS: Record<string, boolean> = {
  USER_CREATED: true,
  ADMIN_PASSWORD_RESET: true,
  AUTH_PASSWORD_RESET: true,
  AUTH_VERIFICATION: false,
  REVIEW_INVITATION: false,
  REVIEW_REMINDER: false,
  REVIEW_REOPENED: false,
  EDITORIAL_DECISION: false,
  ARTICLE_SUBMITTED: false,
};

export const SMTP_SETTING_KEY = 'smtp_config';

interface StoredSmtpConfig {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  passEncrypted: string;
  fromName: string;
  fromEmail: string;
  events: Record<string, boolean>;
}

export interface UpdateSmtpConfigInput {
  enabled?: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
  clearPassword?: boolean;
  fromName?: string;
  fromEmail?: string;
  events?: Record<string, boolean>;
}

export interface EmailJobPayload {
  to: string;
  subject: string;
  html: string;
  eventType?: EmailEventType;
  tenantId?: string;
  isSensitive?: boolean;
  forceSend?: boolean;
  emailLogId?: string;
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
  private transporterSig = '';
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

    this.workerTimer = setInterval(() => {
      void this.processNextEmailJob();
      void this.processNextScanJob();
    }, 1000);
  }

  onModuleDestroy() {
    if (this.workerTimer) clearInterval(this.workerTimer);
    if (this.redis) void this.redis.quit();
  }

  private getEncryptionKey(): string {
    return (
      this.config.get<string>('SMTP_ENCRYPTION_KEY') ||
      this.config.get<string>('JWT_ACCESS_SECRET') ||
      'dev_smtp_encryption_fallback_only'
    );
  }

  private async loadEffectiveSmtpConfig(): Promise<{
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    fromName: string;
    fromEmail: string;
    events: Record<string, boolean>;
    source: 'db' | 'env' | 'none';
  }> {
    const row = await this.prisma.systemSetting.findUnique({ where: { key: SMTP_SETTING_KEY } });
    if (row && row.value && typeof row.value === 'object') {
      const val = row.value as Partial<StoredSmtpConfig>;
      let pass = '';
      if (val.passEncrypted) {
        try {
          pass = decryptSecret(val.passEncrypted, this.getEncryptionKey());
        } catch {
          pass = '';
        }
      }
      return {
        enabled: Boolean(val.enabled),
        host: String(val.host || '').trim(),
        port: Number(val.port) || 587,
        secure: Boolean(val.secure),
        user: String(val.user || '').trim(),
        pass,
        fromName: String(val.fromName || 'سامانه داوری مقالات کنگره سلامت همراه').trim(),
        fromEmail: String(val.fromEmail || '').trim(),
        events: { ...DEFAULT_EMAIL_EVENTS, ...(val.events || {}) },
        source: 'db',
      };
    }

    const envHost = (this.config.get<string>('SMTP_HOST') || '').trim();
    if (envHost) {
      return {
        enabled: true,
        host: envHost,
        port: Number(this.config.get<string>('SMTP_PORT', '587')) || 587,
        secure: this.config.get<string>('SMTP_SECURE', 'false') === 'true',
        user: (this.config.get<string>('SMTP_USER') || '').trim(),
        pass: this.config.get<string>('SMTP_PASS') || '',
        fromName: 'سامانه داوری مقالات کنگره سلامت همراه',
        fromEmail: (this.config.get<string>('SMTP_FROM') || 'noreply@davar.nestorlabs.ir').trim(),
        events: { ...DEFAULT_EMAIL_EVENTS },
        source: 'env',
      };
    }

    return {
      enabled: false,
      host: '',
      port: 587,
      secure: false,
      user: '',
      pass: '',
      fromName: 'سامانه داوری مقالات کنگره سلامت همراه',
      fromEmail: 'noreply@davar.nestorlabs.ir',
      events: { ...DEFAULT_EMAIL_EVENTS },
      source: 'none',
    };
  }

  async getSmtpPublicConfig() {
    const cfg = await this.loadEffectiveSmtpConfig();
    return {
      enabled: cfg.enabled,
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      user: cfg.user,
      hasPassword: Boolean(cfg.pass),
      fromName: cfg.fromName,
      fromEmail: cfg.fromEmail,
      events: cfg.events,
      source: cfg.source,
    };
  }

  async updateSmtpConfig(dto: UpdateSmtpConfigInput, actorId: string) {
    const existingRow = await this.prisma.systemSetting.findUnique({ where: { key: SMTP_SETTING_KEY } });
    const prev = (existingRow?.value as Partial<StoredSmtpConfig> | undefined) || {};

    let passEncrypted = prev.passEncrypted || '';
    if (dto.clearPassword) {
      passEncrypted = '';
    } else if (typeof dto.pass === 'string' && dto.pass.length > 0) {
      passEncrypted = encryptSecret(dto.pass, this.getEncryptionKey());
    }

    const sanitizedEvents: Record<string, boolean> = { ...DEFAULT_EMAIL_EVENTS, ...(prev.events || {}) };
    if (dto.events && typeof dto.events === 'object') {
      for (const k of Object.keys(DEFAULT_EMAIL_EVENTS)) {
        if (typeof dto.events[k] === 'boolean') {
          sanitizedEvents[k] = dto.events[k];
        }
      }
    }

    const next: StoredSmtpConfig = {
      enabled: typeof dto.enabled === 'boolean' ? dto.enabled : Boolean(prev.enabled),
      host: sanitizeEmailHeader(dto.host !== undefined ? dto.host : prev.host || ''),
      port: Math.max(1, Math.min(65535, Number(dto.port ?? prev.port ?? 587) || 587)),
      secure: typeof dto.secure === 'boolean' ? dto.secure : Boolean(prev.secure),
      user: sanitizeEmailHeader(dto.user !== undefined ? dto.user : prev.user || ''),
      passEncrypted,
      fromName: sanitizeEmailHeader(dto.fromName !== undefined ? dto.fromName : prev.fromName || 'سامانه داوری مقالات کنگره سلامت همراه'),
      fromEmail: sanitizeEmailHeader(dto.fromEmail !== undefined ? dto.fromEmail : prev.fromEmail || ''),
      events: sanitizedEvents,
    };

    await this.prisma.systemSetting.upsert({
      where: { key: SMTP_SETTING_KEY },
      update: { value: next as any },
      create: { key: SMTP_SETTING_KEY, value: next as any },
    });

    // Invalidate cached transporter so new config takes effect immediately
    this.transporter = null;
    this.transporterSig = '';

    await this.prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'SMTP_CONFIG_UPDATED',
        entityType: 'SystemSetting',
        entityId: SMTP_SETTING_KEY,
        metadata: {
          enabled: next.enabled,
          host: next.host,
          port: next.port,
          secure: next.secure,
          user: next.user,
          fromEmail: next.fromEmail,
          hasPassword: Boolean(next.passEncrypted),
          events: next.events,
        },
      },
    });

    return this.getSmtpPublicConfig();
  }

  private buildTransporter(cfg: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
  }): nodemailer.Transporter {
    return nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      connectionTimeout: 12000,
      greetingTimeout: 12000,
      socketTimeout: 15000,
      auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    });
  }

  async testSmtpConnection(toEmail: string, actorId: string) {
    const recipient = sanitizeEmailHeader(toEmail);
    if (!recipient || !recipient.includes('@')) {
      throw new BadRequestException('آدرس ایمیل معتبر وارد کنید / Valid recipient email is required');
    }
    const cfg = await this.loadEffectiveSmtpConfig();
    if (!cfg.host) {
      throw new BadRequestException('آدرس سرور SMTP (Host) هنوز تنظیم نشده است / SMTP host is not configured');
    }
    const fromAddr = cfg.fromEmail || cfg.user || 'noreply@davar.nestorlabs.ir';
    const fromHeader = cfg.fromName ? `"${cfg.fromName.replace(/"/g, '')}" <${fromAddr}>` : fromAddr;
    const subject = 'تست اتصال SMTP — سامانه داوری مقالات کنگره سلامت همراه';
    const html = `
      <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.8;color:#1f2937;max-width:560px;margin:auto;padding:20px;border:1px solid #e5e7eb;border-radius:10px;">
        <h2 style="color:#0f766e;margin-top:0;">اتصال SMTP با موفقیت برقرار شد</h2>
        <p>این یک ایمیل آزمایشی از سامانه داوری مقالات است.</p>
        <p style="font-size:12px;color:#6b7280;">سرور: <code>${escapeHtml(cfg.host)}:${cfg.port}</code> | زمان: ${new Date().toISOString()}</p>
      </div>
    `;

    const logRow = await this.prisma.emailLog.create({
      data: {
        eventType: 'TEST_EMAIL',
        to: recipient,
        subject,
        htmlBody: html,
        isSensitive: false,
        status: 'QUEUED',
        attempts: 1,
      },
    });

    const tr = this.buildTransporter(cfg);
    try {
      await tr.verify();
      const info = await tr.sendMail({ from: fromHeader, to: recipient, subject, html });
      await this.prisma.emailLog.update({
        where: { id: logRow.id },
        data: { status: 'SENT', messageId: info?.messageId || null, sentAt: new Date() },
      });
      await this.prisma.auditLog.create({
        data: {
          userId: actorId,
          action: 'SMTP_TEST_SENT',
          entityType: 'EmailLog',
          entityId: logRow.id,
          metadata: { to: recipient, messageId: info?.messageId || null },
        },
      });
      return { ok: true, messageId: info?.messageId || null };
    } catch (err: any) {
      const errMsg = String(err?.message || 'SMTP connection failed').slice(0, 500);
      await this.prisma.emailLog.update({
        where: { id: logRow.id },
        data: { status: 'FAILED', errorMessage: errMsg },
      });
      return { ok: false, error: errMsg };
    }
  }

  async enqueueEmail(payload: EmailJobPayload): Promise<{ queued: boolean; status: string; logId?: string }> {
    const to = sanitizeEmailHeader(payload.to);
    const subject = sanitizeEmailHeader(payload.subject);
    const eventType: EmailEventType = payload.eventType || 'GENERIC';
    const isSensitive = Boolean(
      payload.isSensitive ||
        eventType === 'USER_CREATED' ||
        eventType === 'ADMIN_PASSWORD_RESET' ||
        eventType === 'AUTH_PASSWORD_RESET',
    );

    const cfg = await this.loadEffectiveSmtpConfig();

    const eventAllowed =
      payload.forceSend ||
      eventType === 'TEST_EMAIL' ||
      eventType === 'GENERIC' ||
      cfg.events[eventType] === true;

    if (!payload.forceSend && (!cfg.enabled || !eventAllowed)) {
      const log = await this.prisma.emailLog.create({
        data: {
          tenantId: payload.tenantId || null,
          eventType,
          to,
          subject,
          htmlBody: isSensitive ? null : payload.html,
          isSensitive,
          status: 'SKIPPED_DISABLED',
          errorMessage: !cfg.enabled ? 'SMTP disabled in settings' : `Event ${eventType} disabled in settings`,
        },
      });
      return { queued: false, status: 'SKIPPED_DISABLED', logId: log.id };
    }

    if (!cfg.host) {
      const log = await this.prisma.emailLog.create({
        data: {
          tenantId: payload.tenantId || null,
          eventType,
          to,
          subject,
          htmlBody: isSensitive ? null : payload.html,
          isSensitive,
          status: 'SKIPPED_NO_SMTP',
          errorMessage: 'SMTP host not configured',
        },
      });
      return { queued: false, status: 'SKIPPED_NO_SMTP', logId: log.id };
    }

    const log = await this.prisma.emailLog.create({
      data: {
        tenantId: payload.tenantId || null,
        eventType,
        to,
        subject,
        htmlBody: isSensitive ? null : payload.html,
        isSensitive,
        status: 'QUEUED',
      },
    });

    if (!this.redis) {
      await this.sendEmailNow({ ...payload, to, subject, eventType, isSensitive, emailLogId: log.id });
      return { queued: true, status: 'SENT', logId: log.id };
    }

    await this.redis.rpush(
      this.emailQueueKey,
      JSON.stringify({ ...payload, to, subject, eventType, isSensitive, emailLogId: log.id }),
    );
    return { queued: true, status: 'QUEUED', logId: log.id };
  }

  async listEmailLogs(params: { status?: string; eventType?: string; search?: string; limit?: number }) {
    const take = Math.min(200, Math.max(1, Number(params.limit || 100)));
    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.eventType) where.eventType = params.eventType;
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { to: { contains: q, mode: 'insensitive' } },
        { subject: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [items, grouped] = await Promise.all([
      this.prisma.emailLog.findMany({
        where,
        select: {
          id: true,
          tenantId: true,
          eventType: true,
          to: true,
          subject: true,
          isSensitive: true,
          status: true,
          messageId: true,
          errorMessage: true,
          attempts: true,
          sentAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take,
      }),
      this.prisma.emailLog.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
    ]);

    const counts: Record<string, number> = { SENT: 0, QUEUED: 0, FAILED: 0, SKIPPED_DISABLED: 0, SKIPPED_NO_SMTP: 0 };
    for (const g of grouped) counts[g.status] = g._count.id;

    return { items, counts };
  }

  async retryEmailLog(id: string) {
    const row = await this.prisma.emailLog.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Email log not found');
    if (row.isSensitive || !row.htmlBody) {
      throw new BadRequestException(
        'ایمیل‌های حاوی رمز عبور به‌دلیل امنیت ذخیره نمی‌شوند؛ برای ارسال مجدد از دکمه «ریست رمز و ارسال ایمیل» در پروفایل کاربر استفاده کنید.',
      );
    }
    const cfg = await this.loadEffectiveSmtpConfig();
    if (!cfg.enabled || !cfg.host) {
      throw new BadRequestException('ابتدا سرور SMTP را تنظیم و فعال کنید / Configure and enable SMTP first');
    }

    await this.prisma.emailLog.update({
      where: { id: row.id },
      data: { status: 'QUEUED', errorMessage: null },
    });

    const job: EmailJobPayload = {
      to: row.to,
      subject: row.subject,
      html: row.htmlBody,
      eventType: row.eventType as EmailEventType,
      tenantId: row.tenantId || undefined,
      isSensitive: false,
      forceSend: true,
      emailLogId: row.id,
    };

    if (this.redis) {
      await this.redis.rpush(this.emailQueueKey, JSON.stringify(job));
    } else {
      await this.sendEmailNow(job);
    }
    return { retried: true, id: row.id };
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
    const cfg = await this.loadEffectiveSmtpConfig();
    if (!cfg.host || (!cfg.enabled && !payload.forceSend)) {
      this.logger.warn(`SMTP not configured or disabled; skipping email to ${payload.to}`);
      if (payload.emailLogId) {
        await this.prisma.emailLog.update({
          where: { id: payload.emailLogId },
          data: { status: !cfg.host ? 'SKIPPED_NO_SMTP' : 'SKIPPED_DISABLED' },
        }).catch(() => {});
      }
      return;
    }

    const sig = `${cfg.host}|${cfg.port}|${cfg.secure}|${cfg.user}|${sha256Hex(cfg.pass)}`;
    if (!this.transporter || this.transporterSig !== sig) {
      this.transporter = this.buildTransporter(cfg);
      this.transporterSig = sig;
    }

    const fromAddr = cfg.fromEmail || cfg.user || 'noreply@davar.nestorlabs.ir';
    const fromHeader = cfg.fromName ? `"${cfg.fromName.replace(/"/g, '')}" <${fromAddr}>` : fromAddr;

    try {
      const info = await this.transporter.sendMail({
        from: fromHeader,
        to: sanitizeEmailHeader(payload.to),
        subject: sanitizeEmailHeader(payload.subject),
        html: payload.html,
      });
      if (payload.emailLogId) {
        await this.prisma.emailLog.update({
          where: { id: payload.emailLogId },
          data: {
            status: 'SENT',
            messageId: info?.messageId || null,
            sentAt: new Date(),
            attempts: { increment: 1 },
            errorMessage: null,
          },
        }).catch(() => {});
      }
    } catch (err) {
      const errMsg = String((err as Error).message || 'SMTP send failed').slice(0, 500);
      this.logger.warn(`SMTP send failed for ${payload.to}: ${errMsg}`);
      if (payload.emailLogId) {
        await this.prisma.emailLog.update({
          where: { id: payload.emailLogId },
          data: {
            status: 'FAILED',
            errorMessage: errMsg,
            attempts: { increment: 1 },
          },
        }).catch(() => {});
      }
    }
  }
}
