import { AiPrecedence, AiRevealPolicy, StageKind, StageTriggerCondition } from '@prisma/client';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ApplyPresetDto,
  AssignStageDto,
  CompleteStageAssignmentDto,
  CreateReviewEventDto,
  CreateReviewStageDto,
} from './review-events.dto';
import { buildStageFilteredPayload, evaluateConditionalStageRules } from './visibility.util';

@Injectable()
export class ReviewEventsService {
  constructor(private readonly prisma: PrismaService) {}

  listEvents(tenantId: string) {
    return this.prisma.reviewEvent.findMany({
      where: { tenantId },
      include: {
        stages: {
          orderBy: { order: 'asc' },
          include: {
            _count: { select: { assignments: true, triggers: true } },
            triggers: {
              include: {
                article: { select: { id: true, trackingCode: true, title: true, titleFa: true } },
              },
              orderBy: { createdAt: 'desc' },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  createEvent(tenantId: string, dto: CreateReviewEventDto) {
    return this.prisma.reviewEvent.create({
      data: {
        tenantId,
        name: dto.name,
        nameFa: dto.nameFa,
        description: dto.description,
        aiPrecedence: dto.aiPrecedence ?? AiPrecedence.AI_FIRST,
        blindMode: dto.blindMode || 'DOUBLE_BLIND',
        scoringAggregation: dto.scoringAggregation || 'AVERAGE',
        discrepancyThreshold: dto.discrepancyThreshold ?? 15,
        templateKey: dto.templateKey || 'CUSTOM',
        isActive: dto.isActive ?? true,
      },
      include: { stages: true },
    });
  }

  async updateEvent(tenantId: string, eventId: string, dto: Partial<CreateReviewEventDto>) {
    const event = await this.prisma.reviewEvent.findFirst({ where: { id: eventId, tenantId } });
    if (!event) throw new NotFoundException('Review event not found');
    return this.prisma.reviewEvent.update({
      where: { id: eventId },
      data: {
        name: dto.name ?? event.name,
        nameFa: dto.nameFa ?? event.nameFa,
        description: dto.description ?? event.description,
        aiPrecedence: dto.aiPrecedence ?? event.aiPrecedence,
        blindMode: dto.blindMode ?? event.blindMode,
        scoringAggregation: dto.scoringAggregation ?? event.scoringAggregation,
        discrepancyThreshold: dto.discrepancyThreshold ?? event.discrepancyThreshold,
        isActive: dto.isActive ?? event.isActive,
      },
      include: { stages: { orderBy: { order: 'asc' } } },
    });
  }

  async deleteEvent(tenantId: string, eventId: string) {
    const event = await this.prisma.reviewEvent.findFirst({ where: { id: eventId, tenantId } });
    if (!event) throw new NotFoundException('Review event not found');
    await this.prisma.reviewEvent.delete({ where: { id: eventId } });
    return { deleted: true };
  }

  async applyPresetTemplate(tenantId: string, dto: ApplyPresetDto) {
    const threshold = dto.discrepancyThreshold ?? 15;

    if (dto.templateKey === 'TWO_HUMAN_NO_AI_TIEBREAKER') {
      return this.prisma.reviewEvent.create({
        data: {
          tenantId,
          name: 'Two-Pass Human Review + Auto Tie-Breaker (No AI)',
          nameFa: 'داوری دو دست انسانی (بدون AI) + داور سوم در صورت اختلاف نمره',
          description: 'دو داور انسانی مستقل بدون هوش مصنوعی؛ در صورت اختلاف نمره بیش از آستانه، مرحله سوم به‌طور خودکار فعال می‌شود.',
          aiPrecedence: AiPrecedence.NO_AI,
          blindMode: 'DOUBLE_BLIND',
          scoringAggregation: 'AVERAGE',
          discrepancyThreshold: threshold,
          templateKey: dto.templateKey,
          stages: {
            create: [
              {
                order: 1,
                name: 'First & Second Human Pass',
                nameFa: 'دست اول و دوم (دو داور انسانی مستقل)',
                stageKind: StageKind.HUMAN_REVIEW,
                targetRoleCode: 'REVIEWER',
                triggerCondition: StageTriggerCondition.ALWAYS,
                minRequiredReviewers: 2,
                showAuthorIdentity: false,
                blindBetweenReviewers: true,
                canSeePreviousStages: false,
                allowAiInStage: false,
                aiRevealPolicy: AiRevealPolicy.NEVER_SHOW,
                visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category', 'studyType'],
                requirePreCheck: false,
                deadlineDays: 7,
              },
              {
                order: 2,
                name: 'Third Pass Tie-Breaker',
                nameFa: 'دست سوم (داور حل اختلاف نمره)',
                stageKind: StageKind.TIE_BREAKER,
                targetRoleCode: 'REVIEWER',
                triggerCondition: StageTriggerCondition.ON_SCORE_DISCREPANCY,
                discrepancyThreshold: threshold,
                minRequiredReviewers: 1,
                showAuthorIdentity: false,
                blindBetweenReviewers: true,
                canSeePreviousStages: true,
                allowAiInStage: false,
                aiRevealPolicy: AiRevealPolicy.NEVER_SHOW,
                visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category', 'studyType'],
                requirePreCheck: false,
                deadlineDays: 5,
              },
            ],
          },
        },
        include: { stages: { orderBy: { order: 'asc' } } },
      });
    }

    if (dto.templateKey === 'TWO_HUMAN_PLUS_AI_ADVISORY') {
      return this.prisma.reviewEvent.create({
        data: {
          tenantId,
          name: 'Two-Pass Human Review + Advisory AI & Tie-Breaker',
          nameFa: 'داوری دو دست انسانی + AI کمکی + داور سوم در تضاد رأی',
          description: 'دو داور انسانی مستقل (AI پس از ثبت نظر انسانی قابل مشاهده است) + دست سوم در صورت اختلاف نظر.',
          aiPrecedence: AiPrecedence.AI_ADVISORY,
          blindMode: 'DOUBLE_BLIND',
          scoringAggregation: 'AVERAGE',
          discrepancyThreshold: threshold,
          templateKey: dto.templateKey,
          stages: {
            create: [
              {
                order: 1,
                name: 'Dual Independent Review',
                nameFa: 'داوری همزمان دو داور (AI کمکی پس از ثبت نظر)',
                stageKind: StageKind.HUMAN_REVIEW,
                targetRoleCode: 'REVIEWER',
                triggerCondition: StageTriggerCondition.ALWAYS,
                minRequiredReviewers: 2,
                showAuthorIdentity: false,
                blindBetweenReviewers: true,
                canSeePreviousStages: false,
                allowAiInStage: true,
                aiRevealPolicy: AiRevealPolicy.SHOW_AFTER_HUMAN_CHECK,
                visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category', 'studyType'],
                requirePreCheck: true,
                deadlineDays: 7,
              },
              {
                order: 2,
                name: 'Conflict Adjudicator',
                nameFa: 'دست سوم (رفع تضاد پیشنهاد نهایی)',
                stageKind: StageKind.TIE_BREAKER,
                targetRoleCode: 'REVIEWER',
                triggerCondition: StageTriggerCondition.ON_RECOMMENDATION_CONFLICT,
                minRequiredReviewers: 1,
                showAuthorIdentity: false,
                blindBetweenReviewers: true,
                canSeePreviousStages: true,
                allowAiInStage: true,
                aiRevealPolicy: AiRevealPolicy.ALWAYS_SHOW,
                visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category', 'studyType'],
                requirePreCheck: false,
                deadlineDays: 5,
              },
            ],
          },
        },
        include: { stages: { orderBy: { order: 'asc' } } },
      });
    }

    if (dto.templateKey === 'TRANSLATOR_REVIEWER_AI_SECOND') {
      return this.prisma.reviewEvent.create({
        data: {
          tenantId,
          name: 'Translator Pre-Check -> Scientific Reviewer -> AI Second',
          nameFa: 'مترجم (بررسی اولیه) ← داور علمی ← AI دست دوم',
          description: 'مترجم ابتدا چکیده را بدون دیدن هویت نویسنده و نتیجه AI بررسی می‌کند؛ سپس داور علمی ارزیابی می‌نماید.',
          aiPrecedence: AiPrecedence.AI_SECOND,
          blindMode: 'DOUBLE_BLIND',
          scoringAggregation: 'LATEST_STAGE',
          discrepancyThreshold: threshold,
          templateKey: dto.templateKey,
          stages: {
            create: [
              {
                order: 1,
                name: 'Translator Screening',
                nameFa: 'مرحله ۱: بررسی و ترجمه اولیه مترجم',
                stageKind: StageKind.TRANSLATION_SCREEN,
                targetRoleCode: 'TRANSLATOR',
                triggerCondition: StageTriggerCondition.ALWAYS,
                minRequiredReviewers: 1,
                showAuthorIdentity: false,
                blindBetweenReviewers: true,
                canSeePreviousStages: false,
                allowAiInStage: true,
                aiRevealPolicy: AiRevealPolicy.SHOW_AFTER_HUMAN_CHECK,
                visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category'],
                requirePreCheck: true,
                deadlineDays: 3,
              },
              {
                order: 2,
                name: 'Scientific Review',
                nameFa: 'مرحله ۲: داوری علمی (با مشاهده خروجی مترجم و AI)',
                stageKind: StageKind.HUMAN_REVIEW,
                targetRoleCode: 'REVIEWER',
                triggerCondition: StageTriggerCondition.AFTER_PREVIOUS_COMPLETE,
                minRequiredReviewers: 1,
                showAuthorIdentity: false,
                blindBetweenReviewers: true,
                canSeePreviousStages: true,
                allowAiInStage: true,
                aiRevealPolicy: AiRevealPolicy.ALWAYS_SHOW,
                visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category', 'studyType', 'files'],
                requirePreCheck: false,
                deadlineDays: 7,
              },
            ],
          },
        },
        include: { stages: { orderBy: { order: 'asc' } } },
      });
    }

    // Default: AI_FIRST_HUMAN_SECOND
    return this.prisma.reviewEvent.create({
      data: {
        tenantId,
        name: 'AI First -> Human Verification',
        nameFa: 'AI دست اول (پیش‌نمره‌دهی) ← داور انسانی',
        description: 'هوش مصنوعی ابتدا چکیده را نمره‌دهی می‌کند و داور انسانی با مشاهده نمره AI تصمیم‌گیری می‌نماید.',
        aiPrecedence: AiPrecedence.AI_FIRST,
        blindMode: 'DOUBLE_BLIND',
        scoringAggregation: 'AVERAGE',
        discrepancyThreshold: threshold,
        templateKey: dto.templateKey || 'AI_FIRST_HUMAN_SECOND',
        stages: {
          create: [
            {
              order: 1,
              name: 'Human Verification with AI',
              nameFa: 'بررسی انسانی با مشاهده پیش‌ارزیابی AI',
              stageKind: StageKind.HUMAN_REVIEW,
              targetRoleCode: 'REVIEWER',
              triggerCondition: StageTriggerCondition.ALWAYS,
              minRequiredReviewers: 1,
              showAuthorIdentity: false,
              blindBetweenReviewers: true,
              canSeePreviousStages: false,
              allowAiInStage: true,
              aiRevealPolicy: AiRevealPolicy.ALWAYS_SHOW,
              visibleFields: ['titleFa', 'titleEn', 'abstract', 'keywords', 'category', 'studyType'],
              requirePreCheck: false,
              deadlineDays: 7,
            },
          ],
        },
      },
      include: { stages: { orderBy: { order: 'asc' } } },
    });
  }

  async addStage(tenantId: string, eventId: string, dto: CreateReviewStageDto) {
    const event = await this.prisma.reviewEvent.findFirst({ where: { id: eventId, tenantId } });
    if (!event) throw new NotFoundException('Review event not found');
    return this.prisma.reviewStage.create({
      data: {
        eventId,
        order: dto.order,
        name: dto.name,
        nameFa: dto.nameFa,
        stageKind: dto.stageKind ?? StageKind.HUMAN_REVIEW,
        targetRoleCode: dto.targetRoleCode || 'TRANSLATOR',
        triggerCondition: dto.triggerCondition ?? StageTriggerCondition.ALWAYS,
        discrepancyThreshold: dto.discrepancyThreshold,
        borderlineMin: dto.borderlineMin,
        borderlineMax: dto.borderlineMax,
        minRequiredReviewers: dto.minRequiredReviewers ?? 1,
        showAuthorIdentity: dto.showAuthorIdentity ?? false,
        blindBetweenReviewers: dto.blindBetweenReviewers ?? true,
        canSeePreviousStages: dto.canSeePreviousStages ?? false,
        allowAiInStage: dto.allowAiInStage ?? event.aiPrecedence !== AiPrecedence.NO_AI,
        aiRevealPolicy: dto.aiRevealPolicy ?? AiRevealPolicy.SHOW_AFTER_HUMAN_CHECK,
        visibleFields: dto.visibleFields || ['titleFa', 'titleEn', 'abstract', 'keywords', 'category'],
        requirePreCheck: dto.requirePreCheck ?? true,
        deadlineDays: dto.deadlineDays ?? 7,
      },
    });
  }

  async updateStage(tenantId: string, stageId: string, dto: Partial<CreateReviewStageDto>) {
    const stage = await this.prisma.reviewStage.findUnique({
      where: { id: stageId },
      include: { event: true },
    });
    if (!stage || stage.event.tenantId !== tenantId) throw new NotFoundException('Stage not found');
    return this.prisma.reviewStage.update({
      where: { id: stageId },
      data: {
        order: dto.order ?? stage.order,
        name: dto.name ?? stage.name,
        nameFa: dto.nameFa ?? stage.nameFa,
        stageKind: dto.stageKind ?? stage.stageKind,
        targetRoleCode: dto.targetRoleCode ?? stage.targetRoleCode,
        triggerCondition: dto.triggerCondition ?? stage.triggerCondition,
        discrepancyThreshold: dto.discrepancyThreshold !== undefined ? dto.discrepancyThreshold : stage.discrepancyThreshold,
        borderlineMin: dto.borderlineMin !== undefined ? dto.borderlineMin : stage.borderlineMin,
        borderlineMax: dto.borderlineMax !== undefined ? dto.borderlineMax : stage.borderlineMax,
        minRequiredReviewers: dto.minRequiredReviewers ?? stage.minRequiredReviewers,
        showAuthorIdentity: dto.showAuthorIdentity ?? stage.showAuthorIdentity,
        blindBetweenReviewers: dto.blindBetweenReviewers ?? stage.blindBetweenReviewers,
        canSeePreviousStages: dto.canSeePreviousStages ?? stage.canSeePreviousStages,
        allowAiInStage: dto.allowAiInStage ?? stage.allowAiInStage,
        aiRevealPolicy: dto.aiRevealPolicy ?? stage.aiRevealPolicy,
        visibleFields: dto.visibleFields ?? stage.visibleFields,
        requirePreCheck: dto.requirePreCheck ?? stage.requirePreCheck,
        deadlineDays: dto.deadlineDays ?? stage.deadlineDays,
      },
    });
  }

  async deleteStage(tenantId: string, stageId: string) {
    const stage = await this.prisma.reviewStage.findUnique({
      where: { id: stageId },
      include: { event: true },
    });
    if (!stage || stage.event.tenantId !== tenantId) throw new NotFoundException('Stage not found');
    await this.prisma.reviewStage.delete({ where: { id: stageId } });
    return { deleted: true };
  }

  async assignStage(tenantId: string, stageId: string, dto: AssignStageDto) {
    const stage = await this.prisma.reviewStage.findUnique({
      where: { id: stageId },
      include: { event: true },
    });
    if (!stage || stage.event.tenantId !== tenantId) throw new NotFoundException('Stage not found');

    let count = 0;
    for (const articleId of dto.articleIds) {
      for (const assigneeId of dto.assigneeIds) {
        await this.prisma.reviewStageAssignment.upsert({
          where: { stageId_articleId_assigneeId: { stageId, articleId, assigneeId } },
          update: {},
          create: { stageId, articleId, assigneeId, status: 'PENDING' },
        });
        count++;
      }
      await this.prisma.reviewStageTrigger.updateMany({
        where: { stageId, articleId, status: 'TRIGGERED' },
        data: { status: 'ASSIGNED' },
      });
    }
    return { assignedCount: count };
  }

  async evaluateTriggersForArticle(tenantId: string, eventId: string, articleId: string) {
    const event = await this.prisma.reviewEvent.findFirst({
      where: { id: eventId, tenantId },
      include: { stages: { orderBy: { order: 'asc' } } },
    });
    if (!event) throw new NotFoundException('Review event not found');

    const assignments = await this.prisma.reviewStageAssignment.findMany({
      where: { articleId, stage: { eventId } },
      include: { stage: true },
    });

    const reviews = await this.prisma.review.findMany({
      where: { round: { articleId } },
      select: { normalizedScore: true, rawScore: true, recommendation: true },
    });

    const completedAssignments = assignments.filter((a) => a.status === 'COMPLETED');
    const stageScores = completedAssignments
      .map((a) => a.humanScore)
      .filter((s): s is number => typeof s === 'number');
    const reviewScores = reviews
      .map((r) => r.normalizedScore ?? r.rawScore)
      .filter((s): s is number => typeof s === 'number');
    const allScores = stageScores.length > 0 ? stageScores : reviewScores;

    const allRecommendations = [
      ...completedAssignments.map((a) => a.recommendation).filter((r): r is string => Boolean(r)),
      ...reviews.map((r) => String(r.recommendation)).filter((r) => Boolean(r)),
    ];

    const results: Array<{ stageId: string; stageName: string; triggered: boolean; reason: string | null }> = [];

    for (const stage of event.stages) {
      if (stage.triggerCondition === StageTriggerCondition.ALWAYS || stage.triggerCondition === StageTriggerCondition.MANUAL_BY_EDITOR) {
        continue;
      }

      const priorStages = event.stages.filter((s) => s.order < stage.order);
      const priorStagesCompleted =
        priorStages.length > 0 &&
        priorStages.every((ps) => {
          const doneCount = completedAssignments.filter((a) => a.stageId === ps.id).length;
          return doneCount >= ps.minRequiredReviewers;
        });

      const check = evaluateConditionalStageRules({
        triggerCondition: stage.triggerCondition,
        discrepancyThreshold: stage.discrepancyThreshold ?? event.discrepancyThreshold,
        borderlineMin: stage.borderlineMin,
        borderlineMax: stage.borderlineMax,
        priorStagesCompleted,
        completedScores: allScores,
        completedRecommendations: allRecommendations,
      });

      if (check.triggered && check.reason) {
        await this.prisma.reviewStageTrigger.upsert({
          where: { stageId_articleId: { stageId: stage.id, articleId } },
          update: {
            reason: check.reason,
            discrepancy: check.discrepancy,
            averageScore: check.averageScore,
          },
          create: {
            stageId: stage.id,
            articleId,
            reason: check.reason,
            discrepancy: check.discrepancy,
            averageScore: check.averageScore,
            status: 'TRIGGERED',
          },
        });
      }

      results.push({
        stageId: stage.id,
        stageName: stage.nameFa || stage.name,
        triggered: check.triggered,
        reason: check.reason,
      });
    }

    return { eventId, articleId, evaluatedStages: results };
  }

  async listEventTriggers(tenantId: string, eventId: string) {
    const event = await this.prisma.reviewEvent.findFirst({ where: { id: eventId, tenantId } });
    if (!event) throw new NotFoundException('Review event not found');
    return this.prisma.reviewStageTrigger.findMany({
      where: { stage: { eventId } },
      include: {
        stage: { select: { id: true, order: true, name: true, nameFa: true, stageKind: true, triggerCondition: true } },
        article: { select: { id: true, trackingCode: true, title: true, titleFa: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listEligibleAssignees(tenantId: string) {
    return this.prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: {
          some: {
            role: { code: { in: ['TRANSLATOR', 'REVIEWER', 'ASSOCIATE_EDITOR'] } },
            OR: [{ tenantId }, { tenantId: null }],
          },
        },
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        discipline: true,
        userRoles: { include: { role: { select: { code: true, nameFa: true } } } },
      },
    });
  }

  async getMyStageTasks(tenantId: string, userId: string) {
    const assignments = await this.prisma.reviewStageAssignment.findMany({
      where: {
        assigneeId: userId,
        stage: { event: { tenantId, isActive: true } },
      },
      include: {
        stage: { include: { event: true } },
        article: {
          include: {
            category: true,
            keywords: { include: { keyword: true } },
            authors: { orderBy: { order: 'asc' } },
            submitter: { select: { id: true, firstName: true, lastName: true, email: true, university: true } },
            files: true,
            aiEvaluations: { orderBy: { createdAt: 'desc' }, take: 1 },
            stageAssigns: {
              where: { status: 'COMPLETED' },
              include: { stage: { select: { id: true, order: true, name: true, nameFa: true, eventId: true } } },
            },
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    return assignments.map((a) => {
      const latestAi = a.article.aiEvaluations[0] || null;
      const { filteredArticle, aiEvaluation, aiAccessState } = buildStageFilteredPayload({
        article: a.article,
        stage: a.stage,
        eventAiPrecedence: a.stage.event.aiPrecedence,
        assignmentStatus: a.status,
        latestAiEvaluation: latestAi,
      });

      const previousStageSummaries = a.stage.canSeePreviousStages
        ? a.article.stageAssigns
            .filter((prev) => prev.stage.eventId === a.stage.eventId && prev.stage.order < a.stage.order)
            .map((prev, idx) => ({
              passLabel: `دست/ارزیاب #${idx + 1}`,
              stageName: prev.stage.nameFa || prev.stage.name,
              humanScore: prev.humanScore,
              recommendation: prev.recommendation,
              translatedTitleFa: prev.translatedTitleFa,
              translatedAbstractFa: prev.translatedAbstractFa,
              notes: prev.notes,
              completedAt: prev.completedAt,
            }))
        : [];

      return {
        assignmentId: a.id,
        status: a.status,
        firstPassCheckedAt: a.firstPassCheckedAt,
        translatedTitleFa: a.translatedTitleFa,
        translatedAbstractFa: a.translatedAbstractFa,
        notes: a.notes,
        humanScore: a.humanScore,
        recommendation: a.recommendation,
        completedAt: a.completedAt,
        stage: {
          id: a.stage.id,
          order: a.stage.order,
          name: a.stage.name,
          nameFa: a.stage.nameFa,
          stageKind: a.stage.stageKind,
          triggerCondition: a.stage.triggerCondition,
          showAuthorIdentity: a.stage.showAuthorIdentity,
          allowAiInStage: a.stage.allowAiInStage,
          canSeePreviousStages: a.stage.canSeePreviousStages,
          aiRevealPolicy: a.stage.aiRevealPolicy,
          visibleFields: a.stage.visibleFields,
          eventName: a.stage.event.nameFa || a.stage.event.name,
          aiPrecedence: a.stage.event.aiPrecedence,
        },
        article: filteredArticle,
        aiEvaluation,
        aiAccessState,
        previousStageSummaries,
      };
    });
  }

  async completeStageAssignment(
    tenantId: string,
    assignmentId: string,
    userId: string,
    dto: CompleteStageAssignmentDto,
  ) {
    const assignment = await this.prisma.reviewStageAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        stage: { include: { event: true } },
        article: { include: { aiEvaluations: { orderBy: { createdAt: 'desc' }, take: 1 } } },
      },
    });
    if (!assignment || assignment.stage.event.tenantId !== tenantId) {
      throw new NotFoundException('Stage assignment not found');
    }
    if (assignment.assigneeId !== userId) {
      throw new ForbiddenException('Not your stage assignment');
    }

    const updated = await this.prisma.reviewStageAssignment.update({
      where: { id: assignmentId },
      data: {
        status: 'COMPLETED',
        firstPassCheckedAt: assignment.firstPassCheckedAt || new Date(),
        completedAt: new Date(),
        translatedTitleFa: dto.translatedTitleFa,
        translatedAbstractFa: dto.translatedAbstractFa,
        notes: dto.notes,
        humanScore: dto.humanScore,
        recommendation: dto.recommendation,
      },
    });

    await this.prisma.reviewStageTrigger.updateMany({
      where: { stageId: assignment.stageId, articleId: assignment.articleId },
      data: { status: 'RESOLVED' },
    });

    const triggerSummary = await this.evaluateTriggersForArticle(
      tenantId,
      assignment.stage.eventId,
      assignment.articleId,
    );

    const latestAi = assignment.article.aiEvaluations[0] || null;
    const { aiEvaluation, aiAccessState } = buildStageFilteredPayload({
      article: assignment.article,
      stage: assignment.stage,
      eventAiPrecedence: assignment.stage.event.aiPrecedence,
      assignmentStatus: 'COMPLETED',
      latestAiEvaluation: latestAi,
    });

    return { assignment: updated, aiEvaluation, aiAccessState, triggerSummary };
  }
}
