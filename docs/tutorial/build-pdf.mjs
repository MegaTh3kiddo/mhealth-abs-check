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

function toPersianDigits(num) {
  return String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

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

function parseTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparator(line) {
  const trimmed = line.trim();
  return /^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed);
}

function markdownToHtml(md) {
  const lines = md.split(/\r?\n/);
  const html = [];
  const toc = [];
  let headingCounter = 0;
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
    if (i < 14 && (line === '>' || line.startsWith('> '))) continue;
    if (line.includes('images/nestor-labs-banner.jpg')) continue;

    if (line === '---') {
      closeLists();
      closeQuote();
      html.push('<hr class="section-sep" />');
      continue;
    }

    // Markdown Tables
    if (line.startsWith('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      closeLists();
      closeQuote();
      const headers = parseTableRow(line);
      const alignments = parseTableRow(lines[i + 1]).map((cell) => {
        if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
        if (cell.endsWith(':')) return 'left';
        return 'right';
      });
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseTableRow(lines[i]));
        i++;
      }
      i--; // compensate loop increment

      const thead = `<thead><tr>${headers
        .map((h, idx) => `<th style="text-align:${alignments[idx] || 'right'}">${inlineFormat(h)}</th>`)
        .join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows
        .map(
          (row) =>
            `<tr>${row
              .map((c, idx) => `<td style="text-align:${alignments[idx] || 'right'}">${inlineFormat(c)}</td>`)
              .join('')}</tr>`,
        )
        .join('')}</tbody>`;
      html.push(`<table class="doc-table">${thead}${tbody}</table>`);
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
      headingCounter++;
      const id = `sec-${headingCounter}`;
      const titleText = line.slice(3).trim();
      toc.push({ id, level: 2, title: titleText });
      html.push(`<h2 id="${id}" class="chapter">${inlineFormat(titleText)}</h2>`);
      continue;
    }
    if (line.startsWith('### ')) {
      closeLists();
      headingCounter++;
      const id = `sec-${headingCounter}`;
      const titleText = line.slice(4).trim();
      toc.push({ id, level: 3, title: titleText });
      html.push(`<h3 id="${id}">${inlineFormat(titleText)}</h3>`);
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
  return { bodyHtml: html.join('\n'), toc };
}

/**
 * Extracts exact 1-based PDF page numbers for every named anchor (e.g. sec-1, sec-2)
 * directly from the Chromium-generated PDF's /Kids and /Dests /Names structure.
 */
function extractAnchorPagesFromPdf(pdfBuffer) {
  const str = pdfBuffer.toString('latin1');

  // Index all PDF objects by object number -> body text
  const getObjBody = (objId) => {
    const re = new RegExp(`(?:^|[\\r\\n])${objId}\\s+0\\s+obj\\b([\\s\\S]*?)\\bendobj\\b`);
    const m = str.match(re);
    return m ? m[1] : '';
  };

  // 1. Find Catalog -> /Pages root & /Dests dict
  const catalogMatch = str.match(/\/Type\s*\/Catalog[\s\S]*?(?:\/Pages\s+(\d+)\s+0\s+R[\s\S]*?\/Dests\s+(\d+)\s+0\s+R|\/Dests\s+(\d+)\s+0\s+R[\s\S]*?\/Pages\s+(\d+)\s+0\s+R)/);
  const pagesRootId = catalogMatch ? (catalogMatch[1] || catalogMatch[4]) : null;
  const destsObjId = catalogMatch ? (catalogMatch[2] || catalogMatch[3]) : null;

  // 2. Recursively walk /Pages tree to collect leaf /Page object IDs in exact page order
  const pageObjToNumber = new Map();
  let pageNum = 0;
  const walkPages = (nodeId) => {
    const body = getObjBody(nodeId);
    if (!body) return;
    if (/\/Type\s*\/Pages\b/.test(body)) {
      const kidsMatch = body.match(/\/Kids\s*\[([^\]]+)\]/);
      if (!kidsMatch) return;
      const refs = kidsMatch[1].match(/(\d+)\s+0\s+R/g) || [];
      for (const ref of refs) {
        walkPages(ref.split(/\s+/)[0]);
      }
    } else if (/\/Type\s*\/Page\b/.test(body)) {
      pageNum++;
      pageObjToNumber.set(String(nodeId), pageNum);
    }
  };
  if (pagesRootId) walkPages(pagesRootId);

  // 3. Parse /Dests dictionary: /sec-12 [ 148 0 R /XYZ ... ]
  const anchorToPage = new Map();
  const destsSource = destsObjId ? getObjBody(destsObjId) : str;
  const destRegex = /\/([a-zA-Z0-9_-]+)\s*\[\s*(\d+)\s+0\s+R/g;
  let m;
  while ((m = destRegex.exec(destsSource)) !== null) {
    const anchor = m[1];
    const pageObjId = m[2];
    const resolved = pageObjToNumber.get(pageObjId);
    if (resolved) anchorToPage.set(anchor, resolved);
  }

  return { anchorToPage, totalPages: pageObjToNumber.size };
}

