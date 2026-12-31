import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiPrecedence } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateAiConfigDto } from './ai-evaluation.dto';
import { buildMHealthPrompt, detectMHealthStudyType } from './mhealth-rubric';

@Injectable()
export class AiEvaluationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private getEncKey(): Buffer {
    const raw =
      this.config.get<string>('AI_SECRET_KEY') ||
      this.config.get<string>('JWT_ACCESS_SECRET', 'dev_ai_secret_key_32_bytes_minimum_length');
    return crypto.createHash('sha256').update(raw).digest();
  }

  private encryptSecret(plain: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.getEncKey(), iv);
    const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
  }

  private decryptSecret(payload: string): string {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.getEncKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
  }

  async getConfig(tenantId: string) {
    const cfg = await this.prisma.aiConfiguration.findUnique({ where: { tenantId } });
    return {
      endpoint: cfg?.endpoint || 'https://api.gapgpt.ir/v1/chat/completions',
      model: cfg?.model || 'gapgpt-deepseek-v4.1-flash',
      hasApiKey: Boolean(cfg?.encryptedApiKey),
      maskedApiKey: cfg?.encryptedApiKey ? 'sk-••••••••••••' : '',
      temperature: cfg?.temperature ?? 0.1,
      precedence: cfg?.precedence || AiPrecedence.AI_FIRST,
      customSystemPrompt: cfg?.customSystemPrompt || '',
      isEnabled: cfg?.isEnabled ?? true,
    };
  }

  private validateAiEndpoint(endpoint: string): string {
    let parsed: URL;
    try {
      parsed = new URL(endpoint.trim());
    } catch {
      throw new BadRequestException('Invalid AI endpoint URL');
    }
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd && parsed.protocol !== 'https:') {
      throw new BadRequestException('AI endpoint must use HTTPS in production');
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new BadRequestException('AI endpoint must use HTTP or HTTPS');
    }
    const host = parsed.hostname.toLowerCase();
    const blockedHosts = new Set(['localhost', '0.0.0.0', '::1', '[::1]', 'metadata.google.internal']);
    const isPrivateIp =
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^fc00:|^fe80:/i.test(host);
    if (blockedHosts.has(host) || isPrivateIp) {
      throw new BadRequestException('AI endpoint cannot point to private or loopback addresses');
    }
    return parsed.toString();
  }

  async upsertConfig(tenantId: string, dto: UpdateAiConfigDto) {
    const existing = await this.prisma.aiConfiguration.findUnique({ where: { tenantId } });
    const safeEndpoint = dto.endpoint ? this.validateAiEndpoint(dto.endpoint) : existing?.endpoint;
    const encryptedApiKey = dto.apiKey?.trim()
      ? this.encryptSecret(dto.apiKey.trim())
      : existing?.encryptedApiKey || null;

    await this.prisma.aiConfiguration.upsert({
      where: { tenantId },
      update: {
        endpoint: safeEndpoint,
        model: dto.model ?? existing?.model,
        encryptedApiKey,
        temperature: dto.temperature ?? existing?.temperature,
        precedence: dto.precedence ?? existing?.precedence,
        customSystemPrompt: dto.customSystemPrompt ?? existing?.customSystemPrompt,
        isEnabled: dto.isEnabled ?? existing?.isEnabled,
      },
      create: {
        tenantId,
        endpoint: safeEndpoint || 'https://api.gapgpt.ir/v1/chat/completions',
        model: dto.model || 'gapgpt-deepseek-v4.1-flash',
        encryptedApiKey,
        temperature: dto.temperature ?? 0.1,
        precedence: dto.precedence || AiPrecedence.AI_FIRST,
        customSystemPrompt: dto.customSystemPrompt,
        isEnabled: dto.isEnabled ?? true,
      },
    });
    return this.getConfig(tenantId);
  }

  private extractJson(rawText: string) {
    const trimmed = String(rawText || '').trim();
    try {
      return JSON.parse(trimmed);
    } catch {
      const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (fence?.[1]) return JSON.parse(fence[1].trim());
      const start = trimmed.indexOf('{');
      const end = trimmed.lastIndexOf('}');
      if (start !== -1 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
      throw new BadRequestException('AI response did not contain valid JSON');
    }
  }

  async evaluateArticle(
    tenantId: string,
    articleId: string,
    actorId: string,
    studyTypeOverride?: string,
    onProgress?: (ev: { phase: string; chars: number }) => void,
  ) {
    const [article, cfg] = await Promise.all([
      this.prisma.article.findFirst({
        where: { id: articleId, tenantId },
        include: {
          category: { select: { name: true, nameFa: true } },
          keywords: { include: { keyword: { select: { term: true } } } },
        },
      }),
      this.prisma.aiConfiguration.findUnique({ where: { tenantId } }),
    ]);
    if (!article) throw new NotFoundException('Article not found');
    if (!cfg || !cfg.isEnabled) {
      throw new BadRequestException('AI Evaluation is not enabled in AI settings');
    }
    const apiKey = cfg.encryptedApiKey
      ? this.decryptSecret(cfg.encryptedApiKey)
      : this.config.get<string>('AI_API_KEY');
    if (!apiKey) {
      throw new BadRequestException('No AI API Key configured for this conference');
    }

    const studyTypeKey =
      studyTypeOverride && studyTypeOverride !== 'auto'
        ? studyTypeOverride
        : detectMHealthStudyType(article.articleType, article.titleFa || article.title, article.abstract);

    const { systemPrompt, userPrompt, typeInfo } = buildMHealthPrompt(article, studyTypeKey, cfg.customSystemPrompt);
    const resolvedModel =
      cfg.endpoint.includes('api.gapgpt.ir') && cfg.model === 'deepseek-v4.1-flash'
        ? 'gapgpt-deepseek-v4.1-flash'
        : cfg.model;

    const resp = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: resolvedModel,
        temperature: cfg.temperature,
        stream: true,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!resp.ok) {
      const txt = await resp.text();
      throw new BadRequestException(`AI API error (HTTP ${resp.status}): ${txt.slice(0, 200)}`);
    }

    let contentText = '';
    const ct = resp.headers.get('content-type') || '';
    if (resp.body && ct.includes('text/event-stream')) {
      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buf = '';
      let reasoningChars = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() || '';
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith('data:')) continue;
          const d = t.slice(5).trim();
          if (d === '[DONE]') continue;
          try {
            const chunk = JSON.parse(d);
            const delta = chunk?.choices?.[0]?.delta;
            if (delta?.reasoning_content) {
              reasoningChars += delta.reasoning_content.length;
              onProgress?.({ phase: 'reasoning', chars: reasoningChars });
            }
            if (delta?.content) {
              contentText += delta.content;
              onProgress?.({ phase: 'streaming_json', chars: contentText.length });
            }
          } catch {
            // ignore partial chunk
          }
        }
      }
    } else {
      const json = await resp.json();
      contentText = json?.choices?.[0]?.message?.content || '';
    }

    const parsed = this.extractJson(contentText);
    const items = Array.isArray(parsed.criteria_scores) ? parsed.criteria_scores : [];
    const rawScore = Math.round(items.reduce((acc: number, x: any) => acc + (Number(x.awarded_score) || 0), 0) * 100) / 100;
    const ceilingScore = typeInfo.maxScore;
    const percentage = ceilingScore > 0 ? Math.round((rawScore / ceilingScore) * 1000) / 10 : 0;

    return this.prisma.aiEvaluation.create({
      data: {
        tenantId,
        articleId,
        studyTypeKey: typeInfo.key,
        modelUsed: resolvedModel,
        precedence: cfg.precedence,
        rawScore,
        ceilingScore,
        percentage,
        criteriaScoresJson: items,
        summaryJson: parsed.summary || {},
        rawResponseJson: parsed,
        evaluatedById: actorId,
      },
    });
  }

  listEvaluationsForArticle(tenantId: string, articleId: string) {
    return this.prisma.aiEvaluation.findMany({
      where: { tenantId, articleId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async previewPrompt(tenantId: string, articleId: string, studyTypeOverride?: string) {
    const [article, cfg] = await Promise.all([
      this.prisma.article.findFirst({
        where: { id: articleId, tenantId },
        include: {
          category: { select: { name: true, nameFa: true } },
          keywords: { include: { keyword: { select: { term: true } } } },
        },
      }),
      this.prisma.aiConfiguration.findUnique({ where: { tenantId } }),
    ]);
    if (!article) throw new NotFoundException('Article not found');
    const studyTypeKey =
      studyTypeOverride && studyTypeOverride !== 'auto'
        ? studyTypeOverride
        : detectMHealthStudyType(article.articleType, article.titleFa || article.title, article.abstract);
    return buildMHealthPrompt(article, studyTypeKey, cfg?.customSystemPrompt);
  }

  async listLatestSummary(tenantId: string) {
    const all = await this.prisma.aiEvaluation.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    const byArticle: Record<string, any> = {};
    for (const ev of all) {
      if (!byArticle[ev.articleId]) byArticle[ev.articleId] = ev;
    }
    return byArticle;
  }

  async startBatchJob(tenantId: string, actorId: string, articleIds: string[], studyTypeOverride?: string) {
    const uniqueIds = Array.from(new Set(articleIds)).filter(Boolean);
    if (uniqueIds.length === 0) throw new BadRequestException('Select at least one article');

    const articles = await this.prisma.article.findMany({
      where: { tenantId, id: { in: uniqueIds } },
      select: { id: true, trackingCode: true, title: true, titleFa: true },
    });
    if (articles.length === 0) throw new NotFoundException('No matching articles found');

    const ordered = uniqueIds
      .map((id) => articles.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));

    const initialItems = ordered.map((a) => ({
      articleId: a.id,
      trackingCode: a.trackingCode,
      title: a.titleFa || a.title,
      status: 'PENDING',
    }));

    const job = await this.prisma.batchJob.create({
      data: {
        tenantId,
        createdById: actorId,
        type: 'AI_BULK_EVALUATION',
        title: `ارزیابی گروهی هوش مصنوعی (${ordered.length} مقاله)`,
        status: 'RUNNING',
        totalItems: ordered.length,
        processedItems: 0,
        succeededItems: 0,
        failedItems: 0,
        currentItemLabel: ordered[0]?.trackingCode || null,
        itemsJson: initialItems as any,
      },
    });

    // Execute in background without blocking the HTTP response
    void this.runBatchJobInBackground(job.id, tenantId, actorId, initialItems, studyTypeOverride);
    return job;
  }

  private async runBatchJobInBackground(
    jobId: string,
    tenantId: string,
    actorId: string,
    items: Array<{ articleId: string; trackingCode: string; title: string; status: string; rawScore?: number; ceilingScore?: number; percentage?: number; evaluationId?: string; error?: string }>,
    studyTypeOverride?: string,
  ) {
    let processed = 0;
    let succeeded = 0;
    let failed = 0;
    let cancelled = false;

    for (let i = 0; i < items.length; i++) {
      const fresh = await this.prisma.batchJob.findUnique({ where: { id: jobId }, select: { status: true } });
      if (fresh?.status === 'CANCELLED') {
        cancelled = true;
        break;
      }

      const item = items[i];
      item.status = 'RUNNING';
      await this.prisma.batchJob.update({
        where: { id: jobId },
        data: {
          currentItemLabel: `${item.trackingCode} (${i + 1}/${items.length})`,
          itemsJson: items as any,
        },
      });

      try {
        const evalRes = await this.evaluateArticle(tenantId, item.articleId, actorId, studyTypeOverride);
        item.status = 'COMPLETED';
        item.rawScore = evalRes.rawScore;
        item.ceilingScore = evalRes.ceilingScore;
        item.percentage = evalRes.percentage;
        item.evaluationId = evalRes.id;
        succeeded++;
      } catch (err: any) {
        item.status = 'FAILED';
        item.error = err?.message || 'Evaluation failed';
        failed++;
      }
      processed++;

      await this.prisma.batchJob.update({
        where: { id: jobId },
        data: {
          processedItems: processed,
          succeededItems: succeeded,
          failedItems: failed,
          itemsJson: items as any,
        },
      });
    }

    const finalStatus = cancelled
      ? 'CANCELLED'
      : failed === 0
        ? 'COMPLETED'
        : succeeded > 0
          ? 'PARTIAL_FAILED'
          : 'FAILED';

    await this.prisma.batchJob.update({
      where: { id: jobId },
      data: {
        status: finalStatus,
        currentItemLabel: null,
        finishedAt: new Date(),
        itemsJson: items as any,
      },
    });
  }

  listBatchJobs(tenantId: string) {
    return this.prisma.batchJob.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async getBatchJob(tenantId: string, jobId: string) {
    const job = await this.prisma.batchJob.findFirst({ where: { id: jobId, tenantId } });
    if (!job) throw new NotFoundException('Batch job not found');
    return job;
  }

  async cancelBatchJob(tenantId: string, jobId: string) {
    const job = await this.prisma.batchJob.findFirst({ where: { id: jobId, tenantId } });
    if (!job) throw new NotFoundException('Batch job not found');
    if (job.status !== 'RUNNING' && job.status !== 'QUEUED') return job;
    return this.prisma.batchJob.update({
      where: { id: jobId },
      data: { status: 'CANCELLED', finishedAt: new Date(), currentItemLabel: null },
    });
  }

  async getComparisonAnalytics(
    tenantId: string,
    query: {
      minGap?: number;
      maxGap?: number;
      studyType?: string;
      categoryId?: string;
      onlyWithBoth?: boolean;
      search?: string;
      threshold?: number;
    },
  ) {
    const threshold = Number.isFinite(query.threshold) ? Number(query.threshold) : Number.isFinite(query.minGap) ? Number(query.minGap) : 15;

    const articles = await this.prisma.article.findMany({
      where: { tenantId },
      include: {
        category: { select: { id: true, name: true, nameFa: true } },
        aiEvaluations: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        reviewRounds: {
          orderBy: { roundNumber: 'desc' },
          include: {
            assignments: {
              include: {
                reviewer: { select: { id: true, firstName: true, lastName: true, firstNameFa: true, lastNameFa: true, email: true } },
                review: { select: { isInScope: true, normalizedScore: true, rawScore: true, maxPossibleScore: true, recommendation: true, submittedAt: true } },
              },
            },
          },
        },
        stageAssigns: {
          where: { status: 'COMPLETED', humanScore: { not: null } },
          select: { assigneeId: true, humanScore: true, recommendation: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const stageAssigneeIds = Array.from(
      new Set(articles.flatMap((a) => a.stageAssigns.map((sa) => sa.assigneeId))),
    );
    const stageUsers = stageAssigneeIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: stageAssigneeIds } },
          select: { id: true, firstName: true, lastName: true, firstNameFa: true, lastNameFa: true, email: true },
        })
      : [];
    const stageUserMap = new Map(stageUsers.map((u) => [u.id, u]));

    const allRows = articles.map((a) => {
      const latestAi = a.aiEvaluations[0] || null;
      const aiPercent = latestAi ? Number(latestAi.percentage.toFixed(1)) : null;

      // Collect submitted human reviewer scores from standard review rounds
      const humanEntries: Array<{ reviewerName: string; score: number; recommendation?: string | null; source: string }> = [];
      const assignedReviewerNames = new Set<string>();

      for (const round of a.reviewRounds) {
        for (const asg of round.assignments) {
          const rName =
            `${asg.reviewer.firstNameFa || asg.reviewer.firstName || ''} ${asg.reviewer.lastNameFa || asg.reviewer.lastName || ''}`.trim() ||
            asg.reviewer.email;
          assignedReviewerNames.add(rName);
          if (asg.review && asg.review.submittedAt && asg.review.isInScope !== false && asg.review.normalizedScore !== null && asg.review.normalizedScore !== undefined) {
            humanEntries.push({
              reviewerName: rName,
              score: Number(asg.review.normalizedScore),
              recommendation: asg.review.recommendation,
              source: 'PEER_REVIEW',
            });
          }
        }
      }

      // Also include completed ReviewStageAssignment human scores if present
      for (const sa of a.stageAssigns) {
        if (sa.humanScore !== null && sa.humanScore !== undefined) {
          const u = stageUserMap.get(sa.assigneeId);
          const rName = u
            ? `${u.firstNameFa || u.firstName || ''} ${u.lastNameFa || u.lastName || ''}`.trim() || u.email
            : sa.assigneeId;
          assignedReviewerNames.add(rName);
          humanEntries.push({
            reviewerName: rName,
            score: Number(sa.humanScore),
            recommendation: sa.recommendation,
            source: 'REVIEW_STAGE',
          });
        }
      }

      const humanPercent =
        humanEntries.length > 0
          ? Number((humanEntries.reduce((s, e) => s + e.score, 0) / humanEntries.length).toFixed(1))
          : null;
      const scoreGap =
        aiPercent !== null && humanPercent !== null
          ? Number(Math.abs(aiPercent - humanPercent).toFixed(1))
          : null;
      const signedDiff =
        aiPercent !== null && humanPercent !== null
          ? Number((aiPercent - humanPercent).toFixed(1))
          : null;

      const rawJson = (latestAi?.rawResponseJson || {}) as any;
      const summaryJson = (latestAi?.summaryJson || {}) as any;
      const aiRelevant = rawJson?.congress_axis_relevance?.relevant ?? null;
      const aiDecision = summaryJson?.overall_decision ?? rawJson?.summary?.overall_decision ?? null;
      const studyType = latestAi?.studyTypeKey || a.articleType || 'unspecified';

      return {
        articleId: a.id,
        trackingCode: a.trackingCode,
        title: a.titleFa || a.title,
        titleEn: a.title,
        status: a.status,
        articleType: a.articleType,
        studyType,
        categoryId: a.category?.id || null,
        categoryName: a.category?.nameFa || a.category?.name || 'دسته‌بندی‌نشده',
        aiEvaluated: Boolean(latestAi),
        aiPercent,
        aiRawScore: latestAi?.rawScore ?? null,
        aiCeilingScore: latestAi?.ceilingScore ?? null,
        aiDecision,
        aiRelevant,
        humanReviewedCount: humanEntries.length,
        assignedReviewersCount: assignedReviewerNames.size,
        assignedReviewers: Array.from(assignedReviewerNames),
        humanPercent,
        humanEntries,
        scoreGap,
        signedDiff,
        exceedsThreshold: scoreGap !== null && scoreGap >= threshold,
      };
    });

    // Global summary & chart aggregates (across all tenant articles)
    const aiRows = allRows.filter((r) => r.aiPercent !== null);
    const humanRows = allRows.filter((r) => r.humanPercent !== null);
    const bothRows = allRows.filter((r) => r.scoreGap !== null);
    const exceedingRows = bothRows.filter((r) => r.scoreGap! >= threshold);

    const avg = (nums: number[]) => (nums.length ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1)) : null);

    const gapBuckets = [
      { bucket: '0–5%', min: 0, max: 5, count: 0 },
      { bucket: '5–10%', min: 5, max: 10, count: 0 },
      { bucket: '10–15%', min: 10, max: 15, count: 0 },
      { bucket: '15–25%', min: 15, max: 25, count: 0 },
      { bucket: '25%+', min: 25, max: 999, count: 0 },
    ];
    for (const r of bothRows) {
      const g = r.scoreGap!;
      const b = gapBuckets.find((x) => g >= x.min && g < x.max) || gapBuckets[gapBuckets.length - 1];
      b.count++;
    }

    const studyTypeMap = new Map<string, { studyType: string; count: number; aiScores: number[]; humanScores: number[]; gaps: number[] }>();
    const categoryMap = new Map<string, { category: string; count: number; aiScores: number[]; humanScores: number[] }>();
    const decisionMap = new Map<string, number>();

    for (const r of allRows) {
      const st = studyTypeMap.get(r.studyType) || { studyType: r.studyType, count: 0, aiScores: [], humanScores: [], gaps: [] };
      st.count++;
      if (r.aiPercent !== null) st.aiScores.push(r.aiPercent);
      if (r.humanPercent !== null) st.humanScores.push(r.humanPercent);
      if (r.scoreGap !== null) st.gaps.push(r.scoreGap);
      studyTypeMap.set(r.studyType, st);

      const cat = categoryMap.get(r.categoryName) || { category: r.categoryName, count: 0, aiScores: [], humanScores: [] };
      cat.count++;
      if (r.aiPercent !== null) cat.aiScores.push(r.aiPercent);
      if (r.humanPercent !== null) cat.humanScores.push(r.humanPercent);
      categoryMap.set(r.categoryName, cat);

      if (r.aiDecision) {
        decisionMap.set(r.aiDecision, (decisionMap.get(r.aiDecision) || 0) + 1);
      }
    }

    const coverageBreakdown = [
      { key: 'both', label: 'هر دو (AI + داور)', count: bothRows.length },
      { key: 'ai_only', label: 'فقط AI (در انتظار داور)', count: allRows.filter((r) => r.aiPercent !== null && r.humanPercent === null).length },
      { key: 'human_only', label: 'فقط داور انسانی', count: allRows.filter((r) => r.aiPercent === null && r.humanPercent !== null).length },
      { key: 'neither', label: 'بدون ارزیابی', count: allRows.filter((r) => r.aiPercent === null && r.humanPercent === null).length },
    ];

    // Apply user filters to table rows
    const qSearch = (query.search || '').trim().toLowerCase();
    const filteredItems = allRows
      .filter((r) => {
        if (query.onlyWithBoth && r.scoreGap === null) return false;
        if (query.minGap !== undefined && Number.isFinite(query.minGap)) {
          if (r.scoreGap === null || r.scoreGap < query.minGap) return false;
        }
        if (query.maxGap !== undefined && Number.isFinite(query.maxGap)) {
          if (r.scoreGap === null || r.scoreGap > query.maxGap) return false;
        }
        if (query.studyType && r.studyType !== query.studyType) return false;
        if (query.categoryId && r.categoryId !== query.categoryId) return false;
        if (qSearch) {
          const hay = `${r.trackingCode} ${r.title} ${r.titleEn} ${r.categoryName} ${r.assignedReviewers.join(' ')}`.toLowerCase();
          if (!hay.includes(qSearch)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.scoreGap ?? -1) - (a.scoreGap ?? -1));

    return {
      threshold,
      summary: {
        totalArticles: allRows.length,
        aiEvaluatedCount: aiRows.length,
        humanReviewedCount: humanRows.length,
        bothEvaluatedCount: bothRows.length,
        unassignedCount: allRows.filter((r) => r.assignedReviewersCount === 0).length,
        exceedingGapCount: exceedingRows.length,
        avgAiPercent: avg(aiRows.map((r) => r.aiPercent!)),
        avgHumanPercent: avg(humanRows.map((r) => r.humanPercent!)),
        avgAbsGap: avg(bothRows.map((r) => r.scoreGap!)),
        maxGap: bothRows.length ? Math.max(...bothRows.map((r) => r.scoreGap!)) : null,
        agreementWithin10Pct: bothRows.length
          ? Math.round((bothRows.filter((r) => r.scoreGap! <= 10).length / bothRows.length) * 100)
          : null,
      },
      charts: {
        scatter: bothRows.map((r) => ({
          articleId: r.articleId,
          trackingCode: r.trackingCode,
          title: r.title,
          aiPercent: r.aiPercent!,
          humanPercent: r.humanPercent!,
          gap: r.scoreGap!,
          exceedsThreshold: r.exceedsThreshold,
        })),
        gapBuckets: gapBuckets.map(({ bucket, count }) => ({ bucket, count })),
        byStudyType: Array.from(studyTypeMap.values()).map((x) => ({
          studyType: x.studyType,
          count: x.count,
          aiCount: x.aiScores.length,
          humanCount: x.humanScores.length,
          avgAi: avg(x.aiScores) ?? 0,
          avgHuman: avg(x.humanScores) ?? 0,
          avgGap: avg(x.gaps) ?? 0,
        })),
        byCategory: Array.from(categoryMap.values()).map((x) => ({
          category: x.category,
          count: x.count,
          aiCount: x.aiScores.length,
          humanCount: x.humanScores.length,
          avgAi: avg(x.aiScores) ?? 0,
          avgHuman: avg(x.humanScores) ?? 0,
        })),
        byAiDecision: Array.from(decisionMap.entries()).map(([decision, count]) => ({ decision, count })),
        coverageBreakdown,
      },
      items: filteredItems,
    };
  }
}
