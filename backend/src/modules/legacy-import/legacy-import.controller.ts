import { Controller, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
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
  @UseInterceptors(FileInterceptor('file'))
  importUploadedExcel(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.legacy.importExcelBuffer(tenantId!, userId, file.buffer);
  }
}
