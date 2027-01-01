import { Body, Controller, ForbiddenException, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PrismaService } from '../../prisma/prisma.service';

class ExtractKeywordsDto {
  @IsString() abstract: string;
}

@ApiTags('AI Assistant (Opt-In)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
@Controller('ai')
export class AiAssistantController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private async ensureAiAllowed(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    const globalEnabled = this.config.get<string>('AI_ENABLED', 'false') === 'true';
    if (!tenant?.aiAssistantEnabled && !globalEnabled) {
      throw new ForbiddenException('AI assistant is disabled for this tenant under privacy policy');
    }
  }

  @Get('suggest-reviewers/:articleId')
  @RequirePermissions('ai:use')
  async suggestReviewers(@TenantId() tenantId: string, @Param('articleId') articleId: string) {
    await this.ensureAiAllowed(tenantId!);
    const article = await this.prisma.article.findFirstOrThrow({ where: { id: articleId, tenantId } });
    const reviewers = await this.prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: { some: { role: { code: 'REVIEWER' }, OR: [{ tenantId }, { tenantId: null }] } },
      },
      select: { id: true, firstName: true, lastName: true, discipline: true, researchFields: true },
    });

    const targetTokens = new Set(
      [...article.researchFields, ...article.title.split(/\s+/)]
        .map((s) => s.toLowerCase().trim())
        .filter((s) => s.length > 3),
    );

    return reviewers
      .map((r) => {
        const fields = [...(r.researchFields || []), r.discipline || ''].map((f) => f.toLowerCase());
        const overlap = fields.filter((f) => Array.from(targetTokens).some((t) => f.includes(t) || t.includes(f)));
        return { ...r, matchScore: overlap.length, matchedTerms: overlap };
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 10);
  }

  @Post('extract-keywords')
  @RequirePermissions('ai:use')
  async extractKeywords(@TenantId() tenantId: string, @Body() dto: ExtractKeywordsDto) {
    await this.ensureAiAllowed(tenantId!);
    const words = dto.abstract
      .toLowerCase()
      .replace(/[^a-zA-Z0-9\u0600-\u06FF\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 4);
    const freq = new Map<string, number>();
    for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
    const keywords = Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([w]) => w);
    return { keywords, advisoryOnly: true };
  }
}

@ApiTags('Audit Logs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  private resolveAuditTenantScope(actor: AuthUser, requestedTenantId?: string) {
    if (actor.isSuperAdmin) {
      return requestedTenantId ? { tenantId: requestedTenantId } : undefined;
    }
    const allowedTenants = Array.from(
      new Set((actor.roles || []).map((r) => r.tenantId).filter((t): t is string => Boolean(t))),
    );
    if (requestedTenantId) {
      if (!allowedTenants.includes(requestedTenantId)) {
        throw new ForbiddenException('You do not have access to audit logs for this tenant');
      }
      return { tenantId: requestedTenantId };
    }
    return { tenantId: { in: allowedTenants } };
  }

  @Get()
  @RequirePermissions('audit:read')
  listLogs(@CurrentUser() actor: AuthUser, @Query('tenantId') tenantId?: string, @Query('limit') limit?: string) {
    return this.prisma.auditLog.findMany({
      where: this.resolveAuditTenantScope(actor, tenantId),
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(200, Number(limit || 50)),
    });
  }

  @Get('scan-logs')
  @RequirePermissions('audit:read')
  listScanLogs(@CurrentUser() actor: AuthUser, @Query('tenantId') tenantId?: string, @Query('limit') limit?: string) {
    return this.prisma.fileScanLog.findMany({
      where: this.resolveAuditTenantScope(actor, tenantId),
      include: { file: { select: { id: true, originalName: true, scanStatus: true, articleId: true } } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(200, Number(limit || 50)),
    });
  }

  @Get('system-settings')
  @RequirePermissions('system:manage')
  listSettings() {
    return this.prisma.systemSetting.findMany({
      where: { key: { notIn: ['smtp_config'] } },
      orderBy: { key: 'asc' },
    });
  }

  @Put('system-settings/:key')
  @RequirePermissions('system:manage')
  upsertSetting(@Param('key') key: string, @Body() body: { value: any }) {
    if (key === 'smtp_config') {
      throw new ForbiddenException('Manage SMTP settings via /notifications/smtp/config');
    }
    return this.prisma.systemSetting.upsert({
      where: { key },
      update: { value: body.value },
      create: { key, value: body.value },
    });
  }
}
