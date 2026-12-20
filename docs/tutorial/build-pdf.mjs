import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('/root/mhealth-abs-check/backend/package.json');
const { chromium } = require('playwright-core');

const TUTORIAL_DIR = '/root/mhealth-abs-check/docs/tutorial';
const MD_PATH = path.join(TUTORIAL_DIR, 'DAVAR_USER_GUIDE_FA.md');
const HTML_PATH = path.join(TUTORIAL_DIR, 'DAVAR_USER_GUIDE_FA.html');
const PDF_PATH = path.join(TUTORIAL_DIR, 'DAVAR_USER_GUIDE_FA.pdf');
const CHROME_PATH = '/root/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';

const FONT_REGULAR = '/root/mhealth-abs-check/backend/assets/fonts/Vazirmatn-Regular.ttf';
const FONT_BOLD = '/root/mhealth-abs-check/backend/assets/fonts/Vazirmatn-Bold.ttf';

// Subtle, crisp visual highlight callout boxes (percentages relative to 1440x900 screenshot)
const ANNOTATIONS = {
  'images/03-ai-dashboard.png': [
    { num: '۱', left: 26.5, top: 15.2, width: 15.5, height: 4.4, color: '#0d9488', label: 'تنظیمات AI و ورود اکسل' },
    { num: '۲', left: 30.2, top: 27.6, width: 17.5, height: 4.5, color: '#ef4444', label: 'انتخاب نوع مطالعه و اجرای ارزیابی AI' },
    { num: '۳', left: 57.5, top: 27.6, width: 14.8, height: 3.8, color: '#f59e0b', label: 'فیلتر در انتظار و انتخاب گروهی مقالات' },
  ],
  'images/04-ai-comparison.png': [
    { num: '۱', left: 25.2, top: 8.6, width: 12.2, height: 4.5, color: '#0d9488', label: 'دکمه توزیع تصادفی داوران (کور بدون نمایش AI)' },
    { num: '۲', left: 3.2, top: 38.6, width: 25.5, height: 4.4, color: '#ef4444', label: 'فیلتر سریع مقالات با اختلاف نمره بالا (۱۰٪ تا ۲۵٪+)' },
    { num: '۳', left: 3.2, top: 53.5, width: 77.0, height: 34.0, color: '#3b82f6', label: 'نمودارهای تحلیلی پراکندگی و توزیع اختلاف نمره' },
  ],
  'images/05-admin-forms-import.png': [
    { num: '۱', left: 53.0, top: 37.5, width: 25.5, height: 11.5, color: '#0d9488', label: 'ویزارد ۱۰ مرحله‌ای ورود فایل اکسل (.xlsx)' },
  ],
  'images/06-admin-automations-batch.png': [
    { num: '۱', left: 17.5, top: 35.5, width: 61.0, height: 15.0, color: '#0d9488', label: 'مانیتور لحظه‌ای عملیات گروهی (AI، توزیع داور و تصمیم گروهی)' },
  ],
  'images/09-decisions.png': [
    { num: '۱', left: 17.5, top: 69.5, width: 61.5, height: 12.5, color: '#0d9488', label: 'جدول رتبه‌بندی علمی و انتخاب مقالات برای تصمیم گروهی یا ارسال به داور سوم' },
  ],
};