function buildTocHtml(toc, pageMap) {
  const rows = toc
    .map((item) => {
      const pg = pageMap.get(item.id);
      const pgText = pg ? toPersianDigits(pg) : '—';
      const cls = item.level === 2 ? 'toc-item toc-l2' : 'toc-item toc-l3';
      return `
        <a href="#${item.id}" class="${cls}">
          <span class="toc-title">${inlineFormat(item.title)}</span>
          <span class="toc-dots"></span>
          <span class="toc-pg">${pgText}</span>
        </a>`;
    })
    .join('\n');

  return `
  <section class="toc-page">
    <div class="toc-header">
      <span class="toc-kicker">فهرست جامع راهنمای سامانه داور</span>
      <h2>فهرست مطالب</h2>
    </div>
    <nav class="toc-list">
      ${rows}
    </nav>
  </section>`;
}

function buildFullHtml({ fontRegUri, fontBoldUri, davarLogoUri, nestorBannerUri, tocHtml, bodyHtml }) {
  return `<!DOCTYPE html>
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
      font-size: 10.5pt;
      direction: rtl;
    }
    @page {
      size: A4;
      margin: 18mm 14mm 18mm 14mm;
    }
    /* Cover Page */
    .cover {
      page-break-after: always;
      min-height: 254mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1.5px solid #e2e8f0;
      border-radius: 14px;
      padding: 16mm 15mm 14mm 15mm;
      background: linear-gradient(180deg, #f8fafc 0%, #ffffff 48%, #f8fafc 100%);
      text-align: center;
    }
    .bismillah {
      font-size: 13.5pt;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: 0;
      margin-bottom: 6px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .bismillah-line {
      width: 96px;
      height: 2px;
      background: linear-gradient(90deg, transparent, #0d9488, transparent);
      border-radius: 99px;
    }
    .cover-top {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 11px;
      margin-top: 6px;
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
      font-size: 9.3pt;
      font-weight: 700;
    }
    .cover h1 {
      font-size: 22pt;
      margin: 4px 0 2px 0;
      color: #0f172a;
      line-height: 1.45;
    }
    .cover-sub {
      font-size: 11pt;
      color: #475569;
      margin: 0;
    }
    .cover-highlights {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin: 14px 0 4px 0;
    }
    .cover-hl-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-top: 3px solid #0d9488;
      border-radius: 10px;
      padding: 9px 10px;
      font-size: 8.8pt;
      color: #334155;
      line-height: 1.65;
    }
    .cover-hl-card strong {
      display: block;
      color: #0f172a;
      font-size: 9.4pt;
      margin-bottom: 2px;
    }
    /* Same-row Nestor Labs logo + Credits box with matched height */
    .credits-row {
      display: flex;
      flex-direction: row;
      align-items: stretch;
      gap: 13px;
      margin: 14px 0;
      text-align: right;
    }
    .nestor-banner-wrap {
      flex: 0 0 124px;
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
      max-height: 118px;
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
      padding: 11px 14px;
      font-size: 9.1pt;
      line-height: 1.8;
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
      font-size: 8.8pt;
    }
    .cover-footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      font-size: 8.8pt;
      color: #64748b;
    }

    /* Table of Contents Page */
    .toc-page {
      page-break-after: always;
      padding: 4px 2px;
    }
    .toc-header {
      border-bottom: 2.5px solid #0d9488;
      padding-bottom: 6px;
      margin-bottom: 10px;
    }
    .toc-kicker {
      display: inline-block;
      font-size: 8.2pt;
      color: #0d9488;
      font-weight: 700;
      margin-bottom: 1px;
    }
    .toc-header h2 {
      margin: 0;
      font-size: 15.5pt;
      color: #0f172a;
    }
    .toc-list {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .toc-item {
      display: flex;
      align-items: baseline;
      text-decoration: none;
      color: #0f172a;
      padding: 1.5px 6px;
      border-radius: 4px;
      line-height: 1.48;
    }
    .toc-l2 {
      font-weight: 700;
      font-size: 9pt;
      margin-top: 3.5px;
      background: #f8fafc;
      border-right: 3px solid #0d9488;
      padding: 2.5px 8px;
    }
    .toc-l3 {
      font-weight: 400;
      font-size: 8.2pt;
      color: #334155;
      padding-right: 20px;
    }
    .toc-title {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 82%;
    }
    .toc-dots {
      flex: 1;
      border-bottom: 1px dotted #94a3b8;
      margin: 0 8px;
      min-width: 16px;
    }
    .toc-pg {
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      color: #0d9488;
      font-size: 9pt;
      min-width: 24px;
      text-align: left;
    }

    /* Main Content */
    .content { max-width: 100%; }
    h2.chapter {
      color: #0f172a;
      font-size: 14pt;
      border-bottom: 2px solid #0d9488;
      background: #f8fafc;
      border-right: 4px solid #0d9488;
      padding: 7px 12px 6px 10px;
      border-radius: 6px 0 0 6px;
      margin-top: 20px;
      margin-bottom: 11px;
      page-break-after: avoid;
    }
    h3 {
      color: #0d9488;
      font-size: 11.2pt;
      margin-top: 14px;
      margin-bottom: 6px;
      page-break-after: avoid;
    }
    p { margin: 0 0 8.5px 0; text-align: justify; }
    ul, ol { margin: 4px 0 10px 0; padding-right: 22px; }
    li { margin-bottom: 4px; }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      background: #f1f5f9;
      color: #0f172a;
      padding: 1px 5px;
      border-radius: 4px;
      font-size: 8.6pt;
      border: 1px solid #e2e8f0;
      white-space: nowrap;
    }
    blockquote.callout {
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-right: 4px solid #0d9488;
      border-radius: 8px;
      padding: 9px 13px;
      margin: 11px 0;
      font-size: 9.6pt;
      page-break-inside: avoid;
    }
    blockquote.callout p:last-child { margin-bottom: 0; }

    /* Tables */
    table.doc-table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 14px 0;
      font-size: 9pt;
      page-break-inside: avoid;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
    }
    table.doc-table thead th {
      background: #0f172a;
      color: #ffffff;
      font-weight: 700;
      padding: 7px 9px;
      border-bottom: 2px solid #0d9488;
    }
    table.doc-table tbody td {
      padding: 6.5px 9px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
      line-height: 1.65;
    }
    table.doc-table tbody tr:nth-child(even) {
      background: #f8fafc;
    }

    /* Screenshots */
    figure.shot {
      margin: 12px 0 16px 0;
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
      font-size: 8.4pt;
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
      font-size: 8.8pt;
      color: #475569;
      font-weight: 700;
    }
    hr.section-sep {
      border: 0;
      border-top: 1px dashed #cbd5e1;
      margin: 14px 0;
    }
  </style>
</head>
<body>
  <section class="cover">
    <div>
      <div class="bismillah">
        <span>بسمه‌تعالی</span>
        <span class="bismillah-line"></span>
      </div>
      <div class="cover-top">
        <img src="${davarLogoUri}" alt="Davar Logo" class="davar-logo" />
        <span class="cover-badge">راهنمای رسمی کاربری و عملیاتی — نسخه ۲.۱</span>
        <h1>سامانه هوشمند داوری علمی «داور» (Davar)</h1>
        <p class="cover-sub">راهنمای جامع مدیر کل، مدیر همایش و سردبیر، دبیر علمی، داور، مترجم و نویسنده</p>
      </div>
      <div class="cover-highlights">
        <div class="cover-hl-card">
          <strong>داوری دوسوکور و امن</strong>
          حذف کامل هویت نویسندگان در داوری انسانی و ارسال به هوش مصنوعی
        </div>
        <div class="cover-hl-card">
          <strong>چک‌لیست و بارم‌بندی رسمی</strong>
          چهار الگوی استاندارد (۱۰۰، ۸۰، ۷۵، ۷۱) با نرمال‌سازی خودکار
        </div>
        <div class="cover-hl-card">
          <strong>تحلیل هوشمند اختلاف نمره</strong>
          مقایسه AI و داوران با نمودار تحلیلی و ارجاع به داور سوم
        </div>
      </div>
    </div>

    <div class="credits-row">
      <div class="nestor-banner-wrap">
        <img src="${nestorBannerUri}" alt="Nestor Labs" class="nestor-banner" />
      </div>
      <div class="credits-box">
        <div><strong>طراحی و پیاده‌سازی کامل توسط:</strong> تیم <strong>نستور لبز (Nestor Labs)</strong></div>
        <div><strong>اعضای تیم نستور لبز:</strong> مهندس امیرحسین عباسپور، مهندس کیاوش غفاری و دکتر محمد بهمنی</div>
        <div><strong>با همکاری و حمایت:</strong> دکتر <strong>فهیمه بلورکش</strong> (طرح اولیه، ایده اولیه و چک‌لیست داوری) و دکتر محمدمهدی توکلیان</div>
        <div class="credits-ack">ویژه <strong>هفتمین کنگره ملی سلامت همراه (MHealth7)</strong> — <strong>مرکز تحقیقات سیاست‌گذاری سلامت</strong></div>
        <div class="credits-ack">با قدردانی ویژه از جناب <strong>دکتر بهنام هنرور</strong> بابت طرح نیاز، ارائه ایده و پیشنهاد اولیه شکل‌گیری سامانه و تدوین چارچوب، شیوه‌نامه و ریزمعیارهای امتیازدهی (بارم‌بندی و چک‌لیست داوری) مقالات.</div>
        <div style="margin-top:4px;"><strong>نشانی سامانه:</strong> <code dir="ltr">https://davar.nestorlabs.ir</code></div>
      </div>
    </div>

    <div class="cover-footer">
      <span>طراحی‌شده توسط تیم نستور لبز</span>
      <span dir="ltr">Designed by the Nestor Labs team.</span>
    </div>
  </section>

  ${tocHtml}

  <main class="content">
    ${bodyHtml}
  </main>
</body>
</html>`;
}

