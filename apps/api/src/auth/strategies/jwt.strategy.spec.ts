jest.mock('@nestjs/passport', () => ({
  PassportStrategy: () =>
    class {
      constructor(_opts?: any) {}
    },
}));
jest.mock('passport-jwt', () => ({
  ExtractJwt: {
    fromAuthHeaderAsBearerToken: jest.fn(() => () => null),
  },
  Strategy: class {},
}));

import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtStrategy, JwtPayload } from './jwt.strategy';

describe('JwtStrategy Tenant & Token Binding (Phase 3)', () => {
  const activeUser = {
    id: 10,
    uuid: 'u-10',
    username: 'suresh',
    fullName: 'Suresh',
    email: 'suresh@kings.in',
    phone: '+91 98200 11111',
    profileCompleted: true,
    tenantId: 1,
    roleId: 4,
    status: 'active',
  };
  const staffRole = { id: 4, code: 'store', name: 'Store Keeper' };
  const superAdminRole = { id: 1, code: 'super_admin', name: 'Platform Super Admin' };
  const activeTenant = { id: 1, slug: 'kings', status: 'active' };

  function buildStrategy(record: any | null, perms = [{ code: 'stock.view' }]) {
    let callCount = 0;
    const mockDb: any = {
      select: jest.fn(() => {
        callCount += 1;
        if (callCount === 1) {
          return {
            from: jest.fn().mockReturnValue({
              innerJoin: jest.fn().mockReturnValue({
                innerJoin: jest.fn().mockReturnValue({
                  where: jest.fn().mockReturnValue({
                    limit: jest.fn().mockResolvedValue(record ? [record] : []),
                  }),
                }),
              }),
            }),
          };
        }
        return {
          from: jest.fn().mockReturnValue({
            innerJoin: jest.fn().mockReturnValue({
              where: jest.fn().mockResolvedValue(perms),
            }),
          }),
        };
      }),
    };
    const mockConfig: any = {
      get: jest.fn().mockReturnValue('test-access-secret-min-32-chars-xxxxxxxxxx'),
    };
    return new JwtStrategy(mockConfig, { db: mockDb } as any);
  }

  const basePayload: JwtPayload = {
    sub: 10,
    uuid: 'u-10',
    username: 'suresh',
    roleCode: 'store',
    tenantId: 1,
    tenantSlug: 'kings',
    purpose: 'access',
  };

  it('rejects non-access token purpose (e.g. mfa_challenge or password_reset)', async () => {
    const strategy = buildStrategy({ user: activeUser, role: staffRole, tenant: activeTenant });
    await expect(
      strategy.validate(
        { tenant: { id: 1 } } as any,
        { ...basePayload, purpose: 'mfa_challenge' },
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects tokens when tenant is suspended or inactive', async () => {
    const strategy = buildStrategy({
      user: activeUser,
      role: staffRole,
      tenant: { ...activeTenant, status: 'suspended' },
    });
    await expect(
      strategy.validate({ tenant: { id: 1 } } as any, basePayload),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects valid tenant-1 JWT used against tenant-2 host', async () => {
    const strategy = buildStrategy({ user: activeUser, role: staffRole, tenant: activeTenant });
    await expect(
      strategy.validate({ tenant: { id: 2 }, isPlatformHost: false } as any, basePayload),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects regular tenant user on platform host lacking tenant context', async () => {
    const strategy = buildStrategy({ user: activeUser, role: staffRole, tenant: activeTenant });
    await expect(
      strategy.validate({ isPlatformHost: true } as any, basePayload),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('allows super_admin on platform host and returns normalized user fields', async () => {
    const strategy = buildStrategy({ user: activeUser, role: superAdminRole, tenant: activeTenant });
    const res = await strategy.validate(
      { isPlatformHost: true, originalUrl: '/api/v1/super-admin/tenants' } as any,
      { ...basePayload, roleCode: 'super_admin' },
    );
    expect(res.id).toBe(10);
    expect(res.userId).toBe(10);
    expect(res.roles).toEqual(['super_admin']);
    expect(res.tenantId).toBe(1);
  });

  it('allows valid matching tenant user with active workspace', async () => {
    const strategy = buildStrategy({ user: activeUser, role: staffRole, tenant: activeTenant });
    const res = await strategy.validate(
      { tenant: { id: 1 }, isPlatformHost: false } as any,
      basePayload,
    );
    expect(res.tenantSlug).toBe('kings');
    expect(res.permissions).toEqual(['stock.view']);
  });
});
