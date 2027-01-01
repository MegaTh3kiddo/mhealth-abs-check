import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ArticleStatus, FileKind, ReviewMode, ScanStatus } from '@prisma/client';
import { AuthUser, hasTenantPermission } from '../../common/decorators/current-user.decorator';
import { escapeHtml } from '../../common/utils/crypto.util';
import { sanitizeFilename, validateMagicBytes } from '../../common/utils/security.util';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../storage/storage.service';
import { QueueService } from '../../queue/queue.service';
import { SaveArticleDraftDto, SubmitRevisionDto } from './articles.dto';
import { canTransition } from './workflow';

@Injectable()
export class ArticlesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly queue: QueueService,
  ) {}

  private generateTrackingCode(slug: string): string {
    const prefix = slug.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'M');
    const rand = Math.floor(100000 + Math.random() * 900000);
    return `${prefix}-${new Date().getUTCFullYear()}-${rand}`;
  }

  async createDraft(tenantId: string, userId: string, dto: SaveArticleDraftDto) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const trackingCode = this.generateTrackingCode(tenant.slug);

    const keywordConnect = await Promise.all(
      (dto.keywords || [])
        .map((k) => k.trim())
        .filter(Boolean)
        .map(async (term) => {
          const kw = await this.prisma.keyword.upsert({
            where: { term },
            update: {},
            create: { term },
          });
          return { keywordId: kw.id };
        }),
    );

    const article = await this.prisma.article.create({
      data: {
        trackingCode,
        tenantId,
        submitterId: userId,
        categoryId: dto.categoryId || null,
        status: ArticleStatus.DRAFT,
        title: dto.title,
        titleFa: dto.titleFa,
        abstract: dto.abstract,
        abstractFa: dto.abstractFa,
        articleType: dto.articleType,
        researchFields: dto.researchFields || [],
        conflictOfInterest: dto.conflictOfInterest,
        fundingInfo: dto.fundingInfo,
        ethicalStatement: dto.ethicalStatement,
        coverLetter: dto.coverLetter,
        authors: dto.authors?.length ? { create: dto.authors } : undefined,
        keywords: keywordConnect.length ? { create: keywordConnect } : undefined,
        versions: {
          create: {
            versionNumber: 1,
            title: dto.title,
            abstract: dto.abstract,
            changeSummary: 'Initial draft',
          },
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: ArticleStatus.DRAFT,
            changedById: userId,
            note: 'Draft created',
          },
        },
      },
      include: { authors: true, keywords: { include: { keyword: true } }, versions: true },
    });

    return article;
  }

  async updateDraft(tenantId: string, articleId: string, userId: string, dto: SaveArticleDraftDto) {
    const article = await this.prisma.article.findFirst({ where: { id: articleId, tenantId } });
    if (!article) throw new NotFoundException('Article not found');
    if (article.submitterId !== userId) {
      throw new ForbiddenException('Only the submitting author can edit this draft');
    }
    if (!([ArticleStatus.DRAFT, ArticleStatus.MINOR_REVISION, ArticleStatus.MAJOR_REVISION] as ArticleStatus[]).includes(article.status)) {
      throw new BadRequestException('Article cannot be edited in its current status');
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.authors) {
        await tx.articleAuthor.deleteMany({ where: { articleId } });
      }
      if (dto.keywords) {
        await tx.articleKeyword.deleteMany({ where: { articleId } });
      }
      await tx.article.update({
        where: { id: articleId },
        data: {
          title: dto.title,
          titleFa: dto.titleFa,
          abstract: dto.abstract,
          abstractFa: dto.abstractFa,
          articleType: dto.articleType,
          categoryId: dto.categoryId || null,
          researchFields: dto.researchFields || [],
          conflictOfInterest: dto.conflictOfInterest,
          fundingInfo: dto.fundingInfo,
          ethicalStatement: dto.ethicalStatement,
          coverLetter: dto.coverLetter,
          authors: dto.authors?.length ? { create: dto.authors } : undefined,
        },
      });
    });

    return this.getArticleDetail(tenantId, articleId, { userId, isSuperAdmin: false, permissions: [], roles: [], email: '', sessionId: '' });
  }

  async submitArticle(tenantId: string, articleId: string, userId: string) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, tenantId },
      include: { submitter: true },
    });
    if (!article) throw new NotFoundException('Article not found');
    if (article.submitterId !== userId) throw new ForbiddenException('Only submitter can submit');
    if (!canTransition(article.status, ArticleStatus.SUBMITTED)) {
      throw new BadRequestException(`Cannot submit article from status ${article.status}`);
    }

    const updated = await this.prisma.article.update({
      where: { id: articleId },
      data: {
        status: ArticleStatus.SUBMITTED,
        submittedAt: new Date(),
        statusHistory: {
          create: {
            fromStatus: article.status,
            toStatus: ArticleStatus.SUBMITTED,
            changedById: userId,
            note: 'Submitted by author',
          },
        },
      },
    });

    await this.prisma.notification.create({
      data: {
        userId,
        title: `Article Submitted (${article.trackingCode})`,
        titleFa: `مقاله با کد رهگیری ${article.trackingCode} ثبت نهایی شد`,
        body: `Your manuscript "${article.title}" has been submitted.`,
        bodyFa: `مقاله «${article.title}» با موفقیت ارسال شد.`,
        link: `/articles/${article.id}`,
      },
    });

    await this.queue.enqueueEmail({
      to: article.submitter.email,
      subject: `تایید دریافت مقاله ${article.trackingCode}`,
      html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.8;"><p>مقاله شما با عنوان <b>${escapeHtml(article.titleFa || article.title)}</b> (${escapeHtml(article.trackingCode)}) با موفقیت ثبت شد.</p></div>`,
      eventType: 'ARTICLE_SUBMITTED',
      tenantId,
    });

    return updated;
  }

  async transitionStatus(tenantId: string, articleId: string, toStatus: ArticleStatus, user: AuthUser, note?: string) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, tenantId },
      include: { submitter: true },
    });
    if (!article) throw new NotFoundException('Article not found');

    if (toStatus === ArticleStatus.WITHDRAWN && article.submitterId !== user.userId && !user.isSuperAdmin) {
      throw new ForbiddenException('Only the author or admin can withdraw');
    }

    if (!canTransition(article.status, toStatus)) {
      throw new BadRequestException(`Invalid workflow transition: ${article.status} -> ${toStatus}`);
    }

    const updated = await this.prisma.article.update({
      where: { id: articleId },
      data: {
        status: toStatus,
        publishedAt: toStatus === ArticleStatus.PUBLISHED ? new Date() : article.publishedAt,
        statusHistory: {
          create: {
            fromStatus: article.status,
            toStatus,
            changedById: user.userId,
            note: note || `Status changed to ${toStatus}`,
          },
        },
      },
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        userId: user.userId,
        action: 'ARTICLE_STATUS_TRANSITION',
        entityType: 'Article',
        entityId: articleId,
        metadata: { from: article.status, to: toStatus, note },
      },
    });

    await this.prisma.notification.create({
      data: {
        userId: article.submitterId,
        title: `Status Updated: ${toStatus}`,
        titleFa: `تغییر وضعیت مقاله ${article.trackingCode} به ${toStatus}`,
        body: note || `Article status changed from ${article.status} to ${toStatus}.`,
        link: `/articles/${article.id}`,
      },
    });

    return updated;
  }

  async assignEditor(tenantId: string, articleId: string, editorId: string, actorId: string) {
    const article = await this.prisma.article.findFirst({ where: { id: articleId, tenantId } });
    if (!article) throw new NotFoundException('Article not found');

    const nextStatus =
      article.status === ArticleStatus.AWAITING_EDITOR_ASSIGNMENT
        ? ArticleStatus.AWAITING_REVIEWER_ASSIGNMENT
        : article.status;

    return this.prisma.article.update({
      where: { id: articleId },
      data: {
        assignedEditorId: editorId,
        status: nextStatus,
        statusHistory:
          nextStatus !== article.status
            ? {
                create: {
                  fromStatus: article.status,
                  toStatus: nextStatus,
                  changedById: actorId,
                  note: `Assigned to editor ${editorId}`,
                },
              }
            : undefined,
      },
    });
  }

  async submitRevision(tenantId: string, articleId: string, userId: string, dto: SubmitRevisionDto) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, tenantId },
      include: { versions: true },
    });
    if (!article) throw new NotFoundException('Article not found');
    if (article.submitterId !== userId) throw new ForbiddenException('Only submitter can submit revision');
    if (!([ArticleStatus.MINOR_REVISION, ArticleStatus.MAJOR_REVISION] as ArticleStatus[]).includes(article.status)) {
      throw new BadRequestException('Article is not awaiting revision');
    }

    const nextVersion = (article.versions.reduce((m, v) => Math.max(m, v.versionNumber), 0) || 1) + 1;

    return this.prisma.$transaction(async (tx) => {
      const version = await tx.articleVersion.create({
        data: {
          articleId,
          versionNumber: nextVersion,
          title: dto.title,
          abstract: dto.abstract,
          changeSummary: dto.changeSummary,
        },
      });

      await tx.authorResponse.create({
        data: {
          articleId,
          authorId: userId,
          roundNumber: Math.max(1, article.currentRoundNumber),
          responseText: dto.responseText,
        },
      });

      const updated = await tx.article.update({
        where: { id: articleId },
        data: {
          title: dto.title,
          abstract: dto.abstract,
          status: ArticleStatus.RESUBMITTED,
          statusHistory: {
            create: {
              fromStatus: article.status,
              toStatus: ArticleStatus.RESUBMITTED,
              changedById: userId,
              note: `Revision v${nextVersion} submitted`,
            },
          },
        },
      });

      return { article: updated, version };
    });
  }

  async listArticles(
    tenantId: string,
    user: AuthUser,
    query: {
      search?: string;
      status?: ArticleStatus;
      categoryId?: string;
      mineOnly?: boolean;
      outOfScope?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(1000, Math.max(1, query.limit || 20));
    const canViewAll = hasTenantPermission(user, tenantId, 'article:view_all');
    const tenant = !canViewAll
      ? await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { reviewMode: true } })
      : null;

    const where: any = { tenantId };
    if (query.status) where.status = query.status;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (typeof query.outOfScope === 'boolean') where.isOutOfScope = query.outOfScope;

    if (query.mineOnly || !canViewAll) {
      where.OR = [
        { submitterId: user.userId },
        { assignedEditorId: user.userId },
        { reviewRounds: { some: { assignments: { some: { reviewerId: user.userId } } } } },
        { reviewRounds: { some: { invitations: { some: { reviewerId: user.userId } } } } },
      ];
    }

    if (query.search) {
      where.AND = [
        {
          OR: [
            { trackingCode: { contains: query.search, mode: 'insensitive' } },
            { title: { contains: query.search, mode: 'insensitive' } },
            { titleFa: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          category: true,
          authors: {
            orderBy: { order: 'asc' },
            select: { order: true, firstName: true, lastName: true, email: true, isCorresponding: true },
          },
          keywords: { include: { keyword: { select: { term: true } } } },
          submitter: { select: { id: true, firstName: true, lastName: true, email: true } },
          assignedEditor: { select: { id: true, firstName: true, lastName: true } },
          reviewRounds: {
            orderBy: { roundNumber: 'desc' },
            take: 1,
            include: {
              invitations: canViewAll
                ? {
                    where: { status: { in: ['PENDING', 'ACCEPTED', 'DECLINED'] } },
                    select: {
                      id: true,
                      reviewerId: true,
                      status: true,
                      declineNote: true,
                      dueDate: true,
                      reviewer: { select: { id: true, firstName: true, lastName: true, firstNameFa: true, lastNameFa: true } },
                    },
                  }
                : {
                    where: { reviewerId: user.userId },
                    select: { id: true, status: true, declineNote: true, dueDate: true },
                  },
              assignments: canViewAll
                ? {
                    where: { isReplaced: false },
                    select: {
                      id: true,
                      reviewerId: true,
                      completedAt: true,
                      dueDate: true,
                      reviewer: { select: { id: true, firstName: true, lastName: true, firstNameFa: true, lastNameFa: true } },
                      review: { select: { id: true, normalizedScore: true, rawScore: true } },
                    },
                  }
                : {
                    where: { reviewerId: user.userId, isReplaced: false },
                    select: { id: true, completedAt: true, dueDate: true, review: { select: { id: true, normalizedScore: true, rawScore: true } } },
                  },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.article.count({ where }),
    ]);

    const enriched = items.map((a: any) => {
      const rnd = a.reviewRounds?.[0];
      const inv = canViewAll
        ? (rnd?.invitations || []).find((i: any) => i.reviewerId === user.userId) || null
        : rnd?.invitations?.[0] || null;
      const asg = canViewAll
        ? (rnd?.assignments || []).find((x: any) => x.reviewerId === user.userId) || null
        : rnd?.assignments?.[0] || null;
      let myReviewState: string | null = null;
      if (asg?.review || asg?.completedAt) myReviewState = 'REVIEW_COMPLETED';
      else if (asg || inv?.status === 'ACCEPTED') myReviewState = 'ACCEPTED_FOR_REVIEW';
      else if (inv?.status === 'DECLINED') myReviewState = 'DECLINED_FOR_REVIEW';
      else if (inv?.status === 'PENDING') myReviewState = 'INVITED_PENDING';
      const isDoubleBlindReviewer =
        !canViewAll &&
        a.submitterId !== user.userId &&
        a.assignedEditorId !== user.userId &&
        tenant?.reviewMode === ReviewMode.DOUBLE_BLIND;

      let reviewerSummary: Array<{ id: string; name: string; nameFa: string; state: string; dueDate: any }> = [];
      if (canViewAll && rnd) {
        const seen = new Set<string>();
        for (const x of rnd.assignments || []) {
          const r = x.reviewer;
          if (!r) continue;
          seen.add(r.id);
          reviewerSummary.push({
            id: r.id,
            name: `${r.firstName || ''} ${r.lastName || ''}`.trim(),
            nameFa: `${r.firstNameFa || r.firstName || ''} ${r.lastNameFa || r.lastName || ''}`.trim(),
            state: x.review || x.completedAt ? 'COMPLETED' : 'ACTIVE',
            dueDate: x.dueDate,
          });
        }
        for (const i of rnd.invitations || []) {
          const r = i.reviewer;
          if (!r || seen.has(r.id) || i.status !== 'PENDING') continue;
          reviewerSummary.push({
            id: r.id,
            name: `${r.firstName || ''} ${r.lastName || ''}`.trim(),
            nameFa: `${r.firstNameFa || r.firstName || ''} ${r.lastNameFa || r.lastName || ''}`.trim(),
            state: 'PENDING',
            dueDate: i.dueDate,
          });
        }
      }

      return {
        ...a,
        submitter: isDoubleBlindReviewer ? null : a.submitter,
        authors: isDoubleBlindReviewer ? [] : a.authors,
        reviewerSummary,
        myReviewState,
        myDeclineNote: inv?.declineNote || null,
        reviewRounds: undefined,
      };
    });

    return { items: enriched, total, page, limit };
  }

  async getArticleDetail(tenantId: string, articleId: string, user: AuthUser) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, tenantId },
      include: {
        tenant: true,
        category: true,
        submitter: { select: { id: true, firstName: true, lastName: true, email: true, university: true, orcid: true } },
        assignedEditor: { select: { id: true, firstName: true, lastName: true, email: true } },
        authors: { orderBy: { order: 'asc' } },
        keywords: { include: { keyword: true } },
        versions: { orderBy: { versionNumber: 'desc' } },
        files: { orderBy: { createdAt: 'desc' } },
        statusHistory: {
          include: { changedBy: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' },
        },
        decisions: {
          include: { decidedBy: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'desc' },
        },
        authorResponses: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!article) throw new NotFoundException('Article not found');

    const isEditorialOrAdmin =
      hasTenantPermission(user, tenantId, 'article:view_all') ||
      article.assignedEditorId === user.userId;
    const isSubmitter = article.submitterId === user.userId;

    const assignment = await this.prisma.reviewAssignment.findFirst({
      where: { reviewerId: user.userId, round: { articleId } },
    });

    if (!isEditorialOrAdmin && !isSubmitter && !assignment) {
      throw new ForbiddenException('You are not authorized to view this article');
    }

    // Enforce Double-Blind redaction for reviewers
    if (!isEditorialOrAdmin && !isSubmitter && assignment && article.tenant.reviewMode === ReviewMode.DOUBLE_BLIND) {
      return {
        ...article,
        submitter: null,
        authors: [],
        coverLetter: null,
        conflictOfInterest: '[Redacted in Double-Blind Review]',
        fundingInfo: '[Redacted in Double-Blind Review]',
        doubleBlindNotice:
          'Double-Blind Review active: Author identities are redacted by the system, but please report if document content or metadata reveals author identity.',
        statusHistory: article.statusHistory.map((h) => ({
          ...h,
          changedBy: { id: 'redacted', firstName: 'System', lastName: 'User' },
        })),
        files: article.files
          .filter(
            (f) =>
              f.kind !== FileKind.MAIN_MANUSCRIPT &&
              f.kind !== FileKind.COVER_LETTER &&
              f.scanStatus === ScanStatus.CLEAN &&
              f.scanClean,
          )
          .map((f) => ({
            ...f,
            originalName: `${article.trackingCode}-${f.kind}`,
          })),
      };
    }

    return article;
  }

  async uploadFile(
    tenantId: string,
    articleId: string,
    userId: string,
    kind: FileKind,
    file: Express.Multer.File,
    title?: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('File is required');
    }
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, tenantId },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!article) throw new NotFoundException('Article not found');
    if (article.submitterId !== userId) {
      throw new ForbiddenException('Only submitter can upload article files');
    }

    validateMagicBytes(file.buffer, file.mimetype);
    const safeName = sanitizeFilename(file.originalname);

    const uploaded = await this.storage.uploadPrivateFile(tenantId, `articles/${articleId}`, {
      ...file,
      originalname: safeName,
    });
    const created = await this.prisma.articleFile.create({
      data: {
        articleId,
        versionId: article.versions[0]?.id || null,
        uploadedById: userId,
        kind,
        title: title?.trim() || null,
        originalName: safeName,
        storageKey: uploaded.storageKey,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        sha256: uploaded.sha256,
        isScanned: false,
        scanClean: false,
        scanStatus: ScanStatus.PENDING,
      },
    });

    await this.queue.enqueueFileScan(created.id, tenantId, 1);
    return created;
  }

  async rescanFile(tenantId: string, articleId: string, fileId: string) {
    const file = await this.prisma.articleFile.findFirst({
      where: { id: fileId, articleId, article: { tenantId } },
    });
    if (!file) throw new NotFoundException('File not found');
    if (file.scanStatus === ScanStatus.INFECTED) {
      throw new BadRequestException('Quarantined infected files cannot be rescanned for release');
    }
    await this.prisma.articleFile.update({
      where: { id: file.id },
      data: { scanStatus: ScanStatus.PENDING, isScanned: false, scanClean: false },
    });
    await this.queue.enqueueFileScan(file.id, tenantId, 1);
    return { queued: true, fileId: file.id };
  }

  private assertFileAccessAndClean(file: any, user: AuthUser, assignment: any) {
    const isEditorialOrAdmin =
      hasTenantPermission(user, file.article.tenantId, 'article:view_all') ||
      file.article.assignedEditorId === user.userId;
    const isSubmitter = file.article.submitterId === user.userId;

    if (!isEditorialOrAdmin && !isSubmitter && !assignment) {
      throw new ForbiddenException('You do not have permission to access this file');
    }

    if (file.scanStatus === ScanStatus.INFECTED) {
      throw new ForbiddenException('File has been quarantined due to malware detection');
    }

    if (file.scanStatus !== ScanStatus.CLEAN || !file.scanClean) {
      throw new ForbiddenException(`File cannot be accessed until malware scan completes (status: ${file.scanStatus})`);
    }

    const isDoubleBlindReviewer =
      !isEditorialOrAdmin && !isSubmitter && file.article.tenant.reviewMode === ReviewMode.DOUBLE_BLIND;

    if (
      isDoubleBlindReviewer &&
      (file.kind === FileKind.MAIN_MANUSCRIPT || file.kind === FileKind.COVER_LETTER)
    ) {
      throw new ForbiddenException('File hidden under Double-Blind review policy');
    }

    return {
      safeDisplayName: isDoubleBlindReviewer
        ? `${file.article.trackingCode}-${file.kind}`
        : file.originalName,
    };
  }

  async getSignedFileUrl(tenantId: string, articleId: string, fileId: string, user: AuthUser) {
    const file = await this.prisma.articleFile.findFirst({
      where: { id: fileId, articleId, article: { tenantId } },
      include: { article: { include: { tenant: true } } },
    });
    if (!file) throw new NotFoundException('File not found');

    const assignment = await this.prisma.reviewAssignment.findFirst({
      where: { reviewerId: user.userId, round: { articleId } },
    });
    const { safeDisplayName } = this.assertFileAccessAndClean(file, user, assignment);

    const url = await this.storage.getSignedDownloadUrl(file.storageKey, 300);
    return { url, expiresInSeconds: 300, originalName: safeDisplayName };
  }

  async getFilePreviewStream(tenantId: string, articleId: string, fileId: string, user: AuthUser) {
    const file = await this.prisma.articleFile.findFirst({
      where: { id: fileId, articleId, article: { tenantId } },
      include: { article: { include: { tenant: true } } },
    });
    if (!file) throw new NotFoundException('File not found');

    const assignment = await this.prisma.reviewAssignment.findFirst({
      where: { reviewerId: user.userId, round: { articleId } },
    });
    const { safeDisplayName } = this.assertFileAccessAndClean(file, user, assignment);

    const stream = await this.storage.getObjectStream(file.storageKey);
    return { stream, mimeType: file.mimeType, originalName: safeDisplayName };
  }
}
