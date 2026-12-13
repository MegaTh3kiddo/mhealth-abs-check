import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ArticleStatus,
  DecisionType,
  InvitationStatus,
  ReviewMode,
} from '@prisma/client';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queue/queue.service';
import {
  CreateReviewFormDto,
  DeclareCoiDto,
  EditorialDecisionDto,
  InviteReviewerDto,
  RespondInvitationDto,
  SubmitReviewDto,
} from './reviews.dto';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
  ) {}

  listForms(tenantId: string) {
    return this.prisma.reviewForm.findMany({
      where: { tenantId, isActive: true },
      include: { questions: { orderBy: { order: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createForm(tenantId: string, dto: CreateReviewFormDto) {
    if (dto.isDefault) {
      await this.prisma.reviewForm.updateMany({
        where: { tenantId },
        data: { isDefault: false },
      });
    }
    return this.prisma.reviewForm.create({
      data: {
        tenantId,
        name: dto.name,
        nameFa: dto.nameFa,
        scaleMax: dto.scaleMax || 5,
        isDefault: Boolean(dto.isDefault),
        questions: {
          create: dto.questions.map((q) => ({
            order: q.order,
            label: q.label,
            labelFa: q.labelFa,
            type: q.type,
            options: q.options || [],
            weight: q.weight ?? 1,
            isRequired: q.isRequired ?? true,
          })),
        },
      },
      include: { questions: { orderBy: { order: 'asc' } } },
    });
  }

  async inviteReviewer(tenantId: string, articleId: string, dto: InviteReviewerDto, actorId: string) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, tenantId },
      include: { tenant: true },
    });
    if (!article) throw new NotFoundException('Article not found');

    const reviewer = await this.prisma.user.findUnique({ where: { id: dto.reviewerId } });
    if (!reviewer) throw new NotFoundException('Reviewer not found');

    const roundNumber = Math.max(1, article.currentRoundNumber || 1);
    const round = await this.prisma.reviewRound.upsert({
      where: { articleId_roundNumber: { articleId, roundNumber } },
      update: {},
      create: { articleId, roundNumber },
    });

    const dueDate = dto.dueDate
      ? new Date(dto.dueDate)
      : new Date(Date.now() + (article.tenant.defaultReviewDays || 14) * 86400000);

    const invitation = await this.prisma.reviewerInvitation.upsert({
      where: { roundId_reviewerId: { roundId: round.id, reviewerId: dto.reviewerId } },
      update: { status: InvitationStatus.PENDING, dueDate, respondedAt: null },
      create: {
        roundId: round.id,
        reviewerId: dto.reviewerId,
        dueDate,
        status: InvitationStatus.PENDING,
      },
    });

    if (
      ([ArticleStatus.AWAITING_REVIEWER_ASSIGNMENT, ArticleStatus.AWAITING_EDITOR_ASSIGNMENT] as ArticleStatus[]).includes(
        article.status,
      )
    ) {
      await this.prisma.article.update({
        where: { id: articleId },
        data: {
          currentRoundNumber: roundNumber,
          status: ArticleStatus.REVIEWER_INVITATION,
          statusHistory: {
            create: {
              fromStatus: article.status,
              toStatus: ArticleStatus.REVIEWER_INVITATION,
              changedById: actorId,
              note: `Reviewer invited (Round ${roundNumber})`,
            },
          },
        },
      });
    } else if (article.currentRoundNumber === 0) {
      await this.prisma.article.update({
        where: { id: articleId },
        data: { currentRoundNumber: roundNumber },
      });
    }

    await this.prisma.notification.create({
      data: {
        userId: dto.reviewerId,
        title: `Review Invitation: ${article.trackingCode}`,
        titleFa: `دعوت به داوری مقاله ${article.trackingCode}`,
        body: `You have been invited to review "${article.title}".`,
        link: `/reviewer`,
      },
    });

    await this.queue.enqueueEmail({
      to: reviewer.email,
      subject: `Review Invitation: ${article.trackingCode}`,
      html: `<p>You are invited to review <b>${article.title}</b>. Due date: ${dueDate.toISOString().slice(0, 10)}</p>`,
    });

    return invitation;
  }

  async respondToInvitation(invitationId: string, reviewerId: string, dto: RespondInvitationDto) {
    const invitation = await this.prisma.reviewerInvitation.findUnique({
      where: { id: invitationId },
      include: { round: { include: { article: true } } },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.reviewerId !== reviewerId) throw new ForbiddenException('Not your invitation');

    const status = dto.accept ? InvitationStatus.ACCEPTED : InvitationStatus.DECLINED;
    const updated = await this.prisma.reviewerInvitation.update({
      where: { id: invitationId },
      data: {
        status,
        respondedAt: new Date(),
        declineNote: dto.accept ? null : dto.declineNote,
      },
    });

    if (dto.accept) {
      await this.prisma.reviewAssignment.upsert({
        where: { roundId_reviewerId: { roundId: invitation.roundId, reviewerId } },
        update: { isReplaced: false, dueDate: invitation.dueDate },
        create: {
          roundId: invitation.roundId,
          reviewerId,
          dueDate: invitation.dueDate,
        },
      });

      const art = invitation.round.article;
      if (art.status === ArticleStatus.REVIEWER_INVITATION) {
        await this.prisma.article.update({
          where: { id: art.id },
          data: {
            status: ArticleStatus.UNDER_REVIEW,
            statusHistory: {
              create: {
                fromStatus: art.status,
                toStatus: ArticleStatus.UNDER_REVIEW,
                changedById: reviewerId,
                note: 'Reviewer accepted invitation',
              },
            },
          },
        });
      }
    }

    return updated;
  }

  async declareCoi(articleId: string, userId: string, dto: DeclareCoiDto) {
    return this.prisma.conflictOfInterest.upsert({
      where: { articleId_userId: { articleId, userId } },
      update: { declared: dto.declared, reason: dto.reason },
      create: { articleId, userId, declared: dto.declared, reason: dto.reason },
    });
  }

  async getMyReviewerWorkspace(tenantId: string, reviewerId: string) {
    const [invitations, assignments] = await Promise.all([
      this.prisma.reviewerInvitation.findMany({
        where: { reviewerId, round: { article: { tenantId } } },
        include: {
          round: {
            include: {
              article: {
                select: { id: true, trackingCode: true, title: true, titleFa: true, abstract: true, status: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.reviewAssignment.findMany({
        where: { reviewerId, isReplaced: false, round: { article: { tenantId } } },
        include: {
          review: true,
          round: {
            include: {
              article: {
                select: { id: true, trackingCode: true, title: true, titleFa: true, abstract: true, status: true },
              },
            },
          },
        },
        orderBy: { dueDate: 'asc' },
      }),
    ]);

    return { invitations, assignments };
  }

  async submitReview(tenantId: string, assignmentId: string, reviewerId: string, dto: SubmitReviewDto) {
    const assignment = await this.prisma.reviewAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        round: { include: { article: true, assignments: true } },
        review: true,
      },
    });
    if (!assignment || assignment.round.article.tenantId !== tenantId) {
      throw new NotFoundException('Review assignment not found');
    }
    if (assignment.reviewerId !== reviewerId) {
      throw new ForbiddenException('Not your review assignment');
    }
    if (assignment.review) {
      throw new BadRequestException('Review already submitted for this assignment');
    }

    const form = await this.prisma.reviewForm.findFirst({
      where: { id: dto.formId, tenantId },
      include: { questions: true },
    });
    if (!form) throw new NotFoundException('Review form not found');

    // Calculate weighted score
    const qMap = new Map(form.questions.map((q) => [q.id, q]));
    let totalWeight = 0;
    let weightedSum = 0;
    for (const ans of dto.answers) {
      const q = qMap.get(ans.questionId);
      if (q && typeof ans.numericValue === 'number') {
        weightedSum += ans.numericValue * (q.weight || 1);
        totalWeight += q.weight || 1;
      }
    }
    const weightedScore = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) / 100 : null;

    const review = await this.prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          assignmentId,
          roundId: assignment.roundId,
          reviewerId,
          formId: form.id,
          recommendation: dto.recommendation,
          weightedScore,
          commentsForAuthor: dto.commentsForAuthor,
          confidentialComments: dto.confidentialComments,
          answers: {
            create: dto.answers.map((a) => ({
              questionId: a.questionId,
              textValue: a.textValue,
              numericValue: a.numericValue,
            })),
          },
        },
        include: { answers: true },
      });

      await tx.reviewAssignment.update({
        where: { id: assignmentId },
        data: { completedAt: new Date() },
      });

      const pendingCount = await tx.reviewAssignment.count({
        where: { roundId: assignment.roundId, isReplaced: false, completedAt: null },
      });
      if (pendingCount === 0) {
        await tx.reviewRound.update({
          where: { id: assignment.roundId },
          data: { completedAt: new Date() },
        });
        await tx.article.update({
          where: { id: assignment.round.articleId },
          data: {
            status: ArticleStatus.AWAITING_DECISION,
            statusHistory: {
              create: {
                fromStatus: assignment.round.article.status,
                toStatus: ArticleStatus.AWAITING_DECISION,
                changedById: reviewerId,
                note: 'All assigned reviews completed',
              },
            },
          },
        });
      }

      return created;
    });

    return review;
  }

  async getArticleReviews(tenantId: string, articleId: string, user: AuthUser) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, tenantId },
      include: { tenant: true },
    });
    if (!article) throw new NotFoundException('Article not found');

    const isEditorialOrAdmin =
      user.isSuperAdmin ||
      (user.permissions || []).includes('article:view_all') ||
      article.assignedEditorId === user.userId;
    const isSubmitter = article.submitterId === user.userId;

    if (!isEditorialOrAdmin && !isSubmitter) {
      throw new ForbiddenException('Not authorized to view article reviews');
    }

    const reviews = await this.prisma.review.findMany({
      where: { round: { articleId } },
      include: {
        round: true,
        reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
        answers: { include: { question: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });

    if (isSubmitter && !isEditorialOrAdmin) {
      const hideReviewerIdentity = article.tenant.reviewMode !== ReviewMode.OPEN;
      return reviews.map((r, idx) => ({
        ...r,
        confidentialComments: undefined,
        reviewer: hideReviewerIdentity ? { id: `reviewer-${idx + 1}`, firstName: 'Reviewer', lastName: `#${idx + 1}` } : r.reviewer,
      }));
    }

    return reviews;
  }

  async recordEditorialDecision(tenantId: string, articleId: string, userId: string, dto: EditorialDecisionDto) {
    const article = await this.prisma.article.findFirst({
      where: { id: articleId, tenantId },
      include: { submitter: true },
    });
    if (!article) throw new NotFoundException('Article not found');

    const statusMap: Record<DecisionType, ArticleStatus> = {
      ACCEPT: ArticleStatus.ACCEPTED,
      MINOR_REVISION: ArticleStatus.MINOR_REVISION,
      MAJOR_REVISION: ArticleStatus.MAJOR_REVISION,
      REJECT: ArticleStatus.REJECTED,
    };
    const nextStatus = statusMap[dto.decision];

    const result = await this.prisma.$transaction(async (tx) => {
      const decision = await tx.editorialDecision.create({
        data: {
          articleId,
          decidedById: userId,
          roundNumber: Math.max(1, article.currentRoundNumber),
          decision: dto.decision,
          rationale: dto.rationale,
        },
      });

      if (dto.decision === DecisionType.MINOR_REVISION || dto.decision === DecisionType.MAJOR_REVISION) {
        await tx.revisionRequest.create({
          data: {
            articleId,
            roundNumber: Math.max(1, article.currentRoundNumber),
            dueDate: dto.revisionDueDate ? new Date(dto.revisionDueDate) : null,
            notes: dto.rationale,
          },
        });
      }

      await tx.article.update({
        where: { id: articleId },
        data: {
          status: nextStatus,
          statusHistory: {
            create: {
              fromStatus: article.status,
              toStatus: nextStatus,
              changedById: userId,
              note: `Editorial Decision: ${dto.decision} - ${dto.rationale}`,
            },
          },
        },
      });

      return decision;
    });

    await this.prisma.notification.create({
      data: {
        userId: article.submitterId,
        title: `Editorial Decision: ${dto.decision}`,
        titleFa: `تصمیم نهایی هیئت تحریریه برای مقاله ${article.trackingCode}: ${dto.decision}`,
        body: dto.rationale,
        link: `/articles/${article.id}`,
      },
    });

    await this.queue.enqueueEmail({
      to: article.submitter.email,
      subject: `Editorial Decision for ${article.trackingCode}: ${dto.decision}`,
      html: `<p>Decision: <b>${dto.decision}</b></p><p>${dto.rationale}</p>`,
    });

    return result;
  }

  async extendAssignmentDueDate(assignmentId: string, newDueDate: string) {
    return this.prisma.reviewAssignment.update({
      where: { id: assignmentId },
      data: { dueDate: new Date(newDueDate) },
    });
  }

  async sendReviewerReminder(assignmentId: string) {
    const assignment = await this.prisma.reviewAssignment.findUniqueOrThrow({
      where: { id: assignmentId },
      include: { reviewer: true, round: { include: { article: true } } },
    });
    await this.prisma.reviewAssignment.update({
      where: { id: assignmentId },
      data: { remindedAt: new Date() },
    });
    await this.prisma.notification.create({
      data: {
        userId: assignment.reviewerId,
        title: `Review Reminder: ${assignment.round.article.trackingCode}`,
        titleFa: `یادآوری مهلت داوری مقاله ${assignment.round.article.trackingCode}`,
        body: `Your review is due on ${assignment.dueDate.toISOString().slice(0, 10)}.`,
        link: `/reviewer`,
      },
    });
    await this.queue.enqueueEmail({
      to: assignment.reviewer.email,
      subject: `Reminder: Review due for ${assignment.round.article.trackingCode}`,
      html: `<p>Please complete your review for <b>${assignment.round.article.title}</b>.</p>`,
    });
    return { reminded: true };
  }
}
