import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthUser {
  userId: string;
  email: string;
  sessionId: string;
  roles: Array<{ code: string; tenantId: string | null; permissions?: string[] }>;
  permissions: string[];
  isSuperAdmin: boolean;
}

export function hasTenantPermission(
  user: AuthUser | undefined,
  tenantId: string | null | undefined,
  permission: string,
): boolean {
  if (!user) return false;
  if (user.isSuperAdmin) return true;
  if (!tenantId) return (user.permissions || []).includes(permission);
  return (user.roles || []).some(
    (r) =>
      (r.tenantId === null || r.tenantId === tenantId) &&
      (r.permissions || []).includes(permission),
  );
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AuthUser;
    return data ? user?.[data] : user;
  },
);