function toDataUri(filePath, mime) {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inlineFormat(text) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

function markdownToHtml(md) {
  const lines = md.split(/\r?\n/);
  const html = [];
  let inUl = false;
  let inOl = false;
  let inQuote = false;

  const closeLists = () => {
    if (inUl) { html.push('</ul>'); inUl = false; }
    if (inOl) { html.push('</ol>'); inOl = false; }
  };
  const closeQuote = () => {
    if (inQuote) { html.push('</blockquote>'); inQuote = false; }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      closeLists();
      closeQuote();
      continue;
    }

    // Skip top H1, top credits blockquote (already on cover page), and banner image
    if (i === 0 && line.startsWith('# ')) continue;
    if (i < 12 && (line === '>' || line.startsWith('> '))) continue;
    if (line.includes('images/nestor-labs-banner.jpg')) continue;

    if (line === '---') {
      closeLists();
      closeQuote();
      html.push('<hr class="section-sep" />');
      continue;
    }

    if (line === '>' || line.startsWith('> ')) {
      closeLists();
      if (!inQuote) { html.push('<blockquote class="callout">'); inQuote = true; }
      const content = line.startsWith('> ') ? line.slice(2).trim() : '';
      if (content) html.push(`<p>${inlineFormat(content)}</p>`);
      continue;
    } else if (inQuote) {
      closeQuote();
    }

    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      closeLists();
      const alt = escapeHtml(imgMatch[1]);
      const relPath = imgMatch[2];
      const absPath = path.resolve(TUTORIAL_DIR, relPath);
      const ext = path.extname(absPath).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.svg' ? 'image/svg+xml' : 'image/jpeg';
      const src = fs.existsSync(absPath) ? toDataUri(absPath, mime) : relPath;
      const annots = ANNOTATIONS[relPath] || [];
      const overlayHtml = annots
        .map(
          (a) => `
          <div class="annot-box" style="left:${a.left}%;top:${a.top}%;width:${a.width}%;height:${a.height}%;border-color:${a.color};">
            <span class="annot-badge" style="background:${a.color};">${a.num}</span>
          </div>`,
        )
        .join('');
      const legendHtml =
        annots.length > 0
          ? `<div class="annot-legend">${annots
              .map(
                (a) =>
                  `<span class="annot-pill"><span class="annot-dot" style="background:${a.color};">${a.num}</span>${escapeHtml(a.label)}</span>`,
              )
              .join('')}</div>`
          : '';

      html.push(`
        <figure class="shot">
          <div class="shot-wrap">
            <img src="${src}" alt="${alt}" />
            ${overlayHtml}
          </div>
          ${legendHtml}
          <figcaption>${alt}</figcaption>
        </figure>
      `);
      continue;
    }

    if (line.startsWith('## ')) {
      closeLists();
      html.push(`<h2 class="chapter">${inlineFormat(line.slice(3))}</h2>`);
      continue;
    }
    if (line.startsWith('### ')) {
      closeLists();
      html.push(`<h3>${inlineFormat(line.slice(4))}</h3>`);
      continue;
    }

    const olMatch = line.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) { html.push('</ul>'); inUl = false; }
      if (!inOl) { html.push('<ol>'); inOl = true; }
      html.push(`<li>${inlineFormat(olMatch[1])}</li>`);
      continue;
    }

    if (line.startsWith('- ')) {
      if (inOl) { html.push('</ol>'); inOl = false; }
      if (!inUl) { html.push('<ul>'); inUl = true; }
      html.push(`<li>${inlineFormat(line.slice(2))}</li>`);
      continue;
    }

    closeLists();
    html.push(`<p>${inlineFormat(line)}</p>`);
  }

  closeLists();
  closeQuote();
  return html.join('\n');
}

