import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import {
  AutoAssignRandomDto,
  BulkDecisionDto,
  BulkInviteReviewersDto,
  CreateReviewFormDto,
  DeclareCoiDto,
  EditorialDecisionDto,
  InviteReviewerDto,
  PairSecondReviewerDto,
  RespondInvitationDto,
  SaveReviewDraftDto,
  SendTieBreakerDto,
  SubmitReviewDto,
} from './reviews.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, TenantGuard)
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('forms')
  listForms(@TenantId() tenantId: string) {
    return this.reviews.listForms(tenantId!);
  }

  @Post('forms')
  @RequirePermissions('forms:manage')
  createForm(@TenantId() tenantId: string, @Body() dto: CreateReviewFormDto) {
    return this.reviews.createForm(tenantId!, dto);
  }

  @Post('articles/:articleId/invite')
  @RequirePermissions('review:invite')
  inviteReviewer(
    @TenantId() tenantId: string,
    @Param('articleId') articleId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: InviteReviewerDto,
  ) {
    return this.reviews.inviteReviewer(tenantId!, articleId, dto, userId);
  }

  @Post('invitations/:invitationId/respond')
  @RequirePermissions('review:submit')
  respondInvitation(
    @TenantId() tenantId: string,
    @Param('invitationId') invitationId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: RespondInvitationDto,
  ) {
    return this.reviews.respondToInvitation(tenantId!, invitationId, userId, dto);
  }

  @Post('articles/:articleId/coi')
  declareCoi(
    @TenantId() tenantId: string,
    @Param('articleId') articleId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: DeclareCoiDto,
  ) {
    return this.reviews.declareCoi(tenantId!, articleId, userId, dto);
  }

  @Get('my-workspace')
  @RequirePermissions('review:submit')
  getMyWorkspace(@TenantId() tenantId: string, @CurrentUser('userId') userId: string) {
    return this.reviews.getMyReviewerWorkspace(tenantId!, userId);
  }

  @Post('assignments/:assignmentId/submit')
  @RequirePermissions('review:submit')
  submitReview(
    @TenantId() tenantId: string,
    @Param('assignmentId') assignmentId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: SubmitReviewDto,
  ) {
    return this.reviews.submitReview(tenantId!, assignmentId, userId, dto);
  }

  @Get('articles/:articleId')
  getArticleReviews(
    @TenantId() tenantId: string,
    @Param('articleId') articleId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.reviews.getArticleReviews(tenantId!, articleId, user);
  }

  @Post('articles/:articleId/decision')
  @RequirePermissions('article:decide')
  recordDecision(
    @TenantId() tenantId: string,
    @Param('articleId') articleId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: EditorialDecisionDto,
  ) {
    return this.reviews.recordEditorialDecision(tenantId!, articleId, userId, dto);
  }

  @Post('assignments/:assignmentId/extend')
  @RequirePermissions('review:invite')
  extendDueDate(
    @TenantId() tenantId: string,
    @Param('assignmentId') assignmentId: string,
    @Body('dueDate') dueDate: string,
  ) {
    return this.reviews.extendAssignmentDueDate(tenantId!, assignmentId, dueDate);
  }

  @Post('assignments/:assignmentId/remind')
  @RequirePermissions('review:invite')
  sendReminder(@TenantId() tenantId: string, @Param('assignmentId') assignmentId: string) {
    return this.reviews.sendReviewerReminder(tenantId!, assignmentId);
  }

  @Post('assignments/:assignmentId/draft')
  @RequirePermissions('review:submit')
  saveDraft(
    @TenantId() tenantId: string,
    @Param('assignmentId') assignmentId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: SaveReviewDraftDto,
  ) {
    return this.reviews.saveReviewDraft(tenantId!, assignmentId, userId, dto);
  }

  @Get('assignments/:assignmentId/draft')
  @RequirePermissions('review:submit')
  getDraft(
    @TenantId() tenantId: string,
    @Param('assignmentId') assignmentId: string,
    @CurrentUser('userId') userId: string,
  ) {
    return this.reviews.getReviewDraft(tenantId!, assignmentId, userId);
  }

  @Post(':reviewId/reopen')
  @RequirePermissions('article:decide')
  reopenReview(
    @TenantId() tenantId: string,
    @Param('reviewId') reviewId: string,
    @CurrentUser('userId') userId: string,
    @Body('reason') reason: string,
  ) {
    return this.reviews.reopenReview(tenantId!, reviewId, userId, reason || 'Reopened by editor');
  }

  @Get('decision-center')
  @RequirePermissions('article:view_all')
  getDecisionCenter(@TenantId() tenantId: string) {
    return this.reviews.getDecisionCenter(tenantId!);
  }

  @Post('decision-center/bulk-decision')
  @RequirePermissions('article:decide')
  bulkDecision(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: BulkDecisionDto,
  ) {
    return this.reviews.bulkDecision(tenantId!, userId, dto);
  }

  @Post('assignments/bulk')
  @RequirePermissions('review:invite')
  bulkInvite(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: BulkInviteReviewersDto,
  ) {
    return this.reviews.bulkInviteReviewers(tenantId!, userId, dto);
  }

  @Post('assignments/auto-random')
  @RequirePermissions('review:invite')
  autoAssignRandom(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: AutoAssignRandomDto,
  ) {
    return this.reviews.autoAssignRandomReviewers(tenantId!, userId, dto);
  }

  @Post('assignments/pair-second')
  @RequirePermissions('review:invite')
  pairSecondReviewer(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: PairSecondReviewerDto,
  ) {
    return this.reviews.pairSecondReviewer(tenantId!, userId, dto);
  }

  @Get('reviewer-activity')
  @RequirePermissions('article:view_all', 'review:invite')
  getReviewerActivity(@TenantId() tenantId: string) {
    return this.reviews.getReviewerActivityOverview(tenantId!);
  }

  @Post('assignments/tie-breaker')
  @RequirePermissions('review:invite')
  sendToTieBreaker(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: SendTieBreakerDto,
  ) {
    return this.reviews.sendToTieBreakerReviewer(tenantId!, userId, dto);
  }

  @Get('assignment-matrix')
  @RequirePermissions('review:invite')
  getAssignmentMatrix(@TenantId() tenantId: string) {
    return this.reviews.getAssignmentMatrix(tenantId!);
  }

  @Get('performance')
  @RequirePermissions('article:view_all')
  getPerformance(@TenantId() tenantId: string) {
    return this.reviews.getReviewerPerformanceStats(tenantId!);
  }

  @Get('pending-summary')
  @RequirePermissions('review:invite')
  getPendingSummary(@TenantId() tenantId: string) {
    return this.reviews.getPendingInvitationsSummary(tenantId!);
  }

  @Post('invitations/bulk-due-date')
  @RequirePermissions('review:invite')
  bulkUpdateDueDate(
    @TenantId() tenantId: string,
    @Body()
    dto: {
      newDueDate: string;
      fromDueDate?: string;
      reviewerId?: string;
      includeActiveAssignments?: boolean;
    },
  ) {
    return this.reviews.bulkUpdateDueDate(tenantId!, dto);
  }

  @Post('invitations/revoke')
  @RequirePermissions('review:invite')
  revokePendingInvitations(
    @TenantId() tenantId: string,
    @Body() dto: { invitationIds?: string[]; reviewerId?: string },
  ) {
    return this.reviews.revokePendingInvitations(tenantId!, dto);
  }

  @Post('invitations/:invitationId/revoke-one')
  @RequirePermissions('review:invite')
  revokeOneInvitation(
    @TenantId() tenantId: string,
    @Param('invitationId') invitationId: string,
  ) {
    return this.reviews.revokePendingInvitations(tenantId!, { invitationIds: [invitationId] });
  }

  @Post('invitations/accept-all')
  @RequirePermissions('review:invite')
  autoAcceptPendingInvitations(
    @TenantId() tenantId: string,
    @Body() dto: { reviewerId?: string },
  ) {
    return this.reviews.autoAcceptPendingInvitations(tenantId!, dto?.reviewerId);
  }

  @Post('invitations/reassign')
  @RequirePermissions('review:invite')
  reassignPendingInvitations(
    @TenantId() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Body()
    dto: {
      fromReviewerId: string;
      toReviewerIds: string[];
      newDueDate?: string;
    },
  ) {
    return this.reviews.reassignPendingInvitations(tenantId!, userId, dto);
  }
}
