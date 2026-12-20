import { Injectable } from '@nestjs/common';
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
      myArticles,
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
      this.prisma.article.count({ where: { tenantId, submitterId: userId } }),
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
          firstName: true,
          lastName: true,
          firstNameFa: true,
          lastNameFa: true,
          reviewerProfile: { select: { maxConcurrent: true } },
          _count: {
            select: {
              reviewAssignments: { where: { completedAt: null, isReplaced: false } },
            },
          },
        },
        take: 8,
      }),
    ]);

    const decided = accepted + rejected;
    const acceptanceRate = decided > 0 ? Math.round((accepted / decided) * 1000) / 10 : 0;

    return {
      adminMetrics: {
        totalUsers,
        totalArticles,
        underReview,
        accepted,
        rejected,
        acceptanceRate,
        overdueReviews,
      },
      authorMetrics: {
        myArticles,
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
        capacity: r.reviewerProfile?.maxConcurrent ?? 4,
      })),
    };
  }

  async exportArticlesCsv(tenantId: string): Promise<string> {
    const articles = await this.prisma.article.findMany({
      where: { tenantId },
      include: { category: true, submitter: true },
      orderBy: { createdAt: 'desc' },
    });
    const header = 'TrackingCode,Title,Status,ArticleType,Category,Submitter,CreatedAt\n';
    const rows = articles.map((a) =>
      [
        sanitizeSpreadsheetCell(a.trackingCode),
        `"${sanitizeSpreadsheetCell(a.title).replace(/"/g, '""')}"`,
        sanitizeSpreadsheetCell(a.status),
        sanitizeSpreadsheetCell(a.articleType),
        `"${sanitizeSpreadsheetCell(a.category?.name || '').replace(/"/g, '""')}"`,
        `"${sanitizeSpreadsheetCell(`${a.submitter.firstName} ${a.submitter.lastName}`).replace(/"/g, '""')}"`,
        a.createdAt.toISOString(),
      ].join(','),
    );
    return header + rows.join('\n');
  }

  async exportArticlesXlsx(tenantId: string): Promise<Buffer> {
    const articles = await this.prisma.article.findMany({
      where: { tenantId },
      include: { category: true, submitter: true },
      orderBy: { createdAt: 'desc' },
    });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Articles Report');
    ws.columns = [
      { header: 'Tracking Code', key: 'trackingCode', width: 20 },
      { header: 'Title', key: 'title', width: 45 },
      { header: 'Status', key: 'status', width: 24 },
      { header: 'Type', key: 'articleType', width: 20 },
      { header: 'Category', key: 'category', width: 22 },
      { header: 'Submitter', key: 'submitter', width: 24 },
      { header: 'Created (UTC)', key: 'createdAt', width: 24 },
    ];

    for (const a of articles) {
      ws.addRow({
        trackingCode: sanitizeSpreadsheetCell(a.trackingCode),
        title: sanitizeSpreadsheetCell(a.title),
        status: sanitizeSpreadsheetCell(a.status),
        articleType: sanitizeSpreadsheetCell(a.articleType),
        category: sanitizeSpreadsheetCell(a.category?.name || '-'),
        submitter: sanitizeSpreadsheetCell(`${a.submitter.firstName} ${a.submitter.lastName}`),
        createdAt: a.createdAt.toISOString(),
      });
    }

    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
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
