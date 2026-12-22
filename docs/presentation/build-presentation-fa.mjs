import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('/root/mhealth-abs-check/backend/package.json');
const { chromium } = require('playwright-core');

const PRES_DIR = '/root/mhealth-abs-check/docs/presentation';
const IMG_DIR = '/root/mhealth-abs-check/docs/tutorial/images';
const HTML_PATH = path.join(PRES_DIR, 'DAVAR_PRESENTATION_GUIDE_FA.html');
const PDF_PATH = path.join(PRES_DIR, 'DAVAR_PRESENTATION_GUIDE_FA.pdf');
const CHROME_PATH = '/root/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';

const FONT_REGULAR = '/root/mhealth-abs-check/backend/assets/fonts/Vazirmatn-Regular.ttf';
const FONT_BOLD = '/root/mhealth-abs-check/backend/assets/fonts/Vazirmatn-Bold.ttf';

fs.mkdirSync(PRES_DIR, { recursive: true });

function toDataUri(filePath, mime) {
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

const fontRegUri = toDataUri(FONT_REGULAR, 'font/ttf');
const fontBoldUri = toDataUri(FONT_BOLD, 'font/ttf');
const davarLogo = toDataUri(path.join(IMG_DIR, 'davar-logo.jpg'), 'image/jpeg');
const nestorBanner = toDataUri(path.join(IMG_DIR, 'nestor-labs-banner.jpg'), 'image/jpeg');

const imgLogin = toDataUri(path.join(IMG_DIR, '01-login.png'), 'image/png');
const imgDashboard = toDataUri(path.join(IMG_DIR, '02-superadmin-dashboard.png'), 'image/png');
const imgAiDash = toDataUri(path.join(IMG_DIR, '03-ai-dashboard.png'), 'image/png');
const imgAiComp = toDataUri(path.join(IMG_DIR, '04-ai-comparison.png'), 'image/png');
const imgImport = toDataUri(path.join(IMG_DIR, '05-admin-forms-import.png'), 'image/png');
const imgBatch = toDataUri(path.join(IMG_DIR, '06-admin-automations-batch.png'), 'image/png');
const imgEvents = toDataUri(path.join(IMG_DIR, '07-review-events.png'), 'image/png');
const imgAssign = toDataUri(path.join(IMG_DIR, '08-assignments.png'), 'image/png');
const imgDecisions = toDataUri(path.join(IMG_DIR, '09-decisions.png'), 'image/png');
const imgReviewer = toDataUri(path.join(IMG_DIR, '10-reviewer-workspace.png'), 'image/png');
const imgTranslator = toDataUri(path.join(IMG_DIR, '11-translator-workspace.png'), 'image/png');
const imgSubmit = toDataUri(path.join(IMG_DIR, '12-author-submit.png'), 'image/png');

const fullHtml = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>سند ارائه گام‌به‌گام سامانه هوشمند داوری علمی داور (Davar)</title>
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
      line-height: 1.8;
      font-size: 10pt;
      direction: rtl;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    @page {
      size: A4 portrait;
      margin: 18mm 14mm 18mm 14mm;
    }

    /* Cover Page */
    .cover {
      page-break-after: always;
      min-height: 252mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1.5px solid #e2e8f0;
      border-radius: 14px;
      padding: 13mm 15mm 11mm 15mm;
      background: linear-gradient(180deg, #f8fafc 0%, #ffffff 48%, #f8fafc 100%);
      text-align: center;
    }
    .cover-top {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    .davar-logo {
      width: 72px;
      height: 72px;
      border-radius: 16px;
      object-fit: cover;
      box-shadow: 0 10px 24px rgba(15, 23, 42, 0.16);
    }
    .cover-badge {
      display: inline-block;
      background: #0f172a;
      color: #e2e8f0;
      padding: 4px 16px;
      border-radius: 999px;
      font-size: 9pt;
      font-weight: 700;
    }
    .cover h1 {
      font-size: 20pt;
      margin: 4px 0 2px 0;
      color: #0f172a;
      line-height: 1.45;
    }
    .cover-sub {
      font-size: 10.5pt;
      color: #475569;
      max-width: 500px;
      margin: 0 auto;
    }
    .cover-toc {
      margin: 10px auto;
      width: 100%;
      max-width: 520px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 10px 14px;
      text-align: right;
      font-size: 9.1pt;
    }
    .cover-toc-title {
      font-weight: 700;
      color: #0d9488;
      margin-bottom: 6px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
    }
    .cover-toc ol {
      margin: 0;
      padding-right: 18px;
      line-height: 1.75;
      color: #334155;
    }
    .credits-row {
      display: flex;
      flex-direction: row;
      align-items: stretch;
      gap: 12px;
      margin-top: 12px;
      text-align: right;
    }
    .nestor-banner-wrap {
      flex: 0 0 116px;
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
      max-height: 104px;
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 6px;
    }
    .credits-box {
      flex: 1;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-right: 4px solid #0d9488;
      border-radius: 10px;
      padding: 10px 14px;
      font-size: 9pt;
      line-height: 1.8;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .credits-ack {
      margin-top: 4px;
      padding-top: 4px;
      border-top: 1px dashed #e2e8f0;
      color: #334155;
      font-size: 8.7pt;
    }
    .cover-footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      font-size: 8.8pt;
      color: #64748b;
    }

    /* Section Headings */
    h2.section-title {
      color: #0f172a;
      font-size: 13.5pt;
      border-bottom: 2px solid #0d9488;
      padding-bottom: 5px;
      margin: 18px 0 10px 0;
      page-break-after: avoid;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sec-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: #0f172a;
      color: #2dd4bf;
      font-size: 10pt;
      font-weight: 700;
      flex-shrink: 0;
    }
    h3.step-title {
      color: #0f172a;
      font-size: 10.8pt;
      background: #f1f5f9;
      border-right: 4px solid #0d9488;
      padding: 5px 10px;
      border-radius: 6px;
      margin: 14px 0 7px 0;
      page-break-after: avoid;
    }
    p { margin: 0 0 7px 0; text-align: justify; }
    ul, ol { margin: 4px 0 8px 0; padding-right: 20px; }
    li { margin-bottom: 3.5px; }

    /* Cards / Grids */
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin: 8px 0 12px 0;
    }
    .card {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-top: 3px solid #0d9488;
      border-radius: 8px;
      padding: 9px 11px;
      font-size: 9.2pt;
      page-break-inside: avoid;
    }
    .card strong.ct {
      display: block;
      color: #0f172a;
      margin-bottom: 3px;
      font-size: 9.6pt;
    }
    .speak-box {
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-right: 4px solid #0d9488;
      border-radius: 8px;
      padding: 8px 12px;
      margin: 7px 0 10px 0;
      font-size: 9.3pt;
      color: #134e4a;
      page-break-inside: avoid;
    }
    .warn-box {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-right: 4px solid #d97706;
      border-radius: 8px;
      padding: 7px 11px;
      margin: 8px 0 10px 0;
      font-size: 9pt;
      color: #78350f;
      page-break-inside: avoid;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 12px 0;
      font-size: 8.6pt;
      page-break-inside: avoid;
    }
    thead th {
      background: #0f172a;
      color: #f8fafc;
      padding: 6px 8px;
      text-align: right;
      font-weight: 700;
    }
    tbody td {
      padding: 5.5px 8px;
      border: 1px solid #e2e8f0;
      vertical-align: middle;
    }
    tbody tr:nth-child(even) td { background: #f8fafc; }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      background: #f1f5f9;
      color: #0f172a;
      padding: 1px 5px;
      border-radius: 4px;
      font-size: 8.2pt;
      border: 1px solid #e2e8f0;
      direction: ltr;
      unicode-bidi: isolate;
      display: inline-block;
    }
    a.link {
      color: #0d9488;
      text-decoration: none;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8pt;
      direction: ltr;
      unicode-bidi: isolate;
    }
    .badge {
      display: inline-block;
      background: #ccfbf1;
      color: #0f766e;
      font-size: 7.8pt;
      font-weight: 700;
      padding: 1px 7px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .badge-navy { background: #e2e8f0; color: #0f172a; }

    /* Screenshots */
    .step-block {
      page-break-inside: avoid;
      margin-bottom: 10px;
    }
    figure.shot {
      margin: 7px 0 10px 0;
      padding: 6px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background: #f8fafc;
      page-break-inside: avoid;
      text-align: center;
    }
    figure.shot img {
      width: 100%;
      max-height: 220px;
      object-fit: contain;
      border-radius: 5px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      display: block;
      margin: 0 auto;
    }
    figure.shot figcaption {
      margin-top: 4px;
      font-size: 8.2pt;
      color: #475569;
      font-weight: 700;
    }
    .page-break { page-break-before: always; }
    .bismillah {
      font-size: 13pt;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 6px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
    }
    .bismillah-line {
      width: 90px;
      height: 2px;
      background: linear-gradient(90deg, transparent, #0d9488, transparent);
      border-radius: 99px;
    }
    .cover-toc-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-top: 6px;
    }
    .cover-toc-row {
      display: flex;
      align-items: baseline;
      text-decoration: none;
      color: #0f172a;
      font-size: 9.2pt;
    }
    .cover-toc-dots {
      flex: 1;
      border-bottom: 1px dotted #94a3b8;
      margin: 0 8px;
      min-width: 16px;
    }
    .cover-toc-pg {
      font-weight: 700;
      color: #0d9488;
      min-width: 24px;
      text-align: left;
    }
  </style>
</head>
<body>

  <!-- COVER PAGE -->
  <section class="cover">
    <div class="cover-top">
      <div class="bismillah">
        <span>بسمه‌تعالی</span>
        <span class="bismillah-line"></span>
      </div>
      <img src="${davarLogo}" alt="Davar Logo" class="davar-logo" />
      <span class="cover-badge">سند راهنمای ارائه حضوری و آنلاین — ویژه ارائه‌دهنده</span>
      <h1>معرفی و ارائه گام‌به‌گام سامانه هوشمند داوری علمی «داور» (Davar)</h1>
      <p class="cover-sub">
        فهرست کاربردهای عمومی، لینک‌های مستقیم سامانه، حساب‌های کاربری آزمایشی، آپشن‌ها و سناریوی گام‌به‌گام برای توضیح و دمو در جلسه ارائه
      </p>
    </div>

    <div class="cover-toc">
      <div class="cover-toc-title">فهرست بخش‌های این سند ارائه</div>
      <div class="cover-toc-list">
        <a href="#psec-1" class="cover-toc-row"><span><strong>۱. معرفی کلی و کاربردهای عمومی سامانه داور</strong> (شروع ارائه)</span><span class="cover-toc-dots"></span><span class="cover-toc-pg">__PG_psec-1__</span></a>
        <a href="#psec-2" class="cover-toc-row"><span><strong>۲. لینک‌های مستقیم دسترسی به بخش‌ها و ماژول‌های سامانه</strong></span><span class="cover-toc-dots"></span><span class="cover-toc-pg">__PG_psec-2__</span></a>
        <a href="#psec-3" class="cover-toc-row"><span><strong>۳. جدول حساب‌های کاربری آزمایشی (دمو) برای تمام ۸ نقش</strong></span><span class="cover-toc-dots"></span><span class="cover-toc-pg">__PG_psec-3__</span></a>
        <a href="#psec-4" class="cover-toc-row"><span><strong>۴. سناریوی ارائه گام‌به‌گام و توضیح تمام آپشن‌ها</strong> (از ورود اکسل تا صدور گواهی)</span><span class="cover-toc-dots"></span><span class="cover-toc-pg">__PG_psec-4__</span></a>
        <a href="#psec-5" class="cover-toc-row"><span><strong>۵. جمع‌بندی قابلیت‌های فنی، امنیتی و پاسخ به پرسش‌های متداول جلسه</strong></span><span class="cover-toc-dots"></span><span class="cover-toc-pg">__PG_psec-5__</span></a>
      </div>
    </div>

    <div class="credits-row">
      <div class="nestor-banner-wrap">
        <img src="${nestorBanner}" alt="Nestor Labs" class="nestor-banner" />
      </div>
      <div class="credits-box">
        <div><strong>طراحی و پیاده‌سازی کامل توسط:</strong> تیم <strong>نستور لبز (Nestor Labs)</strong></div>
        <div><strong>اعضای تیم نستور لبز:</strong> مهندس امیرحسین عباسپور، مهندس کیاوش غفاری و دکتر محمد بهمنی</div>
        <div><strong>با همکاری و حمایت:</strong> دکتر <strong>فهیمه بلورکش</strong> (طرح اولیه، ایده اولیه و چک‌لیست داوری) و دکتر محمدمهدی توکلیان</div>
        <div class="credits-ack">ویژه <strong>هفتمین کنگره ملی سلامت همراه (MHealth7)</strong> — <strong>مرکز تحقیقات سیاست‌گذاری سلامت</strong></div>
        <div class="credits-ack">با قدردانی ویژه از جناب <strong>دکتر بهنام هنرور</strong> بابت طرح نیاز، ارائه ایده و پیشنهاد اولیه شکل‌گیری سامانه و تدوین چارچوب، شیوه‌نامه و ریزمعیارهای امتیازدهی (بارم‌بندی و چک‌لیست داوری) مقالات.</div>
        <div style="margin-top:3px;"><strong>نشانی سامانه:</strong> <code>https://davar.nestorlabs.ir</code></div>
      </div>
    </div>

    <div class="cover-footer">
      <span>طراحی‌شده توسط تیم نستور لبز</span>
      <span dir="ltr">Designed by the Nestor Labs team.</span>
    </div>
  </section>

  <!-- SECTION 1: OVERVIEW & USE CASES -->
  <h2 id="psec-1" class="section-title"><span class="sec-num">۱</span> معرفی کلی و کاربردهای عمومی سامانه</h2>

  <div class="speak-box">
    <strong>پیشنهاد برای شروع صحبت در ارائه:</strong>
    «سامانه <strong>داور (Davar)</strong> یک پلتفرم جامع و چنددوره‌ای برای مدیریت کامل چرخه ارسال مقاله، ارزیابی هوشمند (AI)، داوری دوسوکور همتا، ترجمه علمی و تصمیم‌گیری کمیته علمی است. در این سامانه هوش مصنوعی به‌صورت <strong>کاملاً کور (بدون ارسال نام یا ایمیل نویسندگان)</strong> به غربالگری و امتیازدهی کمک می‌کند، اما <strong>تصمیم نهایی همیشه با داوران و کمیته علمی انسانی است.</strong>»
  </div>

  <div class="grid-2">
    <div class="card">
      <strong class="ct">۱. کنگره‌ها و همایش‌های علمی و پزشکی</strong>
      ورود دسته‌ای صدها چکیده از فایل اکسل، ارزیابی اولیه، تخصیص تصادفی و متعادل داوران، رتبه‌بندی برای پذیرش شفاهی یا پوستر و صدور گواهی دارای کد QR.
    </div>
    <div class="card">
      <strong class="ct">۲. نشریات و مجلات علمی‌پژوهشی</strong>
      پشتیبانی کامل از داوری <strong>دوسوکور، یک‌سوکور و باز</strong>، مدیریت نسخه‌های مختلف مقاله، ارسال اصلاحات، پاسخ نویسنده به داوران و ثبت تاریخچه تصمیم‌ها.
    </div>
    <div class="card">
      <strong class="ct">۳. غربالگری ترکیبی (هوش مصنوعی + داور انسانی)</strong>
      ابتدا همه مقالات با AI بر اساس چک‌لیست رسمی امتیازدهی و ذخیره می‌شوند؛ سپس داور انسانی بدون دیدن نتیجه AI داوری می‌کند و در پایان اختلاف نمرات بررسی می‌شود.
    </div>
    <div class="card">
      <strong class="ct">۴. کمیته‌های پژوهشی و دانشگاه‌ها</strong>
      استانداردسازی امتیازدهی بین انواع مطالعه (پژوهش اصیل ۱۰۰، فراتحلیل ۸۰، مرور نظام‌مند ۷۵، مرور حوزه‌ای ۷۱) با نرمال‌سازی خودکار به مقیاس ۰ تا ۱۰۰.
    </div>
    <div class="card">
      <strong class="ct">۵. فرآیندهای چندمرحله‌ای و ترجمه علمی</strong>
      تعریف مراحل دلخواه (با AI یا تماماً انسانی)، میز کار اختصاصی مترجمان و کنترل دقیق اینکه در هر مرحله دقیقاً چه فیلدهایی نمایش داده شود.
    </div>
    <div class="card">
      <strong class="ct">۶. میزبانی هم‌زمان چند رویداد (Multi-Tenant)</strong>
      مدیریت هم‌زمان چندین همایش و نشریه در یک سامانه، هر کدام با اطلاعات جداگانه، فرم‌های داوری مستقل، محورها، مهلت‌ها و قالب ایمیل‌های اختصاصی.
    </div>
  </div>

  <!-- SECTION 2: DIRECT LINKS -->
  <div class="page-break"></div>
  <h2 id="psec-2" class="section-title"><span class="sec-num">۲</span> لینک‌های مستقیم دسترسی به بخش‌های سامانه</h2>
  <p>در طول ارائه می‌توانید مستقیماً روی لینک‌های زیر کلیک کنید و هر بخش را به‌صورت زنده نمایش دهید:</p>

  <table>
    <thead>
      <tr>
        <th style="width:23%;">نام صفحه / ماژول</th>
        <th style="width:35%;">لینک مستقیم</th>
        <th style="width:16%;">نقش‌های مجاز</th>
        <th style="width:26%;">کاربرد کوتاه</th>
      </tr>
    </thead>
    <tbody>
      <tr><td><strong>صفحه ورود / ثبت‌نام</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/login">https://davar.nestorlabs.ir/login</a></td><td><span class="badge badge-navy">عمومی</span></td><td>ورود با ایمیل/رمز، تایید دومرحله‌ای (2FA)</td></tr>
      <tr><td><strong>پیشخوان اصلی</strong></td><td><a class="link" href="https://davar.nestorlabs.ir">https://davar.nestorlabs.ir</a></td><td><span class="badge">همه نقش‌ها</span></td><td>داشبورد اختصاصی بر اساس نقش کاربر</td></tr>
      <tr><td><strong>ورود اکسل و فرم‌های داوری</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/admin?tab=forms">https://davar.nestorlabs.ir/admin?tab=forms</a></td><td><span class="badge">مدیر کل / کنگره</span></td><td>ویزارد ۱۰ مرحله‌ای اکسل و سازنده فرم</td></tr>
      <tr><td><strong>داشبورد ارزیابی هوش مصنوعی</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/ai-dashboard">https://davar.nestorlabs.ir/ai-dashboard</a></td><td><span class="badge">مدیر کل / مجاز</span></td><td>ارزیابی تکی/گروهی AI، پرامپت کور، هشدار عدم تطابق</td></tr>
      <tr><td><strong>مقایسه AI و داوران انسانی</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/ai-comparison">https://davar.nestorlabs.ir/ai-comparison</a></td><td><span class="badge">مدیر کل / سردبیر</span></td><td>۴ نمودار، فیلتر اختلاف، توزیع تصادفی، داور سوم</td></tr>
      <tr><td><strong>مانیتور عملیات گروهی و یادآورها</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/admin?tab=automations">https://davar.nestorlabs.ir/admin?tab=automations</a></td><td><span class="badge">مدیر کل / کنگره</span></td><td>پایش لحظه‌ای کارهای گروهی و یادآور مهلت‌ها</td></tr>
      <tr><td><strong>رویدادهای بررسی چندمرحله‌ای</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/review-events">https://davar.nestorlabs.ir/review-events</a></td><td><span class="badge">مدیر کل / کنگره</span></td><td>سناریوهای AI_FIRST، AI_SECOND، NO_AI و فیلدها</td></tr>
      <tr><td><strong>ماتریس تخصیص داوران</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/assignments">https://davar.nestorlabs.ir/assignments</a></td><td><span class="badge">دبیران</span></td><td>توازن بار کاری و دعوت دستی یا گروهی داوران</td></tr>
      <tr><td><strong>مرکز تصمیم علمی و رتبه‌بندی</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/decisions">https://davar.nestorlabs.ir/decisions</a></td><td><span class="badge">سردبیر / مدیر</span></td><td>رتبه‌بندی، تصمیم گروهی و ارسال به داور سوم</td></tr>
      <tr><td><strong>میز کار داور علمی</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/reviewer">https://davar.nestorlabs.ir/reviewer</a></td><td><span class="badge">داور علمی</span></td><td>داوری کور، پیش‌نمایش PDF، COI و ذخیره خودکار</td></tr>
      <tr><td><strong>میز کار مترجم</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/translator">https://davar.nestorlabs.ir/translator</a></td><td><span class="badge">مترجم علمی</span></td><td>ترجمه و بررسی اولیه بر اساس فیلدهای مجاز</td></tr>
      <tr><td><strong>فرم ارسال مقاله نویسنده</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/submit">https://davar.nestorlabs.ir/submit</a></td><td><span class="badge">نویسنده</span></td><td>ویزارد ۴ مرحله‌ای ثبت مقاله و ذخیره پیش‌نویس</td></tr>
      <tr><td><strong>تنظیمات حساب و امنیت</strong></td><td><a class="link" href="https://davar.nestorlabs.ir/settings">https://davar.nestorlabs.ir/settings</a></td><td><span class="badge">همه نقش‌ها</span></td><td>2FA، نشست‌های فعال، تاریخچه ورود و پروفایل</td></tr>
    </tbody>
  </table>

  <!-- SECTION 3: DEMO ACCOUNTS -->
  <div class="page-break"></div>
  <h2 id="psec-3" class="section-title"><span class="sec-num">۳</span> حساب‌های کاربری آزمایشی (دمو) برای نمایش در ارائه</h2>
  <p>برای تست یا دمو زنده هر نقش، از مشخصات زیر استفاده کنید. رمز عبور مشترک تمام حساب‌های آزمایشی: <code>PeerReview@2026!</code></p>

  <table>
    <thead>
      <tr>
        <th style="width:20%;">نقش کاربری</th>
        <th style="width:30%;">ایمیل (نام کاربری)</th>
        <th style="width:18%;">رمز عبور</th>
        <th style="width:18%;">صفحه شروع پیشنهادی</th>
        <th style="width:14%;">محدوده</th>
      </tr>
    </thead>
    <tbody>
      <tr><td><strong>مدیر کل (Super Admin)</strong></td><td><code>superadmin@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><code>/admin</code> و <code>/ai-dashboard</code></td><td>کل سامانه</td></tr>
      <tr><td><strong>مدیر کنگره (Admin)</strong></td><td><code>admin@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><code>/admin</code></td><td>دوره MHealth7</td></tr>
      <tr><td><strong>سردبیر (Editor-in-Chief)</strong></td><td><code>eic@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><code>/decisions</code></td><td>دوره MHealth7</td></tr>
      <tr><td><strong>دبیر علمی (Associate Editor)</strong></td><td><code>editor@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><code>/assignments</code></td><td>دوره MHealth7</td></tr>
      <tr><td><strong>ویراستار فنی (Tech Editor)</strong></td><td><code>tech@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><code>/articles</code></td><td>دوره MHealth7</td></tr>
      <tr><td><strong>داور علمی (Reviewer)</strong></td><td><code>reviewer@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><code>/reviewer</code></td><td>مقالات تخصیصی</td></tr>
      <tr><td><strong>مترجم علمی (Translator)</strong></td><td><code>translator@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><code>/translator</code></td><td>مراحل رویداد</td></tr>
      <tr><td><strong>نویسنده (Author)</strong></td><td><code>author@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><code>/submit</code></td><td>مقالات خودش</td></tr>
    </tbody>
  </table>

  <div class="warn-box">
    <strong>نکته امنیتی:</strong> این حساب‌ها صرفاً برای محیط دمو و ارائه هستند. در استقرار نهایی (Production)، ایجاد خودکار حساب‌های آزمایشی غیرفعال است و باید رمزهای اختصاصی قوی و تایید دومرحله‌ای (2FA) فعال شود.
  </div>

  <!-- SECTION 4: STEP-BY-STEP PRESENTATION SCRIPT -->
  <div class="page-break"></div>
  <h2 id="psec-4" class="section-title"><span class="sec-num">۴</span> سناریوی ارائه گام‌به‌گام و توضیح آپشن‌ها</h2>
  <p>این بخش دقیقاً به ترتیب چیده شده تا هنگام ارائه، هر مرحله را باز کنید و آپشن‌های مهم آن را به ترتیب توضیح دهید:</p>

  <div class="step-block">
    <h3 class="step-title">گام ۱ — ورود به سامانه و معرفی ظاهر و منوها (<code>/login</code> و <code>/</code>)</h3>
    <ul>
      <li><strong>چه نشان دهید:</strong> صفحه ورود دو‌زبانه، تغییر زبان فوری (<strong>فارسی RTL / انگلیسی LTR</strong>)، حالت <strong>روشن / تاریک</strong> و پیشخوان نقش محور.</li>
      <li><strong>نکته‌ای که بگویید:</strong> هر کاربر فقط منوها و آمار مربوط به نقش و همایش فعال خودش را می‌بیند؛ منوی بالای صفحه امکان جابه‌جایی سریع بین همایش‌ها و نشریات را می‌دهد.</li>
    </ul>
    <div class="grid-2">
      <figure class="shot"><img src="${imgLogin}" alt="صفحه ورود" /><figcaption>صفحه ورود سامانه داور (/login)</figcaption></figure>
      <figure class="shot"><img src="${imgDashboard}" alt="داشبورد مدیر کل" /><figcaption>پیشخوان مدیر کل سامانه (/)</figcaption></figure>
    </div>
  </div>

  <div class="step-block">
    <h3 class="step-title">گام ۲ — ورود گروهی مقالات از اکسل و فرم‌های داوری (<code>/admin?tab=forms</code>)</h3>
    <ul>
      <li><strong>آپشن‌هایی که توضیح دهید:</strong> ویزارد ۱۰ مرحله‌ای ورود فایل <code>.xlsx</code>، تشخیص خودکار ستون‌های فارسی و انگلیسی، جداسازی خودکار کلمات کلیدی با ویرگول فارسی (<code>،</code>) و انگلیسی (<code>,</code>)، <strong>اجرای آزمایشی (Dry Run)</strong> قبل از ذخیره، و سیاست برخورد با کدهای تکراری (<code>SKIP</code> / <code>UPDATE_METADATA</code> / <code>ERROR</code>).</li>
      <li><strong>فرم‌های رسمی چک‌لیست:</strong> پژوهش اصیل (<strong>۱۰۰</strong> نمره)، فراتحلیل (<strong>۸۰</strong>)، مرور نظام‌مند (<strong>۷۵</strong>) و مرور حوزه‌ای (<strong>۷۱</strong>) — همه به‌صورت خودکار به مقیاس ۱۰۰ نرمال‌سازی می‌شوند.</li>
    </ul>
    <figure class="shot"><img src="${imgImport}" alt="ورود اکسل" /><figcaption>ویزارد ورود فایل اکسل و مدیریت فرم‌های داوری (/admin?tab=forms)</figcaption></figure>
  </div>

  <div class="page-break"></div>

  <div class="step-block">
    <h3 class="step-title">گام ۳ — ارزیابی گروهی با هوش مصنوعی و ذخیره نتایج (<code>/ai-dashboard</code>)</h3>
    <ul>
      <li><strong>آپشن‌های مهم برای معرفی:</strong>
        <ul>
          <li>تنظیم آزاد ارائه‌دهنده AI (نشانی API، کلید API، مدل و دما).</li>
          <li><strong>انتخاب گروهی مقالات در انتظار</strong> و اجرای در پس‌زمینه از نوار شناور پایین صفحه و ذخیره تمام نتایج در دیتابیس.</li>
          <li><strong>حفظ کامل محرمانگی:</strong> نام و ایمیل نویسندگان هرگز ارسال نمی‌شود؛ اما <strong>کلمات کلیدی و محور مقاله</strong> ارسال می‌شود (قابل بررسی در تب <strong>پرامپت ارسالی</strong>).</li>
          <li><strong>نوع مطالعه پیش‌فرض + هشدار نارنجی عدم تطابق:</strong> سامانه به‌صورت پیش‌فرض نوع مطالعه اظهارشده را انتخاب می‌کند و از AI می‌پرسد آیا عنوان/چکیده/کلیدواژه واقعاً با آن نوع همخوانی دارد یا نه؛ اگر نباشد، یک <strong>هشدار نارنجی</strong> نمایش داده می‌شود.</li>
          <li>نمایش کارنامه کامل معیار به معیار (موجود/ناقص/ناموجود + دلیل و شاهد)، نقاط قوت/ضعف/پیشنهاد و خروجی <strong>JSON خام</strong> (تکی و گروهی).</li>
        </ul>
      </li>
    </ul>
    <figure class="shot"><img src="${imgAiDash}" alt="داشبورد AI" /><figcaption>داشبورد ارزیابی هوشمند چکیده‌ها (/ai-dashboard)</figcaption></figure>
  </div>

  <div class="step-block">
    <h3 class="step-title">گام ۴ — مانیتور زنده عملیات گروهی و یادآورهای خودکار (<code>/admin?tab=automations</code>)</h3>
    <ul>
      <li><strong>آپشن‌های مهم:</strong> مدیر کل تمام عملیات گروهی (ارزیابی گروهی AI، توزیع تصادفی داوران، ارسال به داور سوم و تصمیم گروهی) را با نوار پیشرفت، شمارنده موفق/خطا، جزئیات هر مقاله و دکمه <strong>توقف (Cancel)</strong> به‌صورت زنده می‌بیند.</li>
      <li><strong>یادآورهای زمان‌بندی‌شده:</strong> ارسال خودکار و بدون تکرار یادآور دعوت‌نامه معوق، نزدیک شدن به مهلت داوری، تأخیر داوری و تأخیر تصمیم دبیر.</li>
    </ul>
    <figure class="shot"><img src="${imgBatch}" alt="مانیتور عملیات گروهی" /><figcaption>مانیتور عملیات گروهی و قواعد یادآور خودکار (/admin?tab=automations)</figcaption></figure>
  </div>

  <div class="step-block">
    <h3 class="step-title">گام ۵ — توزیع تصادفی کور + مقایسه نمره AI و داوران انسانی (<code>/ai-comparison</code>)</h3>
    <ul>
      <li><strong>توزیع تصادفی داوران (کور):</strong> با یک کلیک مقالات تخصیص‌نیافته یا انتخاب‌شده به‌صورت تصادفی و با حفظ توازن بار کاری بین داوران منتخب پخش می‌شوند (بدون تعارض منافع و <strong>بدون نمایش نتیجه AI به داور</strong>).</li>
      <li><strong>۴ نمودار تحلیلی:</strong> نمودار پراکندگی نمره AI در برابر داور (Scatter)، هیستوگرام توزیع اختلاف نمره، میانگین به تفکیک نوع مطالعه و نمودار پوشش ارزیابی.</li>
      <li><strong>فیلتر اختلاف بالا و خروجی CSV:</strong> فیلتر سریع (<code>≥10%</code>، <code>≥15%</code>، <code>≥20%</code>، <code>≥25%</code> یا عدد دلخواه)، انتخاب یک‌کلیکه مقالات دارای اختلاف بالا و دانلود CSV امن.</li>
    </ul>
    <figure class="shot"><img src="${imgAiComp}" alt="مقایسه AI و داوران" /><figcaption>مقایسه نمرات AI و داوران، نمودارها و توزیع تصادفی (/ai-comparison)</figcaption></figure>
  </div>

  <div class="page-break"></div>

  <div class="step-block">
    <h3 class="step-title">گام ۶ — ارسال به داور سوم / حل اختلاف (در <code>/ai-comparison</code> و <code>/decisions</code>)</h3>
    <ul>
      <li><strong>چگونه توضیح دهید:</strong> پس از تیک زدن مقالات با اختلاف نمره بالا، از نوار شناور پایین صفحه روی <strong>«ارسال به داور سوم / حل اختلاف»</strong> کلیک کنید.</li>
      <li><strong>آپشن‌های کنترل دسترسی در مودال:</strong>
        <ul>
          <li>انتخاب نقش (داور سوم یا داور حل اختلاف) و انتخاب تصادفی یک داور جدید با حذف خودکار داوران قبلی همان مقاله.</li>
          <li><strong>تیک اجازه مشاهده نتیجه AI</strong> (پیش‌فرض: خاموش / مخفی).</li>
          <li><strong>تیک اجازه مشاهده نظرات داوران قبلی به‌صورت ناشناس</strong> (داور ۱، داور ۲ — پیش‌فرض: خاموش / مخفی).</li>
          <li>ثبت یادداشت راهنما برای داور سوم و ثبت گزارش کامل عملیات در مانیتور عملیات گروهی.</li>
        </ul>
      </li>
    </ul>
  </div>

  <div class="step-block">
    <h3 class="step-title">گام ۷ — رویدادهای بررسی چندمرحله‌ای و کنترل فیلدها (<code>/review-events</code>)</h3>
    <ul>
      <li><strong>آپشن‌های سناریو:</strong> می‌توانید چرخه را کاملاً سفارشی بچینید: <code>AI_FIRST</code> (اول AI، بعد انسان)، <code>AI_SECOND</code> (اول انسان، بعد AI) یا <code>NO_AI</code> (کاملاً دو دست انسانی + داور سوم خودکار در صورت اختلاف امتیاز).</li>
      <li><strong>سیاست نمایش AI برای هر مرحله:</strong> کاملاً مخفی (<code>HIDDEN</code>)، نمایش پس از ثبت بررسی انسانی (<code>SHOW_AFTER_HUMAN_CHECK</code>) یا همیشه نمایان. همچنین تعیین دقیق فیلدهای مجاز و مخفی ماندن نام نویسنده.</li>
    </ul>
    <figure class="shot"><img src="${imgEvents}" alt="رویدادهای بررسی" /><figcaption>مدیریت رویدادهای بررسی چندمرحله‌ای (/review-events)</figcaption></figure>
  </div>

  <div class="step-block">
    <h3 class="step-title">گام ۸ — مرکز تصمیم علمی، تخصیص داور و میز کار سایر نقش‌ها</h3>
    <div class="grid-2">
      <div class="card">
        <strong class="ct">سردبیر و کمیته علمی (<code>/decisions</code>)</strong>
        رتبه‌بندی بر اساس نمره نرمال‌شده، خام یا اختلاف نظر؛ پنل کشویی جزئیات هر مقاله؛ ثبت تصمیم گروهی (شفاهی، پوستر، اصلاح، رد) و ارسال به داور سوم.
      </div>
      <div class="card">
        <strong class="ct">دبیر علمی (<code>/assignments</code>)</strong>
        ماتریس بار کاری داوران، باز کردن مقاله در تب جدید، دعوت دستی/گروهی، تمدید مهلت و پیگیری داوری‌های تأخیردار (<code>/review-tracking</code>).
      </div>
    </div>
    <div class="grid-2">
      <figure class="shot"><img src="${imgDecisions}" alt="مرکز تصمیم علمی" /><figcaption>مرکز تصمیم‌گیری و رتبه‌بندی (/decisions)</figcaption></figure>
      <figure class="shot"><img src="${imgAssign}" alt="ماتریس تخصیص داور" /><figcaption>ماتریس تخصیص داوران و بار کاری (/assignments)</figcaption></figure>
    </div>
  </div>

  <div class="page-break"></div>

  <div class="grid-2">
    <div>
      <h3 class="step-title">میز کار داور علمی (<code>/reviewer</code>)</h3>
      <ul>
        <li>پذیرش/رد دعوت و اعلام تعارض منافع (COI).</li>
        <li>مطالعه نسخه کور و پیش‌نمایش PDF.</li>
        <li>محاسبه زنده نمره خام/نرمال + ذخیره خودکار پیش‌نویس.</li>
        <li>نظر برای نویسنده + نظر محرمانه برای دبیر.</li>
        <li>نمایش نتیجه AI یا نظرات قبلی <strong>فقط با مجوز صریح دبیر</strong>.</li>
      </ul>
      <figure class="shot"><img src="${imgReviewer}" alt="میز کار داور" style="max-height:170px;" /><figcaption>میز کار داور (/reviewer)</figcaption></figure>
    </div>
    <div>
      <h3 class="step-title">میز کار مترجم و بررسی اولیه (<code>/translator</code>)</h3>
      <ul>
        <li>فهرست وظایف اختصاصی از رویدادهای بررسی.</li>
        <li>مشاهده فقط فیلدهای مجاز و مخفی بودن نویسنده.</li>
        <li>سیاست نمایش AI (مخفی یا باز شدن پس از ثبت بررسی).</li>
        <li>ثبت عنوان/چکیده ترجمه‌شده، یادداشت و نمره اولیه.</li>
        <li>ورود خودکار نمره ثبت‌شده به صفحه مقایسه AI.</li>
      </ul>
      <figure class="shot"><img src="${imgTranslator}" alt="میز کار مترجم" style="max-height:170px;" /><figcaption>میز کار مترجم (/translator)</figcaption></figure>
    </div>
  </div>

  <div class="step-block">
    <h3 class="step-title">فرم ارسال ۴ مرحله‌ای نویسنده (<code>/submit</code>)</h3>
    <ul>
      <li>ثبت‌نام پژوهشی با ORCID، ارسال مرحله‌ای عنوان فارسی/انگلیسی، چکیده، کلمات کلیدی، نوع مطالعه، محور، نویسندگان همکار و فایل‌ها، ذخیره پیش‌نویس، دریافت کد رهگیری یکتا، پیگیری وضعیت، ارسال نسخه اصلاح‌شده و دریافت گواهی پذیرش با کد QR.</li>
    </ul>
    <figure class="shot"><img src="${imgSubmit}" alt="ارسال مقاله" style="max-height:185px;" /><figcaption>فرم چندمرحله‌ای ارسال مقاله نویسنده (/submit)</figcaption></figure>
  </div>

  <!-- SECTION 5: SECURITY & TECHNICAL SUMMARY -->
  <h2 id="psec-5" class="section-title"><span class="sec-num">۵</span> خلاصه ویژگی‌های امنیتی، فنی و پاسخ به سؤالات جلسه</h2>

  <div class="grid-2">
    <div class="card">
      <strong class="ct">امنیت، کنترل دسترسی و محرمانگی</strong>
      <ul>
        <li>رمزنگاری گذرواژه با <strong>Argon2id</strong> و چرخش توکن JWT.</li>
        <li>تایید دومرحله‌ای (<strong>2FA</strong>)، مدیریت نشست‌های فعال و تاریخچه ورود.</li>
        <li>کنترل دسترسی <strong>RBAC</strong> و جداسازی <strong>Multi-Tenant</strong> در سمت سرور.</li>
        <li>اسکن آنتی‌ویروس واقعی <strong>ClamAV</strong> و قرنطینه فایل‌های مشکوک.</li>
        <li>جلوگیری از تزریق فرمول در خروجی‌های CSV و Excel.</li>
      </ul>
    </div>
    <div class="card">
      <strong class="ct">فناوری و استقرار عملیاتی</strong>
      <ul>
        <li><strong>Frontend:</strong> Next.js 15، React، TypeScript، Tailwind، Recharts.</li>
        <li><strong>Backend:</strong> NestJS (معماری Modular Monolith)، Swagger/OpenAPI.</li>
        <li><strong>دیتابیس و صف:</strong> PostgreSQL + Prisma ORM و Redis.</li>
        <li><strong>گواهی و گزارش:</strong> PDF فارسی/دوزبانه با فونت Vazirmatn و کد QR استعلام.</li>
        <li><strong>زیرساخت:</strong> پروکسی امن Caddy با HTTPS خودکار و اسکریپت پشتیبان‌گیری.</li>
      </ul>
    </div>
  </div>

  <div class="speak-box">
    <strong>جمله جمع‌بندی برای پایان ارائه:</strong>
    «تمامی بخش‌های سامانه هم‌اکنون به‌صورت زنده روی نشانی <code>https://davar.nestorlabs.ir</code> در دسترس است و می‌توانیم هر کدام از سناریوها را به‌طور عملی با حساب‌های آزمایشی بررسی کنیم. همچنین راهنمای تصویری کامل کاربری (نسخه فارسی ۱۵ صفحه‌ای) برای مدیران، داوران، مترجمان و نویسندگان آماده و در مخزن پروژه قرار داده شده است.»
  </div>

</body>
</html>`;

function toPersianDigits(num) {
  return String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function extractAnchorPagesFromPdf(pdfBuffer) {
  const str = pdfBuffer.toString('latin1');
  const getObjBody = (objId) => {
    const re = new RegExp(`(?:^|[\\r\\n])${objId}\\s+0\\s+obj\\b([\\s\\S]*?)\\bendobj\\b`);
    const m = str.match(re);
    return m ? m[1] : '';
  };
  const catalogMatch = str.match(/\/Type\s*\/Catalog[\s\S]*?(?:\/Pages\s+(\d+)\s+0\s+R[\s\S]*?\/Dests\s+(\d+)\s+0\s+R|\/Dests\s+(\d+)\s+0\s+R[\s\S]*?\/Pages\s+(\d+)\s+0\s+R)/);
  const pagesRootId = catalogMatch ? (catalogMatch[1] || catalogMatch[4]) : null;
  const destsObjId = catalogMatch ? (catalogMatch[2] || catalogMatch[3]) : null;
  const pageObjToNumber = new Map();
  let pageNum = 0;
  const walkPages = (nodeId) => {
    const body = getObjBody(nodeId);
    if (!body) return;
    if (/\/Type\s*\/Pages\b/.test(body)) {
      const kidsMatch = body.match(/\/Kids\s*\[([^\]]+)\]/);
      if (!kidsMatch) return;
      for (const ref of kidsMatch[1].match(/(\d+)\s+0\s+R/g) || []) {
        walkPages(ref.split(/\s+/)[0]);
      }
    } else if (/\/Type\s*\/Page\b/.test(body)) {
      pageNum++;
      pageObjToNumber.set(String(nodeId), pageNum);
    }
  };
  if (pagesRootId) walkPages(pagesRootId);
  const anchorToPage = new Map();
  const destsSource = destsObjId ? getObjBody(destsObjId) : str;
  const destRegex = /\/([a-zA-Z0-9_-]+)\s*\[\s*(\d+)\s+0\s+R/g;
  let m;
  while ((m = destRegex.exec(destsSource)) !== null) {
    const resolved = pageObjToNumber.get(m[2]);
    if (resolved) anchorToPage.set(m[1], resolved);
  }
  return anchorToPage;
}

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

(async () => {
  const pdfOptions = {
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: `${headerFooterFontCss}<div class="hf-bar"><span dir="ltr">Davar Automation</span><span dir="rtl">سند ارائه گام‌به‌گام سامانه داور</span></div>`,
    footerTemplate: `${headerFooterFontCss}<div class="hf-bar"><span dir="ltr">Designed by the Nestor Labs team.</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margin: { top: '18mm', right: '14mm', bottom: '18mm', left: '14mm' },
  };
  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  try {
    const page = await browser.newPage();
    await page.setContent(fullHtml, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const pass1Pdf = await page.pdf(pdfOptions);
    const pageMap = extractAnchorPagesFromPdf(pass1Pdf);
    let finalHtml = fullHtml;
    for (const id of ['psec-1', 'psec-2', 'psec-3', 'psec-4', 'psec-5']) {
      const pg = pageMap.get(id);
      finalHtml = finalHtml.replace(`__PG_${id}__`, pg ? toPersianDigits(pg) : '—');
    }
    fs.writeFileSync(HTML_PATH, finalHtml, 'utf8');
    console.log('Generated HTML:', HTML_PATH);

    await page.setContent(finalHtml, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ ...pdfOptions, path: PDF_PATH });
    console.log('Generated PDF:', PDF_PATH, 'size:', fs.statSync(PDF_PATH).size, 'bytes', 'TOC pages:', Object.fromEntries(pageMap));
  } finally {
    await browser.close();
  }
})();
