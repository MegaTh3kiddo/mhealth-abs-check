import { ArticleStatus, PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

const CANONICAL_TOPIC_MAP: Record<string, { name: string; nameFa: string }> = {
  'فناوری‌های نوظهور و هوش مصنوعی در سلامت همراه': {
    name: 'Emerging Technologies and Artificial Intelligence in Mobile Health',
    nameFa: 'فناوری‌های نوظهور و هوش مصنوعی در سلامت همراه',
  },
  'پیشگیری از بیماری‌ها و مراقبت از بیماران با سلامت همراه': {
    name: 'Disease Prevention and Patient Care with Mobile Health',
    nameFa: 'پیشگیری از بیماری‌ها و مراقبت از بیماران با سلامت همراه',
  },
  'نقش سلامت همراه در آموزش و توانمندسازی ارائه‌دهندگان خدمات سلامت': {
    name: 'Role of Mobile Health in the Education and Empowerment of Healthcare Providers',
    nameFa: 'نقش سلامت همراه در آموزش و توانمندسازی ارائه‌دهندگان خدمات سلامت',
  },
  'نقش سلامت همراه در مدیریت بحران‌ها و تاب‌آوری نظام سلامت': {
    name: 'Role of Mobile Health in Crisis Management and Health System Resilience',
    nameFa: 'نقش سلامت همراه در مدیریت بحران‌ها و تاب‌آوری نظام سلامت',
  },
  'نقش سلامت همراه در پژوهش‌های حوزه سلامت': {
    name: 'Role of Mobile Health in Health Research',
    nameFa: 'نقش سلامت همراه در پژوهش‌های حوزه سلامت',
  },
  'حکمرانی و سیاست‌گذاری در سلامت همراه': {
    name: 'Governance and Policy-Making in Mobile Health',
    nameFa: 'حکمرانی و سیاست‌گذاری در سلامت همراه',
  },
  'سلامت همراه و تحول نظام سلامت': {
    name: 'Mobile Health and the Transformation of Health Systems',
    nameFa: 'سلامت همراه و تحول نظام سلامت',
  },
  'نوآوری، کارآفرینی و تجاری‌سازی در سلامت همراه': {
    name: 'Innovation, Entrepreneurship, and Commercialization in Mobile Health',
    nameFa: 'نوآوری، کارآفرینی و تجاری‌سازی در سلامت همراه',
  },
};

function normText(v: unknown): string {
  return extractCellText(v)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/,+$/, '')
    .trim();
}

function extractCellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((part: any) => String(part?.text || '')).join('').trim();
    }
    if ('text' in obj && obj.text !== undefined) return extractCellText(obj.text);
    if ('result' in obj && obj.result !== undefined) return extractCellText(obj.result);
  }
  return String(value).trim();
}

