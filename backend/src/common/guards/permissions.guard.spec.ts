import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthUser, hasTenantPermission } from '../decorators/current-user.decorator';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard & tenant-scoped permissions', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;
  const guard = new PermissionsGuard(reflector);

  const multiTenantUser: AuthUser = {
    userId: 'u1',
    email: 'multi@example.com',
    sessionId: 's1',
    isSuperAdmin: false,
    permissions: ['tenant:manage', 'article:view_all', 'review:submit'],
    roles: [
      {
        code: 'CONFERENCE_ADMIN',
        tenantId: 'tenant-a',
        permissions: ['tenant:manage', 'article:view_all'],
      },
      {
        code: 'REVIEWER',
        tenantId: 'tenant-b',
        permissions: ['review:submit'],
      },
    ],
  };

  const makeCtx = (user: AuthUser, tenantHeader?: string): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          headers: tenantHeader ? { 'x-tenant-id': tenantHeader } : {},
          params: {},
          query: {},
        }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('allows an action when user has the required permission in the active tenant', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['tenant:manage']);
    expect(guard.canActivate(makeCtx(multiTenantUser, 'tenant-a'))).toBe(true);
    expect(hasTenantPermission(multiTenantUser, 'tenant-a', 'article:view_all')).toBe(true);
  });

  it('blocks cross-tenant privilege escalation when permission belongs only to another tenant', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['tenant:manage']);
    expect(() => guard.canActivate(makeCtx(multiTenantUser, 'tenant-b'))).toThrow(ForbiddenException);
    expect(hasTenantPermission(multiTenantUser, 'tenant-b', 'article:view_all')).toBe(false);
    expect(hasTenantPermission(multiTenantUser, 'tenant-b', 'review:submit')).toBe(true);
  });

  it('always allows super admin across any tenant', () => {
    const superAdmin: AuthUser = { ...multiTenantUser, isSuperAdmin: true, roles: [], permissions: [] };
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['tenant:manage']);
    expect(guard.canActivate(makeCtx(superAdmin, 'tenant-b'))).toBe(true);
    expect(hasTenantPermission(superAdmin, 'tenant-b', 'article:view_all')).toBe(true);
  });
});
