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

  async upsertConfig(tenantId: string, dto: UpdateAiConfigDto) {
    const existing = await this.prisma.aiConfiguration.findUnique({ where: { tenantId } });
    const encryptedApiKey = dto.apiKey?.trim()
      ? this.encryptSecret(dto.apiKey.trim())
      : existing?.encryptedApiKey || null;

    await this.prisma.aiConfiguration.upsert({
      where: { tenantId },
      update: {
        endpoint: dto.endpoint ?? existing?.endpoint,
        model: dto.model ?? existing?.model,
        encryptedApiKey,
        temperature: dto.temperature ?? existing?.temperature,
        precedence: dto.precedence ?? existing?.precedence,
        customSystemPrompt: dto.customSystemPrompt ?? existing?.customSystemPrompt,
        isEnabled: dto.isEnabled ?? existing?.isEnabled,
      },
      create: {
        tenantId,
        endpoint: dto.endpoint || 'https://api.gapgpt.ir/v1/chat/completions',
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
}
