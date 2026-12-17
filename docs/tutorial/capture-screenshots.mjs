import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('/root/mhealth-abs-check/backend/package.json');
const { chromium } = require('playwright-core');
const CHROME_PATH = '/root/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';

const BASE_URL = process.env.DAVAR_URL || 'https://davar.nestorlabs.ir';
const OUT_DIR = path.resolve('/root/mhealth-abs-check/docs/tutorial/images');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function login(page, email, password = 'PeerReview@2026!') {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    localStorage.setItem('pr_lang', 'fa');
    localStorage.setItem('pr_theme', 'light');
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 20000 }),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1200);
}

async function snap(page, route, filename, waitMs = 1400) {
  await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: false });
  console.log('Captured:', filename);
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME_PATH });
  try {
    // 1. Login page
    const ctx1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page1 = await ctx1.newPage();
    await page1.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page1.evaluate(() => {
      localStorage.setItem('pr_lang', 'fa');
      localStorage.setItem('pr_theme', 'light');
    });
    await page1.reload({ waitUntil: 'networkidle' });
    await page1.waitForTimeout(1000);
    await page1.screenshot({ path: path.join(OUT_DIR, '01-login.png'), fullPage: false });
    console.log('Captured: 01-login.png');

    // 2. Super Admin screens
    await login(page1, 'superadmin@peerreview.local');
    await snap(page1, '/', '02-superadmin-dashboard.png');
    await snap(page1, '/ai-dashboard', '03-ai-dashboard.png', 1800);
    await snap(page1, '/ai-comparison', '04-ai-comparison.png', 1800);
    await snap(page1, '/admin?tab=forms', '05-admin-forms-import.png');
    await snap(page1, '/admin?tab=automations', '06-admin-automations-batch.png');
    await snap(page1, '/review-events', '07-review-events.png');
    await snap(page1, '/assignments', '08-assignments.png');
    await snap(page1, '/decisions', '09-decisions.png');
    await ctx1.close();

    // 3. Reviewer workspace
    const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page2 = await ctx2.newPage();
    await login(page2, 'reviewer@peerreview.local');
    await snap(page2, '/reviewer', '10-reviewer-workspace.png');
    await ctx2.close();

    // 4. Translator workspace
    const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page3 = await ctx3.newPage();
    await login(page3, 'translator@peerreview.local');
    await snap(page3, '/translator', '11-translator-workspace.png');
    await ctx3.close();

    // 5. Author submission wizard
    const ctx4 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page4 = await ctx4.newPage();
    await login(page4, 'author@peerreview.local');
    await snap(page4, '/submit', '12-author-submit.png');
    await ctx4.close();

    console.log('ALL_SCREENSHOTS_CAPTURED');
  } finally {
    await browser.close();
  }
})();
