import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ReviewMode, TenantType } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString } from 'class-validator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { TenantsService } from './tenants.service';

class CreateTenantDto {
  @IsEnum(TenantType) type: TenantType;
  @IsString() slug: string;
  @IsString() name: string;
  @IsOptional() @IsString() nameFa?: string;
  @IsOptional() @IsEnum(ReviewMode) reviewMode?: ReviewMode;
  @IsOptional() @IsInt() defaultReviewDays?: number;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() submissionDeadline?: string;
}

class UpdateTenantDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() nameFa?: string;
  @IsOptional() @IsEnum(ReviewMode) reviewMode?: ReviewMode;
  @IsOptional() @IsInt() defaultReviewDays?: number;
  @IsOptional() @IsBoolean() aiAssistantEnabled?: boolean;
  @IsOptional() @IsBoolean() publicResultLookupEnabled?: boolean;
  @IsOptional() @IsString() primaryColor?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() submissionDeadline?: string;
}

class CreateCategoryDto {
  @IsString() name: string;
  @IsOptional() @IsString() nameFa?: string;
  @IsString() slug: string;
}

@ApiTags('Tenants')
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  @Get()
  listPublicTenants() {
    return this.tenants.listPublicTenants();
  }

  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @ApiBearerAuth()
  @RequirePermissions('tenant:manage')
  createTenant(@Body() dto: CreateTenantDto) {
    return this.tenants.createTenant(dto);
  }

  @Patch(':tenantId')
  @UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
  @ApiBearerAuth()
  @RequirePermissions('tenant:manage')
  updateTenant(@Param('tenantId') tenantId: string, @Body() dto: UpdateTenantDto) {
    return this.tenants.updateTenantSettings(tenantId, dto);
  }

  @Get(':tenantId/categories')
  listCategories(@Param('tenantId') tenantId: string) {
    return this.tenants.listCategories(tenantId);
  }

  @Post(':tenantId/categories')
  @UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
  @ApiBearerAuth()
  @RequirePermissions('tenant:manage')
  createCategory(@Param('tenantId') tenantId: string, @Body() dto: CreateCategoryDto) {
    return this.tenants.createCategory(tenantId, dto);
  }
}
