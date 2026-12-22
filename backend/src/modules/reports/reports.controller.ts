import { Body, Controller, Get, HttpCode, HttpStatus, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsOptional, IsString } from 'class-validator';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ReportsService } from './reports.service';

class PublicResultLookupDto {
  @IsString() trackingCode: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() tenantSlug?: string;
}

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  getDashboard(@TenantId() tenantId: string, @CurrentUser('userId') userId: string) {
    return this.reports.getDashboardOverview(tenantId!, userId);
  }

  @Get('export/csv')
  @RequirePermissions('reports:view')
  async exportCsv(@TenantId() tenantId: string, @Res() res: Response) {
    const csv = await this.reports.exportArticlesCsv(tenantId!);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="articles-results-report.csv"');
    res.send(csv);
  }

  @Get('export/xlsx')
  @RequirePermissions('reports:view')
  async exportXlsx(@TenantId() tenantId: string, @Res() res: Response) {
    const buf = await this.reports.exportArticlesXlsx(tenantId!);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="articles-results-report.xlsx"');
    res.send(buf);
  }

  @Get('export/reviews/csv')
  @RequirePermissions('reports:view')
  async exportReviewsCsv(@TenantId() tenantId: string, @Res() res: Response) {
    const csv = await this.reports.exportReviewsCsv(tenantId!);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="peer-reviews-detailed.csv"');
    res.send(csv);
  }

  @Get('export/reviews/xlsx')
  @RequirePermissions('reports:view')
  async exportReviewsXlsx(@TenantId() tenantId: string, @Res() res: Response) {
    const buf = await this.reports.exportReviewsXlsx(tenantId!);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="peer-reviews-detailed.xlsx"');
    res.send(buf);
  }

  @Get('export/pdf')
  @RequirePermissions('reports:view')
  async exportPdf(@TenantId() tenantId: string, @Res() res: Response) {
    const buf = await this.reports.exportArticlesPdf(tenantId!);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="articles-report.pdf"');
    res.send(buf);
  }
}

@ApiTags('Public Result Check')
@Controller('public/result-check')
export class PublicResultsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('config')
  getConfig() {
    return this.reports.getPublicResultLookupConfig();
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  lookup(@Body() dto: PublicResultLookupDto) {
    return this.reports.lookupPublicArticleResult(dto);
  }
}
