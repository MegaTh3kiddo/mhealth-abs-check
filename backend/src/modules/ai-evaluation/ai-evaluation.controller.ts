import { Body, Controller, Get, Param, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { BatchAiEvaluationDto, RunAiEvaluationDto, UpdateAiConfigDto } from './ai-evaluation.dto';
import { AiEvaluationService } from './ai-evaluation.service';

@ApiTags('AI Evaluation Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
@Controller('ai-evaluation')
export class AiEvaluationController {
  constructor(private readonly aiEval: AiEvaluationService) {}

  @Get('config')
  @RequirePermissions('tenant:manage')
  getConfig(@TenantId() tenantId: string) {
    return this.aiEval.getConfig(tenantId!);
  }

  @Put('config')
  @RequirePermissions('tenant:manage')
  upsertConfig(@TenantId() tenantId: string, @Body() dto: UpdateAiConfigDto) {
    return this.aiEval.upsertConfig(tenantId!, dto);
  }

  @Post('articles/:articleId/run')
  @RequirePermissions('ai:use')
  runSingle(
    @TenantId() tenantId: string,
    @Param('articleId') articleId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: RunAiEvaluationDto,
  ) {
    return this.aiEval.evaluateArticle(tenantId!, articleId, userId, dto.studyTypeKey);
  }

  @Post('articles/:articleId/stream')
  @RequirePermissions('ai:use')
  async runStream(
    @TenantId() tenantId: string,
    @Param('articleId') articleId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: RunAiEvaluationDto,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    try {
      const result = await this.aiEval.evaluateArticle(tenantId!, articleId, userId, dto.studyTypeKey, (ev) => {
        res.write(`data: ${JSON.stringify({ type: 'progress', ...ev })}\n\n`);
      });
      res.write(`data: ${JSON.stringify({ type: 'done', evaluation: result })}\n\n`);
    } catch (err: any) {
      res.write(`data: ${JSON.stringify({ type: 'error', message: err.message })}\n\n`);
    } finally {
      res.end();
    }
  }

  @Post('batch')
  @RequirePermissions('ai:use')
  runBatch(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: BatchAiEvaluationDto,
  ) {
    return this.aiEval.startBatchJob(tenantId!, userId, dto.articleIds, dto.studyTypeKey);
  }

  @Post('batch-jobs')
  @RequirePermissions('ai:use')
  startBatchJob(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: BatchAiEvaluationDto,
  ) {
    return this.aiEval.startBatchJob(tenantId!, userId, dto.articleIds, dto.studyTypeKey);
  }

  @Get('batch-jobs')
  @RequirePermissions('article:view_all')
  listBatchJobs(@TenantId() tenantId: string) {
    return this.aiEval.listBatchJobs(tenantId!);
  }

  @Get('batch-jobs/:jobId')
  @RequirePermissions('article:view_all')
  getBatchJob(@TenantId() tenantId: string, @Param('jobId') jobId: string) {
    return this.aiEval.getBatchJob(tenantId!, jobId);
  }

  @Post('batch-jobs/:jobId/cancel')
  @RequirePermissions('ai:use')
  cancelBatchJob(@TenantId() tenantId: string, @Param('jobId') jobId: string) {
    return this.aiEval.cancelBatchJob(tenantId!, jobId);
  }

  @Get('summary')
  @RequirePermissions('article:view_all')
  listSummary(@TenantId() tenantId: string) {
    return this.aiEval.listLatestSummary(tenantId!);
  }

  @Get('comparison')
  @RequirePermissions('article:view_all')
  getComparison(
    @TenantId() tenantId: string,
    @Query('minGap') minGap?: string,
    @Query('maxGap') maxGap?: string,
    @Query('threshold') threshold?: string,
    @Query('studyType') studyType?: string,
    @Query('categoryId') categoryId?: string,
    @Query('onlyWithBoth') onlyWithBoth?: string,
    @Query('search') search?: string,
  ) {
    return this.aiEval.getComparisonAnalytics(tenantId!, {
      minGap: minGap !== undefined && minGap !== '' ? Number(minGap) : undefined,
      maxGap: maxGap !== undefined && maxGap !== '' ? Number(maxGap) : undefined,
      threshold: threshold !== undefined && threshold !== '' ? Number(threshold) : undefined,
      studyType: studyType || undefined,
      categoryId: categoryId || undefined,
      onlyWithBoth: onlyWithBoth === 'true',
      search: search || undefined,
    });
  }

  @Get('articles/:articleId/prompt-preview')
  @RequirePermissions('ai:use')
  previewPrompt(
    @TenantId() tenantId: string,
    @Param('articleId') articleId: string,
    @Query('studyTypeKey') studyTypeKey?: string,
  ) {
    return this.aiEval.previewPrompt(tenantId!, articleId, studyTypeKey);
  }

  @Get('articles/:articleId')
  @RequirePermissions('article:view_all')
  listForArticle(@TenantId() tenantId: string, @Param('articleId') articleId: string) {
    return this.aiEval.listEvaluationsForArticle(tenantId!, articleId);
  }
}
