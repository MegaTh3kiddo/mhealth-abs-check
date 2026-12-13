import { Controller, Get, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ReportsService } from './reports.service';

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
    res.setHeader('Content-Disposition', 'attachment; filename="articles-report.csv"');
    res.send(csv);
  }

  @Get('export/xlsx')
  @RequirePermissions('reports:view')
  async exportXlsx(@TenantId() tenantId: string, @Res() res: Response) {
    const buf = await this.reports.exportArticlesXlsx(tenantId!);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="articles-report.xlsx"');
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
