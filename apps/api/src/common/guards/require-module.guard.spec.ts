import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequireModuleGuard } from './require-module.guard';

describe('RequireModuleGuard (Fail-Closed Entitlements)', () => {
  function createContext(moduleCode: string | undefined, request: any) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(moduleCode),
    } as unknown as Reflector;
    const context: any = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };
    return { reflector, context };
  }

  function buildGuard(reflector: Reflector, rows: any[]) {
    const mockDb: any = {
      select: jest.fn().mockReturnValue({
        from: jest.fn().mockReturnValue({
          where: jest.fn().mockResolvedValue(rows),
        }),
      }),
    };
    return new RequireModuleGuard(reflector, { db: mockDb } as any);
  }

  it('fails closed when module row is absent (does NOT allow boss/admin bypass)', async () => {
    const { reflector, context } = createContext('REALTY_SALES', {
      user: { tenantId: 2, roleCode: 'boss' },
      tenant: { id: 2 },
    });
    const guard = buildGuard(reflector, []);
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it('fails closed when module is explicitly disabled even for admin role', async () => {
    const { reflector, context } = createContext('CONSTRUCTION_ERP', {
      user: { tenantId: 2, roleCode: 'admin' },
      tenant: { id: 2 },
    });
    const guard = buildGuard(reflector, [{ moduleCode: 'CONSTRUCTION_ERP', enabled: false }]);
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it('allows request when module is explicitly enabled for tenant', async () => {
    const { reflector, context } = createContext('CONSTRUCTION_ERP', {
      user: { tenantId: 1, roleCode: 'store' },
      tenant: { id: 1 },
    });
    const guard = buildGuard(reflector, [{ moduleCode: 'CONSTRUCTION_ERP', enabled: true }]);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('supports legacy ATTENDANCE aliases such as TRUSHIFT when enabled', async () => {
    const { reflector, context } = createContext('ATTENDANCE', {
      user: { tenantId: 1, roleCode: 'employee' },
      tenant: { id: 1 },
    });
    const guard = buildGuard(reflector, [{ moduleCode: 'TRUSHIFT', enabled: true }]);
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('throws ForbiddenException when tenant context is missing', async () => {
    const { reflector, context } = createContext('REALTY_SALES', {});
    const guard = buildGuard(reflector, []);
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });
});
