import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('/root/mhealth-abs-check/backend/package.json');
const { chromium } = require('playwright-core');

const PRES_DIR = '/root/mhealth-abs-check/docs/presentation';
const IMG_DIR = '/root/mhealth-abs-check/docs/tutorial/images';
const HTML_PATH = path.join(PRES_DIR, 'DAVAR_PRESENTATION.html');
const PDF_PATH = path.join(PRES_DIR, 'DAVAR_PRESENTATION.pdf');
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

const TOTAL_SLIDES = 12;

function slideFooter(num) {
  return `
    <div class="slide-footer">
      <div class="sf-left">
        <img src="${davarLogo}" alt="Davar" />
        <span>Davar Automation &nbsp;|&nbsp; <a href="https://davar.nestorlabs.ir">davar.nestorlabs.ir</a></span>
      </div>
      <div class="sf-right">Designed by the Nestor Labs team. &nbsp;&bull;&nbsp; <strong>${num} / ${TOTAL_SLIDES}</strong></div>
    </div>
  `;
}

const html = `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8" />
  <title>Davar — Academic Peer Review Platform Presentation</title>
  <style>
    @font-face {
      font-family: 'VazirmatnP';
      src: url('${fontRegUri}') format('truetype');
      font-weight: 400;
      font-style: normal;
    }
    @font-face {
      font-family: 'VazirmatnP';
      src: url('${fontBoldUri}') format('truetype');
      font-weight: 700;
      font-style: normal;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @page {
      size: 1280px 720px;
      margin: 0;
    }
    body {
      font-family: 'VazirmatnP', 'Inter', system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #e2e8f0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .slide {
      width: 1280px;
      height: 720px;
      background: #ffffff;
      position: relative;
      overflow: hidden;
      page-break-after: always;
      display: flex;
      flex-direction: column;
      padding: 40px 52px 54px 52px;
    }
    .slide:last-child { page-break-after: auto; }

    /* Dark theme slides */
    .slide-dark {
      background: linear-gradient(135deg, #0b1120 0%, #0f172a 55%, #112432 100%);
      color: #f8fafc;
    }

    /* Slide Header */
    .slide-head {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 12px;
      margin-bottom: 22px;
      flex-shrink: 0;
    }
    .eyebrow {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #0d9488;
      margin-bottom: 4px;
    }
    .slide-head h2 {
      font-size: 26px;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.2;
    }
    .head-pill {
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 5px 12px;
      border-radius: 999px;
      white-space: nowrap;
    }

    /* Slide Footer */
    .slide-footer {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      height: 38px;
      border-top: 1px solid #e2e8f0;
      background: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 52px;
      font-size: 11px;
      color: #64748b;
    }
    .slide-dark .slide-footer {
      background: rgba(15, 23, 42, 0.7);
      border-top-color: rgba(148, 163, 184, 0.2);
      color: #94a3b8;
    }
    .sf-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sf-left img {
      width: 18px;
      height: 18px;
      border-radius: 4px;
    }
    .sf-left a {
      color: #0d9488;
      text-decoration: none;
      font-weight: 700;
    }
    .slide-dark .sf-left a { color: #2dd4bf; }

    /* Cover Slide */
    .cover-grid {
      display: grid;
      grid-template-columns: 1.35fr 0.65fr;
      gap: 44px;
      align-items: center;
      flex: 1;
      padding-top: 10px;
    }
    .cover-brand {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 24px;
    }
    .cover-logo {
      width: 68px;
      height: 68px;
      border-radius: 16px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.14);
    }
    .cover-badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #2dd4bf;
      background: rgba(20, 184, 166, 0.14);
      border: 1px solid rgba(45, 212, 191, 0.35);
      padding: 4px 12px;
      border-radius: 999px;
      margin-bottom: 6px;
    }
    .cover-title {
      font-size: 46px;
      font-weight: 700;
      line-height: 1.15;
      color: #ffffff;
      margin-bottom: 14px;
    }
    .cover-title span { color: #2dd4bf; }
    .cover-sub {
      font-size: 18px;
      line-height: 1.55;
      color: #cbd5e1;
      max-width: 650px;
      margin-bottom: 28px;
    }
    .cover-url-box {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(45, 212, 191, 0.4);
      padding: 11px 18px;
      border-radius: 10px;
      font-size: 15px;
      color: #e2e8f0;
      margin-bottom: 26px;
    }
    .cover-url-box code {
      color: #2dd4bf;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      font-size: 15px;
    }
    .cover-credits-card {
      background: rgba(255, 255, 255, 0.96);
      color: #0f172a;
      border-radius: 16px;
      padding: 24px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
      border-top: 4px solid #b08d57;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .nestor-row {
      display: flex;
      align-items: center;
      gap: 14px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 12px;
    }
    .nestor-row img {
      width: 72px;
      height: auto;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
    }
    .nestor-row .nr-title {
      font-size: 15px;
      font-weight: 700;
      color: #0f172a;
    }
    .nestor-row .nr-sub {
      font-size: 11.5px;
      color: #64748b;
    }
    .credit-item {
      font-size: 12.2px;
      line-height: 1.55;
      color: #334155;
    }
    .credit-item strong { color: #0f172a; }
    .credit-ack {
      background: #f8fafc;
      border-left: 3px solid #0d9488;
      padding: 8px 10px;
      border-radius: 6px;
      font-size: 11.4px;
      color: #334155;
    }

    /* Layout Helpers */
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; flex: 1; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
    .col-stack { display: flex; flex-direction: column; gap: 14px; }

    /* Cards */
    .card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px 18px;
    }
    .card-white {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 15px 17px;
    }
    .card-accent {
      border-top: 3px solid #0d9488;
    }
    .card-navy {
      border-top: 3px solid #0f172a;
    }
    .card-gold {
      border-top: 3px solid #b08d57;
    }
    .card h3 {
      font-size: 14.5px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 7px;
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .card p, .card-white p {
      font-size: 12.2px;
      line-height: 1.55;
      color: #475569;
    }
    .clean-list {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 6px;
    }
    .clean-list li {
      font-size: 12px;
      line-height: 1.48;
      color: #334155;
      padding-left: 14px;
      position: relative;
    }
    .clean-list li::before {
      content: '▸';
      color: #0d9488;
      position: absolute;
      left: 0;
      font-weight: 700;
    }

    /* KPI Pills */
    .stat-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 14px;
      margin-top: 16px;
    }
    .stat-box {
      background: #0f172a;
      color: #ffffff;
      border-radius: 10px;
      padding: 13px 16px;
      border-left: 4px solid #14b8a6;
    }
    .stat-num {
      font-size: 24px;
      font-weight: 700;
      color: #2dd4bf;
      line-height: 1.15;
    }
    .stat-label {
      font-size: 11.2px;
      color: #cbd5e1;
      margin-top: 3px;
    }

    /* Pipeline Steps */
    .pipeline {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 12px;
      margin: 18px 0 22px 0;
    }
    .step-card {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-top: 4px solid #0d9488;
      border-radius: 10px;
      padding: 14px 12px;
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .step-num {
      width: 26px;
      height: 26px;
      border-radius: 999px;
      background: #0f172a;
      color: #2dd4bf;
      font-size: 12px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .step-card h4 {
      font-size: 12.8px;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.3;
    }
    .step-card p {
      font-size: 11px;
      color: #475569;
      line-height: 1.45;
    }
    .step-route {
      margin-top: auto;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10px;
      color: #0d9488;
      background: #f0fdfa;
      padding: 2px 6px;
      border-radius: 4px;
      display: inline-block;
      border: 1px solid #99f6e4;
    }

    /* Screenshots */
    .shot-frame {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      overflow: hidden;
    }
    .shot-frame img {
      width: 100%;
      height: auto;
      max-height: 365px;
      object-fit: contain;
      border-radius: 6px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
    }
    .shot-cap {
      font-size: 11.2px;
      color: #334155;
      font-weight: 700;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 4px;
    }
    .shot-cap code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.2px;
      color: #0d9488;
      background: #f0fdfa;
      padding: 1px 6px;
      border-radius: 4px;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.4px;
      background: #ffffff;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid #cbd5e1;
    }
    thead th {
      background: #0f172a;
      color: #f8fafc;
      font-weight: 700;
      text-align: left;
      padding: 9px 11px;
      font-size: 11px;
    }
    tbody td {
      padding: 8px 11px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
      vertical-align: middle;
    }
    tbody tr:nth-child(even) td { background: #f8fafc; }
    tbody tr:last-child td { border-bottom: none; }
    td code, .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.6px;
      color: #0f172a;
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .link-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.5px;
      color: #0d9488;
      text-decoration: none;
      font-weight: 700;
    }
    .badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: #ccfbf1;
      color: #0f766e;
    }
    .badge-navy { background: #e2e8f0; color: #0f172a; }
    .badge-gold { background: #fef3c7; color: #92400e; }

    /* Compact table variant for dense slides */
    .table-compact td { padding: 5.5px 10px; font-size: 10.8px; }
    .table-compact th { padding: 7.5px 10px; font-size: 10.6px; }

    /* Callout Banner */
    .banner-note {
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-left: 4px solid #0d9488;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 11.5px;
      color: #134e4a;
      margin-top: 12px;
    }
    .banner-warn {
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-left: 4px solid #d97706;
      border-radius: 8px;
      padding: 9px 14px;
      font-size: 11.2px;
      color: #78350f;
      margin-top: 12px;
    }
  </style>
</head>
<body>

  <!-- SLIDE 1: COVER -->
  <section class="slide slide-dark">
    <div class="cover-grid">
      <div>
        <div class="cover-brand">
          <img src="${davarLogo}" alt="Davar Logo" class="cover-logo" />
          <div>
            <div class="cover-badge">System Overview &amp; Live Presentation Deck</div>
            <div style="font-size:13px;color:#94a3b8;">سامانه هوشمند داوری علمی «داور» &bull; Version 2.0</div>
          </div>
        </div>
        <h1 class="cover-title">Davar <span>Intelligent</span><br/>Peer Review Platform</h1>
        <p class="cover-sub">
          An enterprise, multi-tenant academic platform uniting structured manuscript submission, author-blind AI rubric pre-evaluation, double-blind human peer review, discrepancy analytics, and committee decision governance.
        </p>
        <div class="cover-url-box">
          <span>Live Platform:</span>
          <code>https://davar.nestorlabs.ir</code>
        </div>
        <div style="display:flex;gap:14px;font-size:12px;color:#94a3b8;">
          <span>✓ &nbsp;8 Role-Based Accounts</span>
          <span>✓ &nbsp;Persian RTL &amp; English LTR</span>
          <span>✓ &nbsp;Light &amp; Dark Themes</span>
          <span>✓ &nbsp;4 Official MHealth Rubrics</span>
        </div>
      </div>

      <div class="cover-credits-card">
        <div class="nestor-row">
          <img src="${nestorBanner}" alt="Nestor Labs" />
          <div>
            <div class="nr-title">Built by Nestor Labs</div>
            <div class="nr-sub">نستور لبز &bull; Full-Stack Engineering &amp; AI</div>
          </div>
        </div>
        <div class="credit-item">
          <strong>Core Team Members:</strong><br/>
          Eng. Amirhossein Abbaspour, Eng. Kiavash Ghaffari &amp; Dr. Mohammad Bahmani
        </div>
        <div class="credit-item">
          <strong>With the Help &amp; Support of:</strong><br/>
          Dr. Fatemeh Bolourkesh &amp; Dr. Mohammad Mehdi Tavakolian
        </div>
        <div class="credit-ack">
          With special appreciation to <strong>Dr. Behnam Honarvar</strong> for identifying the initial need and proposing the founding vision of this platform.
        </div>
      </div>
    </div>
    ${slideFooter(1)}
  </section>

  <!-- SLIDE 2: EXECUTIVE OVERVIEW & GENERAL USE CASES -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Overview &amp; Value Proposition</div>
        <h2>What Davar Solves &amp; General Use Cases</h2>
      </div>
      <div class="head-pill">Multi-Conference &bull; Journal-Ready</div>
    </div>

    <div class="grid-3" style="flex:0 0 auto;">
      <div class="card card-accent">
        <h3>1. Medical &amp; Scientific Congresses</h3>
        <p>Manage hundreds or thousands of submitted abstracts from bulk Excel import through multi-reviewer blind evaluation, oral/poster decisions, and QR-verifiable certificates.</p>
      </div>
      <div class="card card-navy">
        <h3>2. Academic &amp; Peer-Reviewed Journals</h3>
        <p>Support Single-Blind, Double-Blind, or Open peer review with versioned manuscripts, multi-round revisions, author responses, and immutable editorial decision logs.</p>
      </div>
      <div class="card card-gold">
        <h3>3. Hybrid AI + Human Screening</h3>
        <p>Run bulk author-blind AI rubric evaluations first, keep human reviewers completely blind to AI scores, then compare scores statistically to flag outliers for a 3rd reviewer.</p>
      </div>
      <div class="card card-navy">
        <h3>4. University Research Committees</h3>
        <p>Standardize scoring across study types (Original Research, Meta-Analysis, Systematic Review, Scoping Review) using normalized 0–100 metrics for fair ranking.</p>
      </div>
      <div class="card card-gold">
        <h3>5. Bilingual Translation Workflows</h3>
        <p>Assign abstracts to academic translators inside configurable multi-stage review events with strict field-level visibility and optional post-check AI unlocking.</p>
      </div>
      <div class="card card-accent">
        <h3>6. Multi-Tenant Edition Hosting</h3>
        <p>Host multiple independent conferences or journal editions simultaneously—each with isolated data, custom rubrics, tracks, deadlines, roles, and email templates.</p>
      </div>
    </div>

    <div class="stat-strip">
      <div class="stat-box">
        <div class="stat-num">100 / 80 / 75 / 71</div>
        <div class="stat-label">Official MHealth Rubric Max Scores</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">8 Roles</div>
        <div class="stat-label">Dynamic RBAC + Multi-Role Users</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">0% Author Leak</div>
        <div class="stat-label">Strict Author-Blind AI Prompt Guard</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">Live Production</div>
        <div class="stat-label">PostgreSQL, Redis, ClamAV &amp; Caddy</div>
      </div>
    </div>

    <div class="banner-note">
      <strong>Core Design Principle:</strong> AI accelerates screening and surfaces discrepancies (such as study-type mismatches or score gaps), while <strong>final acceptance decisions are always made by authorized human scientific committees.</strong>
    </div>
    ${slideFooter(2)}
  </section>

  <!-- SLIDE 3: END-TO-END WORKFLOW -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Operational Architecture</div>
        <h2>End-to-End Scientific Review Workflow</h2>
      </div>
      <div class="head-pill">6-Stage Audited Lifecycle</div>
    </div>

    <div class="pipeline">
      <div class="step-card">
        <div class="step-num">1</div>
        <h4>Submit or Bulk Import</h4>
        <p>Authors submit via 4-step wizard or Admins import <code>.xlsx</code> files with Persian/English comma keyword parsing &amp; dry-run validation.</p>
        <span class="step-route">/submit &bull; /admin</span>
      </div>
      <div class="step-card">
        <div class="step-num">2</div>
        <h4>Author-Blind AI Pre-Check</h4>
        <p>Batch-evaluate pending abstracts in background. Keywords &amp; category sent; author names/emails strictly stripped. Flags type mismatches.</p>
        <span class="step-route">/ai-dashboard</span>
      </div>
      <div class="step-card">
        <div class="step-num">3</div>
        <h4>Random Blind 1st Check</h4>
        <p>Randomly balance unassigned articles across reviewer pool while skipping COI &amp; authors. AI scores remain completely hidden.</p>
        <span class="step-route">/ai-comparison</span>
      </div>
      <div class="step-card">
        <div class="step-num">4</div>
        <h4>Compare &amp; Flag Gaps</h4>
        <p>Compare saved AI % vs. Human % across 4 analytics charts. Filter articles exceeding custom gap thresholds (e.g., ≥15% or ≥20%).</p>
        <span class="step-route">/ai-comparison</span>
      </div>
      <div class="step-card">
        <div class="step-num">5</div>
        <h4>3rd / Tie-Breaker Review</h4>
        <p>Route high-discrepancy articles to a new 3rd reviewer. Admin chooses whether AI and/or anonymized prior human reviews are visible.</p>
        <span class="step-route">/reviewer</span>
      </div>
      <div class="step-card">
        <div class="step-num">6</div>
        <h4>Decision &amp; Certification</h4>
        <p>Committee records Oral, Poster, Revision, or Reject decisions (single or bulk) with audit logs, CSV/Excel exports &amp; QR certificates.</p>
        <span class="step-route">/decisions</span>
      </div>
    </div>

    <div class="grid-2" style="align-items:stretch;">
      <div class="card card-navy">
        <h3>Alternative Mode: Multi-Stage Review Events (<code>/review-events</code>)</h3>
        <ul class="clean-list">
          <li><strong>AI_FIRST:</strong> AI scores first, then human reviewer/translator verifies.</li>
          <li><strong>AI_SECOND:</strong> Human pass completes first; AI unlocks afterward.</li>
          <li><strong>NO_AI (Pure Human):</strong> Two independent human passes with automatic 3rd-pass tie-breaker triggered when score gap exceeds threshold.</li>
          <li><strong>Field-Level Privacy:</strong> Toggle exactly which fields each stage can see.</li>
        </ul>
      </div>
      <div class="shot-frame">
        <img src="${imgEvents}" alt="Review Events" style="max-height:205px;" />
        <div class="shot-cap"><span>Configurable Multi-Stage Review Events</span><code>/review-events</code></div>
      </div>
    </div>
    ${slideFooter(3)}
  </section>

  <!-- SLIDE 4: AI & SCORING FEATURES -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Feature Deep Dive &bull; Part 1</div>
        <h2>AI Evaluation Engine &amp; Official Rubric Scoring</h2>
      </div>
      <div class="head-pill">Author-Blind &bull; Tracked Batch Jobs</div>
    </div>

    <div class="grid-2">
      <div class="col-stack">
        <div class="card card-accent">
          <h3>Official MHealth Checklists (Preserved &amp; Normalized)</h3>
          <table style="margin-top:8px;">
            <thead>
              <tr><th>Study Type</th><th>Max Raw Score</th><th>Normalized Scale</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Original Research</strong> (اصیل)</td><td>100 pts</td><td>0–100%</td></tr>
              <tr><td><strong>Meta-Analysis</strong> (فراتحلیل)</td><td>80 pts</td><td>0–100%</td></tr>
              <tr><td><strong>Systematic Review</strong> (نظام‌مند)</td><td>75 pts</td><td>0–100%</td></tr>
              <tr><td><strong>Scoping Review</strong> (حوزه‌ای)</td><td>71 pts</td><td>0–100%</td></tr>
            </tbody>
          </table>
        </div>

        <div class="card card-gold">
          <h3>AI Dashboard Capabilities (<code>/ai-dashboard</code>)</h3>
          <ul class="clean-list">
            <li><strong>Bulk AI Evaluation:</strong> Select pending articles and process sequentially in the background; all results saved to PostgreSQL (<code>AiEvaluation</code>).</li>
            <li><strong>Study-Type Auto-Default &amp; Mismatch Alert:</strong> Defaults to declared type, asks AI to verify content vs. title/keywords/abstract, and renders an <strong>orange warning banner</strong> if mismatched.</li>
            <li><strong>Rich Scorecard UI:</strong> 4-stat summary bar, criteria table with <code>present/partial/missing</code> badges, evidence &amp; Persian reasoning, plus strengths/weaknesses/recommendations.</li>
            <li><strong>Transparency &amp; Export:</strong> Raw JSON tab (Copy/Download), live Prompt Preview tab, Export All JSON, and configurable API URL/Key/Model/Temperature.</li>
          </ul>
        </div>
      </div>

      <div class="shot-frame" style="justify-content:center;">
        <img src="${imgAiDash}" alt="AI Evaluation Dashboard" style="max-height:430px;" />
        <div class="shot-cap"><span>Rich Scorecard, Keyword Chips &amp; Bulk Selection Bar</span><code>/ai-dashboard</code></div>
      </div>
    </div>
    ${slideFooter(4)}
  </section>

  <!-- SLIDE 5: COMPARISON, RANDOM DISTRIBUTION & TIE-BREAKER -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Feature Deep Dive &bull; Part 2</div>
        <h2>AI vs. Human Analytics, Randomization &amp; Tie-Breaker Control</h2>
      </div>
      <div class="head-pill">4 Live Recharts &bull; Controlled Visibility</div>
    </div>

    <div class="grid-2">
      <div class="shot-frame" style="justify-content:center;">
        <img src="${imgAiComp}" alt="AI vs Human Comparison" style="max-height:430px;" />
        <div class="shot-cap"><span>4 Analytics Charts, Gap Filters &amp; Random Assignment</span><code>/ai-comparison</code></div>
      </div>

      <div class="col-stack">
        <div class="card card-accent">
          <h3>Discrepancy Filtering &amp; Visual Charts</h3>
          <ul class="clean-list">
            <li><strong>Scatter Plot:</strong> AI % vs. Human % with diagonal parity line and red outlier highlights above your threshold.</li>
            <li><strong>Gap Distribution Histogram:</strong> Counts across <code>0–5%</code>, <code>5–10%</code>, <code>10–15%</code>, <code>15–25%</code>, and <code>25%+</code> buckets.</li>
            <li><strong>Study-Type &amp; Coverage Charts:</strong> Compare average AI vs. Human scores by study type and track evaluation completion breakdown.</li>
            <li><strong>Quick Gap Presets &amp; CSV Export:</strong> One-click filters (<code>≥10%</code>, <code>≥15%</code>, <code>≥20%</code>, <code>≥25%</code>, or custom) and formula-injection-safe CSV download.</li>
          </ul>
        </div>

        <div class="card card-navy">
          <h3>Random Blind Distribution &amp; 3rd Reviewer Routing</h3>
          <ul class="clean-list">
            <li><strong>Random Balanced Auto-Assignment:</strong> Shuffles unassigned/selected articles across your reviewer pool, balancing active workload and auto-skipping COI &amp; authors.</li>
            <li><strong>3rd / Tie-Breaker Reviewer Modal:</strong> Available in both <code>/ai-comparison</code> and <code>/decisions</code> floating bulk bars.</li>
            <li><strong>Granular Prior-Result Visibility:</strong> Explicitly toggle per batch whether the 3rd reviewer can see <strong>AI results</strong> and/or <strong>anonymized prior human reviews</strong> (Reviewer 1, Reviewer 2).</li>
          </ul>
        </div>
      </div>
    </div>
    ${slideFooter(5)}
  </section>

  <!-- SLIDE 6: ADMINISTRATION & IMPORT SHOWCASE -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Operations &amp; Governance</div>
        <h2>Excel Import Wizard, Batch Monitor &amp; Automated Reminders</h2>
      </div>
      <div class="head-pill">Admin Control Center</div>
    </div>

    <div class="grid-2">
      <div class="col-stack">
        <div class="shot-frame">
          <img src="${imgImport}" alt="Excel Import Wizard" style="max-height:300px;" />
          <div class="shot-cap"><span>10-Step Excel Import Wizard &amp; Form Builder</span><code>/admin?tab=forms</code></div>
        </div>
        <div class="card card-accent">
          <h3>Smart Excel Import</h3>
          <p>Supports Persian &amp; English headers, worksheet &amp; header detection, column mapping, dry-run preview, duplicate policy (<code>SKIP</code> / <code>UPDATE_METADATA</code> / <code>ERROR</code>), Persian comma (<code>،</code>) keyword splitting, and import history.</p>
        </div>
      </div>

      <div class="col-stack">
        <div class="shot-frame">
          <img src="${imgBatch}" alt="Batch Jobs Monitor" style="max-height:300px;" />
          <div class="shot-cap"><span>Super Admin Bulk Batch Monitor &amp; Reminders</span><code>/admin?tab=automations</code></div>
        </div>
        <div class="card card-gold">
          <h3>Live Batch Monitor &amp; Scheduled Reminders</h3>
          <p>Real-time progress bars, succeeded/failed counts, per-article logs, and cancel control for <strong>Bulk AI Evaluation</strong>, <strong>Random/Bulk Assignments</strong>, <strong>3rd Reviewer Routing</strong>, and <strong>Bulk Decisions</strong>—plus configurable idempotent deadline reminders.</p>
        </div>
      </div>
    </div>
    ${slideFooter(6)}
  </section>

  <!-- SLIDE 7: ADMIN, EIC & EDITOR ROLES -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Role-Based Workspaces &bull; Part 1</div>
        <h2>Leadership &amp; Editorial Roles</h2>
      </div>
      <div class="head-pill">Dynamic RBAC &bull; Audit Logged</div>
    </div>

    <div class="grid-2" style="align-items:start;">
      <div class="col-stack">
        <div class="card card-navy">
          <h3>Super Admin &amp; Conference/Journal Admin</h3>
          <ul class="clean-list">
            <li>Manage users, custom roles, dynamic permission matrices, and multi-tenant editions.</li>
            <li>Inspect every user's submitted articles, review tasks, and workload charts.</li>
            <li>Import Excel batches, configure official scoring forms, email templates, and system settings.</li>
            <li>Monitor bulk batch jobs, ClamAV scan logs, audit logs, and export PDF/CSV/Excel reports.</li>
          </ul>
        </div>
        <div class="card card-accent">
          <h3>Editor-in-Chief (EIC)</h3>
          <ul class="clean-list">
            <li>Oversee all submissions in the Scientific Decision &amp; Ranking Center (<code>/decisions</code>).</li>
            <li>Sort by normalized score (0–100), raw score, or reviewer disagreement.</li>
            <li>Record single or bulk committee decisions (Oral, Poster, Revision, Reject, Pending).</li>
            <li>Send high-discrepancy articles to a 3rd / tie-breaker reviewer with visibility controls.</li>
          </ul>
        </div>
        <div class="card card-gold">
          <h3>Associate &amp; Technical Editors</h3>
          <ul class="clean-list">
            <li><strong>Technical Editor:</strong> Format checks, document completeness, ClamAV scan status review.</li>
            <li><strong>Associate Editor:</strong> Workload-balanced reviewer matrix (<code>/assignments</code>), extensions, and overdue tracking (<code>/review-tracking</code>).</li>
          </ul>
        </div>
      </div>

      <div class="col-stack">
        <div class="shot-frame">
          <img src="${imgDecisions}" alt="Decision Center" style="max-height:215px;" />
          <div class="shot-cap"><span>Scientific Decision &amp; Ranking Center</span><code>/decisions</code></div>
        </div>
        <div class="shot-frame">
          <img src="${imgAssign}" alt="Assignment Matrix" style="max-height:215px;" />
          <div class="shot-cap"><span>Reviewer Assignment &amp; Workload Matrix</span><code>/assignments</code></div>
        </div>
      </div>
    </div>
    ${slideFooter(7)}
  </section>

  <!-- SLIDE 8: REVIEWER, TRANSLATOR & AUTHOR WORKSPACES -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Role-Based Workspaces &bull; Part 2</div>
        <h2>Reviewer, Translator &amp; Author Experiences</h2>
      </div>
      <div class="head-pill">Focused &bull; Distraction-Free</div>
    </div>

    <div class="grid-3">
      <div class="col-stack">
        <div class="shot-frame">
          <img src="${imgReviewer}" alt="Reviewer Workspace" style="max-height:190px;" />
          <div class="shot-cap"><span>Reviewer</span><code>/reviewer</code></div>
        </div>
        <div class="card card-accent" style="flex:1;">
          <h3>Peer Reviewer</h3>
          <ul class="clean-list">
            <li>Accept/decline invitations &amp; declare COI.</li>
            <li>Blind manuscript view + inline PDF preview.</li>
            <li>Live raw &amp; normalized score preview + autosave.</li>
            <li>Author-visible &amp; confidential editor comments.</li>
            <li><strong>AI hidden by default</strong> unless explicitly unlocked for a 3rd/tie-breaker task.</li>
          </ul>
        </div>
      </div>

      <div class="col-stack">
        <div class="shot-frame">
          <img src="${imgTranslator}" alt="Translator Workspace" style="max-height:190px;" />
          <div class="shot-cap"><span>Translator</span><code>/translator</code></div>
        </div>
        <div class="card card-gold" style="flex:1;">
          <h3>Academic Translator</h3>
          <ul class="clean-list">
            <li>Dedicated task queue powered by <code>/review-events</code>.</li>
            <li>Sees only stage-permitted fields (blind by default).</li>
            <li>AI visibility policy: <code>HIDDEN</code>, <code>SHOW_AFTER_HUMAN_CHECK</code>, or <code>ALWAYS_VISIBLE</code>.</li>
            <li>Submits Persian title/abstract translation, notes, and optional first-pass score.</li>
          </ul>
        </div>
      </div>

      <div class="col-stack">
        <div class="shot-frame">
          <img src="${imgSubmit}" alt="Author Submit" style="max-height:190px;" />
          <div class="shot-cap"><span>Author</span><code>/submit</code></div>
        </div>
        <div class="card card-navy" style="flex:1;">
          <h3>Research Author</h3>
          <ul class="clean-list">
            <li>Self-registration &amp; ORCID research profile.</li>
            <li>4-step submission wizard with draft autosave.</li>
            <li>Co-authors, keywords, study type &amp; file uploads.</li>
            <li>Unique tracking code &amp; live status timeline.</li>
            <li>Revision uploads &amp; QR-verified acceptance certificates.</li>
          </ul>
        </div>
      </div>
    </div>
    ${slideFooter(8)}
  </section>

  <!-- SLIDE 9: ARCHITECTURE, SECURITY & INFRASTRUCTURE -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Engineering &amp; Trust</div>
        <h2>Architecture, Security Hardening &amp; Tech Stack</h2>
      </div>
      <div class="head-pill">Production-Hardened</div>
    </div>

    <div class="grid-3">
      <div class="card card-navy">
        <h3>Frontend Stack</h3>
        <ul class="clean-list">
          <li><strong>Next.js 15</strong> App Router + React + TypeScript</li>
          <li><strong>Tailwind CSS</strong> + custom enterprise design system</li>
          <li><strong>Recharts</strong> analytics &amp; discrepancy charts</li>
          <li><strong>React Hook Form + Zod</strong> validation</li>
          <li>Bilingual Persian RTL (<strong>Vazirmatn</strong>) &amp; English LTR</li>
          <li>Light / Dark mode with persistent preferences</li>
        </ul>
      </div>
      <div class="card card-accent">
        <h3>Backend &amp; Data Stack</h3>
        <ul class="clean-list">
          <li><strong>NestJS</strong> modular monolith + REST API + Swagger</li>
          <li><strong>PostgreSQL + Prisma ORM</strong> (8 versioned migrations)</li>
          <li><strong>Redis</strong> background job queues &amp; reminder locks</li>
          <li><strong>ClamAV</strong> real malware scanning &amp; quarantine</li>
          <li><strong>Caddy</strong> HTTPS reverse proxy &amp; auto-TLS</li>
          <li>Automated backup &amp; disaster recovery scripts</li>
        </ul>
      </div>
      <div class="card card-gold">
        <h3>Security &amp; Privacy Controls</h3>
        <ul class="clean-list">
          <li><strong>Argon2id</strong> password hashing &amp; JWT refresh rotation</li>
          <li><strong>2FA (TOTP)</strong>, session management &amp; login history</li>
          <li>Backend-enforced <strong>RBAC + Tenant Isolation</strong></li>
          <li><strong>Double-blind API stripping</strong> (authors &amp; reviewers)</li>
          <li><strong>Author-blind AI prompt</strong> (no names/emails sent)</li>
          <li>Formula-injection-safe CSV/Excel exports</li>
        </ul>
      </div>
    </div>

    <div class="grid-2" style="margin-top:18px;align-items:stretch;">
      <div class="card card-white">
        <h3>File Security &amp; Quarantine Gate</h3>
        <p>Every uploaded PDF or DOCX passes through MIME/signature validation and asynchronous <strong>ClamAV</strong> antivirus scanning. Pending, failed, or infected files are strictly blocked from reviewer downloads and preview endpoints.</p>
      </div>
      <div class="card card-white">
        <h3>Bilingual Certificates &amp; Public Verification</h3>
        <p>Generate official Persian &amp; bilingual PDF acceptance letters, oral/poster certificates, and reviewer certificates with embedded Vazirmatn fonts, unique identifiers, authorized signatures, <strong>QR code verification</strong>, and revocation support.</p>
      </div>
    </div>

    <div class="banner-note">
      <strong>Repository &amp; Quality Assurance:</strong> Verified with Jest unit tests (<strong>5/5 suites, 15/15 tests</strong>), real-DB/ClamAV E2E tests (<strong>7/7 passed</strong>), and clean Next.js production builds (<strong>23/23 routes</strong>). Source hosted on GitHub: <code>MegaTh3kiddo/mhealth-abs-check</code>.
    </div>
    ${slideFooter(9)}
  </section>

  <!-- SLIDE 10: LIVE ACCESS LINKS & KEY ROUTES -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Live Deployment Directory</div>
        <h2>Platform URLs &amp; Direct Module Links</h2>
      </div>
      <div class="head-pill">https://davar.nestorlabs.ir</div>
    </div>

    <table class="table-compact">
      <thead>
        <tr>
          <th style="width:24%;">Module / Page</th>
          <th style="width:36%;">Direct Live URL</th>
          <th style="width:16%;">Primary Roles</th>
          <th style="width:24%;">Purpose</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>Home / Role Dashboard</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir">https://davar.nestorlabs.ir</a></td><td><span class="badge">All Roles</span></td><td>KPIs, pending actions &amp; quick links</td></tr>
        <tr><td><strong>Sign In / Register</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/login">https://davar.nestorlabs.ir/login</a></td><td><span class="badge badge-navy">Public</span></td><td>Authentication, 2FA &amp; researcher signup</td></tr>
        <tr><td><strong>AI Evaluation Dashboard</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/ai-dashboard">https://davar.nestorlabs.ir/ai-dashboard</a></td><td><span class="badge badge-gold">Admin / AI</span></td><td>Single &amp; bulk AI scoring, prompt preview, mismatch alert</td></tr>
        <tr><td><strong>AI vs. Human Comparison</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/ai-comparison">https://davar.nestorlabs.ir/ai-comparison</a></td><td><span class="badge badge-gold">Admin / EIC</span></td><td>4 charts, gap filters, random assign &amp; 3rd reviewer</td></tr>
        <tr><td><strong>Scientific Decision Center</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/decisions">https://davar.nestorlabs.ir/decisions</a></td><td><span class="badge badge-gold">EIC / Admin</span></td><td>Ranking table, bulk decisions &amp; tie-breaker routing</td></tr>
        <tr><td><strong>Reviewer Assignment Matrix</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/assignments">https://davar.nestorlabs.ir/assignments</a></td><td><span class="badge">Editors</span></td><td>Workload balancing &amp; manual/bulk reviewer invites</td></tr>
        <tr><td><strong>Multi-Stage Review Events</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/review-events">https://davar.nestorlabs.ir/review-events</a></td><td><span class="badge badge-gold">Admin</span></td><td>AI_FIRST, AI_SECOND, NO_AI &amp; field visibility rules</td></tr>
        <tr><td><strong>Peer Reviewer Workspace</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/reviewer">https://davar.nestorlabs.ir/reviewer</a></td><td><span class="badge">Reviewer</span></td><td>Blind review form, PDF preview, COI &amp; autosave</td></tr>
        <tr><td><strong>Translator Workspace</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/translator">https://davar.nestorlabs.ir/translator</a></td><td><span class="badge">Translator</span></td><td>Stage-filtered translation &amp; first-pass check</td></tr>
        <tr><td><strong>Author Submission Wizard</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/submit">https://davar.nestorlabs.ir/submit</a></td><td><span class="badge">Author</span></td><td>4-step manuscript submission &amp; draft saving</td></tr>
        <tr><td><strong>Admin &amp; Batch Monitor</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/admin">https://davar.nestorlabs.ir/admin</a></td><td><span class="badge badge-gold">Super Admin</span></td><td>Users, RBAC, Excel import, automations &amp; batch jobs</td></tr>
        <tr><td><strong>Profile &amp; Security Settings</strong></td><td><a class="link-code" href="https://davar.nestorlabs.ir/settings">https://davar.nestorlabs.ir/settings</a></td><td><span class="badge">All Roles</span></td><td>2FA, active sessions, login history &amp; ORCID</td></tr>
      </tbody>
    </table>

    <div class="banner-note" style="margin-top:10px;padding:8px 12px;font-size:11px;">
      <strong>REST API &amp; OpenAPI Base URL:</strong> <code>https://davar.nestorlabs.ir/api/v1</code> &nbsp;&bull;&nbsp; All endpoints enforce JWT authentication, RBAC permission guards, and tenant isolation headers (<code>x-tenant-id</code>).
    </div>
    ${slideFooter(10)}
  </section>

  <!-- SLIDE 11: DEMO ACCOUNTS & CREDENTIALS -->
  <section class="slide">
    <div class="slide-head">
      <div>
        <div class="eyebrow">Demo &amp; Evaluation Access</div>
        <h2>Role Accounts for Live Presentation &amp; Testing</h2>
      </div>
      <div class="head-pill">Shared Demo Password: PeerReview@2026!</div>
    </div>

    <table class="table-compact">
      <thead>
        <tr>
          <th style="width:20%;">Role</th>
          <th style="width:28%;">Email (Login ID)</th>
          <th style="width:17%;">Password</th>
          <th style="width:18%;">Landing Route</th>
          <th style="width:17%;">Access Scope</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>Super Admin</strong> (مدیر کل)</td><td><code>superadmin@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><a class="link-code" href="https://davar.nestorlabs.ir/admin">/admin &amp; /ai-dashboard</a></td><td>Global (All Editions)</td></tr>
        <tr><td><strong>Conference Admin</strong> (مدیر کنگره)</td><td><code>admin@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><a class="link-code" href="https://davar.nestorlabs.ir/admin">/admin</a></td><td>MHealth7 Edition</td></tr>
        <tr><td><strong>Editor-in-Chief</strong> (سردبیر)</td><td><code>eic@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><a class="link-code" href="https://davar.nestorlabs.ir/decisions">/decisions</a></td><td>MHealth7 Edition</td></tr>
        <tr><td><strong>Associate Editor</strong> (دبیر علمی)</td><td><code>editor@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><a class="link-code" href="https://davar.nestorlabs.ir/assignments">/assignments</a></td><td>MHealth7 Edition</td></tr>
        <tr><td><strong>Technical Editor</strong> (ویراستار فنی)</td><td><code>tech@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><a class="link-code" href="https://davar.nestorlabs.ir/articles">/articles</a></td><td>MHealth7 Edition</td></tr>
        <tr><td><strong>Peer Reviewer</strong> (داور علمی)</td><td><code>reviewer@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><a class="link-code" href="https://davar.nestorlabs.ir/reviewer">/reviewer</a></td><td>Assigned Articles</td></tr>
        <tr><td><strong>Academic Translator</strong> (مترجم علمی)</td><td><code>translator@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><a class="link-code" href="https://davar.nestorlabs.ir/translator">/translator</a></td><td>Event Stage Tasks</td></tr>
        <tr><td><strong>Research Author</strong> (نویسنده)</td><td><code>author@peerreview.local</code></td><td><code>PeerReview@2026!</code></td><td><a class="link-code" href="https://davar.nestorlabs.ir/submit">/submit</a></td><td>Own Submissions</td></tr>
      </tbody>
    </table>

    <div class="grid-2" style="margin-top:12px;flex:0 0 auto;">
      <div class="card card-accent" style="padding:12px 15px;">
        <h3>Recommended 5-Minute Live Demo Flow</h3>
        <ol style="font-size:11.2px;line-height:1.5;padding-left:18px;color:#334155;">
          <li>Log in as <strong>Super Admin</strong> → open <code>/ai-dashboard</code>, run AI &amp; show blind prompt + mismatch notice.</li>
          <li>Open <code>/ai-comparison</code> → show 4 charts, gap filter &amp; <strong>Random Blind Assignment</strong> modal.</li>
          <li>Switch to <strong>Reviewer</strong> → show blind workspace (zero AI leak).</li>
          <li>Return to <strong>EIC</strong> → route outlier article via <strong>3rd / Tie-Breaker Reviewer</strong> modal.</li>
        </ol>
      </div>
      <div class="shot-frame" style="justify-content:center;padding:6px;">
        <img src="${imgDashboard}" alt="Super Admin Dashboard" style="max-height:122px;" />
        <div class="shot-cap"><span>Super Admin Overview Dashboard</span><code>https://davar.nestorlabs.ir</code></div>
      </div>
    </div>

    <div class="banner-warn" style="margin-top:10px;padding:7px 12px;font-size:10.8px;">
      <strong>Security Notice:</strong> These accounts are seeded strictly for <strong>demo / evaluation</strong> environments. In production deployments, default accounts are disabled and administrators should rotate passwords and enable 2FA immediately.
    </div>
    ${slideFooter(11)}
  </section>

  <!-- SLIDE 12: CLOSING -->
  <section class="slide slide-dark">
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:22px;">
      <img src="${davarLogo}" alt="Davar Logo" style="width:86px;height:86px;border-radius:20px;box-shadow:0 16px 40px rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.16);" />
      <div>
        <div class="cover-badge" style="margin-bottom:10px;">Thank You &bull; Live &amp; Ready for Deployment</div>
        <h2 style="font-size:40px;font-weight:700;color:#ffffff;margin-bottom:10px;">Ready to Transform <span style="color:#2dd4bf;">Academic Peer Review</span></h2>
        <p style="font-size:16px;color:#cbd5e1;max-width:740px;margin:0 auto;line-height:1.6;">
          Explore the live system, test all eight role accounts, or review the complete Persian user manual included in the repository (<code>docs/tutorial/DAVAR_USER_GUIDE_FA.pdf</code>).
        </p>
      </div>

      <div class="cover-url-box" style="margin-bottom:0;">
        <span>Live Demo:</span>
        <code>https://davar.nestorlabs.ir</code>
        <span style="color:#475569;">|</span>
        <span>Login:</span>
        <code>/login</code>
      </div>

      <div style="display:flex;align-items:stretch;gap:18px;background:rgba(255,255,255,0.96);color:#0f172a;padding:18px 24px;border-radius:14px;border-top:4px solid #b08d57;max-width:820px;width:100%;text-align:left;box-shadow:0 16px 40px rgba(0,0,0,0.3);">
        <div style="display:flex;align-items:center;justify-content:center;padding:6px;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;flex:0 0 110px;">
          <img src="${nestorBanner}" alt="Nestor Labs" style="width:92px;height:auto;border-radius:6px;" />
        </div>
        <div style="font-size:12.5px;line-height:1.7;display:flex;flex-direction:column;justify-content:center;">
          <div><strong>Developed Entirely by Nestor Labs (نستور لبز)</strong></div>
          <div><strong>Team:</strong> Eng. Amirhossein Abbaspour, Eng. Kiavash Ghaffari &amp; Dr. Mohammad Bahmani</div>
          <div><strong>Support:</strong> Dr. Fatemeh Bolourkesh &amp; Dr. Mohammad Mehdi Tavakolian</div>
          <div style="color:#475569;font-size:11.6px;">With appreciation to <strong>Dr. Behnam Honarvar</strong> for proposing the initial vision of the system.</div>
        </div>
      </div>
    </div>
    ${slideFooter(12)}
  </section>

</body>
</html>`;

fs.writeFileSync(HTML_PATH, html, 'utf8');
console.log('Generated HTML:', HTML_PATH);

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
      path: PDF_PATH,
      width: '1280px',
      height: '720px',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
    console.log('Generated PDF:', PDF_PATH, 'size:', fs.statSync(PDF_PATH).size, 'bytes');
  } finally {
    await browser.close();
  }
})();
