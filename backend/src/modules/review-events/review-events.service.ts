import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AssignStageDto,
  CompleteStageAssignmentDto,
  CreateReviewEventDto,
  CreateReviewStageDto,
} from './review-events.dto';
import { buildStageFilteredPayload } from './visibility.util';

@Injectable()
export class ReviewEventsService {
  constructor(private readonly prisma: PrismaService) {}

  listEvents(tenantId: string) {
    return this.prisma.reviewEvent.findMany({
      where: { tenantId },
      include: {
        stages: {
          orderBy: { order: 'asc' },
          include: { _count: { select: { assignments: true } } },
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
        aiPrecedence: dto.aiPrecedence,
      },
      include: { stages: true },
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
        targetRoleCode: dto.targetRoleCode || 'TRANSLATOR',
        showAuthorIdentity: dto.showAuthorIdentity ?? false,
        aiRevealPolicy: dto.aiRevealPolicy,
        visibleFields: dto.visibleFields || ['titleFa', 'titleEn', 'abstract', 'keywords', 'category'],
        requirePreCheck: dto.requirePreCheck ?? true,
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
        targetRoleCode: dto.targetRoleCode ?? stage.targetRoleCode,
        showAuthorIdentity: dto.showAuthorIdentity ?? stage.showAuthorIdentity,
        aiRevealPolicy: dto.aiRevealPolicy ?? stage.aiRevealPolicy,
        visibleFields: dto.visibleFields ?? stage.visibleFields,
        requirePreCheck: dto.requirePreCheck ?? stage.requirePreCheck,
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
    }
    return { assignedCount: count };
  }

  async listEligibleAssignees(tenantId: string) {
    return this.prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: {
          some: {
            role: { code: { in: ['TRANSLATOR', 'REVIEWER'] } },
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
        assignmentStatus: a.status,
        latestAiEvaluation: latestAi,
      });

      return {
        assignmentId: a.id,
        status: a.status,
        firstPassCheckedAt: a.firstPassCheckedAt,
        translatedTitleFa: a.translatedTitleFa,
        translatedAbstractFa: a.translatedAbstractFa,
        notes: a.notes,
        completedAt: a.completedAt,
        stage: {
          id: a.stage.id,
          order: a.stage.order,
          name: a.stage.name,
          nameFa: a.stage.nameFa,
          showAuthorIdentity: a.stage.showAuthorIdentity,
          aiRevealPolicy: a.stage.aiRevealPolicy,
          visibleFields: a.stage.visibleFields,
          eventName: a.stage.event.nameFa || a.stage.event.name,
          aiPrecedence: a.stage.event.aiPrecedence,
        },
        article: filteredArticle,
        aiEvaluation,
        aiAccessState,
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
      },
    });

    const latestAi = assignment.article.aiEvaluations[0] || null;
    const { aiEvaluation, aiAccessState } = buildStageFilteredPayload({
      article: assignment.article,
      stage: assignment.stage,
      assignmentStatus: 'COMPLETED',
      latestAiEvaluation: latestAi,
    });

    return { assignment: updated, aiEvaluation, aiAccessState };
  }
}
