import { Controller, Get, Param, Patch, Body, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PrismaService } from '../../prisma/prisma.service';

class UpdateTemplateDto {
  @IsString() subject: string;
  @IsOptional() @IsString() subjectFa?: string;
  @IsString() bodyHtml: string;
  @IsOptional() @IsString() bodyFa?: string;
}

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  listMyNotifications(@CurrentUser('userId') userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  @Patch(':id/read')
  markRead(@CurrentUser('userId') userId: string, @Param('id') id: string) {
    return this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true, readAt: new Date() },
    });
  }

  @Patch('read-all')
  markAllRead(@CurrentUser('userId') userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
  }

  @Get('templates')
  @UseGuards(TenantGuard)
  @RequirePermissions('templates:manage')
  listTemplates(@TenantId() tenantId: string) {
    return this.prisma.emailTemplate.findMany({
      where: { OR: [{ tenantId }, { tenantId: null }] },
      orderBy: { code: 'asc' },
    });
  }

  @Put('templates/:code')
  @UseGuards(TenantGuard)
  @RequirePermissions('templates:manage')
  async upsertTemplate(
    @TenantId() tenantId: string,
    @Param('code') code: string,
    @Body() dto: UpdateTemplateDto,
  ) {
    const existing = await this.prisma.emailTemplate.findFirst({ where: { tenantId, code } });
    if (existing) {
      return this.prisma.emailTemplate.update({ where: { id: existing.id }, data: dto });
    }
    return this.prisma.emailTemplate.create({
      data: { tenantId, code, ...dto },
    });
  }
}
