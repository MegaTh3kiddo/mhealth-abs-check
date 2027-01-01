import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ArticleStatus, InvitationStatus } from '@prisma/client';
import { escapeHtml } from '../../common/utils/crypto.util';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queue/queue.service';

@Injectable()
export class RemindersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RemindersService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.sweepAllTenants();
    }, 5 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async sweepAllTenants() {
    const tenants = await this.prisma.tenant.findMany({ where: { isActive: true } });
    for (const t of tenants) {
      await this.runSweepForTenant(t.id).catch((e) =>
        this.logger.warn(`Reminder sweep failed for ${t.slug}: ${e.message}`),
      );
    }
  }

  async runSweepForTenant(tenantId: string) {
    const now = new Date();
    const dateBucket = now.toISOString().slice(0, 10);
    const rules = await this.prisma.reminderRule.findMany({ where: { tenantId } });
    const ruleMap = new Map(rules.map((r) => [r.eventType, r]));

    const isEnabled = (type: string) => ruleMap.get(type)?.isEnabled ?? true;
    const offsetDays = (type: string, def: number) => ruleMap.get(type)?.daysOffset ?? def;

    let sent = 0;

    if (isEnabled('REVIEW_DUE_SOON')) {
      const soonCutoff = new Date(now.getTime() + offsetDays('REVIEW_DUE_SOON', 3) * 86400000);
      const upcoming = await this.prisma.reviewAssignment.findMany({
        where: {
          completedAt: null,
          isReplaced: false,
          dueDate: { gt: now, lte: soonCutoff },
          round: { article: { tenantId } },
        },
        include: { reviewer: true, round: { include: { article: true } } },
      });
      for (const a of upcoming) {
        const artTitleFa = a.round.article.titleFa || a.round.article.title;
        const dueStr = a.dueDate.toISOString().slice(0, 10);
        if (
          await this.sendIdempotent(
            tenantId,
            'REVIEW_DUE_SOON',
            'ReviewAssignment',
            a.id,
            a.reviewerId,
            a.reviewer.email,
            `REVIEW_DUE_SOON:${a.id}:${dateBucket}`,
            `Review deadline approaching: ${a.round.article.trackingCode}`,
            `Your review for "${a.round.article.title}" is due on ${dueStr}.`,
            `نزدیک شدن به مهلت داوری مقاله ${a.round.article.trackingCode}`,
            `مهلت داوری مقاله «${artTitleFa}» نزدیک است (سررسید: ${dueStr}).`,
            '/reviewer',
          )
        ) {
          sent++;
        }
      }
    }

    if (isEnabled('REVIEW_OVERDUE')) {
      const overdue = await this.prisma.reviewAssignment.findMany({
        where: {
          completedAt: null,
          isReplaced: false,
          dueDate: { lt: now },
          round: { article: { tenantId } },
        },
        include: { reviewer: true, round: { include: { article: true } } },
      });
      for (const a of overdue) {
        const artTitleFa = a.round.article.titleFa || a.round.article.title;
        const dueStr = a.dueDate.toISOString().slice(0, 10);
        if (
          await this.sendIdempotent(
            tenantId,
            'REVIEW_OVERDUE',
            'ReviewAssignment',
            a.id,
            a.reviewerId,
            a.reviewer.email,
            `REVIEW_OVERDUE:${a.id}:${dateBucket}`,
            `Review overdue: ${a.round.article.trackingCode}`,
            `Your review for "${a.round.article.title}" was due on ${dueStr}.`,
            `گذشتن از مهلت داوری مقاله ${a.round.article.trackingCode}`,
            `مهلت داوری مقاله «${artTitleFa}» به پایان رسیده است (سررسید: ${dueStr}).`,
            '/reviewer',
          )
        ) {
          sent++;
        }
      }
    }

    if (isEnabled('INVITATION_PENDING')) {
      const cutoff = new Date(now.getTime() - offsetDays('INVITATION_PENDING', 2) * 86400000);
      const pending = await this.prisma.reviewerInvitation.findMany({
        where: {
          status: InvitationStatus.PENDING,
          createdAt: { lt: cutoff },
          round: { article: { tenantId } },
        },
        include: { reviewer: true, round: { include: { article: true } } },
      });
      for (const inv of pending) {
        const artTitleFa = inv.round.article.titleFa || inv.round.article.title;
        if (
          await this.sendIdempotent(
            tenantId,
            'INVITATION_PENDING',
            'ReviewerInvitation',
            inv.id,
            inv.reviewerId,
            inv.reviewer.email,
            `INVITATION_PENDING:${inv.id}:${dateBucket}`,
            `Pending review invitation: ${inv.round.article.trackingCode}`,
            `Please accept or decline the review invitation for "${inv.round.article.title}".`,
            `دعوت‌نامه داوری در انتظار پاسخ: ${inv.round.article.trackingCode}`,
            `لطفاً به دعوت‌نامه داوری مقاله «${artTitleFa}» پاسخ دهید.`,
            '/reviewer',
          )
        ) {
          sent++;
        }
      }
    }

    if (isEnabled('DECISION_PENDING')) {
      const cutoff = new Date(now.getTime() - offsetDays('DECISION_PENDING', 3) * 86400000);
      const awaiting = await this.prisma.article.findMany({
        where: {
          tenantId,
          status: ArticleStatus.AWAITING_DECISION,
          updatedAt: { lt: cutoff },
          assignedEditorId: { not: null },
        },
        include: { assignedEditor: true },
      });
      for (const art of awaiting) {
        if (!art.assignedEditor) continue;
        const artTitleFa = art.titleFa || art.title;
        if (
          await this.sendIdempotent(
            tenantId,
            'DECISION_PENDING',
            'Article',
            art.id,
            art.assignedEditor.id,
            art.assignedEditor.email,
            `DECISION_PENDING:${art.id}:${dateBucket}`,
            `Editorial decision pending: ${art.trackingCode}`,
            `Reviews are complete for "${art.title}". Please record an editorial decision.`,
            `تصمیم نهایی هیئت تحریریه در انتظار ثبت: ${art.trackingCode}`,
            `داوری‌های مقاله «${artTitleFa}» تکمیل شده است؛ لطفاً تصمیم نهایی را ثبت فرمایید.`,
            '/decisions',
          )
        ) {
          sent++;
        }
      }
    }

    return { tenantId, dateBucket, remindersSent: sent };
  }

  private async sendIdempotent(
    tenantId: string,
    eventType: string,
    entityType: string,
    entityId: string,
    recipientId: string,
    recipientEmail: string,
    idempotencyKey: string,
    subject: string,
    body: string,
    titleFa?: string,
    bodyFa?: string,
    link = '/reviewer',
  ): Promise<boolean> {
    const existing = await this.prisma.reminderLog.findUnique({ where: { idempotencyKey } });
    if (existing) return false;

    try {
      await this.prisma.notification.create({
        data: {
          userId: recipientId,
          title: subject,
          titleFa: titleFa || subject,
          body,
          bodyFa: bodyFa || body,
          link,
        },
      });
      await this.queue.enqueueEmail({
        to: recipientEmail,
        subject: titleFa || subject,
        html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.8;"><p>${escapeHtml(bodyFa || body)}</p></div>`,
        eventType: 'REVIEW_REMINDER',
        tenantId,
      });
      await this.prisma.reminderLog.create({
        data: {
          tenantId,
          eventType,
          entityType,
          entityId,
          recipientId,
          idempotencyKey,
          status: 'SENT',
          sentAt: new Date(),
        },
      });
      return true;
    } catch (err) {
      await this.prisma.reminderLog.create({
        data: {
          tenantId,
          eventType,
          entityType,
          entityId,
          recipientId,
          idempotencyKey,
          status: 'FAILED',
          errorMessage: (err as Error).message,
        },
      });
      return false;
    }
  }
}
