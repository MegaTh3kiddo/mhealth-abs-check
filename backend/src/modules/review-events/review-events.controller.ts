import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import {
  ApplyPresetDto,
  AssignStageDto,
  CompleteStageAssignmentDto,
  CreateReviewEventDto,
  CreateReviewStageDto,
} from './review-events.dto';
import { ReviewEventsService } from './review-events.service';

@ApiTags('Review Events & Stage Visibility')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
@Controller('review-events')
export class ReviewEventsController {
  constructor(private readonly events: ReviewEventsService) {}

  @Get()
  @RequirePermissions('forms:manage')
  listEvents(@TenantId() tenantId: string) {
    return this.events.listEvents(tenantId!);
  }

  @Post()
  @RequirePermissions('forms:manage')
  createEvent(@TenantId() tenantId: string, @Body() dto: CreateReviewEventDto) {
    return this.events.createEvent(tenantId!, dto);
  }

  @Post('presets')
  @RequirePermissions('forms:manage')
  applyPreset(@TenantId() tenantId: string, @Body() dto: ApplyPresetDto) {
    return this.events.applyPresetTemplate(tenantId!, dto);
  }

  @Patch(':eventId')
  @RequirePermissions('forms:manage')
  updateEvent(
    @TenantId() tenantId: string,
    @Param('eventId') eventId: string,
    @Body() dto: Partial<CreateReviewEventDto>,
  ) {
    return this.events.updateEvent(tenantId!, eventId, dto);
  }

  @Delete(':eventId')
  @RequirePermissions('forms:manage')
  deleteEvent(@TenantId() tenantId: string, @Param('eventId') eventId: string) {
    return this.events.deleteEvent(tenantId!, eventId);
  }

  @Get(':eventId/triggers')
  @RequirePermissions('forms:manage')
  listTriggers(@TenantId() tenantId: string, @Param('eventId') eventId: string) {
    return this.events.listEventTriggers(tenantId!, eventId);
  }

  @Post(':eventId/articles/:articleId/evaluate-triggers')
  @RequirePermissions('forms:manage')
  evaluateTriggers(
    @TenantId() tenantId: string,
    @Param('eventId') eventId: string,
    @Param('articleId') articleId: string,
  ) {
    return this.events.evaluateTriggersForArticle(tenantId!, eventId, articleId);
  }

  @Post(':eventId/stages')
  @RequirePermissions('forms:manage')
  addStage(
    @TenantId() tenantId: string,
    @Param('eventId') eventId: string,
    @Body() dto: CreateReviewStageDto,
  ) {
    return this.events.addStage(tenantId!, eventId, dto);
  }

  @Patch('stages/:stageId')
  @RequirePermissions('forms:manage')
  updateStage(
    @TenantId() tenantId: string,
    @Param('stageId') stageId: string,
    @Body() dto: Partial<CreateReviewStageDto>,
  ) {
    return this.events.updateStage(tenantId!, stageId, dto);
  }

  @Delete('stages/:stageId')
  @RequirePermissions('forms:manage')
  deleteStage(@TenantId() tenantId: string, @Param('stageId') stageId: string) {
    return this.events.deleteStage(tenantId!, stageId);
  }

  @Post('stages/:stageId/assign')
  @RequirePermissions('review:invite')
  assignStage(
    @TenantId() tenantId: string,
    @Param('stageId') stageId: string,
    @Body() dto: AssignStageDto,
  ) {
    return this.events.assignStage(tenantId!, stageId, dto);
  }

  @Get('assignees')
  @RequirePermissions('review:invite')
  listEligibleAssignees(@TenantId() tenantId: string) {
    return this.events.listEligibleAssignees(tenantId!);
  }

  @Get('my-tasks')
  @RequirePermissions('stage:check')
  getMyTasks(@TenantId() tenantId: string, @CurrentUser('userId') userId: string) {
    return this.events.getMyStageTasks(tenantId!, userId);
  }

  @Post('assignments/:assignmentId/complete')
  @RequirePermissions('stage:check')
  completeAssignment(
    @TenantId() tenantId: string,
    @Param('assignmentId') assignmentId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: CompleteStageAssignmentDto,
  ) {
    return this.events.completeStageAssignment(tenantId!, assignmentId, userId, dto);
  }
}
