import { Body, Controller, Get, Param, Post, Put, Res, UseGuards } from '@nestjs/common';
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
  async runBatch(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: BatchAiEvaluationDto,
  ) {
    const results: any[] = [];
    for (const id of dto.articleIds) {
      results.push(await this.aiEval.evaluateArticle(tenantId!, id, userId, dto.studyTypeKey));
    }
    return { count: results.length, evaluations: results };
  }

  @Get('articles/:articleId')
  @RequirePermissions('article:view_all')
  listForArticle(@TenantId() tenantId: string, @Param('articleId') articleId: string) {
    return this.aiEval.listEvaluationsForArticle(tenantId!, articleId);
  }
}
