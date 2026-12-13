import { Injectable, NotFoundException } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../storage/storage.service';

@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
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
    const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

    const pdfBuffer = await new Promise<Buffer>((resolve) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      doc.rect(25, 25, doc.page.width - 50, doc.page.height - 50).stroke('#0f766e');
      doc.fontSize(20).fillColor('#0f766e').text(tenant.name, { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(14).fillColor('#0f172a').text(data.title, { align: 'center' });
      doc.moveDown(1.5);
      doc.fontSize(12).text(`Certificate No: ${certificateNumber}`, { align: 'center' });
      doc.moveDown(1);
      doc.fontSize(16).text(`Awarded to: ${data.recipientName}`, { align: 'center' });
      doc.moveDown(1);
      doc.fontSize(11).text(`Type: ${data.type}`, { align: 'center' });
      doc.text(`Issued (UTC): ${new Date().toISOString().slice(0, 10)}`, { align: 'center' });
      doc.moveDown(2);
      doc.fontSize(12).text(`${data.signedByName}`, { align: 'right' });
      doc.fontSize(10).fillColor('#475569').text(`${data.signedByTitle}`, { align: 'right' });
      doc.image(qrBuffer, 50, doc.page.height - 150, { width: 90 });
      doc.fontSize(8).text(`Verify: ${certificateNumber}`, 50, doc.page.height - 55);
      doc.end();
    });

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

  async getSignedCertificatePdf(tenantId: string, id: string) {
    const cert = await this.prisma.certificate.findFirst({ where: { id, tenantId } });
    if (!cert || !cert.storageKey) throw new NotFoundException('Certificate PDF not found');
    const url = await this.storage.getSignedDownloadUrl(cert.storageKey, 300);
    return { url, certificateNumber: cert.certificateNumber };
  }
}
