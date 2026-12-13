import { Injectable, BadRequestException } from '@nestjs/common';
import { ArticleStatus, QuestionType } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../prisma/prisma.service';

export const MHEALTH_FORMS = [
  {
    name: 'MHealth Original Article Checklist (Max 100)',
    nameFa: 'چک‌لیست داوری مقالات اصیل / اریجینال (سقف ۱۰۰)',
    studyType: 'original',
    maxScore: 100,
    scaleMax: 100,
    isDefault: false,
    questions: [
      { order: 1, label: 'Title matches guidelines & states study type (Max 3)', labelFa: 'تطابق عنوان با راهنمای ارسال مقاله: بیان نوع مطالعه (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 2, label: 'Introduction & importance of topic (Max 7)', labelFa: 'مقدمه: بیان اهمیت موضوع (۷)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 7 },
      { order: 3, label: 'Original study design (Max 7)', labelFa: 'متد: مطالعه اریجینال (۷)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 7 },
      { order: 4, label: 'Study population (Max 2)', labelFa: 'متد: جامعه آماری (۲)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 2 },
      { order: 5, label: 'Sample size (Max 3)', labelFa: 'متد: حجم نمونه (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 6, label: 'Sampling method (Max 5)', labelFa: 'متد: روش نمونه‌گیری (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 7, label: 'Inclusion & exclusion criteria (Max 2)', labelFa: 'متد: ضوابط ورود و خروج (۲)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 2 },
      { order: 8, label: 'Instruments / tools (Max 3)', labelFa: 'متد: ابزار مورد استفاده (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 9, label: 'Procedure / execution method (Max 5)', labelFa: 'متد: روش اجرا (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 10, label: 'Software & statistical methods (Max 3)', labelFa: 'متد: نرم‌افزار و روش آماری (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 11, label: 'Key findings with numbers & percentages (Max 15)', labelFa: 'نتایج: ذکر یافته‌های کلیدی با ارقام و درصد (۱۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 15 },
      { order: 12, label: 'Key statistical comparisons with CI & p-value (Max 20)', labelFa: 'نتایج: مقایسه‌های آماری مهم با فاصله اطمینان و پی‌والیو (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 13, label: 'Conclusion, discussion & recommendations (Max 20)', labelFa: 'نتیجه‌گیری / بحث / تفسیر و بیان پیشنهادات (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 14, label: 'Keywords (Max 5)', labelFa: 'کلید واژه (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
    ],
  },
  {
    name: 'MHealth Systematic Review Checklist (Max 75)',
    nameFa: 'چک‌لیست داوری مقالات مروری سیستماتیک / نظام‌مند (سقف ۷۵)',
    studyType: 'systematic_review',
    maxScore: 75,
    scaleMax: 75,
    isDefault: true,
    questions: [
      { order: 1, label: 'Title matches guidelines & states study type (Max 3)', labelFa: 'تطابق عنوان با راهنمای ارسال مقاله: بیان نوع مطالعه (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 2, label: 'Introduction & importance of topic (Max 7)', labelFa: 'مقدمه: بیان اهمیت موضوع (۷)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 7 },
      { order: 3, label: 'Review type stated (Max 2)', labelFa: 'متد: نوع مطالعه مروری سیستماتیک (۲)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 2 },
      { order: 4, label: 'Search strategy (Max 5)', labelFa: 'متد: سرچ استراتژی (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 5, label: 'Searched databases (Max 5)', labelFa: 'متد: منابع مورد جستجو (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 6, label: 'Inclusion & exclusion criteria (Max 5)', labelFa: 'متد: ضوابط ورود و خروج مقالات (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 7, label: 'PRISMA / checklist mentioned (Max 5)', labelFa: 'متد: ذکر چک‌لیست پریزما و... (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 8, label: 'Number of reviewers stated (Max 3)', labelFa: 'متد: ذکر تعداد مرورگران مطالعات (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 9, label: 'AI tool usage / transparency stated (Max 5)', labelFa: 'متد: نوع هوش مصنوعی مورد استفاده (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 10, label: 'Results - Population P (Max 2.5)', labelFa: 'نتایج: جمعیت مورد مطالعه P (۲.۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 2.5 },
      { order: 11, label: 'Results - Intervention I (Max 2.5)', labelFa: 'نتایج: نوع مداخله I (۲.۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 2.5 },
      { order: 12, label: 'Results - Comparison C (Max 2.5)', labelFa: 'نتایج: مقایسه C (۲.۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 2.5 },
      { order: 13, label: 'Results - Outcome O (Max 2.5)', labelFa: 'نتایج: یافته‌ها O (۲.۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 2.5 },
      { order: 14, label: 'Conclusion, discussion & recommendations (Max 20)', labelFa: 'نتیجه‌گیری / بحث / تفسیر و بیان پیشنهادات (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 15, label: 'Keywords (Max 5)', labelFa: 'کلید واژه (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
    ],
  },
  {
    name: 'MHealth Meta-Analysis Checklist (Max 80)',
    nameFa: 'چک‌لیست داوری مقالات فراتحلیل / متاآنالیز (سقف ۸۰)',
    studyType: 'meta_analysis',
    maxScore: 80,
    scaleMax: 80,
    isDefault: false,
    questions: [
      { order: 1, label: 'Title & study type (Max 3)', labelFa: 'تطابق عنوان با راهنمای ارسال مقاله (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 2, label: 'Introduction (Max 7)', labelFa: 'مقدمه (۷)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 7 },
      { order: 3, label: 'Methods (Max 30)', labelFa: 'متد کامل مطالعه فراتحلیل (۳۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 30 },
      { order: 4, label: 'Results PICO (Max 10)', labelFa: 'نتایج PICO (۱۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 10 },
      { order: 5, label: 'Statistical Meta-Analysis (Max 5)', labelFa: 'فراتحلیل آماری (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 6, label: 'Discussion & Recommendations (Max 20)', labelFa: 'نتیجه‌گیری و بحث (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 7, label: 'Keywords (Max 5)', labelFa: 'کلید واژه (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
    ],
  },
  {
    name: 'MHealth Scoping Review Checklist (Max 71)',
    nameFa: 'چک‌لیست داوری مقالات مروری حوزه‌ای / اسکوپینگ (سقف ۷۱)',
    studyType: 'scoping_review',
    maxScore: 71,
    scaleMax: 71,
    isDefault: false,
    questions: [
      { order: 1, label: 'Title & study type (Max 3)', labelFa: 'تطابق عنوان با راهنمای ارسال مقاله (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 2, label: 'Introduction (Max 7)', labelFa: 'مقدمه (۷)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 7 },
      { order: 3, label: 'Methods (Max 30)', labelFa: 'متد کامل مطالعه اسکوپینگ (۳۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 30 },
      { order: 4, label: 'Results PCC & Evidence Sources (Max 6)', labelFa: 'نتایج: P, Concept, Context, Evidence sources (۶)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 6 },
      { order: 5, label: 'Discussion & Recommendations (Max 20)', labelFa: 'نتیجه‌گیری و بحث (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 6, label: 'Keywords (Max 5)', labelFa: 'کلید واژه (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
    ],
  },
];

@Injectable()
export class LegacyImportService {
  constructor(private readonly prisma: PrismaService) {}

  async syncMHealthRubricForms(tenantId: string) {
    const results: Array<{ name: string; status: string }> = [];
    for (const formDef of MHEALTH_FORMS) {
      const existing = await this.prisma.reviewForm.findFirst({
        where: { tenantId, name: formDef.name },
      });
      if (existing) {
        await this.prisma.reviewForm.update({
          where: { id: existing.id },
          data: { studyType: formDef.studyType, maxScore: formDef.maxScore, scaleMax: formDef.scaleMax },
        });
        results.push({ name: formDef.name, status: 'updated_metadata' });
        continue;
      }
      await this.prisma.reviewForm.create({
        data: {
          tenantId,
          name: formDef.name,
          nameFa: formDef.nameFa,
          studyType: formDef.studyType,
          maxScore: formDef.maxScore,
          scaleMax: formDef.scaleMax,
          isDefault: formDef.isDefault,
          questions: { create: formDef.questions },
        },
      });
      results.push({ name: formDef.name, status: 'created' });
    }
    return { forms: results };
  }

  async importStaticOldExcel(tenantId: string, actorUserId: string) {
    const filePath = path.resolve(process.cwd(), '..', 'static-old', 'مهندس عباسپور.xlsx');
    if (!fs.existsSync(filePath)) {
      throw new BadRequestException(`Legacy Excel file not found at ${filePath}`);
    }
    const buf = fs.readFileSync(filePath);
    return this.importExcelBuffer(tenantId, actorUserId, buf);
  }

  async importExcelBuffer(tenantId: string, actorUserId: string, buffer: Buffer) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as any);
    const sheet = wb.worksheets[0];
    if (!sheet) throw new BadRequestException('Excel workbook has no worksheets');

    const headers: string[] = [];
    sheet.getRow(1).eachCell((cell, colNumber) => {
      headers[colNumber] = String(cell.value || '').trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک');
    });

    const findCol = (aliases: string[]) =>
      headers.findIndex((h) => h && aliases.some((a) => h.includes(a)));

    const colCode = findCol(['کد مقاله']);
    const colTitleFa = findCol(['عنوان']);
    const colTitleEn = findCol(['عنوان لاتین']);
    const colType = findCol(['نوع مطالعه']);
    const colTopic = findCol(['موضوع مقاله', 'محور']);
    const colKeywords = findCol(['کلمات کلیدی']);
    const colAbstract = findCol(['متن چکیده', 'چکیده']);
    const colAuthors = findCol(['نویسندگان']);
    const colAuthorEmails = findCol(['ایمیل نویسندگان']);
    const colCorresponding = findCol(['نویسنده مقاله']);
    const colEmail = findCol(['پست الکترونیک']);

    const imported: Array<{ trackingCode: string; status: string }> = [];

    for (let r = 2; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const getVal = (idx: number) => (idx > 0 ? String(row.getCell(idx).value || '').trim() : '');
      const trackingCode = getVal(colCode);
      const titleFa = getVal(colTitleFa);
      const titleEn = getVal(colTitleEn);
      const abstractText = getVal(colAbstract);
      if (!trackingCode || (!titleFa && !titleEn && !abstractText)) continue;

      const existing = await this.prisma.article.findUnique({ where: { trackingCode } });
      if (existing) {
        imported.push({ trackingCode, status: 'skipped_existing' });
        continue;
      }

      const topicText = getVal(colTopic).replace(/,+$/, '').trim();
      let categoryId: string | null = null;
      if (topicText) {
        const slug = `cat-${Buffer.from(topicText).toString('hex').slice(0, 16)}`;
        const cat = await this.prisma.category.upsert({
          where: { tenantId_slug: { tenantId, slug } },
          update: {},
          create: { tenantId, slug, name: topicText, nameFa: topicText },
        });
        categoryId = cat.id;
      }

      const kwList = getVal(colKeywords)
        .replace(/^Keywords:\s*/i, '')
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      const keywordConnect = await Promise.all(
        kwList.map(async (term) => {
          const kw = await this.prisma.keyword.upsert({
            where: { term },
            update: {},
            create: { term },
          });
          return { keywordId: kw.id };
        }),
      );

      const authorNames = getVal(colAuthors).split(',').map((s) => s.trim()).filter(Boolean);
      const authorEmails = getVal(colAuthorEmails).split(',').map((s) => s.trim()).filter(Boolean);
      const corrEmail = getVal(colEmail);
      const corrName = getVal(colCorresponding);

      const authorsData = (authorNames.length ? authorNames : [corrName || 'Unknown Author']).map((fullName, idx) => {
        const parts = fullName.split(/\s+/);
        const firstName = parts[0] || fullName;
        const lastName = parts.slice(1).join(' ') || '-';
        const email = authorEmails[idx] || corrEmail || `author${idx + 1}@mhealth.local`;
        return {
          order: idx + 1,
          firstName,
          lastName,
          email,
          isCorresponding: idx === 0,
        };
      });

      const title = titleEn || titleFa;
      await this.prisma.article.create({
        data: {
          trackingCode,
          tenantId,
          submitterId: actorUserId,
          categoryId,
          status: ArticleStatus.SUBMITTED,
          title,
          titleFa: titleFa || null,
          abstract: abstractText || title,
          articleType: getVal(colType) || 'Original Article',
          researchFields: kwList.slice(0, 4),
          submittedAt: new Date(),
          authors: { create: authorsData },
          keywords: keywordConnect.length ? { create: keywordConnect } : undefined,
          versions: {
            create: {
              versionNumber: 1,
              title,
              abstract: abstractText || title,
              changeSummary: 'Imported from legacy MHealth Excel sheet',
            },
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: ArticleStatus.SUBMITTED,
              changedById: actorUserId,
              note: 'Idempotent import from legacy MHealth Excel',
            },
          },
        },
      });
      imported.push({ trackingCode, status: 'imported' });
    }

    return { totalProcessed: imported.length, items: imported };
  }
}
