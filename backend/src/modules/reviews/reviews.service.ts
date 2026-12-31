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
import { AuthUser, hasTenantPermission } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { QueueService } from '../../queue/queue.service';
import {
  BulkDecisionDto,
  BulkInviteReviewersDto,
  CreateReviewFormDto,
  DeclareCoiDto,
  EditorialDecisionDto,
  InviteReviewerDto,
  RespondInvitationDto,
  SaveReviewDraftDto,
  SubmitReviewDto,
} from './reviews.dto';
import { calculateReviewScores, computeAggregateStats } from './scoring.util';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
  ) {}

  async listForms(tenantId: string) {
    const forms = await this.prisma.reviewForm.findMany({
      where: { tenantId, isActive: true },
      include: { questions: { orderBy: [{ order: 'asc' }] } },
      orderBy: { createdAt: 'desc' },
    });
    const specialized = forms.filter(
      (f) =>
        !(f.nameFa || '').includes('فرم استاندارد داوری علمی مقالات') &&
        !(f.name || '').toLowerCase().includes('standard scientific review form'),
    );
    const chosen = specialized.length > 0 ? specialized : forms;
    const STUDY_ORDER: Record<string, number> = {
      original: 1,
      interim_report: 2,
      meta_analysis: 3,
      systematic_review: 4,
      scoping_review: 5,
      engineering_ai: 6,
    };
    return chosen
      .sort((a, b) => (STUDY_ORDER[a.studyType || ''] ?? 99) - (STUDY_ORDER[b.studyType || ''] ?? 99))
      .map((f) => ({
        ...f,
        questions: [...f.questions].sort((a, b) => Number(a.order) - Number(b.order)),
      }));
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
      include: { tenant: true, authors: { select: { email: true } } },
    });
    if (!article) throw new NotFoundException('Article not found');

    const reviewer = await this.prisma.user.findUnique({ where: { id: dto.reviewerId } });
    if (!reviewer) throw new NotFoundException('Reviewer not found');

    // Strict Conflict-of-Interest / Self-review guard
    const reviewerEmail = (reviewer.email || '').trim().toLowerCase();
    const authorEmails = new Set(article.authors.map((a) => (a.email || '').trim().toLowerCase()).filter(Boolean));
    if (article.submitterId === dto.reviewerId || (reviewerEmail && authorEmails.has(reviewerEmail))) {
      throw new BadRequestException(
        `تعارض منافع: داور (${reviewer.firstNameFa || reviewer.firstName} ${reviewer.lastNameFa || reviewer.lastName}) نویسنده یا ارسال‌کننده مقاله ${article.trackingCode} است و نمی‌تواند داور آن باشد / Conflict of interest: reviewer is an author or submitter of article ${article.trackingCode}`,
      );
    }
    const declaredCoi = await this.prisma.conflictOfInterest.findUnique({
      where: { articleId_userId: { articleId, userId: dto.reviewerId } },
    });
    if (declaredCoi?.declared) {
      throw new BadRequestException(
        `تعارض منافع ثبت‌شده: داور برای مقاله ${article.trackingCode} تعارض منافع اعلام کرده است / Declared conflict of interest for article ${article.trackingCode}`,
      );
    }

    const roundNumber = Math.max(1, article.currentRoundNumber || 1);
    const round = await this.prisma.reviewRound.upsert({
      where: { articleId_roundNumber: { articleId, roundNumber } },
      update: {},
      create: { articleId, roundNumber },
    });

    const existingAssignment = await this.prisma.reviewAssignment.findUnique({
      where: { roundId_reviewerId: { roundId: round.id, reviewerId: dto.reviewerId } },
      include: { review: { select: { id: true } } },
    });
    if (existingAssignment?.review) {
      throw new BadRequestException(
        `این داور قبلاً داوری مقاله ${article.trackingCode} را در دور ${roundNumber} ثبت کرده است / Reviewer already submitted a review for ${article.trackingCode}`,
      );
    }

    const dueDate = dto.dueDate
      ? new Date(dto.dueDate)
      : new Date(Date.now() + (article.tenant.defaultReviewDays || 14) * 86400000);

    const invitation = await this.prisma.reviewerInvitation.upsert({
      where: { roundId_reviewerId: { roundId: round.id, reviewerId: dto.reviewerId } },
      update: {
        status: InvitationStatus.PENDING,
        dueDate,
        respondedAt: null,
        declineNote: null,
        isOutOfScope: false,
        preferredChecklistDomain: null,
        assignmentRole: dto.assignmentRole || 'PRIMARY',
        canSeeAiResults: Boolean(dto.canSeeAiResults),
        canSeePriorHumanReviews: Boolean(dto.canSeePriorHumanReviews),
        assignmentNote: dto.assignmentNote ?? null,
      },
      create: {
        roundId: round.id,
        reviewerId: dto.reviewerId,
        dueDate,
        status: InvitationStatus.PENDING,
        assignmentRole: dto.assignmentRole || 'PRIMARY',
        canSeeAiResults: Boolean(dto.canSeeAiResults),
        canSeePriorHumanReviews: Boolean(dto.canSeePriorHumanReviews),
        assignmentNote: dto.assignmentNote ?? null,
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

  async respondToInvitation(tenantId: string, invitationId: string, reviewerId: string, dto: RespondInvitationDto) {
    const invitation = await this.prisma.reviewerInvitation.findUnique({
      where: { id: invitationId },
      include: { round: { include: { article: true } } },
    });
    if (!invitation || invitation.round.article.tenantId !== tenantId) {
      throw new NotFoundException('Invitation not found');
    }
    if (invitation.reviewerId !== reviewerId) throw new ForbiddenException('Not your invitation');

    const status = dto.accept ? InvitationStatus.ACCEPTED : InvitationStatus.DECLINED;
    const isOutOfScope = !dto.accept && Boolean(dto.isOutOfScope);
    const preferredDomain =
      dto.accept && (dto.preferredChecklistDomain === 'ENGINEERING' || dto.preferredChecklistDomain === 'MEDICAL')
        ? dto.preferredChecklistDomain
        : null;
    const updated = await this.prisma.reviewerInvitation.update({
      where: { id: invitationId },
      data: {
        status,
        respondedAt: new Date(),
        declineNote: dto.accept ? null : dto.declineNote,
        isOutOfScope,
        ...(preferredDomain ? { preferredChecklistDomain: preferredDomain } : {}),
      },
    });

    if (isOutOfScope) {
      const art = invitation.round.article;
      const reason = (dto.declineNote || 'عدم ارتباط مقاله با محور کنگره').trim();
      await this.prisma.article.update({
        where: { id: art.id },
        data: {
          isOutOfScope: true,
          outOfScopeReason: reason,
          statusHistory: {
            create: {
              fromStatus: art.status,
              toStatus: art.status,
              changedById: reviewerId,
              note: `اعلام عدم ارتباط با محور کنگره در مرحله دعوت‌نامه: ${reason}`,
            },
          },
        },
      });
      await this.prisma.auditLog.create({
        data: {
          tenantId,
          userId: reviewerId,
          action: 'INVITATION_FLAGGED_OUT_OF_SCOPE',
          entityType: 'Article',
          entityId: art.id,
          metadata: { invitationId, reason },
        },
      });
    }

    if (dto.accept) {
      await this.prisma.reviewAssignment.upsert({
        where: { roundId_reviewerId: { roundId: invitation.roundId, reviewerId } },
        update: {
          isReplaced: false,
          dueDate: invitation.dueDate,
          assignmentRole: invitation.assignmentRole,
          preferredChecklistDomain: preferredDomain || invitation.preferredChecklistDomain || null,
          canSeeAiResults: invitation.canSeeAiResults,
          canSeePriorHumanReviews: invitation.canSeePriorHumanReviews,
          assignmentNote: invitation.assignmentNote,
        },
        create: {
          roundId: invitation.roundId,
          reviewerId,
          dueDate: invitation.dueDate,
          assignmentRole: invitation.assignmentRole,
          preferredChecklistDomain: preferredDomain || invitation.preferredChecklistDomain || null,
          canSeeAiResults: invitation.canSeeAiResults,
          canSeePriorHumanReviews: invitation.canSeePriorHumanReviews,
          assignmentNote: invitation.assignmentNote,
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

  async declareCoi(tenantId: string, articleId: string, userId: string, dto: DeclareCoiDto) {
    const article = await this.prisma.article.findFirst({ where: { id: articleId, tenantId } });
    if (!article) throw new NotFoundException('Article not found');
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
                select: {
                  id: true,
                  trackingCode: true,
                  title: true,
                  titleFa: true,
                  abstract: true,
                  articleType: true,
                  keywords: { include: { keyword: { select: { term: true } } } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.reviewAssignment.findMany({
        where: { reviewerId, isReplaced: false, round: { article: { tenantId } } },
        include: {
          review: { include: { answers: true } },
          round: {
            include: {
              article: {
                select: {
                  id: true,
                  trackingCode: true,
                  title: true,
                  titleFa: true,
                  abstract: true,
                  articleType: true,
                  keywords: { include: { keyword: { select: { term: true } } } },
                },
              },
            },
          },
        },
        orderBy: { dueDate: 'asc' },
      }),
    ]);

    const enrichedAssignments = await Promise.all(
      assignments.map(async (asg) => {
        const articleId = asg.round.article.id;
        let priorAiEvaluation: any = null;
        let priorHumanReviews: any[] = [];

        if (asg.canSeeAiResults) {
          const latestAi = await this.prisma.aiEvaluation.findFirst({
            where: { tenantId, articleId },
            orderBy: { createdAt: 'desc' },
          });
          if (latestAi) {
            priorAiEvaluation = {
              id: latestAi.id,
              studyTypeKey: latestAi.studyTypeKey,
              rawScore: latestAi.rawScore,
              ceilingScore: latestAi.ceilingScore,
              percentage: latestAi.percentage,
              summaryJson: latestAi.summaryJson,
              criteriaScoresJson: latestAi.criteriaScoresJson,
              studyTypeCheck: (latestAi.rawResponseJson as any)?.study_type ?? null,
              createdAt: latestAi.createdAt,
            };
          }
        }

        if (asg.canSeePriorHumanReviews) {
          const otherReviews = await this.prisma.review.findMany({
            where: {
              round: { articleId },
              assignment: { reviewerId: { not: reviewerId } },
            },
            orderBy: { submittedAt: 'asc' },
          });
          priorHumanReviews = otherReviews.map((rev, idx) => ({
            anonymousLabel: `داور ${idx + 1}`,
            isInScope: rev.isInScope,
            outOfScopeReason: rev.outOfScopeReason,
            rawScore: rev.rawScore,
            maxPossibleScore: rev.maxPossibleScore,
            normalizedScore: rev.normalizedScore,
            recommendation: rev.recommendation,
            commentsForAuthor: rev.commentsForAuthor,
            confidentialComments: rev.confidentialComments,
            submittedAt: rev.submittedAt,
          }));
        }

        return {
          ...asg,
          priorAiEvaluation,
          priorHumanReviews,
        };
      }),
    );

    return { invitations, assignments: enrichedAssignments };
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

    const isInScope = dto.isInScope !== false;
    const outOfScopeReason = (dto.outOfScopeReason || '').trim();
    const commentsForAuthor = (dto.commentsForAuthor || '').trim();

    if (!isInScope && !outOfScopeReason) {
      throw new BadRequestException('لطفاً دلیل عدم ارتباط مقاله با محور کنگره را وارد کنید / Out-of-scope reason is required');
    }

    // Require comments for author only when rejecting or requesting revisions (in-scope)
    if (isInScope && dto.recommendation !== 'ACCEPT' && !commentsForAuthor) {
      throw new BadRequestException('Author comments are required when requesting revisions or rejecting an article');
    }

    const normalizedAnswers = (dto.answers || []).map((a) => ({
      questionId: a.questionId,
      textValue: a.textValue,
      numericValue: a.numericValue,
      isNotApplicable: Boolean(a.isNotApplicable ?? a.isNa),
    }));

    // Calculate raw, percentage, normalized, and weighted scores only for in-scope reviews
    const scoreSummary = isInScope
      ? calculateReviewScores(
          form.questions,
          normalizedAnswers,
          form.scaleMax,
          form.roundingDigits,
        )
      : null;

    const finalRecommendation = isInScope ? dto.recommendation : 'REJECT';
    const finalAuthorComments = !isInScope
      ? (commentsForAuthor || `رد مقاله به‌دلیل عدم ارتباط با محور کنگره: ${outOfScopeReason}`)
      : (commentsForAuthor || 'پذیرفته‌شده بدون توضیح اصلاحی.');

    const review = await this.prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          assignmentId,
          roundId: assignment.roundId,
          reviewerId,
          formId: form.id,
          recommendation: finalRecommendation as any,
          isInScope,
          outOfScopeReason: isInScope ? null : outOfScopeReason,
          weightedScore: scoreSummary?.weightedScore ?? null,
          rawScore: scoreSummary?.rawScore ?? null,
          maxPossibleScore: scoreSummary?.maxPossibleScore ?? null,
          percentageScore: scoreSummary?.percentageScore ?? null,
          normalizedScore: scoreSummary?.normalizedScore ?? null,
          isLocked: true,
          commentsForAuthor: finalAuthorComments,
          confidentialComments: dto.confidentialComments,
          answers: isInScope
            ? {
                create: normalizedAnswers.map((a) => ({
                  questionId: a.questionId,
                  textValue: a.textValue,
                  numericValue: a.numericValue,
                  isNotApplicable: a.isNotApplicable,
                })),
              }
            : undefined,
        },
        include: { answers: true },
      });

      await tx.reviewDraft.deleteMany({ where: { assignmentId } });

      await tx.reviewAssignment.update({
        where: { id: assignmentId },
        data: { completedAt: new Date() },
      });

      if (!isInScope) {
        await tx.article.update({
          where: { id: assignment.round.articleId },
          data: {
            isOutOfScope: true,
            outOfScopeReason,
            statusHistory: {
              create: {
                fromStatus: assignment.round.article.status,
                toStatus: assignment.round.article.status,
                changedById: reviewerId,
                note: `رد مقاله به‌دلیل عدم ارتباط با محور کنگره (ثبت توسط داور): ${outOfScopeReason}`,
              },
            },
          },
        });
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: reviewerId,
            action: 'REVIEW_FLAGGED_OUT_OF_SCOPE',
            entityType: 'Article',
            entityId: assignment.round.articleId,
            metadata: { reviewId: created.id, reason: outOfScopeReason },
          },
        });
      }

      const pendingCount = await tx.reviewAssignment.count({
        where: { roundId: assignment.roundId, isReplaced: false, completedAt: null },
      });
      const terminalOrDecided: ArticleStatus[] = [
        ArticleStatus.AWAITING_DECISION,
        ArticleStatus.ACCEPTED,
        ArticleStatus.REJECTED,
        ArticleStatus.WITHDRAWN,
        ArticleStatus.IN_PRODUCTION,
        ArticleStatus.PUBLISHED,
        ArticleStatus.ARCHIVED,
      ];
      if (pendingCount === 0) {
        await tx.reviewRound.update({
          where: { id: assignment.roundId },
          data: { completedAt: new Date() },
        });
        if (!terminalOrDecided.includes(assignment.round.article.status)) {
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
      hasTenantPermission(user, tenantId, 'article:view_all') ||
      article.assignedEditorId === user.userId;
    const isSubmitter = article.submitterId === user.userId;

    if (!isEditorialOrAdmin && !isSubmitter) {
      throw new ForbiddenException('Not authorized to view article reviews');
    }

    const reviews = await this.prisma.review.findMany({
      where: { round: { articleId } },
      include: {
        round: true,
        form: { select: { id: true, name: true, nameFa: true, studyType: true, maxScore: true } },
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
      ACCEPT_ORAL: ArticleStatus.ACCEPTED,
      ACCEPT_POSTER: ArticleStatus.ACCEPTED,
      ACCEPT_WITH_REVISION: ArticleStatus.MINOR_REVISION,
      MINOR_REVISION: ArticleStatus.MINOR_REVISION,
      MAJOR_REVISION: ArticleStatus.MAJOR_REVISION,
      REJECT: ArticleStatus.REJECTED,
      PENDING_COMMITTEE: ArticleStatus.AWAITING_DECISION,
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
          committeeDecision: dto.decision,
          ...(dto.decision !== DecisionType.REJECT && dto.decision !== DecisionType.PENDING_COMMITTEE
            ? { isOutOfScope: false, outOfScopeReason: null }
            : {}),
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

  async extendAssignmentDueDate(tenantId: string, assignmentId: string, newDueDate: string) {
    const existing = await this.prisma.reviewAssignment.findUnique({
      where: { id: assignmentId },
      include: { round: { include: { article: true } } },
    });
    if (!existing || existing.round.article.tenantId !== tenantId) {
      throw new NotFoundException('Assignment not found');
    }
    return this.prisma.reviewAssignment.update({
      where: { id: assignmentId },
      data: { dueDate: new Date(newDueDate) },
    });
  }

  async sendReviewerReminder(tenantId: string, assignmentId: string) {
    const assignment = await this.prisma.reviewAssignment.findUnique({
      where: { id: assignmentId },
      include: { reviewer: true, round: { include: { article: true } } },
    });
    if (!assignment || assignment.round.article.tenantId !== tenantId) {
      throw new NotFoundException('Assignment not found');
    }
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

  async saveReviewDraft(tenantId: string, assignmentId: string, reviewerId: string, dto: SaveReviewDraftDto) {
    const assignment = await this.prisma.reviewAssignment.findUnique({
      where: { id: assignmentId },
      include: { round: { include: { article: true } } },
    });
    if (!assignment || assignment.round.article.tenantId !== tenantId) {
      throw new NotFoundException('Assignment not found');
    }
    if (assignment.reviewerId !== reviewerId) throw new ForbiddenException('Not your assignment');

    return this.prisma.reviewDraft.upsert({
      where: { assignmentId },
      update: {
        formId: dto.formId,
        recommendation: dto.recommendation,
        isInScope: dto.isInScope !== false,
        outOfScopeReason: dto.isInScope === false ? dto.outOfScopeReason || null : null,
        commentsForAuthor: dto.commentsForAuthor,
        confidentialComments: dto.confidentialComments,
        answersJson: dto.answers as any,
      },
      create: {
        assignmentId,
        reviewerId,
        formId: dto.formId,
        recommendation: dto.recommendation,
        isInScope: dto.isInScope !== false,
        outOfScopeReason: dto.isInScope === false ? dto.outOfScopeReason || null : null,
        commentsForAuthor: dto.commentsForAuthor,
        confidentialComments: dto.confidentialComments,
        answersJson: dto.answers as any,
      },
    });
  }

  async getReviewDraft(tenantId: string, assignmentId: string, reviewerId: string) {
    const assignment = await this.prisma.reviewAssignment.findUnique({
      where: { id: assignmentId },
      include: { round: { include: { article: true } } },
    });
    if (!assignment || assignment.round.article.tenantId !== tenantId) {
      throw new NotFoundException('Assignment not found');
    }
    if (assignment.reviewerId !== reviewerId) throw new ForbiddenException('Not your assignment');
    return this.prisma.reviewDraft.findUnique({ where: { assignmentId } });
  }

  async reopenReview(tenantId: string, reviewId: string, actorId: string, reason: string) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
      include: { round: { include: { article: true } } },
    });
    if (!review || review.round.article.tenantId !== tenantId) {
      throw new NotFoundException('Review not found');
    }
    const updated = await this.prisma.review.update({
      where: { id: reviewId },
      data: { isLocked: false, reopenedById: actorId, reopenedReason: reason },
    });
    await this.prisma.auditLog.create({
      data: {
        tenantId,
        userId: actorId,
        action: 'REVIEW_REOPENED',
        entityType: 'Review',
        entityId: reviewId,
        metadata: { reason },
      },
    });
    return updated;
  }

  async getDecisionCenter(tenantId: string) {
    const articles = await this.prisma.article.findMany({
      where: { tenantId, status: { not: ArticleStatus.DRAFT } },
      include: {
        category: true,
        aiEvaluations: { orderBy: { createdAt: 'desc' }, take: 1, select: { percentage: true } },
        reviewRounds: {
          orderBy: { roundNumber: 'desc' },
          take: 1,
          include: {
            invitations: {
              select: {
                id: true,
                status: true,
                isOutOfScope: true,
                declineNote: true,
                reviewer: { select: { id: true, firstName: true, lastName: true, firstNameFa: true, lastNameFa: true } },
              },
            },
            assignments: {
              where: { isReplaced: false },
              include: {
                reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
              },
            },
            reviews: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return articles.map((a) => {
      const latestRound = a.reviewRounds[0];
      const assignments = latestRound?.assignments || [];
      const invitations = latestRound?.invitations || [];
      const reviews = latestRound?.reviews || [];
      const outOfScopeReviews = reviews.filter((r) => r.isInScope === false);
      const outOfScopeInvitations = invitations.filter((i) => i.isOutOfScope);
      const normalizedScores = reviews
        .filter((r) => r.isInScope !== false)
        .map((r) => r.normalizedScore ?? r.weightedScore)
        .filter((s): s is number => typeof s === 'number');
      const rawScores = reviews
        .filter((r) => r.isInScope !== false)
        .map((r) => r.rawScore)
        .filter((s): s is number => typeof s === 'number');

      const stats = computeAggregateStats(normalizedScores, 2);
      const rawStats = computeAggregateStats(rawScores, 2);

      return {
        id: a.id,
        trackingCode: a.trackingCode,
        title: a.title,
        titleFa: a.titleFa,
        category: a.category?.nameFa || a.category?.name || '-',
        studyType: a.studyTypeKey || a.articleType,
        scientificTrack: a.scientificTrack || '-',
        status: a.status,
        committeeDecision: a.committeeDecision || 'PENDING_COMMITTEE',
        isOutOfScope: Boolean(a.isOutOfScope || outOfScopeReviews.length > 0 || outOfScopeInvitations.length > 0),
        outOfScopeReason:
          a.outOfScopeReason ||
          outOfScopeReviews[0]?.outOfScopeReason ||
          outOfScopeInvitations[0]?.declineNote ||
          null,
        outOfScopeReviewsCount: outOfScopeReviews.length,
        outOfScopeInvitationsCount: outOfScopeInvitations.length,
        assignedReviewersCount: assignments.length,
        completedReviewsCount: reviews.length,
        assignedReviewers: assignments.map((as) => `${as.reviewer.firstName} ${as.reviewer.lastName}`),
        rawScoreAvg: rawStats.average,
        normalizedScoreAvg: stats.average,
        avgNormalizedScore: normalizedScores.length ? stats.average : null,
        aiScore: a.aiEvaluations?.[0]?.percentage ?? null,
        stats: { ...stats, scores: normalizedScores },
        recommendations: reviews.map((r) => r.recommendation),
        reviews: reviews.map((r) => {
          const asg = assignments.find((x) => x.reviewerId === r.reviewerId);
          const reviewerName = asg
            ? `${asg.reviewer.firstName} ${asg.reviewer.lastName}`.trim()
            : null;
          return {
            id: r.id,
            reviewerId: r.reviewerId,
            reviewerName,
            recommendation: r.recommendation,
            isInScope: r.isInScope,
            outOfScopeReason: r.outOfScopeReason,
            rawScore: r.rawScore,
            maxPossibleScore: r.maxPossibleScore,
            normalizedScore: r.normalizedScore,
          };
        }),
        invitations: invitations.map((i) => ({
          id: i.id,
          status: i.status,
          isOutOfScope: i.isOutOfScope,
          declineNote: i.declineNote,
        })),
      };
    });
  }

  async bulkDecision(tenantId: string, actorId: string, dto: BulkDecisionDto) {
    const results: string[] = [];
    for (const articleId of dto.articleIds) {
      await this.recordEditorialDecision(tenantId, articleId, actorId, {
        decision: dto.decision,
        rationale: dto.rationale,
      });
      results.push(articleId);
    }
    await this.prisma.auditLog.create({
      data: {
        tenantId,
        userId: actorId,
        action: 'BULK_EDITORIAL_DECISION',
        entityType: 'Article',
        metadata: { count: results.length, decision: dto.decision, articleIds: results },
      },
    });
    await this.prisma.batchJob.create({
      data: {
        tenantId,
        createdById: actorId,
        type: 'BULK_DECISION',
        title: `تصمیم گروهی کمیته علمی (${results.length} مقاله — ${dto.decision})`,
        status: 'COMPLETED',
        totalItems: results.length,
        processedItems: results.length,
        succeededItems: results.length,
        failedItems: 0,
        itemsJson: results.map((articleId) => ({ articleId, status: 'COMPLETED', decision: dto.decision })) as any,
        finishedAt: new Date(),
      },
    });
    return { updatedCount: results.length, decision: dto.decision };
  }

  async bulkInviteReviewers(tenantId: string, actorId: string, dto: BulkInviteReviewersDto) {
    const invited: Array<{ articleId: string; reviewerId: string; status: string; reason?: string }> = [];
    for (const articleId of dto.articleIds) {
      for (const reviewerId of dto.reviewerIds) {
        try {
          await this.inviteReviewer(tenantId, articleId, { reviewerId, dueDate: dto.dueDate }, actorId);
          invited.push({ articleId, reviewerId, status: 'invited' });
        } catch (err: any) {
          const msg = String(err?.message || 'Failed');
          const isCoi = msg.includes('تعارض منافع') || msg.toLowerCase().includes('conflict of interest');
          invited.push({ articleId, reviewerId, status: isCoi ? 'skipped_coi' : 'failed', reason: msg });
        }
      }
    }
    const succeededCount = invited.filter((x) => x.status === 'invited').length;
    const skippedCoiCount = invited.filter((x) => x.status === 'skipped_coi').length;
    await this.prisma.batchJob.create({
      data: {
        tenantId,
        createdById: actorId,
        type: 'BULK_ASSIGNMENT',
        title: `تخصیص گروهی داوران (${dto.articleIds.length} مقاله × ${dto.reviewerIds.length} داور)`,
        status: succeededCount === invited.length ? 'COMPLETED' : 'PARTIAL_FAILED',
        totalItems: invited.length,
        processedItems: invited.length,
        succeededItems: succeededCount,
        failedItems: invited.length - succeededCount,
        itemsJson: invited as any,
        finishedAt: new Date(),
      },
    });
    return { total: invited.length, invitedCount: succeededCount, skippedCoiCount, items: invited };
  }

  async autoAssignRandomReviewers(
    tenantId: string,
    actorId: string,
    dto: {
      articleIds?: string[];
      reviewerIds: string[];
      reviewersPerArticle?: number;
      onlyUnassigned?: boolean;
      dueDate?: string;
    },
  ) {
    const reviewerPool = Array.from(new Set(dto.reviewerIds || [])).filter(Boolean);
    if (reviewerPool.length === 0) throw new BadRequestException('Select at least one reviewer for random distribution');
    const perArticle = Math.max(1, Math.min(5, Number(dto.reviewersPerArticle || 1)));
    const onlyUnassigned = dto.onlyUnassigned !== false;

    const articles = await this.prisma.article.findMany({
      where: {
        tenantId,
        status: { not: ArticleStatus.DRAFT },
        ...(dto.articleIds && dto.articleIds.length > 0 ? { id: { in: dto.articleIds } } : {}),
      },
      include: {
        authors: { select: { email: true } },
        reviewRounds: {
          orderBy: { roundNumber: 'desc' },
          take: 1,
          include: {
            assignments: {
              where: { isReplaced: false },
              select: { reviewerId: true },
            },
            invitations: {
              where: { status: { in: [InvitationStatus.PENDING, InvitationStatus.ACCEPTED] } },
              select: { reviewerId: true },
            },
          },
        },
        conflicts: {
          where: { declared: true },
          select: { userId: true },
        },
      },
    });

    const reviewers = await this.prisma.user.findMany({
      where: { id: { in: reviewerPool } },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        _count: {
          select: {
            reviewAssignments: { where: { completedAt: null, isReplaced: false } },
            reviewerInvitations: { where: { status: InvitationStatus.PENDING } },
          },
        },
      },
    });
    if (reviewers.length === 0) throw new BadRequestException('No valid reviewers found');

    const loadMap = new Map<string, number>();
    const reviewerMap = new Map(reviewers.map((r) => [r.id, r]));
    for (const r of reviewers) loadMap.set(r.id, r._count.reviewAssignments + r._count.reviewerInvitations);

    // Fisher-Yates shuffle articles so distribution order is randomized
    const shuffledArticles = [...articles];
    for (let i = shuffledArticles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledArticles[i], shuffledArticles[j]] = [shuffledArticles[j], shuffledArticles[i]];
    }

    const results: Array<{
      articleId: string;
      trackingCode: string;
      title: string;
      reviewerId?: string;
      reviewerName?: string;
      status: string;
      error?: string;
    }> = [];

    for (const art of shuffledArticles) {
      const existingReviewerIds = new Set([
        ...(art.reviewRounds[0]?.assignments || []).map((a) => a.reviewerId),
        ...(art.reviewRounds[0]?.invitations || []).map((i) => i.reviewerId),
      ]);
      if (onlyUnassigned && existingReviewerIds.size >= perArticle) continue;

      const needed = Math.max(0, perArticle - existingReviewerIds.size);
      if (needed === 0) continue;

      const coiIds = new Set(art.conflicts.map((c) => c.userId));
      const authorEmails = new Set(art.authors.map((a) => (a.email || '').toLowerCase()));

      for (let slot = 0; slot < needed; slot++) {
        const eligible = reviewers.filter(
          (r) =>
            !existingReviewerIds.has(r.id) &&
            !coiIds.has(r.id) &&
            r.id !== art.submitterId &&
            !authorEmails.has((r.email || '').toLowerCase()),
        );
        if (eligible.length === 0) {
          results.push({
            articleId: art.id,
            trackingCode: art.trackingCode,
            title: art.titleFa || art.title,
            status: 'FAILED',
            error: 'No eligible conflict-free reviewer left',
          });
          break;
        }

        // Pick randomly among the least-loaded eligible reviewers (balanced + random)
        const minLoad = Math.min(...eligible.map((r) => loadMap.get(r.id) ?? 0));
        const leastLoaded = eligible.filter((r) => (loadMap.get(r.id) ?? 0) === minLoad);
        const chosen = leastLoaded[Math.floor(Math.random() * leastLoaded.length)];

        try {
          await this.inviteReviewer(tenantId, art.id, { reviewerId: chosen.id, dueDate: dto.dueDate }, actorId);
          existingReviewerIds.add(chosen.id);
          loadMap.set(chosen.id, (loadMap.get(chosen.id) ?? 0) + 1);
          const rObj = reviewerMap.get(chosen.id);
          const rName = `${rObj?.firstNameFa || rObj?.firstName || ''} ${rObj?.lastNameFa || rObj?.lastName || ''}`.trim() || chosen.email;
          results.push({
            articleId: art.id,
            trackingCode: art.trackingCode,
            title: art.titleFa || art.title,
            reviewerId: chosen.id,
            reviewerName: rName,
            status: 'COMPLETED',
          });
        } catch (err: any) {
          results.push({
            articleId: art.id,
            trackingCode: art.trackingCode,
            title: art.titleFa || art.title,
            reviewerId: chosen.id,
            status: 'FAILED',
            error: err?.message || 'Invite failed',
          });
        }
      }
    }

    const succeeded = results.filter((r) => r.status === 'COMPLETED').length;
    const failed = results.length - succeeded;

    const job = await this.prisma.batchJob.create({
      data: {
        tenantId,
        createdById: actorId,
        type: 'BULK_ASSIGNMENT',
        title: `توزیع تصادفی داوران بدون نمایش AI (${succeeded} تخصیص بین ${reviewers.length} داور)`,
        status: failed === 0 ? 'COMPLETED' : succeeded > 0 ? 'PARTIAL_FAILED' : 'FAILED',
        totalItems: results.length,
        processedItems: results.length,
        succeededItems: succeeded,
        failedItems: failed,
        itemsJson: results as any,
        finishedAt: new Date(),
      },
    });

    return {
      jobId: job.id,
      assignedCount: succeeded,
      failedCount: failed,
      reviewersUsed: reviewers.length,
      items: results,
    };
  }

  async sendToTieBreakerReviewer(
    tenantId: string,
    actorId: string,
    dto: {
      articleIds: string[];
      reviewerIds: string[];
      randomFromPool?: boolean;
      assignmentRole?: string;
      canSeeAiResults?: boolean;
      canSeePriorHumanReviews?: boolean;
      dueDate?: string;
      note?: string;
    },
  ) {
    const articleIds = Array.from(new Set(dto.articleIds || [])).filter(Boolean);
    const reviewerPool = Array.from(new Set(dto.reviewerIds || [])).filter(Boolean);
    if (articleIds.length === 0) throw new BadRequestException('Select at least one article');
    if (reviewerPool.length === 0) throw new BadRequestException('Select at least one reviewer');

    const role = dto.assignmentRole || 'THIRD_REVIEWER';
    const canSeeAi = Boolean(dto.canSeeAiResults);
    const canSeeHuman = Boolean(dto.canSeePriorHumanReviews);
    const randomFromPool = Boolean(dto.randomFromPool);

    const [articles, reviewers] = await Promise.all([
      this.prisma.article.findMany({
        where: { tenantId, id: { in: articleIds } },
        include: {
          authors: { select: { email: true } },
          conflicts: { where: { declared: true }, select: { userId: true } },
          reviewRounds: {
            include: {
              assignments: { where: { isReplaced: false }, select: { reviewerId: true } },
              invitations: { select: { reviewerId: true } },
            },
          },
        },
      }),
      this.prisma.user.findMany({
        where: { id: { in: reviewerPool } },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          firstNameFa: true,
          lastNameFa: true,
          _count: {
            select: {
              reviewAssignments: { where: { completedAt: null, isReplaced: false } },
            },
          },
        },
      }),
    ]);

    const loadMap = new Map<string, number>(reviewers.map((r) => [r.id, r._count.reviewAssignments]));
    const results: Array<{
      articleId: string;
      trackingCode: string;
      title: string;
      reviewerId?: string;
      reviewerName?: string;
      status: string;
      error?: string;
    }> = [];

    for (const art of articles) {
      const priorReviewerIds = new Set<string>();
      for (const rnd of art.reviewRounds) {
        rnd.assignments.forEach((a) => priorReviewerIds.add(a.reviewerId));
        rnd.invitations.forEach((i) => priorReviewerIds.add(i.reviewerId));
      }
      const coiIds = new Set(art.conflicts.map((c) => c.userId));
      const authorEmails = new Set(art.authors.map((a) => (a.email || '').toLowerCase()));

      const eligible = reviewers.filter(
        (r) =>
          !priorReviewerIds.has(r.id) &&
          !coiIds.has(r.id) &&
          r.id !== art.submitterId &&
          !authorEmails.has((r.email || '').toLowerCase()),
      );

      let chosenList = eligible;
      if (randomFromPool) {
        if (eligible.length > 0) {
          const minLoad = Math.min(...eligible.map((r) => loadMap.get(r.id) ?? 0));
          const leastLoaded = eligible.filter((r) => (loadMap.get(r.id) ?? 0) === minLoad);
          chosenList = [leastLoaded[Math.floor(Math.random() * leastLoaded.length)]];
        }
      }

      if (chosenList.length === 0) {
        results.push({
          articleId: art.id,
          trackingCode: art.trackingCode,
          title: art.titleFa || art.title,
          status: 'FAILED',
          error: 'No eligible new reviewer (already assigned or COI)',
        });
        continue;
      }

      for (const chosen of chosenList) {
        const rName = `${chosen.firstNameFa || chosen.firstName || ''} ${chosen.lastNameFa || chosen.lastName || ''}`.trim() || chosen.email;
        try {
          await this.inviteReviewer(
            tenantId,
            art.id,
            {
              reviewerId: chosen.id,
              dueDate: dto.dueDate,
              assignmentRole: role,
              canSeeAiResults: canSeeAi,
              canSeePriorHumanReviews: canSeeHuman,
              assignmentNote: dto.note,
            },
            actorId,
          );
          loadMap.set(chosen.id, (loadMap.get(chosen.id) ?? 0) + 1);
          results.push({
            articleId: art.id,
            trackingCode: art.trackingCode,
            title: art.titleFa || art.title,
            reviewerId: chosen.id,
            reviewerName: rName,
            status: 'COMPLETED',
          });
        } catch (err: any) {
          results.push({
            articleId: art.id,
            trackingCode: art.trackingCode,
            title: art.titleFa || art.title,
            reviewerId: chosen.id,
            reviewerName: rName,
            status: 'FAILED',
            error: err?.message || 'Invite failed',
          });
        }
      }
    }

    const succeeded = results.filter((r) => r.status === 'COMPLETED').length;
    const failed = results.length - succeeded;
    const visText = [
      canSeeAi ? 'AI مجاز' : 'AI مخفی',
      canSeeHuman ? 'نظرات قبلی مجاز' : 'نظرات قبلی مخفی',
    ].join('، ');

    const job = await this.prisma.batchJob.create({
      data: {
        tenantId,
        createdById: actorId,
        type: 'BULK_ASSIGNMENT',
        title: `ارسال به داور سوم / حل اختلاف (${succeeded} تخصیص — ${visText})`,
        status: failed === 0 ? 'COMPLETED' : succeeded > 0 ? 'PARTIAL_FAILED' : 'FAILED',
        totalItems: results.length,
        processedItems: results.length,
        succeededItems: succeeded,
        failedItems: failed,
        itemsJson: results as any,
        finishedAt: new Date(),
      },
    });

    return {
      jobId: job.id,
      assignedCount: succeeded,
      failedCount: failed,
      canSeeAiResults: canSeeAi,
      canSeePriorHumanReviews: canSeeHuman,
      items: results,
    };
  }

  async getAssignmentMatrix(tenantId: string) {
    const [articles, reviewers] = await Promise.all([
      this.prisma.article.findMany({
        where: { tenantId, status: { not: ArticleStatus.DRAFT } },
        select: {
          id: true,
          trackingCode: true,
          title: true,
          titleFa: true,
          articleType: true,
          status: true,
          submitterId: true,
          authors: {
            orderBy: { order: 'asc' },
            select: { order: true, firstName: true, lastName: true, email: true, isCorresponding: true },
          },
          reviewRounds: {
            orderBy: { roundNumber: 'desc' },
            take: 1,
            include: {
              assignments: {
                where: { isReplaced: false },
                include: {
                  reviewer: { select: { id: true, firstName: true, lastName: true, firstNameFa: true, lastNameFa: true } },
                  review: true,
                },
              },
              invitations: {
                where: { status: InvitationStatus.PENDING },
                include: {
                  reviewer: { select: { id: true, firstName: true, lastName: true, firstNameFa: true, lastNameFa: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.findMany({
        where: {
          isActive: true,
          userRoles: { some: { role: { code: 'REVIEWER' }, OR: [{ tenantId }, { tenantId: null }] } },
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          firstNameFa: true,
          lastNameFa: true,
          email: true,
          discipline: true,
          researchFields: true,
          reviewerProfile: true,
          reviewAssignments: {
            where: { completedAt: null, isReplaced: false, round: { article: { tenantId } } },
            select: { id: true },
          },
        },
      }),
    ]);

    return {
      articles,
      reviewers: reviewers.map((r) => ({
        ...r,
        activeWorkload: r.reviewAssignments.length,
        maxConcurrent: r.reviewerProfile?.maxConcurrent ?? 22,
      })),
    };
  }

  async getReviewerPerformanceStats(tenantId: string) {
    const reviewers = await this.prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: { some: { role: { code: 'REVIEWER' }, OR: [{ tenantId }, { tenantId: null }] } },
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        discipline: true,
        researchFields: true,
        reviewAssignments: {
          where: { isReplaced: false, round: { article: { tenantId } } },
          include: {
            review: true,
            round: {
              include: {
                article: {
                  select: {
                    id: true,
                    aiEvaluations: { orderBy: { createdAt: 'desc' }, take: 1, select: { percentage: true } },
                  },
                },
                reviews: {
                  select: { reviewerId: true, normalizedScore: true, isInScope: true },
                },
              },
            },
          },
        },
      },
    });

    return reviewers.map((r) => {
      const completed = r.reviewAssignments.filter((a) => a.review && a.completedAt);
      const onTime = completed.filter((a) => a.completedAt && a.dueDate && a.completedAt <= a.dueDate);
      const active = r.reviewAssignments.filter((a) => !a.completedAt);

      const aiGaps: number[] = [];
      const peerGaps: number[] = [];

      for (const a of completed) {
        if (!a.review || a.review.isInScope === false || a.review.normalizedScore == null) continue;
        const myScore = Number(a.review.normalizedScore);
        if (!Number.isFinite(myScore)) continue;
        const latestAi = a.round.article.aiEvaluations[0];
        if (latestAi && Number.isFinite(latestAi.percentage)) {
          aiGaps.push(Math.abs(myScore - Number(latestAi.percentage)));
        }
        const others = a.round.reviews.filter(
          (rv) => rv.reviewerId !== r.id && rv.isInScope !== false && rv.normalizedScore != null,
        );
        for (const o of others) {
          peerGaps.push(Math.abs(myScore - Number(o.normalizedScore)));
        }
      }

      const avg = (arr: number[]) => (arr.length ? Number((arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(1)) : null);

      return {
        id: r.id,
        name: `${r.firstNameFa || r.firstName || ''} ${r.lastNameFa || r.lastName || ''}`.trim() || r.email,
        email: r.email,
        discipline: r.discipline || null,
        researchFields: r.researchFields || [],
        activeCount: active.length,
        completedCount: completed.length,
        onTimeCount: onTime.length,
        onTimeRate: completed.length ? Math.round((onTime.length / completed.length) * 100) : null,
        avgGapVsAi: avg(aiGaps),
        avgGapVsOtherReviewer: avg(peerGaps),
      };
    });
  }

  async getPendingInvitationsSummary(tenantId: string) {
    const pending = await this.prisma.reviewerInvitation.findMany({
      where: {
        status: InvitationStatus.PENDING,
        round: { article: { tenantId } },
      },
      include: {
        reviewer: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            firstNameFa: true,
            lastNameFa: true,
            reviewerProfile: { select: { maxConcurrent: true } },
          },
        },
        round: {
          select: {
            article: { select: { trackingCode: true } },
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const byReviewerMap = new Map<
      string,
      {
        reviewerId: string;
        name: string;
        email: string;
        pendingCount: number;
        maxConcurrent: number;
        earliestDueDate: string;
      }
    >();
    const byDateMap = new Map<string, number>();

    for (const inv of pending) {
      const dateKey = inv.dueDate.toISOString().slice(0, 10);
      byDateMap.set(dateKey, (byDateMap.get(dateKey) || 0) + 1);

      const r = inv.reviewer;
      const existing = byReviewerMap.get(r.id);
      if (existing) {
        existing.pendingCount += 1;
        if (dateKey < existing.earliestDueDate) existing.earliestDueDate = dateKey;
      } else {
        byReviewerMap.set(r.id, {
          reviewerId: r.id,
          name: `${r.firstNameFa || r.firstName || ''} ${r.lastNameFa || r.lastName || ''}`.trim() || r.email,
          email: r.email,
          pendingCount: 1,
          maxConcurrent: r.reviewerProfile?.maxConcurrent ?? 22,
          earliestDueDate: dateKey,
        });
      }
    }

    return {
      totalPending: pending.length,
      byDueDate: Array.from(byDateMap.entries())
        .map(([dueDate, count]) => ({ dueDate, count }))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      byReviewer: Array.from(byReviewerMap.values()).sort((a, b) => b.pendingCount - a.pendingCount),
    };
  }

  async bulkUpdateDueDate(
    tenantId: string,
    dto: {
      newDueDate: string;
      fromDueDate?: string;
      reviewerId?: string;
      includeActiveAssignments?: boolean;
    },
  ) {
    if (!dto.newDueDate) throw new BadRequestException('newDueDate is required');
    const newDate = new Date(dto.newDueDate);
    if (Number.isNaN(newDate.getTime())) throw new BadRequestException('Invalid newDueDate');

    const dateFilter = dto.fromDueDate
      ? {
          gte: new Date(`${dto.fromDueDate.slice(0, 10)}T00:00:00.000Z`),
          lt: new Date(new Date(`${dto.fromDueDate.slice(0, 10)}T00:00:00.000Z`).getTime() + 86400000),
        }
      : undefined;

    const invWhere: any = {
      status: InvitationStatus.PENDING,
      round: { article: { tenantId } },
      ...(dateFilter ? { dueDate: dateFilter } : {}),
      ...(dto.reviewerId ? { reviewerId: dto.reviewerId } : {}),
    };

    const invResult = await this.prisma.reviewerInvitation.updateMany({
      where: invWhere,
      data: { dueDate: newDate },
    });

    let asgUpdated = 0;
    if (dto.includeActiveAssignments) {
      const asgWhere: any = {
        completedAt: null,
        isReplaced: false,
        round: { article: { tenantId } },
        ...(dateFilter ? { dueDate: dateFilter } : {}),
        ...(dto.reviewerId ? { reviewerId: dto.reviewerId } : {}),
      };
      const asgResult = await this.prisma.reviewAssignment.updateMany({
        where: asgWhere,
        data: { dueDate: newDate },
      });
      asgUpdated = asgResult.count;
    }

    return {
      updatedInvitations: invResult.count,
      updatedAssignments: asgUpdated,
      newDueDate: newDate.toISOString(),
    };
  }

  async revokePendingInvitations(
    tenantId: string,
    dto: { invitationIds?: string[]; reviewerId?: string },
  ) {
    if (!dto.invitationIds?.length && !dto.reviewerId) {
      throw new BadRequestException('Provide invitationIds or reviewerId');
    }
    const where: any = {
      status: InvitationStatus.PENDING,
      round: { article: { tenantId } },
      ...(dto.invitationIds?.length ? { id: { in: dto.invitationIds } } : {}),
      ...(dto.reviewerId ? { reviewerId: dto.reviewerId } : {}),
    };
    const res = await this.prisma.reviewerInvitation.deleteMany({ where });
    return { revokedCount: res.count };
  }

  async autoAcceptPendingInvitations(tenantId: string, reviewerId?: string) {
    const pending = await this.prisma.reviewerInvitation.findMany({
      where: {
        status: InvitationStatus.PENDING,
        round: { article: { tenantId } },
        ...(reviewerId ? { reviewerId } : {}),
      },
    });

    let acceptedCount = 0;
    for (const inv of pending) {
      await this.prisma.$transaction(async (tx) => {
        await tx.reviewerInvitation.update({
          where: { id: inv.id },
          data: { status: InvitationStatus.ACCEPTED, respondedAt: new Date() },
        });
        await tx.reviewAssignment.upsert({
          where: { roundId_reviewerId: { roundId: inv.roundId, reviewerId: inv.reviewerId } },
          update: {
            isReplaced: false,
            dueDate: inv.dueDate,
            preferredChecklistDomain: inv.preferredChecklistDomain || null,
          },
          create: {
            roundId: inv.roundId,
            reviewerId: inv.reviewerId,
            dueDate: inv.dueDate,
            assignmentRole: inv.assignmentRole || 'PRIMARY',
            preferredChecklistDomain: inv.preferredChecklistDomain || null,
            canSeeAiResults: inv.canSeeAiResults,
            canSeePriorHumanReviews: inv.canSeePriorHumanReviews,
            assignmentNote: inv.assignmentNote || 'Direct assignment (auto-accepted)',
          },
        });
      });
      acceptedCount += 1;
    }

    return { acceptedCount };
  }

  async reassignPendingInvitations(
    tenantId: string,
    actorId: string,
    dto: {
      fromReviewerId: string;
      toReviewerIds: string[];
      newDueDate?: string;
    },
  ) {
    const fromId = dto.fromReviewerId;
    const toPool = Array.from(new Set(dto.toReviewerIds || [])).filter((id) => id && id !== fromId);
    if (!fromId) throw new BadRequestException('fromReviewerId is required');
    if (toPool.length === 0) throw new BadRequestException('Select at least one target reviewer');

    const targets = await this.prisma.user.findMany({
      where: { id: { in: toPool }, isActive: true },
      select: { id: true, email: true, firstName: true, lastName: true, firstNameFa: true, lastNameFa: true },
    });
    if (targets.length === 0) throw new BadRequestException('No valid active target reviewers found');

    const loadMap = new Map<string, number>();
    for (const t of targets) {
      const [aCnt, iCnt] = await Promise.all([
        this.prisma.reviewAssignment.count({
          where: { reviewerId: t.id, completedAt: null, isReplaced: false, round: { article: { tenantId } } },
        }),
        this.prisma.reviewerInvitation.count({
          where: { reviewerId: t.id, status: InvitationStatus.PENDING, round: { article: { tenantId } } },
        }),
      ]);
      loadMap.set(t.id, aCnt + iCnt);
    }

    const pendingInvs = await this.prisma.reviewerInvitation.findMany({
      where: {
        reviewerId: fromId,
        status: InvitationStatus.PENDING,
        round: { article: { tenantId } },
      },
      include: {
        round: {
          include: {
            article: {
              select: {
                id: true,
                trackingCode: true,
                title: true,
                titleFa: true,
                submitterId: true,
                authors: { select: { email: true } },
                conflicts: { where: { declared: true }, select: { userId: true } },
              },
            },
            invitations: { select: { reviewerId: true } },
            assignments: { where: { isReplaced: false }, select: { reviewerId: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const parsedDue = dto.newDueDate && !Number.isNaN(new Date(dto.newDueDate).getTime()) ? new Date(dto.newDueDate) : null;
    const perTarget = new Map<string, number>(targets.map((t) => [t.id, 0]));
    const failed: Array<{ trackingCode: string; reason: string }> = [];
    let movedCount = 0;

    for (const inv of pendingInvs) {
      const art = inv.round.article;
      const authorEmails = new Set(art.authors.map((a) => (a.email || '').trim().toLowerCase()).filter(Boolean));
      const coiIds = new Set(art.conflicts.map((c) => c.userId));
      const alreadyOnRound = new Set([
        ...inv.round.invitations.map((i) => i.reviewerId),
        ...inv.round.assignments.map((a) => a.reviewerId),
      ]);

      const eligible = targets.filter(
        (t) =>
          t.id !== art.submitterId &&
          !authorEmails.has((t.email || '').toLowerCase()) &&
          !coiIds.has(t.id) &&
          !alreadyOnRound.has(t.id),
      );
      if (eligible.length === 0) {
        failed.push({ trackingCode: art.trackingCode, reason: 'No conflict-free target reviewer available' });
        continue;
      }

      eligible.sort((a, b) => (loadMap.get(a.id) || 0) - (loadMap.get(b.id) || 0));
      const chosen = eligible[0];
      const nextDue = parsedDue || inv.dueDate;

      await this.prisma.$transaction(async (tx) => {
        await tx.reviewerInvitation.delete({ where: { id: inv.id } });
        await tx.reviewerInvitation.create({
          data: {
            roundId: inv.roundId,
            reviewerId: chosen.id,
            dueDate: nextDue,
            status: InvitationStatus.PENDING,
            assignmentRole: inv.assignmentRole || 'PRIMARY',
            canSeeAiResults: inv.canSeeAiResults,
            canSeePriorHumanReviews: inv.canSeePriorHumanReviews,
            assignmentNote: inv.assignmentNote || 'Reassigned via dashboard',
          },
        });
        await tx.notification.create({
          data: {
            userId: chosen.id,
            title: `Review Invitation: ${art.trackingCode}`,
            titleFa: `دعوت به داوری مقاله ${art.trackingCode}`,
            body: `You have been invited to review "${art.title}".`,
            bodyFa: `شما به داوری مقاله «${art.titleFa || art.title}» دعوت شده‌اید.`,
            link: '/reviewer',
          },
        });
      });

      loadMap.set(chosen.id, (loadMap.get(chosen.id) || 0) + 1);
      perTarget.set(chosen.id, (perTarget.get(chosen.id) || 0) + 1);
      movedCount += 1;
    }

    await this.prisma.batchJob.create({
      data: {
        tenantId,
        createdById: actorId,
        type: 'BULK_ASSIGNMENT',
        title: `بازتخصیص دعوت‌نامه‌های در انتظار (${movedCount} جابه‌جایی)`,
        status: failed.length === 0 ? 'COMPLETED' : movedCount > 0 ? 'PARTIAL_FAILED' : 'FAILED',
        totalItems: pendingInvs.length,
        processedItems: pendingInvs.length,
        succeededItems: movedCount,
        failedItems: failed.length,
        itemsJson: { fromReviewerId: fromId, movedCount, failed } as any,
        finishedAt: new Date(),
      },
    });

    return {
      movedCount,
      failedCount: failed.length,
      failed,
      distribution: targets.map((t) => ({
        reviewerId: t.id,
        name: `${t.firstNameFa || t.firstName || ''} ${t.lastNameFa || t.lastName || ''}`.trim() || t.email,
        email: t.email,
        added: perTarget.get(t.id) || 0,
      })),
    };
  }
}
