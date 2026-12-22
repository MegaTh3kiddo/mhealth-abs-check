import { BadRequestException, Body, Controller, Get, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { LegacyImportService } from './legacy-import.service';

@ApiTags('Legacy MHealth Import')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
@Controller('legacy-import')
export class LegacyImportController {
  constructor(private readonly legacy: LegacyImportService) {}

  @Post('sync-rubric-forms')
  @RequirePermissions('forms:manage')
  syncRubricForms(@TenantId() tenantId: string) {
    return this.legacy.syncMHealthRubricForms(tenantId!);
  }

  @Post('import-static-excel')
  @RequirePermissions('tenant:manage')
  importStaticExcel(@TenantId() tenantId: string, @CurrentUser('userId') userId: string) {
    return this.legacy.importStaticOldExcel(tenantId!, userId);
  }

  @Post('import-excel')
  @RequirePermissions('tenant:manage')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  importUploadedExcel(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file || !file.buffer) throw new BadRequestException('Excel file is required');
    return this.legacy.importExcelBuffer(tenantId!, userId, file.buffer);
  }

  @Post('inspect')
  @RequirePermissions('tenant:manage')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  inspectExcel(@UploadedFile() file: Express.Multer.File) {
    if (!file || !file.buffer) throw new BadRequestException('Excel file is required');
    return this.legacy.inspectExcelBuffer(file.originalname, file.buffer);
  }

  @Post('execute')
  @RequirePermissions('tenant:manage')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 15 * 1024 * 1024 } }))
  executeMappedImport(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('sheetIndex') sheetIndex: string,
    @Body('headerRowIndex') headerRowIndex: string,
    @Body('columnMap') columnMapJson: string,
    @Body('duplicatePolicy') duplicatePolicy: 'SKIP' | 'UPDATE_METADATA' | 'ERROR',
    @Body('isDryRun') isDryRun: string,
  ) {
    if (!file || !file.buffer) throw new BadRequestException('Excel file is required');
    let parsedColumnMap: Record<string, number> = {};
    try {
      const raw = JSON.parse(columnMapJson || '{}');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error('Invalid columnMap');
      }
      parsedColumnMap = raw as Record<string, number>;
    } catch {
      throw new BadRequestException('Invalid columnMap JSON payload');
    }
    return this.legacy.executeMappedImport(tenantId!, userId, file.originalname, file.buffer, {
      sheetIndex: Number(sheetIndex || 0),
      headerRowIndex: Number(headerRowIndex || 1),
      columnMap: parsedColumnMap,
      duplicatePolicy: duplicatePolicy || 'SKIP',
      isDryRun: isDryRun === 'true',
    });
  }

  @Get('history')
  @RequirePermissions('tenant:manage')
  listHistory(@TenantId() tenantId: string) {
    return this.legacy.listImportHistory(tenantId!);
  }
}
