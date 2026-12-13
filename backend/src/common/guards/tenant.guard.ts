import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../decorators/current-user.decorator';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const tenantId = (req.headers['x-tenant-id'] || req.params?.tenantId || req.query?.tenantId) as string | undefined;
    if (!tenantId) {
      throw new BadRequestException('x-tenant-id header or tenantId is required');
    }

    const user = req.user as AuthUser | undefined;
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    req.tenantId = tenantId;
    if (user.isSuperAdmin) {
      return true;
    }

    const membership = await this.prisma.membership.findUnique({
      where: { userId_tenantId: { userId: user.userId, tenantId } },
    });
    const hasScopedRole = (user.roles || []).some((r) => r.tenantId === tenantId || r.tenantId === null);

    if ((!membership || !membership.isActive) && !hasScopedRole) {
      throw new ForbiddenException('You do not have access to this journal/conference tenant');
    }
    return true;
  }
}