(async () => {
  const md = fs.readFileSync(MD_PATH, 'utf8');
  const { bodyHtml, toc } = markdownToHtml(md);

  const fontRegUri = toDataUri(FONT_REGULAR, 'font/ttf');
  const fontBoldUri = toDataUri(FONT_BOLD, 'font/ttf');
  const davarJpg = path.join(TUTORIAL_DIR, 'images/davar-logo.jpg');
  const davarLogoUri = fs.existsSync(davarJpg)
    ? toDataUri(davarJpg, 'image/jpeg')
    : toDataUri(path.join(TUTORIAL_DIR, 'images/davar-logo.svg'), 'image/svg+xml');
  const nestorBannerUri = toDataUri(path.join(TUTORIAL_DIR, 'images/nestor-labs-banner.jpg'), 'image/jpeg');

  const headerFooterFontCss = `
    <style>
      @font-face {
        font-family: 'VazirmatnHF';
        src: url('${fontRegUri}') format('truetype');
        font-weight: 400;
      }
      .hf-bar {
        width: 100%;
        padding: 0 14mm;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-family: 'VazirmatnHF', Tahoma, sans-serif;
        font-size: 8px;
        color: #64748b;
      }
    </style>
  `;

  const pdfOptions = {
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: `${headerFooterFontCss}<div class="hf-bar"><span dir="ltr">Davar Automation</span><span dir="rtl">سامانه هوشمند داوری علمی داور</span></div>`,
    footerTemplate: `${headerFooterFontCss}<div class="hf-bar"><span dir="ltr">Designed by the Nestor Labs team.</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margin: { top: '18mm', right: '14mm', bottom: '18mm', left: '14mm' },
  };

  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  try {
    const page = await browser.newPage();

    // Pass 1: Render with placeholder page numbers to measure exact PDF page for every heading
    const pass1Html = buildFullHtml({
      fontRegUri,
      fontBoldUri,
      davarLogoUri,
      nestorBannerUri,
      tocHtml: buildTocHtml(toc, new Map()),
      bodyHtml,
    });
    await page.setContent(pass1Html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const pass1Pdf = await page.pdf(pdfOptions);
    const { anchorToPage, totalPages } = extractAnchorPagesFromPdf(pass1Pdf);
    console.log(`Pass 1 complete: ${totalPages} pages, resolved ${anchorToPage.size}/${toc.length} TOC anchors`);

    // Pass 2: Inject exact Persian page numbers into TOC and generate final HTML & PDF
    const finalHtml = buildFullHtml({
      fontRegUri,
      fontBoldUri,
      davarLogoUri,
      nestorBannerUri,
      tocHtml: buildTocHtml(toc, anchorToPage),
      bodyHtml,
    });
    fs.writeFileSync(HTML_PATH, finalHtml, 'utf8');
    console.log('Generated HTML:', HTML_PATH);

    await page.setContent(finalHtml, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ ...pdfOptions, path: PDF_PATH });
    console.log('Generated PDF:', PDF_PATH, 'size:', fs.statSync(PDF_PATH).size, 'bytes');
  } finally {
    await browser.close();
  }
})();
