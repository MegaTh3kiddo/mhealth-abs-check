import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEmail, IsInt, IsOptional, IsString, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { UsersService } from './users.service';

class CreateUserDto {
  @IsEmail() email: string;
  @IsOptional() @IsString() @MinLength(8) password?: string;
  @IsString() firstName: string;
  @IsString() lastName: string;
  @IsOptional() @IsString() firstNameFa?: string;
  @IsOptional() @IsString() lastNameFa?: string;
  @IsOptional() @IsString() university?: string;
  @IsOptional() @IsString() discipline?: string;
  @IsOptional() @IsString() roleCode?: string;
  @IsOptional() @IsInt() @Min(1) maxConcurrent?: number;
  @IsOptional() @IsString() tenantId?: string;
  @IsOptional() @IsBoolean() sendWelcomeEmail?: boolean;
}

class BulkUserItemDto {
  @IsEmail() email: string;
  @IsString() firstName: string;
  @IsString() lastName: string;
  @IsOptional() @IsString() firstNameFa?: string;
  @IsOptional() @IsString() lastNameFa?: string;
  @IsOptional() @IsString() university?: string;
  @IsOptional() @IsString() discipline?: string;
  @IsOptional() @IsString() roleCode?: string;
  @IsOptional() @IsString() @MinLength(8) password?: string;
}

class BulkCreateUsersDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BulkUserItemDto)
  users: BulkUserItemDto[];

  @IsOptional() @IsString() defaultRoleCode?: string;
  @IsOptional() @IsBoolean() sendWelcomeEmail?: boolean;
  @IsOptional() @IsString() tenantId?: string;
}

class UpdateProfileDto {
  @IsOptional() @IsString() firstName?: string;
  @IsOptional() @IsString() lastName?: string;
  @IsOptional() @IsString() firstNameFa?: string;
  @IsOptional() @IsString() lastNameFa?: string;
  @IsOptional() @IsString() university?: string;
  @IsOptional() @IsString() organizationName?: string;
  @IsOptional() @IsString() discipline?: string;
  @IsOptional() @IsArray() researchFields?: string[];
  @IsOptional() @IsString() orcid?: string;
  @IsOptional() @IsString() degree?: string;
  @IsOptional() @IsString() preferredLang?: string;
}

class SetActiveDto {
  @IsBoolean() isActive: boolean;
}

class AdminResetPasswordDto {
  @IsOptional() @IsString() password?: string;
  @IsOptional() @IsBoolean() sendEmail?: boolean;
}

class AdminUpdateUserDto extends UpdateProfileDto {
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsInt() @Min(1) maxAssignments?: number;
}

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  @RequirePermissions('users:manage')
  createUser(
    @Body() dto: CreateUserDto,
    @CurrentUser() actor: AuthUser,
    @TenantId() tenantId?: string,
  ) {
    return this.users.createUser({ ...dto, tenantId: dto.tenantId || tenantId }, actor);
  }

  @Post('bulk')
  @RequirePermissions('users:manage')
  bulkCreateUsers(
    @Body() dto: BulkCreateUsersDto,
    @CurrentUser() actor: AuthUser,
    @TenantId() tenantId?: string,
  ) {
    return this.users.bulkCreateUsers({ ...dto, tenantId: dto.tenantId || tenantId }, actor);
  }

  @Get()
  @RequirePermissions('users:manage')
  listUsers(@Query('search') search?: string, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.users.listUsers({
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Patch('me/profile')
  updateMyProfile(@CurrentUser('userId') userId: string, @Body() body: UpdateProfileDto) {
    return this.users.updateMyProfile(userId, body as Record<string, unknown>);
  }

  @Get(':id/overview')
  @RequirePermissions('users:manage')
  getUserOverview(@Param('id') id: string) {
    return this.users.getUserOverview(id);
  }

  @Patch(':id')
  @RequirePermissions('users:manage')
  adminUpdateUser(@Param('id') id: string, @Body() dto: AdminUpdateUserDto, @CurrentUser() actor: AuthUser) {
    return this.users.adminUpdateUser(id, dto, actor);
  }

  @Patch(':id/status')
  @RequirePermissions('users:manage')
  setUserActive(@Param('id') id: string, @Body() dto: SetActiveDto, @CurrentUser() actor: AuthUser) {
    return this.users.setUserActive(id, dto.isActive, actor);
  }

  @Post(':id/reset-password')
  @RequirePermissions('users:manage')
  adminResetPassword(
    @Param('id') id: string,
    @Body() dto: AdminResetPasswordDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.users.adminResetPassword(id, dto?.password, actor, Boolean(dto?.sendEmail));
  }

  @Get('reviewers')
  @UseGuards(TenantGuard)
  @RequirePermissions('review:invite')
  listReviewers(@TenantId() tenantId: string, @Query('search') search?: string) {
    return this.users.listReviewers(tenantId!, search);
  }
}
