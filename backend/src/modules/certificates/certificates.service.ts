import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as QRCode from 'qrcode';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { HtmlPdfService } from '../../common/pdf/html-pdf.service';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../storage/storage.service';

@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly htmlPdf: HtmlPdfService,
  ) {}

  async issueCertificate(
    tenantId: string,
    actorId: string,
    data: {
      userId: string;
      articleId?: string;
      type: string;
      title: string;
      titleFa?: string;
      recipientName: string;
      recipientNameFa?: string;
      signedByName: string;
      signedByTitle: string;
    },
  ) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const rand = Math.floor(100000 + Math.random() * 900000);
    const certificateNumber = `${tenant.slug.toUpperCase()}-CERT-${new Date().getUTCFullYear()}-${rand}`;

    const verifyUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify/${certificateNumber}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl);
    const article = data.articleId
      ? await this.prisma.article.findUnique({ where: { id: data.articleId }, select: { title: true, titleFa: true, trackingCode: true } })
      : null;

    const html = this.htmlPdf.buildCertificateHtml({
      tenantName: tenant.name,
      tenantNameFa: tenant.nameFa,
      certificateNumber,
      type: data.type,
      title: data.title,
      titleFa: data.titleFa,
      recipientName: data.recipientName,
      recipientNameFa: data.recipientNameFa,
      articleTitle: article ? article.titleFa || article.title : null,
      trackingCode: article?.trackingCode || null,
      signedByName: data.signedByName,
      signedByTitle: data.signedByTitle,
      qrDataUrl,
    });
    const pdfBuffer = await this.htmlPdf.renderHtmlToPdf(html, false);

    const uploaded = await this.storage.uploadPrivateFile(tenantId, 'certificates', {
      fieldname: 'file',
      originalname: `${certificateNumber}.pdf`,
      encoding: '7bit',
      mimetype: 'application/pdf',
      size: pdfBuffer.length,
      buffer: pdfBuffer,
    } as Express.Multer.File);

    return this.prisma.certificate.create({
      data: {
        certificateNumber,
        tenantId,
        articleId: data.articleId || null,
        userId: data.userId,
        type: data.type,
        title: data.title,
        titleFa: data.titleFa,
        recipientName: data.recipientName,
        recipientNameFa: data.recipientNameFa,
        issuedById: actorId,
        signedByName: data.signedByName,
        signedByTitle: data.signedByTitle,
        storageKey: uploaded.storageKey,
      },
    });
  }

  async verifyPublic(certificateNumber: string) {
    const cert = await this.prisma.certificate.findUnique({
      where: { certificateNumber },
      include: { tenant: { select: { name: true, nameFa: true, slug: true } } },
    });
    if (!cert) throw new NotFoundException('Certificate not found');

    return {
      certificateNumber: cert.certificateNumber,
      type: cert.type,
      title: cert.title,
      titleFa: cert.titleFa,
      recipientName: cert.recipientName,
      issuedAt: cert.issuedAt,
      isRevoked: cert.isRevoked,
      revokedReason: cert.isRevoked ? cert.revokedReason : null,
      tenant: cert.tenant,
    };
  }

  async revokeCertificate(tenantId: string, id: string, reason: string) {
    const cert = await this.prisma.certificate.findFirst({ where: { id, tenantId } });
    if (!cert) throw new NotFoundException('Certificate not found');
    return this.prisma.certificate.update({
      where: { id },
      data: { isRevoked: true, revokedReason: reason, revokedAt: new Date() },
    });
  }

  async getSignedCertificatePdf(tenantId: string, id: string, user?: AuthUser) {
    const cert = await this.prisma.certificate.findFirst({ where: { id, tenantId } });
    if (!cert || !cert.storageKey) throw new NotFoundException('Certificate PDF not found');
    if (user && !user.isSuperAdmin && cert.userId !== user.userId) {
      const scopedPerms = new Set<string>();
      for (const r of user.roles || []) {
        if (r.tenantId === null || r.tenantId === tenantId) {
          for (const p of r.permissions || []) scopedPerms.add(p);
        }
      }
      if (!scopedPerms.has('article:decide') && !scopedPerms.has('article:view_all')) {
        throw new ForbiddenException('You are not authorized to download this certificate');
      }
    }
    const url = await this.storage.getSignedDownloadUrl(cert.storageKey, 300);
    return { url, certificateNumber: cert.certificateNumber };
  }
}
