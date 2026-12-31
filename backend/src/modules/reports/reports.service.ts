import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ArticleStatus, InvitationStatus } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import { HtmlPdfService } from '../../common/pdf/html-pdf.service';
import { sanitizeSpreadsheetCell } from '../../common/utils/security.util';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly htmlPdf: HtmlPdfService,
  ) {}

  async getDashboardOverview(tenantId: string, userId: string) {
    const [
      totalUsers,
      totalArticles,
      underReview,
      accepted,
      rejected,
      outOfScopeArticles,
      outOfScopeReviews,
      outOfScopeInvitations,
      myArticles,
      myAccepted,
      myPendingInvitations,
      myPendingReviews,
      myCompletedReviews,
      overdueReviews,
      statusGroups,
      studyTypeGroups,
      activeReviewers,
    ] = await Promise.all([
      this.prisma.membership.count({ where: { tenantId, isActive: true } }),
      this.prisma.article.count({ where: { tenantId } }),
      this.prisma.article.count({ where: { tenantId, status: ArticleStatus.UNDER_REVIEW } }),
      this.prisma.article.count({ where: { tenantId, status: ArticleStatus.ACCEPTED } }),
      this.prisma.article.count({ where: { tenantId, status: ArticleStatus.REJECTED } }),
      this.prisma.article.count({ where: { tenantId, isOutOfScope: true } }),
      this.prisma.review.count({ where: { isInScope: false, round: { article: { tenantId } } } }),
      this.prisma.reviewerInvitation.count({ where: { isOutOfScope: true, round: { article: { tenantId } } } }),
      this.prisma.article.count({ where: { tenantId, submitterId: userId } }),
      this.prisma.article.count({ where: { tenantId, submitterId: userId, status: ArticleStatus.ACCEPTED } }),
      this.prisma.reviewerInvitation.count({
        where: { reviewerId: userId, status: InvitationStatus.PENDING, round: { article: { tenantId } } },
      }),
      this.prisma.reviewAssignment.count({
        where: { reviewerId: userId, completedAt: null, isReplaced: false, round: { article: { tenantId } } },
      }),
      this.prisma.reviewAssignment.count({
        where: { reviewerId: userId, completedAt: { not: null }, isReplaced: false, round: { article: { tenantId } } },
      }),
      this.prisma.reviewAssignment.count({
        where: { completedAt: null, isReplaced: false, dueDate: { lt: new Date() }, round: { article: { tenantId } } },
      }),
      this.prisma.article.groupBy({
        by: ['status'],
        where: { tenantId },
        _count: { _all: true },
      }),
      this.prisma.article.groupBy({
        by: ['articleType'],
        where: { tenantId },
        _count: { _all: true },
      }),
      this.prisma.user.findMany({
        where: {
          isActive: true,
          userRoles: { some: { role: { code: 'REVIEWER' }, OR: [{ tenantId }, { tenantId: null }] } },
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          firstNameFa: true,
          lastNameFa: true,
          reviewerProfile: { select: { maxConcurrent: true } },
          _count: {
            select: {
              reviewAssignments: { where: { completedAt: null, isReplaced: false, round: { article: { tenantId } } } },
            },
          },
        },
      }),
    ]);

    const [
      completedAssignments,
      activeAssignments,
      pendingInvitations,
      nonDraftArticles,
      reviewerStatsRows,
    ] = await Promise.all([
      this.prisma.reviewAssignment.count({
        where: { completedAt: { not: null }, isReplaced: false, round: { article: { tenantId } } },
      }),
      this.prisma.reviewAssignment.count({
        where: { completedAt: null, isReplaced: false, round: { article: { tenantId } } },
      }),
      this.prisma.reviewerInvitation.count({
        where: { status: InvitationStatus.PENDING, round: { article: { tenantId } } },
      }),
      this.prisma.article.findMany({
        where: { tenantId, status: { not: ArticleStatus.DRAFT } },
        select: {
          id: true,
          reviewRounds: {
            orderBy: { roundNumber: 'desc' },
            take: 1,
            select: {
              assignments: { where: { isReplaced: false }, select: { completedAt: true } },
              invitations: { where: { status: InvitationStatus.PENDING }, select: { id: true } },
            },
          },
        },
      }),
      this.prisma.user.findMany({
        where: {
          isActive: true,
          userRoles: { some: { role: { code: 'REVIEWER' }, OR: [{ tenantId }, { tenantId: null }] } },
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          firstNameFa: true,
          lastNameFa: true,
          reviewerProfile: { select: { maxConcurrent: true } },
          reviewAssignments: {
            where: { isReplaced: false, round: { article: { tenantId } } },
            select: { completedAt: true },
          },
          reviewerInvitations: {
            where: { status: InvitationStatus.PENDING, round: { article: { tenantId } } },
            select: { id: true },
          },
        },
      }),
    ]);

    let articlesCompleted = 0;
    let articlesActive = 0;
    let articlesPendingOnly = 0;
    let articlesUnassigned = 0;
    for (const a of nonDraftArticles) {
      const rnd = a.reviewRounds[0];
      const asgs = rnd?.assignments || [];
      const invs = rnd?.invitations || [];
      if (asgs.some((x) => x.completedAt)) articlesCompleted += 1;
      else if (asgs.length > 0) articlesActive += 1;
      else if (invs.length > 0) articlesPendingOnly += 1;
      else articlesUnassigned += 1;
    }

    const totalTasks = completedAssignments + activeAssignments + pendingInvitations;
    const totalNonDraft = nonDraftArticles.length;
    const assignedArticles = articlesCompleted + articlesActive + articlesPendingOnly;

    const reviewerProgress = reviewerStatsRows
      .map((r) => {
        const completed = r.reviewAssignments.filter((x) => x.completedAt).length;
        const active = r.reviewAssignments.length - completed;
        const pending = r.reviewerInvitations.length;
        return {
          id: r.id,
          name: `${r.firstNameFa || r.firstName} ${r.lastNameFa || r.lastName}`.trim(),
          email: r.email,
          completed,
          active,
          pending,
          total: completed + active + pending,
          capacity: r.reviewerProfile?.maxConcurrent ?? 22,
        };
      })
      .sort((a, b) => b.completed - a.completed || b.active - a.active || b.pending - a.pending);

    const decided = accepted + rejected;
    const acceptanceRate = decided > 0 ? Math.round((accepted / decided) * 1000) / 10 : 0;

    return {
      adminMetrics: {
        totalUsers,
        totalArticles,
        underReview,
        accepted,
        rejected,
        outOfScopeArticles,
        outOfScopeReviews,
        outOfScopeInvitations,
        acceptanceRate,
        overdueReviews,
      },
      authorMetrics: {
        myArticles,
        myAccepted,
      },
      reviewerMetrics: {
        myPendingInvitations,
        myPendingReviews,
        myCompletedReviews,
      },
      statusBreakdown: statusGroups.map((g) => ({
        status: g.status,
        count: g._count._all,
      })),
      studyTypeBreakdown: studyTypeGroups.map((g) => ({
        studyType: g.articleType || 'Unknown',
        count: g._count._all,
      })),
      reviewerWorkload: activeReviewers.map((r: any) => ({
        name: `${r.firstNameFa || r.firstName} ${r.lastNameFa || r.lastName}`.trim(),
        active: r._count?.reviewAssignments ?? 0,
        capacity: r.reviewerProfile?.maxConcurrent ?? 22,
      })),
      reviewProgress: {
        totalArticles: totalNonDraft,
        articlesCompleted,
        articlesActive,
        articlesPendingOnly,
        articlesUnassigned,
        completedAssignments,
        activeAssignments,
        pendingInvitations,
        coveragePct: totalNonDraft > 0 ? Math.round((assignedArticles / totalNonDraft) * 1000) / 10 : 0,
        completionPct: totalTasks > 0 ? Math.round((completedAssignments / totalTasks) * 1000) / 10 : 0,
      },
      reviewerProgress,
    };
  }

  private async loadArticlesForExport(tenantId: string) {
    const articles = await this.prisma.article.findMany({
      where: { tenantId },
      include: {
        category: true,
        submitter: true,
        authors: { orderBy: { order: 'asc' } },
        aiEvaluations: { orderBy: { createdAt: 'desc' }, take: 1 },
        decisions: { orderBy: { createdAt: 'desc' }, take: 1 },
        reviewRounds: {
          orderBy: { roundNumber: 'desc' },
          take: 1,
          include: {
            assignments: {
              where: { isReplaced: false },
              include: {
                reviewer: { select: { firstName: true, lastName: true, firstNameFa: true, lastNameFa: true, email: true } },
                review: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return articles.map((a) => {
      const latestAi = a.aiEvaluations[0] || null;
      const latestDecision = a.decisions[0] || null;
      const roundAssignments = a.reviewRounds[0]?.assignments || [];
      const submittedReviews = roundAssignments.map((asg) => asg.review).filter((r): r is NonNullable<typeof r> => Boolean(r));
      const humanScores = submittedReviews
        .filter((r) => r.isInScope !== false)
        .map((r) => r.normalizedScore)
        .filter((s): s is number => typeof s === 'number' && !Number.isNaN(s));
      const humanAvg = humanScores.length
        ? Math.round((humanScores.reduce((acc, v) => acc + v, 0) / humanScores.length) * 10) / 10
        : null;
      const aiPercent = latestAi ? Math.round(latestAi.percentage * 10) / 10 : null;
      const scoreGap = aiPercent !== null && humanAvg !== null ? Math.round(Math.abs(aiPercent - humanAvg) * 10) / 10 : null;
      const reviewerNames = roundAssignments
        .map((asg) =>
          `${asg.reviewer.firstNameFa || asg.reviewer.firstName || ''} ${asg.reviewer.lastNameFa || asg.reviewer.lastName || ''}`.trim() ||
          asg.reviewer.email,
        )
        .join(' | ');
      const recommendations = submittedReviews.map((r) => r.recommendation).join(' | ');
      const authorsText = a.authors.length
        ? a.authors.map((au) => `${au.firstName} ${au.lastName} (${au.email})`).join(' | ')
        : `${a.submitter.firstName} ${a.submitter.lastName} (${a.submitter.email})`;

      return {
        trackingCode: a.trackingCode,
        titleFa: a.titleFa || '',
        title: a.title || '',
        articleType: a.articleType || '',
        category: a.category?.nameFa || a.category?.name || '',
        status: a.status,
        finalDecision: latestDecision?.decision || '',
        decisionRationale: latestDecision?.rationale || '',
        assignedReviewersCount: roundAssignments.length,
        completedReviewsCount: submittedReviews.length,
        reviewerNames,
        recommendations,
        humanAvgPercent: humanAvg,
        aiPercent,
        aiRawScore: latestAi ? `${latestAi.rawScore}/${latestAi.ceilingScore}` : '',
        scoreGap,
        isOutOfScope: a.isOutOfScope,
        outOfScopeReason: a.outOfScopeReason || '',
        authors: authorsText,
        submitterEmail: a.submitter.email,
        createdAt: a.createdAt.toISOString(),
      };
    });
  }

  async exportArticlesCsv(tenantId: string): Promise<string> {
    const rowsData = await this.loadArticlesForExport(tenantId);
    const csvCell = (val: unknown) => `"${sanitizeSpreadsheetCell(String(val ?? '')).replace(/"/g, '""')}"`;
    const headers = [
      'TrackingCode',
      'TitleFa',
      'TitleEn',
      'StudyType',
      'Category',
      'Status',
      'FinalDecision',
      'AssignedReviewers',
      'CompletedReviews',
      'ReviewerNames',
      'ReviewerRecommendations',
      'HumanAvgPercent',
      'AiPercent',
      'AiRawScore',
      'ScoreGapPercent',
      'OutOfScope',
      'OutOfScopeReason',
      'DecisionRationale',
      'Authors',
      'SubmitterEmail',
      'CreatedAtUTC',
    ];
    const lines = rowsData.map((r) =>
      [
        r.trackingCode,
        r.titleFa,
        r.title,
        r.articleType,
        r.category,
        r.status,
        r.finalDecision,
        r.assignedReviewersCount,
        r.completedReviewsCount,
        r.reviewerNames,
        r.recommendations,
        r.humanAvgPercent ?? '',
        r.aiPercent ?? '',
        r.aiRawScore,
        r.scoreGap ?? '',
        r.isOutOfScope ? 'YES' : 'NO',
        r.outOfScopeReason,
        r.decisionRationale,
        r.authors,
        r.submitterEmail,
        r.createdAt,
      ]
        .map(csvCell)
        .join(','),
    );
    return '\uFEFF' + headers.join(',') + '\n' + lines.join('\n');
  }

  async exportArticlesXlsx(tenantId: string): Promise<Buffer> {
    const rowsData = await this.loadArticlesForExport(tenantId);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Articles & Review Results');
    ws.views = [{ rightToLeft: true }];
    ws.columns = [
      { header: 'کد مقاله (Tracking Code)', key: 'trackingCode', width: 18 },
      { header: 'عنوان فارسی', key: 'titleFa', width: 42 },
      { header: 'عنوان لاتین', key: 'title', width: 42 },
      { header: 'نوع مطالعه', key: 'articleType', width: 24 },
      { header: 'محور / دسته‌بندی', key: 'category', width: 26 },
      { header: 'وضعیت', key: 'status', width: 20 },
      { header: 'تصمیم نهایی', key: 'finalDecision', width: 22 },
      { header: 'تعداد داور تخصیصی', key: 'assignedReviewersCount', width: 16 },
      { header: 'تعداد داوری تکمیل‌شده', key: 'completedReviewsCount', width: 18 },
      { header: 'نام داوران', key: 'reviewerNames', width: 32 },
      { header: 'پیشنهاد داوران', key: 'recommendations', width: 24 },
      { header: 'میانگین نمره داور (%)', key: 'humanAvgPercent', width: 18 },
      { header: 'نمره AI (%)', key: 'aiPercent', width: 14 },
      { header: 'نمره خام AI', key: 'aiRawScore', width: 14 },
      { header: 'اختلاف AI و داور (%)', key: 'scoreGap', width: 18 },
      { header: 'خارج از محور کنگره', key: 'outOfScope', width: 16 },
      { header: 'دلیل عدم ارتباط با محور', key: 'outOfScopeReason', width: 32 },
      { header: 'دلیل تصمیم نهایی', key: 'decisionRationale', width: 36 },
      { header: 'نویسندگان', key: 'authors', width: 36 },
      { header: 'ایمیل ارسال‌کننده', key: 'submitterEmail', width: 26 },
      { header: 'تاریخ ثبت (UTC)', key: 'createdAt', width: 22 },
    ];
    ws.getRow(1).font = { bold: true };

    for (const r of rowsData) {
      ws.addRow({
        trackingCode: sanitizeSpreadsheetCell(r.trackingCode),
        titleFa: sanitizeSpreadsheetCell(r.titleFa),
        title: sanitizeSpreadsheetCell(r.title),
        articleType: sanitizeSpreadsheetCell(r.articleType),
        category: sanitizeSpreadsheetCell(r.category || '-'),
        status: sanitizeSpreadsheetCell(r.status),
        finalDecision: sanitizeSpreadsheetCell(r.finalDecision || '-'),
        assignedReviewersCount: r.assignedReviewersCount,
        completedReviewsCount: r.completedReviewsCount,
        reviewerNames: sanitizeSpreadsheetCell(r.reviewerNames || '-'),
        recommendations: sanitizeSpreadsheetCell(r.recommendations || '-'),
        humanAvgPercent: r.humanAvgPercent ?? '',
        aiPercent: r.aiPercent ?? '',
        aiRawScore: sanitizeSpreadsheetCell(r.aiRawScore || '-'),
        scoreGap: r.scoreGap ?? '',
        outOfScope: r.isOutOfScope ? 'بله' : 'خیر',
        outOfScopeReason: sanitizeSpreadsheetCell(r.outOfScopeReason || '-'),
        decisionRationale: sanitizeSpreadsheetCell(r.decisionRationale || '-'),
        authors: sanitizeSpreadsheetCell(r.authors),
        submitterEmail: sanitizeSpreadsheetCell(r.submitterEmail),
        createdAt: r.createdAt,
      });
    }

    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

  private async loadDetailedReviewsForExport(tenantId: string) {
    const reviews = await this.prisma.review.findMany({
      where: { round: { article: { tenantId } } },
      include: {
        reviewer: { select: { firstName: true, lastName: true, firstNameFa: true, lastNameFa: true, email: true } },
        assignment: { select: { assignmentRole: true, dueDate: true } },
        form: { select: { name: true, nameFa: true } },
        round: {
          include: {
            article: {
              include: {
                aiEvaluations: { orderBy: { createdAt: 'desc' }, take: 1 },
              },
            },
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });

    return reviews.map((rev) => {
      const art = rev.round.article;
      const latestAi = art.aiEvaluations[0] || null;
      const reviewerName =
        `${rev.reviewer.firstNameFa || rev.reviewer.firstName || ''} ${rev.reviewer.lastNameFa || rev.reviewer.lastName || ''}`.trim() ||
        rev.reviewer.email;
      return {
        trackingCode: art.trackingCode,
        title: art.titleFa || art.title,
        articleType: art.articleType || '',
        roundNumber: rev.round.roundNumber,
        formName: rev.form?.nameFa || rev.form?.name || '',
        reviewerName,
        reviewerEmail: rev.reviewer.email,
        assignmentRole: rev.assignment?.assignmentRole || 'PRIMARY',
        rawScore: rev.rawScore ?? '',
        maxPossibleScore: rev.maxPossibleScore ?? '',
        normalizedScore: rev.normalizedScore ?? '',
        isInScope: rev.isInScope,
        outOfScopeReason: rev.outOfScopeReason || '',
        aiPercent: latestAi ? Math.round(latestAi.percentage * 10) / 10 : '',
        recommendation: rev.recommendation,
        commentsForAuthor: rev.commentsForAuthor || '',
        confidentialComments: rev.confidentialComments || '',
        submittedAt: rev.submittedAt.toISOString(),
      };
    });
  }

  async exportReviewsCsv(tenantId: string): Promise<string> {
    const rows = await this.loadDetailedReviewsForExport(tenantId);
    const csvCell = (val: unknown) => `"${sanitizeSpreadsheetCell(String(val ?? '')).replace(/"/g, '""')}"`;
    const headers = [
      'TrackingCode',
      'Title',
      'StudyType',
      'Round',
      'ReviewForm',
      'ReviewerName',
      'ReviewerEmail',
      'AssignmentRole',
      'RawScore',
      'MaxScore',
      'NormalizedPercent',
      'InScope',
      'OutOfScopeReason',
      'AiPercent',
      'Recommendation',
      'CommentsForAuthor',
      'ConfidentialComments',
      'SubmittedAtUTC',
    ];
    const lines = rows.map((r) =>
      [
        r.trackingCode,
        r.title,
        r.articleType,
        r.roundNumber,
        r.formName,
        r.reviewerName,
        r.reviewerEmail,
        r.assignmentRole,
        r.rawScore,
        r.maxPossibleScore,
        r.normalizedScore,
        r.isInScope === false ? 'NO' : 'YES',
        r.outOfScopeReason,
        r.aiPercent,
        r.recommendation,
        r.commentsForAuthor,
        r.confidentialComments,
        r.submittedAt,
      ]
        .map(csvCell)
        .join(','),
    );
    return '\uFEFF' + headers.join(',') + '\n' + lines.join('\n');
  }

  async exportReviewsXlsx(tenantId: string): Promise<Buffer> {
    const rows = await this.loadDetailedReviewsForExport(tenantId);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Detailed Peer Reviews');
    ws.views = [{ rightToLeft: true }];
    ws.columns = [
      { header: 'کد مقاله', key: 'trackingCode', width: 18 },
      { header: 'عنوان مقاله', key: 'title', width: 42 },
      { header: 'نوع مطالعه', key: 'articleType', width: 22 },
      { header: 'دور داوری', key: 'roundNumber', width: 12 },
      { header: 'فرم داوری', key: 'formName', width: 32 },
      { header: 'نام داور', key: 'reviewerName', width: 24 },
      { header: 'ایمیل داور', key: 'reviewerEmail', width: 26 },
      { header: 'نقش داور', key: 'assignmentRole', width: 18 },
      { header: 'نمره خام', key: 'rawScore', width: 12 },
      { header: 'سقف نمره', key: 'maxPossibleScore', width: 12 },
      { header: 'نمره نرمال (%)', key: 'normalizedScore', width: 15 },
      { header: 'مرتبط با محور', key: 'inScopeLabel', width: 14 },
      { header: 'دلیل عدم ارتباط', key: 'outOfScopeReason', width: 30 },
      { header: 'نمره AI (%)', key: 'aiPercent', width: 14 },
      { header: 'پیشنهاد داور', key: 'recommendation', width: 20 },
      { header: 'نظر برای نویسنده', key: 'commentsForAuthor', width: 40 },
      { header: 'نظر محرمانه برای دبیر', key: 'confidentialComments', width: 40 },
      { header: 'تاریخ ثبت (UTC)', key: 'submittedAt', width: 22 },
    ];
    ws.getRow(1).font = { bold: true };
    for (const r of rows) {
      ws.addRow({
        ...r,
        trackingCode: sanitizeSpreadsheetCell(r.trackingCode),
        title: sanitizeSpreadsheetCell(r.title),
        articleType: sanitizeSpreadsheetCell(r.articleType),
        formName: sanitizeSpreadsheetCell(r.formName),
        inScopeLabel: r.isInScope === false ? 'خیر (خارج از محور)' : 'بله',
        outOfScopeReason: sanitizeSpreadsheetCell(r.outOfScopeReason || '-'),
        reviewerName: sanitizeSpreadsheetCell(r.reviewerName),
        reviewerEmail: sanitizeSpreadsheetCell(r.reviewerEmail),
        commentsForAuthor: sanitizeSpreadsheetCell(r.commentsForAuthor),
        confidentialComments: sanitizeSpreadsheetCell(r.confidentialComments),
      });
    }
    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }

  async getPublicResultLookupConfig() {
    const tenants = await this.prisma.tenant.findMany({
      where: { isActive: true },
      select: {
        slug: true,
        name: true,
        nameFa: true,
        publicResultLookupEnabled: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return {
      anyEnabled: tenants.some((t) => t.publicResultLookupEnabled),
      editions: tenants,
    };
  }

  async lookupPublicArticleResult(dto: { trackingCode: string; email: string; tenantSlug?: string }) {
    const code = (dto.trackingCode || '').trim();
    const email = (dto.email || '').trim().toLowerCase();
    if (!code || !email) {
      throw new NotFoundException('کد مقاله و ایمیل نویسنده را وارد کنید.');
    }

    const article = await this.prisma.article.findFirst({
      where: {
        trackingCode: { equals: code, mode: 'insensitive' },
        ...(dto.tenantSlug ? { tenant: { slug: dto.tenantSlug } } : {}),
      },
      include: {
        tenant: { select: { slug: true, name: true, nameFa: true, publicResultLookupEnabled: true } },
        category: { select: { name: true, nameFa: true } },
        submitter: { select: { email: true } },
        authors: { select: { email: true } },
        decisions: { orderBy: { createdAt: 'desc' }, take: 1 },
        reviewRounds: {
          orderBy: { roundNumber: 'desc' },
          take: 1,
          include: {
            reviews: {
              orderBy: { submittedAt: 'asc' },
              select: {
                recommendation: true,
                commentsForAuthor: true,
                submittedAt: true,
              },
            },
          },
        },
      },
    });

    // If a specific edition is targeted and disabled, report disabled immediately
    if (dto.tenantSlug) {
      const targetTenant = await this.prisma.tenant.findUnique({
        where: { slug: dto.tenantSlug },
        select: { publicResultLookupEnabled: true },
      });
      if (targetTenant && !targetTenant.publicResultLookupEnabled) {
        throw new ForbiddenException('امکان استعلام عمومی نتیجه داوری برای این دوره توسط مدیر سامانه غیرفعال است.');
      }
    }

    if (!article) {
      // Check if ANY tenant has it enabled; if none enabled, tell user it's disabled
      const anyEnabled = await this.prisma.tenant.count({ where: { isActive: true, publicResultLookupEnabled: true } });
      if (anyEnabled === 0) {
        throw new ForbiddenException('امکان استعلام عمومی نتیجه داوری در حال حاضر توسط مدیر سامانه غیرفعال است.');
      }
      throw new NotFoundException('مقاله‌ای با این کد رهگیری و ایمیل یافت نشد.');
    }

    if (!article.tenant.publicResultLookupEnabled) {
      throw new ForbiddenException('امکان استعلام عمومی نتیجه داوری برای این دوره توسط مدیر سامانه غیرفعال است.');
    }

    const validEmails = new Set<string>(
      [article.submitter?.email, ...article.authors.map((a) => a.email)]
        .filter(Boolean)
        .map((e) => String(e).trim().toLowerCase()),
    );

    if (!validEmails.has(email)) {
      throw new NotFoundException('مقاله‌ای با این کد رهگیری و ایمیل یافت نشد.');
    }

    const latestDecision = article.decisions[0] || null;
    const isFinalized =
      Boolean(latestDecision) ||
      ['ACCEPTED', 'REJECTED', 'MINOR_REVISION', 'MAJOR_REVISION', 'PUBLISHED'].includes(article.status);

    // Strictly expose ONLY final decision + anonymized author-visible comments (never confidential notes, reviewer identities, or AI data)
    const reviewerFeedback = isFinalized
      ? (article.reviewRounds[0]?.reviews || [])
          .filter((r) => (r.commentsForAuthor || '').trim().length > 0)
          .map((r, idx) => ({
            reviewerLabel: `داور ${idx + 1}`,
            recommendation: r.recommendation,
            commentsForAuthor: r.commentsForAuthor,
          }))
      : [];

    return {
      edition: {
        slug: article.tenant.slug,
        name: article.tenant.name,
        nameFa: article.tenant.nameFa,
      },
      trackingCode: article.trackingCode,
      title: article.title,
      titleFa: article.titleFa,
      articleType: article.articleType,
      categoryName: article.category?.nameFa || article.category?.name || null,
      status: article.status,
      finalDecision: latestDecision?.decision || null,
      decisionRationale: latestDecision?.rationale || null,
      decidedAt: latestDecision?.createdAt || null,
      submittedAt: article.submittedAt || article.createdAt,
      updatedAt: article.updatedAt,
      isFinalized,
      reviewerFeedback,
    };
  }

  async exportArticlesPdf(tenantId: string): Promise<Buffer> {
    const [tenant, articles] = await Promise.all([
      this.prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } }),
      this.prisma.article.findMany({
        where: { tenantId },
        include: { category: true, submitter: true },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    ]);

    const html = this.htmlPdf.buildArticlesReportHtml({
      tenantName: tenant.name,
      tenantNameFa: tenant.nameFa,
      articles: articles.map((a) => ({
        trackingCode: a.trackingCode,
        title: a.title,
        titleFa: a.titleFa,
        status: a.status,
        articleType: a.articleType,
        categoryName: a.category?.nameFa || a.category?.name || '-',
        submitterName: `${a.submitter.firstNameFa || a.submitter.firstName} ${a.submitter.lastNameFa || a.submitter.lastName}`,
        createdAt: a.createdAt,
      })),
    });

    return this.htmlPdf.renderHtmlToPdf(html, true);
  }
}
