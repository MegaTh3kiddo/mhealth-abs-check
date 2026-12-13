import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { UsersService } from './users.service';

class SetActiveDto {
  @IsBoolean() isActive: boolean;
}

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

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
  updateMyProfile(@CurrentUser('userId') userId: string, @Body() body: Record<string, unknown>) {
    return this.users.updateMyProfile(userId, body);
  }

  @Patch(':id/status')
  @RequirePermissions('users:manage')
  setUserActive(@Param('id') id: string, @Body() dto: SetActiveDto) {
    return this.users.setUserActive(id, dto.isActive);
  }

  @Get('reviewers')
  @UseGuards(TenantGuard)
  @RequirePermissions('review:invite')
  listReviewers(@TenantId() tenantId: string, @Query('search') search?: string) {
    return this.users.listReviewers(tenantId!, search);
  }
}
