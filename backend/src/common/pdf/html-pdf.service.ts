import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Browser, chromium } from 'playwright-core';

@Injectable()
export class HtmlPdfService implements OnModuleDestroy {
  private readonly logger = new Logger(HtmlPdfService.name);
  private browser: Browser | null = null;
  private fontCssCache: string | null = null;

  async onModuleDestroy() {
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
    }
  }

  private getEmbeddedFontCss(): string {
    if (this.fontCssCache !== null) return this.fontCssCache;
    const candidates = [
      path.resolve(process.cwd(), 'assets', 'fonts'),
      path.resolve(process.cwd(), 'backend', 'assets', 'fonts'),
    ];
    const fontDir = candidates.find((d) => fs.existsSync(path.join(d, 'Vazirmatn-Regular.ttf')));
    if (!fontDir) {
      this.logger.warn('Vazirmatn TTF fonts not found; falling back to system fonts');
      this.fontCssCache = '';
      return '';
    }
    const regB64 = fs.readFileSync(path.join(fontDir, 'Vazirmatn-Regular.ttf')).toString('base64');
    const boldPath = path.join(fontDir, 'Vazirmatn-Bold.ttf');
    const boldB64 = fs.existsSync(boldPath) ? fs.readFileSync(boldPath).toString('base64') : regB64;

    this.fontCssCache = `
      @font-face {
        font-family: 'Vazirmatn';
        src: url(data:font/ttf;base64,${regB64}) format('truetype');
        font-weight: 400;
        font-style: normal;
      }
      @font-face {
        font-family: 'Vazirmatn';
        src: url(data:font/ttf;base64,${boldB64}) format('truetype');
        font-weight: 700;
        font-style: normal;
      }
    `;
    return this.fontCssCache;
  }

  private findChromiumExecutable(): string | undefined {
    if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) {
      return process.env.CHROMIUM_PATH;
    }
    const msCache = '/root/.cache/ms-playwright';
    if (fs.existsSync(msCache)) {
      for (const dir of fs.readdirSync(msCache)) {
        const candidate1 = path.join(msCache, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
        if (fs.existsSync(candidate1)) return candidate1;
        const candidate2 = path.join(msCache, dir, 'chrome-linux', 'chrome');
        if (fs.existsSync(candidate2)) return candidate2;
      }
    }
    return undefined;
  }

  private async getBrowser(): Promise<Browser> {
    if (this.browser && this.browser.isConnected()) return this.browser;
    const executablePath = this.findChromiumExecutable();
    const cleanEnv = { ...process.env };
    delete cleanEnv.LD_PRELOAD;

    this.browser = await chromium.launch({
      headless: true,
      executablePath,
      env: cleanEnv,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });
    return this.browser;
  }

  async renderHtmlToPdf(htmlBody: string, landscape = false): Promise<Buffer> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();
    try {
      const fontCss = this.getEmbeddedFontCss();
      const fullHtml = htmlBody.replace('/*__EMBEDDED_FONTS__*/', fontCss);
      await page.setContent(fullHtml, { waitUntil: 'load' });
      const pdf = await page.pdf({
        format: 'A4',
        landscape,
        printBackground: true,
        margin: { top: '14mm', right: '14mm', bottom: '14mm', left: '14mm' },
      });
      return Buffer.from(pdf);
    } finally {
      await page.close().catch(() => {});
    }
  }

  escapeHtml(str: unknown): string {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  formatDates(date = new Date()) {
    const jalali = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: 'long',
      day: '2-digit',
    }).format(date);
    const gregorian = date.toISOString().slice(0, 10);
    return { jalali, gregorian };
  }

  buildCertificateHtml(params: {
    tenantName: string;
    tenantNameFa?: string | null;
    certificateNumber: string;
    type: string;
    title: string;
    titleFa?: string | null;
    recipientName: string;
    recipientNameFa?: string | null;
    articleTitle?: string | null;
    trackingCode?: string | null;
    signedByName: string;
    signedByTitle: string;
    qrDataUrl: string;
    issuedAt?: Date;
  }): string {
    const { jalali, gregorian } = this.formatDates(params.issuedAt || new Date());
    const esc = (v: unknown) => this.escapeHtml(v);

    return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <style>
    /*__EMBEDDED_FONTS__*/
    * { box-sizing: border-box; }
    body {
      font-family: 'Vazirmatn', Tahoma, sans-serif;
      margin: 0;
      padding: 0;
      color: #0f172a;
      background: #ffffff;
    }
    .frame {
      border: 3px solid #0f766e;
      border-radius: 12px;
      padding: 28px 34px;
      min-height: 258mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #cbd5e1;
      padding-bottom: 16px;
    }
    .header h1 { margin: 0; font-size: 20px; color: #0f766e; }
    .header h2 { margin: 4px 0 0; font-size: 13px; color: #475569; direction: ltr; }
    .cert-meta {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #475569;
      margin-top: 14px;
    }
    .body-block {
      text-align: center;
      margin: 28px 0;
      line-height: 2;
    }
    .badge {
      display: inline-block;
      background: #f0fdfa;
      border: 1px solid #0f766e;
      color: #0f766e;
      padding: 4px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 14px;
    }
    .title-fa { font-size: 22px; font-weight: 700; margin: 8px 0; color: #0f172a; }
    .title-en { font-size: 14px; color: #334155; direction: ltr; margin-bottom: 18px; }
    .recipient { font-size: 20px; font-weight: 700; color: #0f766e; margin: 12px 0; }
    .article-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 16px;
      margin: 16px auto;
      max-width: 90%;
      font-size: 13px;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-top: 1px solid #cbd5e1;
      padding-top: 16px;
    }
    .qr-box { text-align: center; font-size: 10px; color: #475569; }
    .qr-box img { width: 88px; height: 88px; display: block; margin: 0 auto 4px; }
    .sig-box { text-align: left; }
    .sig-line { font-weight: 700; font-size: 14px; color: #0f172a; }
    .sig-title { font-size: 12px; color: #475569; }
  </style>
</head>
<body>
  <div class="frame">
    <div>
      <div class="header">
        <h1>${esc(params.tenantNameFa || params.tenantName)}</h1>
        <h2>${esc(params.tenantName)}</h2>
      </div>
      <div class="cert-meta">
        <span>شماره گواهی: <strong dir="ltr">${esc(params.certificateNumber)}</strong></span>
        <span>تاریخ صدور: <strong>${esc(jalali)}</strong> (<span dir="ltr">${esc(gregorian)}</span>)</span>
      </div>
    </div>

    <div class="body-block">
      <div class="badge">${esc(params.type)}</div>
      <div class="title-fa">${esc(params.titleFa || params.title)}</div>
      <div class="title-en">${esc(params.title)}</div>
      <p style="font-size: 14px; margin: 10px 0;">بدین‌وسیله گواهی می‌شود جناب آقای / سرکار خانم:</p>
      <div class="recipient">${esc(params.recipientNameFa || params.recipientName)}</div>
      <div style="font-size: 13px; color: #475569;" dir="ltr">${esc(params.recipientName)}</div>
      ${
        params.articleTitle
          ? `<div class="article-box">
               <div>مقاله با کد رهگیری <strong dir="ltr">${esc(params.trackingCode || '-')}</strong>:</div>
               <div style="font-weight: 700; margin-top: 4px;">${esc(params.articleTitle)}</div>
             </div>`
          : ''
      }
    </div>

    <div class="footer">
      <div class="qr-box">
        <img src="${params.qrDataUrl}" alt="QR Verification" />
        <div dir="ltr">${esc(params.certificateNumber)}</div>
      </div>
      <div class="sig-box">
        <div class="sig-line">${esc(params.signedByName)}</div>
        <div class="sig-title">${esc(params.signedByTitle)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
  }

  buildArticlesReportHtml(params: {
    tenantName: string;
    tenantNameFa?: string | null;
    articles: Array<{
      trackingCode: string;
      title: string;
      titleFa?: string | null;
      status: string;
      articleType: string;
      categoryName: string;
      submitterName: string;
      createdAt: Date;
    }>;
  }): string {
    const { jalali, gregorian } = this.formatDates(new Date());
    const esc = (v: unknown) => this.escapeHtml(v);
    const rows = params.articles
      .map(
        (a, i) => `
      <tr>
        <td>${i + 1}</td>
        <td dir="ltr" style="font-family: monospace;">${esc(a.trackingCode)}</td>
        <td>
          <div style="font-weight:700;">${esc(a.titleFa || a.title)}</div>
          ${a.titleFa ? `<div dir="ltr" style="font-size:10px;color:#475569;">${esc(a.title)}</div>` : ''}
        </td>
        <td>${esc(a.articleType)}</td>
        <td>${esc(a.categoryName)}</td>
        <td>${esc(a.submitterName)}</td>
        <td>${esc(a.status)}</td>
        <td>${esc(this.formatDates(a.createdAt).jalali)}</td>
      </tr>`,
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <style>
    /*__EMBEDDED_FONTS__*/
    * { box-sizing: border-box; }
    body { font-family: 'Vazirmatn', Tahoma, sans-serif; font-size: 11px; color: #0f172a; margin: 0; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f766e; padding-bottom: 10px; margin-bottom: 14px; }
    h1 { margin: 0; font-size: 16px; color: #0f766e; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; }
    tr { page-break-inside: avoid; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>گزارش جامع مقالات ارسالی — ${esc(params.tenantNameFa || params.tenantName)}</h1>
      <div style="color:#475569;font-size:10px;" dir="ltr">${esc(params.tenantName)}</div>
    </div>
    <div style="font-size:10px;color:#475569;">
      <div>تاریخ گزارش: ${esc(jalali)} (<span dir="ltr">${esc(gregorian)}</span>)</div>
      <div>تعداد کل: <strong>${params.articles.length}</strong></div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>کد رهگیری</th>
        <th>عنوان مقاله</th>
        <th>نوع مطالعه</th>
        <th>محور</th>
        <th>نویسنده مسئول</th>
        <th>وضعیت</th>
        <th>تاریخ ثبت</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
  }
}
