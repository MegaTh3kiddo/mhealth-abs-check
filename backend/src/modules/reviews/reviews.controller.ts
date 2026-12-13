import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { TenantId } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import {
  CreateReviewFormDto,
  DeclareCoiDto,
  EditorialDecisionDto,
  InviteReviewerDto,
  RespondInvitationDto,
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
    @Param('invitationId') invitationId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: RespondInvitationDto,
  ) {
    return this.reviews.respondToInvitation(invitationId, userId, dto);
  }

  @Post('articles/:articleId/coi')
  declareCoi(
    @Param('articleId') articleId: string,
    @CurrentUser('userId') userId: string,
    @Body() dto: DeclareCoiDto,
  ) {
    return this.reviews.declareCoi(articleId, userId, dto);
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
  extendDueDate(@Param('assignmentId') assignmentId: string, @Body('dueDate') dueDate: string) {
    return this.reviews.extendAssignmentDueDate(assignmentId, dueDate);
  }

  @Post('assignments/:assignmentId/remind')
  @RequirePermissions('review:invite')
  sendReminder(@Param('assignmentId') assignmentId: string) {
    return this.reviews.sendReviewerReminder(assignmentId);
  }
}