function splitList(value: string): string[] {
  return value
    .split(/[,،;؛]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function dedupePreserveOrder(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

function resolveCanonicalTopic(rawTopic: string): { name: string; nameFa: string; slug: string } {
  const cleaned = normText(rawTopic);
  const direct = CANONICAL_TOPIC_MAP[cleaned];
  if (direct) {
    return {
      ...direct,
      slug: `cat-${crypto.createHash('sha256').update(direct.nameFa).digest('hex').slice(0, 16)}`,
    };
  }
  const lower = cleaned.toLowerCase();
  const byEn = Object.values(CANONICAL_TOPIC_MAP).find((t) => t.name.toLowerCase() === lower);
  if (byEn) {
    return {
      ...byEn,
      slug: `cat-${crypto.createHash('sha256').update(byEn.nameFa).digest('hex').slice(0, 16)}`,
    };
  }
  return {
    name: cleaned,
    nameFa: cleaned,
    slug: `cat-${crypto.createHash('sha256').update(lower).digest('hex').slice(0, 16)}`,
  };
}

function parseArg(name: string, fallback = ''): string {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1];
  }
  return fallback;
}

function randomPassword(length = 20): string {
  return crypto.randomBytes(length).toString('base64url').slice(0, length);
}

function buildHeaders(sheet: ExcelJS.Worksheet): string[] {
  const headers: string[] = [];
  sheet.getRow(1).eachCell((cell, colNumber) => {
    headers[colNumber] = normText(cell.value);
  });
  return headers;
}

function findCol(headers: string[], aliases: string[], exclude: string[] = []): number {
  const exact = headers.findIndex((h) => h && aliases.some((a) => h.toLowerCase() === a.toLowerCase()));
  if (exact > 0) return exact;
  return headers.findIndex(
    (h) =>
      h &&
      !exclude.some((ex) => h.toLowerCase().includes(ex.toLowerCase())) &&
      aliases.some((a) => h.toLowerCase().includes(a.toLowerCase())),
  );
}

async function main() {
  const execute = process.argv.includes('--execute');
  const dryRun = !execute;
  const usersPath = path.resolve(parseArg('users', '../users - 2.xlsx'));
  const mainPath = path.resolve(parseArg('main', '../فایل اصلی + کد داشبورد +داور منتخب.xlsx'));
  const tenantSlug = parseArg('tenant', process.env.PROD_TENANT_SLUG || 'mhealth');
  const credentialsOut = path.resolve(parseArg('credentials-out', './import-credentials.csv'));

  if (!fs.existsSync(usersPath)) throw new Error(`Users Excel not found: ${usersPath}`);
  if (!fs.existsSync(mainPath)) throw new Error(`Main Excel not found: ${mainPath}`);

  console.log(`[mhealth-import] Mode: ${dryRun ? 'DRY-RUN (no DB writes)' : 'EXECUTE (writing to DB)'}`);
  console.log(`[mhealth-import] Tenant slug: ${tenantSlug}`);
  console.log(`[mhealth-import] Users file: ${usersPath}`);
  console.log(`[mhealth-import] Main file:  ${mainPath}`);

  // 1. Parse Users Excel
  const usersWb = new ExcelJS.Workbook();
  await usersWb.xlsx.readFile(usersPath);
  const uSheet = usersWb.worksheets[0];
  if (!uSheet) throw new Error('Users workbook has no worksheets');
  const uHeaders = buildHeaders(uSheet);
  const uColFirstFa = findCol(uHeaders, ['نام'], ['خانوادگی', 'لاتین']);
  const uColLastFa = findCol(uHeaders, ['نام خانوادگی'], ['لاتین']);
  const uColFirstEn = findCol(uHeaders, ['نام لاتین'], ['خانوادگی']);
  const uColLastEn = findCol(uHeaders, ['نام خانوادگی لاتین']);
  const uColCodes = findCol(uHeaders, ['کد مقالات']);
  const uColEmail = findCol(uHeaders, ['پست الکترونیک']);
  const uColLang = findCol(uHeaders, ['پنل']);
  const uColDegree = findCol(uHeaders, ['آخرین مدرک تحصیلی']);
  const uColDiscipline = findCol(uHeaders, ['رشته تحصیلی']);
  const uColUniversity = findCol(uHeaders, ['موسسه']);

  const parsedUsers: Array<{
    email: string;
    firstName: string;
    lastName: string;
    firstNameFa: string | null;
    lastNameFa: string | null;
    preferredLang: string;
    degree: string | null;
    discipline: string | null;
    university: string | null;
    articleCodes: string[];
  }> = [];
  const hamayeshToEmail = new Map<string, string>();
  const userNameToEmail = new Map<string, string>();

  for (let r = 2; r <= uSheet.rowCount; r++) {
    const row = uSheet.getRow(r);
    const get = (c: number) => (c > 0 ? extractCellText(row.getCell(c).value) : '');
    const email = get(uColEmail).toLowerCase();
    if (!email) continue;
    const firstNameFa = normText(get(uColFirstFa)) || null;
    const lastNameFa = normText(get(uColLastFa)) || null;
    const firstName = get(uColFirstEn) || firstNameFa || 'User';
    const lastName = get(uColLastEn) || lastNameFa || '-';
    const articleCodes = splitList(get(uColCodes));
    for (const code of articleCodes) hamayeshToEmail.set(code, email);
    if (firstNameFa && lastNameFa) {
      userNameToEmail.set(`${firstNameFa} ${lastNameFa}`, email);
    }
    parsedUsers.push({
      email,
      firstName,
      lastName,
      firstNameFa,
      lastNameFa,
      preferredLang: get(uColLang).toLowerCase() === 'en' ? 'en' : 'fa',
      degree: get(uColDegree) || null,
      discipline: get(uColDiscipline) || null,
      university: get(uColUniversity) || null,
      articleCodes,
    });
  }

  // 2. Parse Main Excel (sheet 'همه' or first worksheet)
  const mainWb = new ExcelJS.Workbook();
  await mainWb.xlsx.readFile(mainPath);
  const mSheet = mainWb.getWorksheet('همه') || mainWb.worksheets[0];
  if (!mSheet) throw new Error('Main workbook has no worksheets');
  const mHeaders = buildHeaders(mSheet);
  const mColHm = findCol(mHeaders, ['کد مقاله همایش نگار', 'همایش نگار']);
  const mColDash = findCol(mHeaders, ['کد مقاله'], ['همایش']);
  const mColAuthors = findCol(mHeaders, ['نویسندگان']);
  const mColCorrAuthor = findCol(mHeaders, ['نویسنده مقاله']);
  const mColCorrEmail = findCol(mHeaders, ['پست الکترونیک'], ['نویسندگان']);
  const mColAuthorEmails = findCol(mHeaders, ['ایمیل نویسندگان']);
  const mColTitleFa = findCol(mHeaders, ['عنوان'], ['لاتین', 'english']);
  const mColTitleEn = findCol(mHeaders, ['عنوان لاتین', 'english title']);
  const mColType = findCol(mHeaders, ['نوع مطالعه']);
  const mColTopic = findCol(mHeaders, ['موضوع مقاله', 'محور']);
  const mColKeywords = findCol(mHeaders, ['کلمات کلیدی']);
  const mColAbstract = findCol(mHeaders, ['متن چکیده', 'چکیده']);
  const mColRev1 = findCol(mHeaders, ['داور منتخب 1', 'داور 1']);
  const mColIsRev = findCol(mHeaders, ['آیا داور است']);

  const parsedArticles: Array<{
    trackingCode: string;
    hamayeshCode: string;
    title: string;
    titleFa: string | null;
    abstract: string;
    articleType: string;
    topic: { name: string; nameFa: string; slug: string };
    keywords: string[];
    authors: Array<{ order: number; firstName: string; lastName: string; email: string; isCorresponding: boolean }>;
    submitterEmail: string;
    reviewer1Name: string;
    flaggedAsReviewer: boolean;
  }> = [];

  const topicStats = new Map<string, number>();
  const slugToTopic = new Map<string, string>();
  const reviewerCounts = new Map<string, number>();

  for (let r = 2; r <= mSheet.rowCount; r++) {
    const row = mSheet.getRow(r);
    const get = (c: number) => (c > 0 ? extractCellText(row.getCell(c).value) : '');
    const trackingCode = get(mColDash);
    const hamayeshCode = get(mColHm);
    const titleFa = get(mColTitleFa);
    const titleEn = get(mColTitleEn);
    const abstractText = get(mColAbstract);
    if (!trackingCode || (!titleFa && !titleEn && !abstractText)) continue;

    const topic = resolveCanonicalTopic(get(mColTopic) || 'General');
    if (slugToTopic.has(topic.slug) && slugToTopic.get(topic.slug) !== topic.nameFa) {
      throw new Error(`Category slug collision detected: ${topic.slug}`);
    }
    slugToTopic.set(topic.slug, topic.nameFa);
    topicStats.set(topic.nameFa, (topicStats.get(topic.nameFa) || 0) + 1);

    const kwList = dedupePreserveOrder(splitList(get(mColKeywords).replace(/^Keywords:\s*/i, '')));
    const authorNames = splitList(get(mColAuthors));
    const authorEmails = splitList(get(mColAuthorEmails));
    const corrEmail = get(mColCorrEmail).toLowerCase();
    const corrName = get(mColCorrAuthor);

    const authors = (authorNames.length ? authorNames : [corrName || 'Unknown Author']).map((fullName, idx) => {
      const parts = fullName.split(/\s+/);
      return {
        order: idx + 1,
        firstName: parts[0] || fullName,
        lastName: parts.slice(1).join(' ') || '-',
        email: (authorEmails[idx] || corrEmail || `author${idx + 1}@mhealth.local`).toLowerCase(),
        isCorresponding: idx === 0,
      };
    });

    const submitterEmail = hamayeshToEmail.get(hamayeshCode) || corrEmail;
    const reviewer1Name = normText(get(mColRev1));
    if (reviewer1Name) reviewerCounts.set(reviewer1Name, (reviewerCounts.get(reviewer1Name) || 0) + 1);

    parsedArticles.push({
      trackingCode,
      hamayeshCode,
      title: titleEn || titleFa,
      titleFa: titleFa || null,
      abstract: abstractText || titleEn || titleFa,
      articleType: get(mColType) || 'Original Article',
      topic,
      keywords: kwList,
      authors,
      submitterEmail,
      reviewer1Name,
      flaggedAsReviewer: normText(get(mColIsRev)) === 'داور',
    });
  }

  console.log(`\n[Summary from Excels]`);
  console.log(`  Users parsed:       ${parsedUsers.length}`);
  console.log(`  Articles parsed:    ${parsedArticles.length}`);
  console.log(`  Canonical tracks:   ${topicStats.size} (0 slug collisions)`);
  for (const [name, cnt] of [...topicStats.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${String(cnt).padStart(3)}x  ${name}`);
  }
  console.log(`  Pre-selected reviewers (داور منتخب 1):`);
  for (const [name, cnt] of reviewerCounts.entries()) {
    const email = userNameToEmail.get(name);
    console.log(`    ${String(cnt).padStart(3)}x  ${name} -> ${email || 'NOT FOUND in users - 2.xlsx'}`);
  }

  if (dryRun) {
    const missingUsers = parsedArticles.filter(
      (a) => !parsedUsers.some((u) => u.email === a.submitterEmail),
    );
    console.log(`  Submitters missing from users file: ${missingUsers.length}`);
    for (const m of missingUsers) {
      console.log(`    ${m.trackingCode} (${m.hamayeshCode}): ${m.submitterEmail}`);
    }
    console.log(`\n[DRY-RUN COMPLETE] No database changes were made. Re-run with --execute to apply.`);
    return;
  }

  // 3. Execute against DB (strictly idempotent, never deletes or overwrites existing records)
  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug } });
  if (!tenant) throw new Error(`Tenant "${tenantSlug}" not found. Run prod:init first.`);

  const authorRole = await prisma.role.findUnique({ where: { code: 'AUTHOR' } });
  if (!authorRole) throw new Error('AUTHOR role not seeded. Run prisma db seed first.');

  const adminFallback = await prisma.user.findFirst({
    where: { memberships: { some: { tenantId: tenant.id } } },
    orderBy: { createdAt: 'asc' },
  });
  if (!adminFallback) throw new Error('No fallback admin user found in tenant.');

  let usersCreated = 0;
  let usersSkipped = 0;
  const emailToUserId = new Map<string, string>();
  const credsLines: string[] = ['email,temp_password,first_name,last_name'];

  for (const u of parsedUsers) {
    const existing = await prisma.user.findUnique({ where: { email: u.email } });
    if (existing) {
      usersSkipped++;
      emailToUserId.set(u.email, existing.id);
      await prisma.membership.upsert({
        where: { userId_tenantId: { userId: existing.id, tenantId: tenant.id } },
        update: {},
        create: { userId: existing.id, tenantId: tenant.id, isActive: true },
      });
      continue;
    }
    const tempPassword = randomPassword(20);
    const passwordHash = await argon2.hash(tempPassword, { type: argon2.argon2id });
    const created = await prisma.user.create({
      data: {
        email: u.email,
        passwordHash,
        firstName: u.firstName,
        lastName: u.lastName,
        firstNameFa: u.firstNameFa,
        lastNameFa: u.lastNameFa,
        preferredLang: u.preferredLang,
        degree: u.degree,
        discipline: u.discipline,
        university: u.university,
        organizationName: u.university,
        isActive: true,
        isEmailVerified: true,
        memberships: { create: { tenantId: tenant.id, isActive: true } },
        userRoles: { create: { roleId: authorRole.id, tenantId: tenant.id } },
      },
    });
    emailToUserId.set(u.email, created.id);
    usersCreated++;
    credsLines.push(`"${u.email}","${tempPassword}","${u.firstName.replace(/"/g, '""')}","${u.lastName.replace(/"/g, '""')}"`);
  }

  let articlesCreated = 0;
  let articlesSkipped = 0;
  const categoryIdCache = new Map<string, string>();

  for (const a of parsedArticles) {
    const existing = await prisma.article.findUnique({ where: { trackingCode: a.trackingCode } });
    if (existing) {
      articlesSkipped++;
      continue;
    }

    let categoryId = categoryIdCache.get(a.topic.slug);
    if (!categoryId) {
      const cat = await prisma.category.upsert({
        where: { tenantId_slug: { tenantId: tenant.id, slug: a.topic.slug } },
        update: {},
        create: {
          tenantId: tenant.id,
          slug: a.topic.slug,
          name: a.topic.name,
          nameFa: a.topic.nameFa,
        },
      });
      categoryId = cat.id;
      categoryIdCache.set(a.topic.slug, cat.id);
    }

    const keywordConnect: Array<{ keywordId: string }> = [];
    for (const term of a.keywords) {
      const kw = await prisma.keyword.upsert({ where: { term }, update: {}, create: { term } });
      keywordConnect.push({ keywordId: kw.id });
    }

    let submitterId = emailToUserId.get(a.submitterEmail);
    if (!submitterId && a.submitterEmail) {
      const found = await prisma.user.findUnique({ where: { email: a.submitterEmail } });
      if (found) {
        submitterId = found.id;
        emailToUserId.set(a.submitterEmail, found.id);
      }
    }
    if (!submitterId) submitterId = adminFallback.id;

    await prisma.article.create({
      data: {
        trackingCode: a.trackingCode,
        tenantId: tenant.id,
        submitterId,
        categoryId,
        status: ArticleStatus.SUBMITTED,
        title: a.title,
        titleFa: a.titleFa,
        abstract: a.abstract,
        articleType: a.articleType,
        researchFields: a.keywords.slice(0, 4),
        submittedAt: new Date(),
        authors: { create: a.authors },
        keywords: keywordConnect.length ? { create: keywordConnect } : undefined,
        versions: {
          create: {
            versionNumber: 1,
            title: a.title,
            abstract: a.abstract,
            changeSummary: `Imported from MHealth bundle (HamayeshNegar: ${a.hamayeshCode})`,
          },
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: ArticleStatus.SUBMITTED,
            changedById: adminFallback.id,
            note: `Idempotent bundle import (HamayeshNegar: ${a.hamayeshCode})`,
          },
        },
      },
    });
    articlesCreated++;
  }

  if (credsLines.length > 1) {
    fs.writeFileSync(credentialsOut, credsLines.join('\n') + '\n', { mode: 0o600 });
    console.log(`\n[SECURITY] Wrote ${usersCreated} temporary credentials to ${credentialsOut} (chmod 600). Distribute securely and delete.`);
  }

  console.log(`\n[EXECUTE COMPLETE]`);
  console.log(`  Users created:    ${usersCreated}, skipped existing: ${usersSkipped}`);
  console.log(`  Articles created: ${articlesCreated}, skipped existing: ${articlesSkipped}`);
}

main()
  .catch((err) => {
    console.error('[mhealth-import] ERROR:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
