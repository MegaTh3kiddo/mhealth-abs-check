import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsInt } from 'class-validator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { RemindersService } from './reminders.service';

class UpsertReminderRuleDto {
  @IsInt() daysOffset: number;
  @IsBoolean() isEnabled: boolean;
}

@ApiTags('Reminders & Deadlines')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
@Controller('reminders')
export class RemindersController {
  constructor(
    private readonly reminders: RemindersService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('rules')
  @RequirePermissions('tenant:manage')
  listRules(@TenantId() tenantId: string) {
    return this.prisma.reminderRule.findMany({ where: { tenantId } });
  }

  @Put('rules/:eventType')
  @RequirePermissions('tenant:manage')
  upsertRule(
    @TenantId() tenantId: string,
    @Param('eventType') eventType: string,
    @Body() dto: UpsertReminderRuleDto,
  ) {
    return this.prisma.reminderRule.upsert({
      where: { tenantId_eventType: { tenantId: tenantId!, eventType } },
      update: { daysOffset: dto.daysOffset, isEnabled: dto.isEnabled },
      create: { tenantId: tenantId!, eventType, daysOffset: dto.daysOffset, isEnabled: dto.isEnabled },
    });
  }

  @Get('logs')
  @RequirePermissions('tenant:manage')
  listLogs(@TenantId() tenantId: string) {
    return this.prisma.reminderLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Post('run-sweep')
  @RequirePermissions('tenant:manage')
  runSweep(@TenantId() tenantId: string) {
    return this.reminders.runSweepForTenant(tenantId!);
  }
}
