import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { hashSecret } from '../../common/utils/crypto.util';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async createUser(data: {
    email: string;
    password?: string;
    firstName: string;
    lastName: string;
    firstNameFa?: string;
    lastNameFa?: string;
    university?: string;
    discipline?: string;
    roleCode?: string;
    maxConcurrent?: number;
    tenantId?: string;
  }) {
    const email = data.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('این ایمیل قبلاً ثبت شده است / Email already exists');

    const rawPassword = data.password?.trim() || '';
    const generatedPassword = rawPassword ? null : crypto.randomBytes(12).toString('base64url').slice(0, 14);
    const passwordHash = await hashSecret(rawPassword || generatedPassword!);
    const roleCode = data.roleCode || 'REVIEWER';
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        firstNameFa: data.firstNameFa?.trim() || null,
        lastNameFa: data.lastNameFa?.trim() || null,
        university: data.university?.trim() || undefined,
        discipline: data.discipline?.trim() || undefined,
        isActive: true,
        isEmailVerified: true,
        memberships: data.tenantId ? { create: { tenantId: data.tenantId, isActive: true } } : undefined,
        userRoles: role
          ? { create: { roleId: role.id, tenantId: data.tenantId || null } }
          : undefined,
        reviewerProfile:
          roleCode === 'REVIEWER'
            ? { create: { maxConcurrent: data.maxConcurrent || 22, isAvailable: true } }
            : undefined,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        university: true,
        discipline: true,
        isActive: true,
      },
    });

    return generatedPassword ? { ...user, generatedPassword } : user;
  }

  async listUsers(params: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(1000, Math.max(1, params.limit || 20));
    const where = params.search
      ? {
          OR: [
            { email: { contains: params.search, mode: 'insensitive' as const } },
            { firstName: { contains: params.search, mode: 'insensitive' as const } },
            { lastName: { contains: params.search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          firstNameFa: true,
          lastNameFa: true,
          university: true,
          discipline: true,
          orcid: true,
          isActive: true,
          isEmailVerified: true,
          createdAt: true,
          userRoles: {
            include: {
              role: { select: { id: true, code: true, name: true, nameFa: true } },
              tenant: { select: { id: true, name: true, slug: true } },
            },
          },
          _count: {
            select: {
              submittedArticles: true,
              reviewAssignments: true,
              reviewerInvitations: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async updateMyProfile(userId: string, data: Record<string, unknown>) {
    const allowed = [
      'firstName',
      'lastName',
      'firstNameFa',
      'lastNameFa',
      'university',
      'organizationName',
      'discipline',
      'researchFields',
      'orcid',
      'degree',
      'preferredLang',
    ];
    const patch: Record<string, unknown> = {};
    for (const key of allowed) {
      if (data[key] !== undefined) patch[key] = data[key];
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: patch,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        university: true,
        organizationName: true,
        discipline: true,
        researchFields: true,
        orcid: true,
        degree: true,
        preferredLang: true,
      },
    });
  }

  async getUserOverview(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        university: true,
        organizationName: true,
        discipline: true,
        orcid: true,
        degree: true,
        isActive: true,
        isEmailVerified: true,
        createdAt: true,
        reviewerProfile: true,
        userRoles: {
          include: {
            role: { select: { id: true, code: true, name: true, nameFa: true } },
            tenant: { select: { id: true, name: true, nameFa: true, slug: true } },
          },
        },
        submittedArticles: {
          select: { id: true, trackingCode: true, title: true, titleFa: true, status: true, articleType: true, updatedAt: true },
          orderBy: { updatedAt: 'desc' },
          take: 25,
        },
        reviewAssignments: {
          select: {
            id: true,
            dueDate: true,
            completedAt: true,
            isReplaced: true,
            round: {
              select: {
                roundNumber: true,
                article: { select: { id: true, trackingCode: true, title: true, titleFa: true, status: true } },
              },
            },
            review: { select: { rawScore: true, maxPossibleScore: true, normalizedScore: true, recommendation: true, isInScope: true, outOfScopeReason: true, isLocked: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        reviewerInvitations: {
          select: {
            id: true,
            status: true,
            isOutOfScope: true,
            declineNote: true,
            dueDate: true,
            round: {
              select: {
                article: { select: { id: true, trackingCode: true, title: true, titleFa: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');

    const stageAssignments = await this.prisma.reviewStageAssignment.findMany({
      where: { assigneeId: userId },
      select: {
        id: true,
        status: true,
        humanScore: true,
        recommendation: true,
        completedAt: true,
        stage: { select: { name: true, nameFa: true, order: true, event: { select: { name: true, nameFa: true } } } },
        article: { select: { id: true, trackingCode: true, title: true, titleFa: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    return { ...user, stageAssignments };
  }

  async adminUpdateUser(
    userId: string,
    data: {
      firstName?: string;
      lastName?: string;
      firstNameFa?: string;
      lastNameFa?: string;
      university?: string;
      organizationName?: string;
      discipline?: string;
      orcid?: string;
      degree?: string;
      isActive?: boolean;
      maxAssignments?: number;
    },
    actor?: AuthUser,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!existing) throw new NotFoundException('User not found');

    const targetIsSuperAdmin = existing.userRoles.some((ur) => ur.role.code === 'SUPER_ADMIN');
    if (targetIsSuperAdmin && !actor?.isSuperAdmin) {
      throw new ForbiddenException('Only Super Admin can modify a Super Admin account');
    }

    const { maxAssignments, ...userData } = data;
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(userData)) {
      if (v !== undefined) patch[k] = v;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: patch,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        firstNameFa: true,
        lastNameFa: true,
        university: true,
        organizationName: true,
        discipline: true,
        orcid: true,
        degree: true,
        isActive: true,
      },
    });

    if (typeof maxAssignments === 'number' && maxAssignments >= 1) {
      await this.prisma.reviewerProfile.upsert({
        where: { userId },
        update: { maxConcurrent: maxAssignments },
        create: { userId, maxConcurrent: maxAssignments },
      });
    }

    return updated;
  }

  async setUserActive(userId: string, isActive: boolean, actor?: AuthUser) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user) throw new NotFoundException('User not found');
    const targetIsSuperAdmin = user.userRoles.some((ur) => ur.role.code === 'SUPER_ADMIN');
    if (targetIsSuperAdmin && !actor?.isSuperAdmin) {
      throw new ForbiddenException('Only Super Admin can modify a Super Admin account');
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: { id: true, email: true, isActive: true },
    });
  }

  async adminResetPassword(userId: string, customPassword: string | undefined, actor?: AuthUser) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: true } } },
    });
    if (!existing) throw new NotFoundException('User not found');

    const targetIsSuperAdmin = existing.userRoles.some((ur) => ur.role.code === 'SUPER_ADMIN');
    if (targetIsSuperAdmin && !actor?.isSuperAdmin) {
      throw new ForbiddenException('Only Super Admin can reset a Super Admin password');
    }

    const raw = (customPassword || '').trim();
    const generatedPassword = raw && raw.length >= 8 ? raw : crypto.randomBytes(12).toString('base64url').slice(0, 14);
    const passwordHash = await hashSecret(generatedPassword);

    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
    await this.prisma.session.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });

    return {
      id: existing.id,
      email: existing.email,
      generatedPassword,
    };
  }

  async listReviewers(tenantId: string, search?: string) {
    return this.prisma.user.findMany({
      where: {
        isActive: true,
        userRoles: {
          some: {
            role: { code: 'REVIEWER' },
            OR: [{ tenantId }, { tenantId: null }],
          },
        },
        ...(search
          ? {
              OR: [
                { firstName: { contains: search, mode: 'insensitive' } },
                { lastName: { contains: search, mode: 'insensitive' } },
                { discipline: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        university: true,
        discipline: true,
        researchFields: true,
        reviewerProfile: true,
      },
    });
  }
}
