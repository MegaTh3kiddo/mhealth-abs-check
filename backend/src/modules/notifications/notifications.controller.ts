import { Body, Controller, Get, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsInt, IsObject, IsOptional, IsString, Max, Min } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queue/queue.service';

class UpdateTemplateDto {
  @IsString() subject: string;
  @IsOptional() @IsString() subjectFa?: string;
  @IsString() bodyHtml: string;
  @IsOptional() @IsString() bodyFa?: string;
}

class UpdateSmtpConfigDto {
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsString() host?: string;
  @IsOptional() @IsInt() @Min(1) @Max(65535) port?: number;
  @IsOptional() @IsBoolean() secure?: boolean;
  @IsOptional() @IsString() user?: string;
  @IsOptional() @IsString() pass?: string;
  @IsOptional() @IsBoolean() clearPassword?: boolean;
  @IsOptional() @IsString() fromName?: string;
  @IsOptional() @IsString() fromEmail?: string;
  @IsOptional() @IsObject() events?: Record<string, boolean>;
}

class TestSmtpDto {
  @IsEmail() to: string;
}

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
  ) {}

  @Get()
  listMyNotifications(
    @CurrentUser('userId') userId: string,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
  ) {
    const take = Math.min(500, Math.max(1, Number(limit || 100)));
    const where: any = { userId };
    if (status === 'unread') where.isRead = false;
    else if (status === 'read') where.isRead = true;
    return this.prisma.notification.findMany({
      where,
      orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
      take,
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

  // Strictly SUPER_ADMIN (system:manage) SMTP & Email Log Controls
  @Get('smtp/config')
  @RequirePermissions('system:manage')
  getSmtpConfig() {
    return this.queue.getSmtpPublicConfig();
  }

  @Put('smtp/config')
  @RequirePermissions('system:manage')
  updateSmtpConfig(
    @Body() dto: UpdateSmtpConfigDto,
    @CurrentUser('userId') userId: string,
  ) {
    return this.queue.updateSmtpConfig(dto, userId);
  }

  @Post('smtp/test')
  @RequirePermissions('system:manage')
  testSmtp(
    @Body() dto: TestSmtpDto,
    @CurrentUser('userId') userId: string,
  ) {
    return this.queue.testSmtpConnection(dto.to, userId);
  }

  @Get('smtp/logs')
  @RequirePermissions('system:manage')
  listEmailLogs(
    @Query('status') status?: string,
    @Query('eventType') eventType?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
  ) {
    return this.queue.listEmailLogs({
      status: status || undefined,
      eventType: eventType || undefined,
      search: search || undefined,
      limit: limit ? Number(limit) : 100,
    });
  }

  @Post('smtp/logs/:id/retry')
  @RequirePermissions('system:manage')
  retryEmailLog(@Param('id') id: string) {
    return this.queue.retryEmailLog(id);
  }
}
