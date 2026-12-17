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

function toDataUri(filePath, mime) {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inlineFormat(text) {
  let out = escapeHtml(text);
  // Inline code
  out = out.replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');
  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic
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

    // Skip the top H1 and first banner image since cover page renders them nicely
    if (i === 0 && line.startsWith('# ')) continue;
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

    // Image ![alt](path)
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      closeLists();
      const alt = escapeHtml(imgMatch[1]);
      const relPath = imgMatch[2];
      const absPath = path.resolve(TUTORIAL_DIR, relPath);
      const ext = path.extname(absPath).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.svg' ? 'image/svg+xml' : 'image/jpeg';
      const src = fs.existsSync(absPath) ? toDataUri(absPath, mime) : relPath;
      html.push(`
        <figure class="shot">
          <img src="${src}" alt="${alt}" />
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
  const davarLogoUri = toDataUri(path.join(TUTORIAL_DIR, 'images/davar-logo.svg'), 'image/svg+xml');
  const nestorBannerUri = toDataUri(path.join(TUTORIAL_DIR, 'images/nestor-labs-banner.jpg'), 'image/jpeg');

  const fullHtml = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>راهنمای جامع سامانه هوشمند داوری علمی داور (Davar) — Nestor Labs</title>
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
      font-size: 11pt;
      direction: rtl;
    }
    @page {
      size: A4;
      margin: 18mm 16mm 18mm 16mm;
    }
    .cover {
      page-break-after: always;
      min-height: 255mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1.5px solid #e2e8f0;
      border-radius: 14px;
      padding: 26mm 18mm 18mm 18mm;
      background: linear-gradient(180deg, #f8fafc 0%, #ffffff 45%, #f8fafc 100%);
      text-align: center;
    }
    .cover-top {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .davar-logo {
      width: 72px;
      height: 72px;
      border-radius: 16px;
      box-shadow: 0 8px 22px rgba(15, 23, 42, 0.14);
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
      font-size: 12pt;
      color: #475569;
      margin: 0;
    }
    .nestor-banner-wrap {
      margin: 16px auto;
      padding: 12px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      display: inline-block;
    }
    .nestor-banner {
      width: 210px;
      height: auto;
      display: block;
      border-radius: 8px;
    }
    .credits-box {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-right: 4px solid #0d9488;
      border-radius: 10px;
      padding: 14px 18px;
      text-align: right;
      font-size: 10pt;
      line-height: 1.9;
    }
    .credits-box strong { color: #0f172a; }
    .cover-footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
      display: flex;
      justify-content: space-between;
      font-size: 9pt;
      color: #64748b;
    }
    .content {
      max-width: 100%;
    }
    h2.chapter {
      color: #0f172a;
      font-size: 15pt;
      border-bottom: 2px solid #0d9488;
      padding-bottom: 6px;
      margin-top: 22px;
      margin-bottom: 12px;
      page-break-after: avoid;
    }
    h3 {
      color: #0d9488;
      font-size: 12pt;
      margin-top: 16px;
      margin-bottom: 6px;
      page-break-after: avoid;
    }
    p { margin: 0 0 9px 0; text-align: justify; }
    ul, ol { margin: 4px 0 12px 0; padding-right: 22px; }
    li { margin-bottom: 5px; }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      background: #f1f5f9;
      color: #0f172a;
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 9.5pt;
      border: 1px solid #e2e8f0;
    }
    blockquote.callout {
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-right: 4px solid #0d9488;
      border-radius: 8px;
      padding: 10px 14px;
      margin: 12px 0;
      font-size: 10pt;
    }
    blockquote.callout p:last-child { margin-bottom: 0; }
    figure.shot {
      margin: 14px 0 18px 0;
      padding: 8px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #f8fafc;
      page-break-inside: avoid;
      text-align: center;
    }
    figure.shot img {
      max-width: 100%;
      height: auto;
      border-radius: 6px;
      border: 1px solid #e2e8f0;
      display: block;
      margin: 0 auto;
    }
    figure.shot figcaption {
      margin-top: 7px;
      font-size: 9pt;
      color: #475569;
      font-weight: 700;
    }
    hr.section-sep {
      border: 0;
      border-top: 1px dashed #cbd5e1;
      margin: 18px 0;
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

    <div class="nestor-banner-wrap">
      <img src="${nestorBannerUri}" alt="Nestor Labs" class="nestor-banner" />
    </div>

    <div class="credits-box">
      <div><strong>طراحی و پیاده‌سازی کامل توسط:</strong> تیم <strong>نستور لبز (Nestor Labs)</strong></div>
      <div><strong>اعضای تیم نستور لبز:</strong> مهندس امیرحسین عباسپور، مهندس کیـاوش غفاری و دکتر محمد بهمنی</div>
      <div><strong>با همکاری و حمایت:</strong> دکتر بلورکش و دکتر محمدمهدی توکلیان</div>
      <div><strong>نشانی سامانه:</strong> <code dir="ltr">https://davar.nestorlabs.ir</code></div>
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
      headerTemplate: `<div style="width:100%;font-size:8px;color:#64748b;padding:0 16mm;display:flex;justify-content:space-between;font-family:Tahoma,sans-serif;"><span>Davar — Designed by the Nestor Labs team.</span><span>سامانه هوشمند داوری علمی داور</span></div>`,
      footerTemplate: `<div style="width:100%;font-size:8px;color:#64748b;padding:0 16mm;display:flex;justify-content:space-between;font-family:Tahoma,sans-serif;"><span>Nestor Labs</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
      margin: { top: '18mm', right: '14mm', bottom: '18mm', left: '14mm' },
    });
    console.log('Generated PDF:', PDF_PATH, 'size:', fs.statSync(PDF_PATH).size, 'bytes');
  } finally {
    await browser.close();
  }
})();
