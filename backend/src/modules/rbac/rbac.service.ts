import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RbacService {
  constructor(private readonly prisma: PrismaService) {}

  listPermissions() {
    return this.prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] });
  }

  listRoles() {
    return this.prisma.role.findMany({
      include: {
        rolePermissions: { include: { permission: true } },
        _count: { select: { userRoles: true } },
      },
      orderBy: { code: 'asc' },
    });
  }

  async createRole(data: { code: string; name: string; nameFa: string; description?: string; permissionIds?: string[] }) {
    const code = data.code.trim().toUpperCase();
    const existing = await this.prisma.role.findUnique({ where: { code } });
    if (existing) throw new ConflictException('Role code already exists');

    return this.prisma.role.create({
      data: {
        code,
        name: data.name,
        nameFa: data.nameFa,
        description: data.description,
        rolePermissions: data.permissionIds?.length
          ? { create: data.permissionIds.map((permissionId) => ({ permissionId })) }
          : undefined,
      },
      include: { rolePermissions: { include: { permission: true } } },
    });
  }

  async updateRolePermissions(roleId: string, permissionIds: string[]) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Role not found');

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId } }),
      this.prisma.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
        skipDuplicates: true,
      }),
    ]);

    return this.prisma.role.findUnique({
      where: { id: roleId },
      include: { rolePermissions: { include: { permission: true } } },
    });
  }

  async assignRoleToUser(userId: string, roleId: string, tenantId: string | null) {
    const existing = await this.prisma.userRole.findFirst({
      where: { userId, roleId, tenantId },
    });
    if (existing) return existing;

    if (tenantId) {
      await this.prisma.membership.upsert({
        where: { userId_tenantId: { userId, tenantId } },
        update: { isActive: true },
        create: { userId, tenantId, isActive: true },
      });
    }

    return this.prisma.userRole.create({
      data: { userId, roleId, tenantId },
      include: { role: true, tenant: true },
    });
  }

  async revokeUserRole(userRoleId: string) {
    await this.prisma.userRole.delete({ where: { id: userRoleId } });
    return { success: true };
  }
}
