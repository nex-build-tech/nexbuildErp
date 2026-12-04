import { BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
import { SuperAdminService } from './super-admin.service';

describe('SuperAdminService (Phase 2 Validation, Quotas & Domain Rules)', () => {
  const jwtService = { signAsync: jest.fn(async () => 'signed-token') } as any;
  const configService = { get: jest.fn(() => 'nexbuilderp.com') } as any;

  it('rejects reserved subdomain slugs during tenant onboarding', async () => {
    const dbService = { db: { select: jest.fn(), insert: jest.fn() } } as any;
    const service = new SuperAdminService(dbService, jwtService, configService);

    await expect(
      service.createTenant({ name: 'Fake Admin Corp', slug: 'admin' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createTenant({ name: 'Fake API Corp', slug: 'api' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects unsafe javascript: URLs in tenant branding updates', async () => {
    const chain: any = {
      from: jest.fn(() => chain),
      where: jest.fn(() => chain),
      limit: jest.fn(async () => [{ id: 1, slug: 'kings', deletedAt: null }]),
    };
    const dbService = { db: { select: jest.fn(() => chain), update: jest.fn() } } as any;
    const service = new SuperAdminService(dbService, jwtService, configService);

    await expect(
      service.updateTenantBranding(1, { logoUrl: 'javascript:alert(1)' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents lowering maxUsers below current active user count', async () => {
    let call = 0;
    const chain: any = {
      from: jest.fn(() => chain),
      where: jest.fn(() => {
        call += 1;
        if (call === 2) return Promise.resolve([{ val: 12 }]);
        return chain;
      }),
      limit: jest.fn(async () => [{ id: 1, slug: 'kings', maxUsers: 25, deletedAt: null }]),
    };
    const dbService = { db: { select: jest.fn(() => chain), update: jest.fn() } } as any;
    const service = new SuperAdminService(dbService, jwtService, configService);

    await expect(
      service.updateTenantPlan(1, { maxUsers: 10 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('issues hashed one-time workspace handoff URLs targeting tenant primary hostname', async () => {
    let call = 0;
    const insertCalls: any[] = [];
    const chain: any = {
      from: jest.fn(() => chain),
      innerJoin: jest.fn(() => chain),
      where: jest.fn(() => {
        call += 1;
        // Call 2 is resolveTargetAdminUserForTenant (no .limit())
        if (call === 2) {
          return Promise.resolve([
            {
              id: 42,
              uuid: 'u-boss',
              username: 'abc_boss',
              fullName: 'ABC Boss',
              email: 'boss@abc.com',
              phone: '+91 98200 11111',
              avatarUrl: null,
              roleId: 2,
              totpEnabled: false,
              roleCode: 'boss',
              roleName: 'Owner / Boss',
            },
          ]);
        }
        return chain;
      }),
      limit: jest.fn(async () => {
        // Call 1: findTenantOrThrow, Call 3: primary domain lookup
        if (call === 1) {
          return [{ id: 2, slug: 'abc', name: 'ABC Infra', status: 'active', deletedAt: null }];
        }
        return [{ hostname: 'abc.nexbuilderp.com' }];
      }),
    };

    const dbService = {
      db: {
        select: jest.fn(() => chain),
        insert: jest.fn(() => ({
          values: jest.fn(async (v: any) => {
            insertCalls.push(v);
            return [];
          }),
        })),
      },
    } as any;

    const service = new SuperAdminService(dbService, jwtService, configService);
    const res = await service.createWorkspaceHandoff(2, 1);

    expect(res.targetHostname).toBe('abc.nexbuilderp.com');
    expect(res.targetUrl).toMatch(/^https:\/\/abc\.nexbuilderp\.com\/sso\?code=/);
    expect(insertCalls.length).toBe(2); // workspaceHandoffTokens + auditLogs
    expect(insertCalls[0].tokenHash).toBe(
      createHash('sha256').update(res.handoffCode).digest('hex'),
    );
    expect(insertCalls[0].targetTenantId).toBe(2);
    expect(insertCalls[0].targetUserId).toBe(42);
    expect(insertCalls[1].action).toBe('super_admin.workspace_handoff_issued');
  });
});
