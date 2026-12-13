import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { hashSecret } from '../../common/utils/crypto.util';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async createUser(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    university?: string;
    discipline?: string;
    roleCode?: string;
    tenantId?: string;
  }) {
    const email = data.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Email already exists');

    const passwordHash = await hashSecret(data.password);
    const role = data.roleCode
      ? await this.prisma.role.findUnique({ where: { code: data.roleCode } })
      : await this.prisma.role.findUnique({ where: { code: 'REVIEWER' } });

    return this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        university: data.university,
        discipline: data.discipline,
        isActive: true,
        isEmailVerified: true,
        memberships: data.tenantId ? { create: { tenantId: data.tenantId, isActive: true } } : undefined,
        userRoles: role
          ? { create: { roleId: role.id, tenantId: data.tenantId || null } }
          : undefined,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        university: true,
        discipline: true,
        isActive: true,
      },
    });
  }

  async listUsers(params: { search?: string; page?: number; limit?: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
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
