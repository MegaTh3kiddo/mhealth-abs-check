import { Body, Controller, Delete, ForbiddenException, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RbacService } from './rbac.service';

class CreateRoleDto {
  @IsString() code: string;
  @IsString() name: string;
  @IsString() nameFa: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsArray() permissionIds?: string[];
}

class UpdateRolePermissionsDto {
  @IsArray() permissionIds: string[];
}

class AssignUserRoleDto {
  @IsString() userId: string;
  @IsString() roleId: string;
  @IsOptional() @IsString() tenantId?: string;
}

@ApiTags('RBAC')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('rbac')
export class RbacController {
  constructor(private readonly rbac: RbacService) {}

  @Get('permissions')
  @RequirePermissions('rbac:manage')
  listPermissions() {
    return this.rbac.listPermissions();
  }

  @Get('roles')
  @RequirePermissions('rbac:manage')
  listRoles() {
    return this.rbac.listRoles();
  }

  @Post('roles')
  @RequirePermissions('rbac:manage')
  createRole(@Body() dto: CreateRoleDto) {
    return this.rbac.createRole(dto);
  }

  @Put('roles/:roleId/permissions')
  @RequirePermissions('rbac:manage')
  updateRolePermissions(@Param('roleId') roleId: string, @Body() dto: UpdateRolePermissionsDto) {
    return this.rbac.updateRolePermissions(roleId, dto.permissionIds);
  }

  @Post('user-roles')
  @RequirePermissions('users:manage')
  assignUserRole(@Body() dto: AssignUserRoleDto, @CurrentUser() actor: AuthUser) {
    if (!actor.isSuperAdmin && !dto.tenantId) {
      throw new ForbiddenException('Only Super Admin can assign global roles');
    }
    return this.rbac.assignRoleToUser(dto.userId, dto.roleId, dto.tenantId ?? null, actor);
  }

  @Delete('user-roles/:id')
  @RequirePermissions('users:manage')
  revokeUserRole(@Param('id') id: string, @CurrentUser() actor: AuthUser) {
    return this.rbac.revokeUserRole(id, actor);
  }
}
