import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { AuthUser } from '../decorators/current-user.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }
    if (user.isSuperAdmin) {
      return true;
    }

    const reqTenantId = (request.tenantId ||
      request.headers?.['x-tenant-id'] ||
      request.params?.tenantId ||
      request.query?.tenantId) as string | undefined;

    let userPerms: Set<string>;
    if (reqTenantId && Array.isArray(user.roles) && user.roles.some((r) => Array.isArray(r.permissions))) {
      userPerms = new Set<string>();
      for (const r of user.roles) {
        if (r.tenantId === null || r.tenantId === reqTenantId) {
          for (const p of r.permissions || []) userPerms.add(p);
        }
      }
    } else {
      userPerms = new Set(user.permissions || []);
    }

    const hasAll = required.every((perm) => userPerms.has(perm));
    if (!hasAll) {
      throw new ForbiddenException(`Missing required permission: ${required.join(', ')}`);
    }
    return true;
  }
}