(async () => {
  const md = fs.readFileSync(MD_PATH, 'utf8');
  const bodyHtml = markdownToHtml(md);

  const fontRegUri = toDataUri(FONT_REGULAR, 'font/ttf');
  const fontBoldUri = toDataUri(FONT_BOLD, 'font/ttf');
  const davarJpg = path.join(TUTORIAL_DIR, 'images/davar-logo.jpg');
  const davarLogoUri = fs.existsSync(davarJpg)
    ? toDataUri(davarJpg, 'image/jpeg')
    : toDataUri(path.join(TUTORIAL_DIR, 'images/davar-logo.svg'), 'image/svg+xml');
  const nestorBannerUri = toDataUri(path.join(TUTORIAL_DIR, 'images/nestor-labs-banner.jpg'), 'image/jpeg');

  const fullHtml = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>راهنمای جامع سامانه هوشمند داوری علمی داور (Davar)</title>
  <style>
    @font-face {
      font-family: 'VazirmatnLocal';
      src: url('${fontRegUri}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'VazirmatnLocal';
      src: url('${fontBoldUri}') format('truetype');
      font-weight: 700;
      font-style: normal;
    }
    * { box-sizing: border-box; }
    body {
      font-family: 'VazirmatnLocal', Tahoma, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      line-height: 1.85;
      font-size: 10.8pt;
      direction: rtl;
    }
    @page {
      size: A4;
      margin: 18mm 15mm 18mm 15mm;
    }
    .cover {
      page-break-after: always;
      min-height: 254mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1.5px solid #e2e8f0;
      border-radius: 14px;
      padding: 28mm 16mm 16mm 16mm;
      background: linear-gradient(180deg, #f8fafc 0%, #ffffff 48%, #f8fafc 100%);
      text-align: center;
    }
    .cover-top {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .davar-logo {
      width: 82px;
      height: 82px;
      border-radius: 18px;
      object-fit: cover;
      box-shadow: 0 10px 24px rgba(15, 23, 42, 0.16);
    }
    .cover-badge {
      display: inline-block;
      background: #0f172a;
      color: #e2e8f0;
      padding: 4px 14px;
      border-radius: 999px;
      font-size: 9.5pt;
      font-weight: 700;
    }
    .cover h1 {
      font-size: 23pt;
      margin: 8px 0 4px 0;
      color: #0f172a;
      line-height: 1.45;
    }
    .cover-sub {
      font-size: 11.5pt;
      color: #475569;
      margin: 0;
    }
    /* Same-row Nestor Labs logo + Credits box with matched height */
    .credits-row {
      display: flex;
      flex-direction: row;
      align-items: stretch;
      gap: 14px;
      margin: 20px 0;
      text-align: right;
    }
    .nestor-banner-wrap {
      flex: 0 0 126px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
    }
    .nestor-banner {
      max-width: 100%;
      max-height: 112px;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
      border-radius: 6px;
    }
    .credits-box {
      flex: 1;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-right: 4px solid #0d9488;
      border-radius: 10px;
      padding: 12px 15px;
      font-size: 9.4pt;
      line-height: 1.85;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .credits-box strong { color: #0f172a; }
    .credits-ack {
      margin-top: 5px;
      padding-top: 5px;
      border-top: 1px dashed #e2e8f0;
      color: #334155;
      font-size: 9pt;
    }
    .cover-footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
      display: flex;
      justify-content: space-between;
      font-size: 9pt;
      color: #64748b;
    }
    .content { max-width: 100%; }
    h2.chapter {
      color: #0f172a;
      font-size: 14.5pt;
      border-bottom: 2px solid #0d9488;
      padding-bottom: 6px;
      margin-top: 22px;
      margin-bottom: 11px;
      page-break-after: avoid;
    }
    h3 {
      color: #0d9488;
      font-size: 11.8pt;
      margin-top: 15px;
      margin-bottom: 6px;
      page-break-after: avoid;
    }
    p { margin: 0 0 9px 0; text-align: justify; }
    ul, ol { margin: 4px 0 11px 0; padding-right: 22px; }
    li { margin-bottom: 4.5px; }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      background: #f1f5f9;
      color: #0f172a;
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 9.2pt;
      border: 1px solid #e2e8f0;
    }
    blockquote.callout {
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-right: 4px solid #0d9488;
      border-radius: 8px;
      padding: 10px 14px;
      margin: 12px 0;
      font-size: 9.8pt;
    }
    blockquote.callout p:last-child { margin-bottom: 0; }
    figure.shot {
      margin: 13px 0 17px 0;
      padding: 8px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #f8fafc;
      page-break-inside: avoid;
      text-align: center;
    }
    .shot-wrap {
      position: relative;
      display: inline-block;
      width: 100%;
    }
    .shot-wrap img {
      width: 100%;
      height: auto;
      border-radius: 6px;
      border: 1px solid #e2e8f0;
      display: block;
    }
    .annot-box {
      position: absolute;
      border: 2px solid #0d9488;
      border-radius: 6px;
      box-shadow: 0 0 0 2px rgba(255,255,255,0.65);
      pointer-events: none;
    }
    .annot-badge {
      position: absolute;
      top: -10px;
      right: -10px;
      width: 20px;
      height: 20px;
      border-radius: 999px;
      color: #ffffff;
      font-size: 9.5pt;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 5px rgba(0,0,0,0.25);
    }
    .annot-legend {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      margin-top: 8px;
      padding-top: 6px;
      border-top: 1px dashed #cbd5e1;
    }
    .annot-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 999px;
      padding: 2px 9px;
      font-size: 8.5pt;
      color: #334155;
    }
    .annot-dot {
      width: 16px;
      height: 16px;
      border-radius: 999px;
      color: #ffffff;
      font-size: 8pt;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    figure.shot figcaption {
      margin-top: 6px;
      font-size: 9pt;
      color: #475569;
      font-weight: 700;
    }
    hr.section-sep {
      border: 0;
      border-top: 1px dashed #cbd5e1;
      margin: 16px 0;
    }
  </style>
</head>
<body>
  <section class="cover">
    <div class="cover-top">
      <img src="${davarLogoUri}" alt="Davar Logo" class="davar-logo" />
      <span class="cover-badge">راهنمای رسمی کاربری و عملیاتی — نسخه ۲.۰</span>
      <h1>سامانه هوشمند داوری علمی «داور» (Davar)</h1>
      <p class="cover-sub">راهنمای جامع مدیر کل، مدیر همایش، سردبیر، دبیر علمی، داور، مترجم و نویسنده</p>
    </div>

    <div class="credits-row">
      <div class="nestor-banner-wrap">
        <img src="${nestorBannerUri}" alt="Nestor Labs" class="nestor-banner" />
      </div>
      <div class="credits-box">
        <div><strong>طراحی و پیاده‌سازی کامل توسط:</strong> تیم <strong>نستور لبز (Nestor Labs)</strong></div>
        <div><strong>اعضای تیم نستور لبز:</strong> مهندس امیرحسین عباسپور، مهندس کیـاوش غفاری و دکتر محمد بهمنی</div>
        <div><strong>با همکاری و حمایت:</strong> دکتر <strong>فهیمه بلورکش</strong> (طرح اولیه، ایده اولیه و چک‌لیست داوری) و دکتر محمدمهدی توکلیان</div>
        <div class="credits-ack">ویژه <strong>هفتمین کنگره ملی سلامت همراه (MHealth7)</strong> — <strong>مرکز تحقیقات سیاست‌گذاری سلامت</strong></div>
        <div class="credits-ack">با قدردانی از جناب <strong>دکتر بهنام هنرور</strong> بابت طرح نیاز و ارائه پیشنهاد اولیه شکل‌گیری این سامانه.</div>
        <div style="margin-top:4px;"><strong>نشانی سامانه:</strong> <code dir="ltr">https://davar.nestorlabs.ir</code></div>
      </div>
    </div>

    <div class="cover-footer">
      <span>طراحی‌شده توسط تیم نستور لبز</span>
      <span dir="ltr">Designed by the Nestor Labs team.</span>
    </div>
  </section>

  <main class="content">
    ${bodyHtml}
  </main>
</body>
</html>`;

  fs.writeFileSync(HTML_PATH, fullHtml, 'utf8');
  console.log('Generated HTML:', HTML_PATH);

  const headerFooterFontCss = `
    <style>
      @font-face {
        font-family: 'VazirmatnHF';
        src: url('${fontRegUri}') format('truetype');
        font-weight: 400;
      }
      .hf-bar {
        width: 100%;
        padding: 0 15mm;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-family: 'VazirmatnHF', Tahoma, sans-serif;
        font-size: 8px;
        color: #64748b;
      }
    </style>
  `;

  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  try {
    const page = await browser.newPage();
    await page.setContent(fullHtml, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
      path: PDF_PATH,
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: `${headerFooterFontCss}<div class="hf-bar"><span dir="ltr">Davar Automation</span><span dir="rtl">سامانه هوشمند داوری علمی داور</span></div>`,
      footerTemplate: `${headerFooterFontCss}<div class="hf-bar"><span dir="ltr">Designed by the Nestor Labs team.</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
      margin: { top: '18mm', right: '14mm', bottom: '18mm', left: '14mm' },
    });
    console.log('Generated PDF:', PDF_PATH, 'size:', fs.statSync(PDF_PATH).size, 'bytes');
  } finally {
    await browser.close();
  }
})();
