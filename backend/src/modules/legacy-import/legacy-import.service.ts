import { Injectable, BadRequestException } from '@nestjs/common';
import { ArticleStatus, QuestionType } from '@prisma/client';
import * as crypto from 'crypto';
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
    name: 'MHealth Scoping Review Checklist (Max 70)',
    nameFa: 'چک‌لیست داوری مقالات مروری حوزه‌ای / اسکوپینگ (سقف ۷۰)',
    studyType: 'scoping_review',
    maxScore: 70,
    scaleMax: 70,
    isDefault: false,
    questions: [
      { order: 1, label: 'Title & study type (Max 3)', labelFa: 'تطابق عنوان با راهنمای ارسال مقاله (۳)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 3 },
      { order: 2, label: 'Introduction (Max 6)', labelFa: 'مقدمه (۶)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 6 },
      { order: 3, label: 'Methods (Max 30)', labelFa: 'متد کامل مطالعه اسکوپینگ (۳۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 30 },
      { order: 4, label: 'Results PCC & Evidence Sources (Max 6)', labelFa: 'نتایج: P, Concept, Context, Evidence sources (۶)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 6 },
      { order: 5, label: 'Discussion & Recommendations (Max 20)', labelFa: 'نتیجه‌گیری و بحث (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 6, label: 'Keywords (Max 5)', labelFa: 'کلید واژه (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
    ],
  },
  {
    name: 'MHealth Interim / Preliminary Report Checklist (Max 85)',
    nameFa: 'چک‌لیست داوری مطالعات هنوز به اتمام نرسیده / گزارش مقدماتی (سقف ۸۵)',
    studyType: 'interim_report',
    maxScore: 85,
    scaleMax: 85,
    isDefault: false,
    questions: [
      { order: 1, label: 'Title matches guidelines & states preliminary study type (Max 5)', labelFa: 'عنوان و بیان مقدماتی بودن مطالعه (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 2, label: 'Background, rationale & importance of topic (Max 10)', labelFa: 'مقدمه، اهمیت موضوع و ضرورت اجرا (۱۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 10 },
      { order: 3, label: 'Study design & methodology clarity (Max 25)', labelFa: 'شفافیت روش اجرا، جامعه و طراحی مطالعه (۲۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 25 },
      { order: 4, label: 'Current progress & preliminary findings (Max 20)', labelFa: 'پیشرفت فعلی و یافته‌های مقدماتی (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 5, label: 'Expected impact, next steps & feasibility (Max 20)', labelFa: 'پیامدهای مورد انتظار، گام‌های بعدی و امکان‌سنجی (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 6, label: 'Keywords (Max 5)', labelFa: 'کلید واژه (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
    ],
  },
  {
    name: 'MHealth Engineering & AI Checklist (Max 100)',
    nameFa: 'چک‌لیست داوری مقالات حوزه مهندسی و هوش مصنوعی (سقف ۱۰۰)',
    studyType: 'engineering_ai',
    maxScore: 100,
    scaleMax: 100,
    isDefault: false,
    questions: [
      { order: 1, label: 'Originality of the study (Max 20)', labelFa: 'اصیل بودن مطالعه (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 2, label: 'Scientific & technological innovation and creativity (Max 20)', labelFa: 'نوآوری و خلاقیت علمی و فناورانه (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 3, label: 'Methodology & technical design (Max 20)', labelFa: 'روش‌شناسی و طراحی فنی (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 4, label: 'Validation & performance evaluation (Max 20)', labelFa: 'اعتبارسنجی و ارزیابی عملکرد (۲۰)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 20 },
      { order: 5, label: 'Quality of results & data analysis (Max 5)', labelFa: 'کیفیت نتایج و تحلیل داده‌ها (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 6, label: 'Applicability, scalability & implementation (Max 5)', labelFa: 'قابلیت کاربرد، توسعه‌پذیری و پیاده‌سازی (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 7, label: 'Writing quality & abstract structure (Max 5)', labelFa: 'کیفیت نگارش و ساختار چکیده (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
      { order: 8, label: 'Keywords (Max 5)', labelFa: 'کلیدواژه‌ها (۵)', type: QuestionType.NUMERIC_SCORE, weight: 1, maxScore: 5 },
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
        where: { tenantId, OR: [{ studyType: formDef.studyType }, { name: formDef.name }] },
        include: { questions: true },
      });
      if (existing) {
        await this.prisma.reviewForm.update({
          where: { id: existing.id },
          data: {
            name: formDef.name,
            nameFa: formDef.nameFa,
            studyType: formDef.studyType,
            maxScore: formDef.maxScore,
            scaleMax: formDef.scaleMax,
          },
        });
        for (const qDef of formDef.questions) {
          const exQ = existing.questions.find((q) => q.order === qDef.order);
          if (exQ) {
            await this.prisma.reviewQuestion.update({
              where: { id: exQ.id },
              data: { label: qDef.label, labelFa: qDef.labelFa, maxScore: qDef.maxScore },
            });
          }
        }
        results.push({ name: formDef.name, status: 'updated_metadata_and_questions' });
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
      headers[colNumber] = this.normalizeHeader(this.extractCellText(cell.value));
    });

    const findCol = (aliases: string[], exclude: string[] = []) => {
      const exact = headers.findIndex((h) => h && aliases.some((a) => h === a));
      if (exact > 0) return exact;
      return headers.findIndex(
        (h) => h && !exclude.some((ex) => h.includes(ex)) && aliases.some((a) => h.includes(a)),
      );
    };

    const colCode = findCol(['کد مقاله']);
    const colTitleFa = findCol(['عنوان'], ['لاتین', 'english']);
    const colTitleEn = findCol(['عنوان لاتین', 'english title']);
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
      const getVal = (idx: number) => (idx > 0 ? this.extractCellText(row.getCell(idx).value) : '');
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
        const slug = this.buildCategorySlug(topicText);
        const cat = await this.prisma.category.upsert({
          where: { tenantId_slug: { tenantId, slug } },
          update: {},
          create: { tenantId, slug, name: topicText, nameFa: topicText },
        });
        categoryId = cat.id;
      }

      const kwList = this.dedupePreserveOrder(
        this.splitList(getVal(colKeywords).replace(/^Keywords:\s*/i, '')),
      );

      const keywordConnect: Array<{ keywordId: string }> = [];
      for (const term of kwList) {
        const kw = await this.prisma.keyword.upsert({
          where: { term },
          update: {},
          create: { term },
        });
        keywordConnect.push({ keywordId: kw.id });
      }

      const authorNames = this.splitList(getVal(colAuthors));
      const authorEmails = this.splitList(getVal(colAuthorEmails));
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

  private normalizeHeader(val: unknown): string {
    return this.extractCellText(val).replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  }

  private extractCellText(value: unknown): string {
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
      if ('text' in obj && obj.text !== undefined) {
        return this.extractCellText(obj.text);
      }
      if ('result' in obj && obj.result !== undefined) {
        return this.extractCellText(obj.result);
      }
    }
    return String(value).trim();
  }

  private buildCategorySlug(topicText: string): string {
    const normalized = topicText.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/,+$/, '').trim().toLowerCase();
    return `cat-${crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 16)}`;
  }

  private splitList(value: string): string[] {
    return value
      .split(/[,،;؛]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  private dedupePreserveOrder(items: string[]): string[] {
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

  async inspectExcelBuffer(fileName: string, buffer: Buffer) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as any);
    if (!wb.worksheets.length) throw new BadRequestException('Excel workbook has no worksheets');

    const sheets = wb.worksheets.map((ws, idx) => {
      let headerRowIndex = 1;
      for (let r = 1; r <= Math.min(5, ws.rowCount); r++) {
        let nonEmpty = 0;
        ws.getRow(r).eachCell((c) => {
          if (String(c.value || '').trim()) nonEmpty++;
        });
        if (nonEmpty >= 3) {
          headerRowIndex = r;
          break;
        }
      }

      const headers: Array<{ colIndex: number; name: string }> = [];
      ws.getRow(headerRowIndex).eachCell((cell, colNumber) => {
        const name = this.normalizeHeader(cell.value);
        if (name) headers.push({ colIndex: colNumber, name });
      });

      const sampleRows: Array<Record<string, string>> = [];
      for (let r = headerRowIndex + 1; r <= Math.min(ws.rowCount, headerRowIndex + 5); r++) {
        const obj: Record<string, string> = {};
        for (const h of headers) {
          obj[h.name] = this.extractCellText(ws.getRow(r).getCell(h.colIndex).value);
        }
        sampleRows.push(obj);
      }

      const matchCol = (aliases: string[], exclude: string[] = []) => {
        const exact = headers.find((h) => aliases.some((a) => h.name.toLowerCase() === a.toLowerCase()));
        if (exact) return exact.colIndex;
        return (
          headers.find(
            (h) =>
              !exclude.some((ex) => h.name.toLowerCase().includes(ex.toLowerCase())) &&
              aliases.some((a) => h.name.toLowerCase().includes(a.toLowerCase())),
          )?.colIndex || 0
        );
      };

      return {
        index: idx,
        name: ws.name,
        totalRows: Math.max(0, ws.rowCount - headerRowIndex),
        detectedHeaderRow: headerRowIndex,
        headers,
        sampleRows,
        suggestedMapping: {
          trackingCode: matchCol(['کد مقاله', 'tracking', 'code'], ['همایش']),
          titleFa: matchCol(['عنوان', 'title_fa'], ['لاتین', 'english']),
          titleEn: matchCol(['عنوان لاتین', 'english title', 'title'], []),
          articleType: matchCol(['نوع مطالعه', 'article type', 'study type']),
          topic: matchCol(['موضوع مقاله', 'محور', 'category', 'track']),
          keywords: matchCol(['کلمات کلیدی', 'keywords']),
          abstract: matchCol(['متن چکیده', 'چکیده', 'abstract']),
          authors: matchCol(['نویسندگان', 'authors']),
          authorEmails: matchCol(['ایمیل نویسندگان', 'author emails']),
          correspondingAuthor: matchCol(['نویسنده مقاله', 'نویسنده مسئول', 'corresponding']),
          correspondingEmail: matchCol(['پست الکترونیک', 'ایمیل', 'email'], ['نویسندگان']),
        },
      };
    });

    return { fileName, sheets };
  }

  async executeMappedImport(
    tenantId: string,
    actorUserId: string,
    fileName: string,
    buffer: Buffer,
    options: {
      sheetIndex: number;
      headerRowIndex: number;
      columnMap: Record<string, number>;
      duplicatePolicy: 'SKIP' | 'UPDATE_METADATA' | 'ERROR';
      isDryRun: boolean;
    },
  ) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as any);
    const sheet = wb.worksheets[options.sheetIndex] || wb.worksheets[0];
    if (!sheet) throw new BadRequestException('Selected worksheet not found');

    const map = options.columnMap || {};
    const rowsResult: Array<{ rowNumber: number; trackingCode: string; title: string; status: string; message: string }> = [];
    let importedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (let r = (options.headerRowIndex || 1) + 1; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const getVal = (field: string) => {
        const colIdx = Number(map[field] || 0);
        return colIdx > 0 ? this.extractCellText(row.getCell(colIdx).value) : '';
      };

      const trackingCode = getVal('trackingCode');
      const titleFa = getVal('titleFa');
      const titleEn = getVal('titleEn');
      const abstractText = getVal('abstract');
      const title = titleEn || titleFa;

      if (!trackingCode && !title && !abstractText) continue;

      if (!trackingCode || !title) {
        errorCount++;
        rowsResult.push({
          rowNumber: r,
          trackingCode: trackingCode || '-',
          title: title || '-',
          status: 'ERROR',
          message: 'Missing required trackingCode or title',
        });
        continue;
      }

      const existing = await this.prisma.article.findUnique({ where: { trackingCode } });
      if (existing) {
        if (options.duplicatePolicy === 'ERROR') {
          errorCount++;
          rowsResult.push({
            rowNumber: r,
            trackingCode,
            title,
            status: 'CONFLICT',
            message: 'Duplicate trackingCode already exists',
          });
        } else if (options.duplicatePolicy === 'UPDATE_METADATA' && existing.tenantId === tenantId) {
          if (!options.isDryRun) {
            await this.prisma.article.update({
              where: { id: existing.id },
              data: { titleFa: titleFa || existing.titleFa, articleType: getVal('articleType') || existing.articleType },
            });
          }
          importedCount++;
          rowsResult.push({
            rowNumber: r,
            trackingCode,
            title,
            status: options.isDryRun ? 'DRY_RUN_UPDATE' : 'UPDATED',
            message: 'Updated metadata for existing article',
          });
        } else {
          skippedCount++;
          rowsResult.push({
            rowNumber: r,
            trackingCode,
            title,
            status: 'SKIPPED_DUPLICATE',
            message: 'Existing trackingCode preserved',
          });
        }
        continue;
      }

      if (options.isDryRun) {
        importedCount++;
        rowsResult.push({
          rowNumber: r,
          trackingCode,
          title,
          status: 'DRY_RUN_VALID',
          message: 'Ready to import',
        });
        continue;
      }

      const topicText = getVal('topic').replace(/,+$/, '').trim();
      let categoryId: string | null = null;
      if (topicText) {
        const slug = this.buildCategorySlug(topicText);
        const cat = await this.prisma.category.upsert({
          where: { tenantId_slug: { tenantId, slug } },
          update: {},
          create: { tenantId, slug, name: topicText, nameFa: topicText },
        });
        categoryId = cat.id;
      }

      const kwList = this.dedupePreserveOrder(
        this.splitList(getVal('keywords').replace(/^Keywords:\s*/i, '')),
      );

      const keywordConnect: Array<{ keywordId: string }> = [];
      for (const term of kwList) {
        const kw = await this.prisma.keyword.upsert({ where: { term }, update: {}, create: { term } });
        keywordConnect.push({ keywordId: kw.id });
      }

      const authorNames = this.splitList(getVal('authors'));
      const authorEmails = this.splitList(getVal('authorEmails'));
      const corrEmail = getVal('correspondingEmail');
      const corrName = getVal('correspondingAuthor');

      const authorsData = (authorNames.length ? authorNames : [corrName || 'Unknown Author']).map((fullName, idx) => {
        const parts = fullName.split(/\s+/);
        return {
          order: idx + 1,
          firstName: parts[0] || fullName,
          lastName: parts.slice(1).join(' ') || '-',
          email: authorEmails[idx] || corrEmail || `author${idx + 1}@mhealth.local`,
          isCorresponding: idx === 0,
        };
      });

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
          articleType: getVal('articleType') || 'Original Article',
          researchFields: kwList.slice(0, 4),
          submittedAt: new Date(),
          authors: { create: authorsData },
          keywords: keywordConnect.length ? { create: keywordConnect } : undefined,
          versions: {
            create: {
              versionNumber: 1,
              title,
              abstract: abstractText || title,
              changeSummary: `Imported via Excel Wizard (${fileName})`,
            },
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: ArticleStatus.SUBMITTED,
              changedById: actorUserId,
              note: `Imported from ${fileName}`,
            },
          },
        },
      });
      importedCount++;
      rowsResult.push({ rowNumber: r, trackingCode, title, status: 'IMPORTED', message: 'Created' });
    }

    const job = await this.prisma.importJob.create({
      data: {
        tenantId,
        uploadedById: actorUserId,
        fileName,
        isDryRun: options.isDryRun,
        totalRows: rowsResult.length,
        importedCount,
        skippedCount,
        errorCount,
        summary: { duplicatePolicy: options.duplicatePolicy, rows: rowsResult.slice(0, 100) },
      },
    });

    return {
      jobId: job.id,
      isDryRun: options.isDryRun,
      totalRows: rowsResult.length,
      importedCount,
      skippedCount,
      errorCount,
      rows: rowsResult,
    };
  }

  listImportHistory(tenantId: string) {
    return this.prisma.importJob.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}
