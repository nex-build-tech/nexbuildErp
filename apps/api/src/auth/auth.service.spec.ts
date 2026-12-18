import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { DatabaseService } from '../database/database.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
import * as bcrypt from 'bcryptjs';

describe('AuthService - Mobile OTP MFA', () => {
  let service: AuthService;
  let mockDbService: any;
  let mockJwtService: any;
  let mockConfigService: any;

  const samplePasswordHash = bcrypt.hashSync('pass123', 8);

  const sampleUser = {
    id: 10,
    uuid: 'uuid-10',
    tenantId: 1,
    roleId: 4,
    username: 'store_mgr',
    fullName: 'Suresh Patel',
    email: 'suresh@kings.in',
    phone: '+91 98200 33333',
    passwordHash: samplePasswordHash,
    status: 'active',
    totpEnabled: false,
    totpSecret: null,
    backupCodes: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    lastLoginAt: null,
    deletedAt: null,
  };

  const sampleRole = {
    id: 4,
    code: 'store',
    name: 'Store Keeper',
  };

  const sampleTenant = {
    id: 1,
    name: 'Kings Builders',
    slug: 'kings',
    plan: 'enterprise',
    mfaEnabled: true,
  };

  beforeEach(async () => {
    mockDbService = {
      db: {
        select: jest.fn().mockReturnValue({
          from: jest.fn().mockReturnValue({
            innerJoin: jest.fn().mockReturnValue({
              innerJoin: jest.fn().mockReturnValue({
                where: jest.fn().mockReturnValue({
                  limit: jest.fn().mockResolvedValue([
                    {
                      user: sampleUser,
                      role: sampleRole,
                      tenant: sampleTenant,
                    },
                  ]),
                }),
              }),
              where: jest.fn().mockReturnValue({
                limit: jest.fn().mockResolvedValue([
                  {
                    user: sampleUser,
                    role: sampleRole,
                  },
                ]),
              }),
            }),
            where: jest.fn().mockResolvedValue([
              { code: 'inventory.view' },
            ]),
          }),
        }),
        update: jest.fn().mockReturnValue({
          set: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue([]),
          }),
        }),
        insert: jest.fn().mockReturnValue({
          values: jest.fn().mockResolvedValue([]),
        }),
      },
    };

    mockJwtService = {
      signAsync: jest.fn().mockResolvedValue('mock-jwt-access-token-xyz'),
    };

    mockConfigService = {
      get: jest.fn().mockReturnValue('15m'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: DatabaseService, useValue: mockDbService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('login step 1: valid password without OTP triggers Mobile OTP challenge', async () => {
    const result: any = await service.login(
      { username: 'store_mgr', password: 'pass123' },
      sampleTenant as any,
    );

    expect(result.requireOtp).toBe(true);
    expect(result.require2fa).toBe(true);
    expect(result.userId).toBe(10);
    expect(result.username).toBe('store_mgr');
    expect(result.phone).toBeDefined();
    expect(result.message).toContain('verification code');
  });

  it('verifyMobileOtp: rejects invalid OTP code', async () => {
    await expect(
      service.verifyMobileOtp(10, '000000'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('verifyMobileOtp: accepts Master Static OTP 999999 and issues tokens', async () => {
    const result = await service.verifyMobileOtp(10, '999999');

    expect(result.accessToken).toBe('mock-jwt-access-token-xyz');
    expect(result.user.username).toBe('store_mgr');
    expect(result.user.role.code).toBe('store');
    expect(result.tenant.slug).toBe('kings');
  });

  it('resendMobileOtp: dispatches new OTP without leaking secret code', async () => {
    mockDbService.db.select = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([{ user: sampleUser }]),
        }),
      }),
    });

    const result = await service.resendMobileOtp(10);
    expect(result.success).toBe(true);
    expect(result.phone).toBeDefined();
    expect(result.message).toContain('verification code');
    expect((result as any).otp).toBeUndefined();
  });

  it('verifyMobileOtp & refresh store tenantId and SHA-256 tokenLookupHash on refreshTokens', async () => {
    const insertCalls: any[] = [];
    mockDbService.db.insert = jest.fn().mockReturnValue({
      values: jest.fn(async (val: any) => {
        insertCalls.push(val);
        return [];
      }),
    });

    const loginRes = await service.verifyMobileOtp(10, '999999');
    const insertedRefresh = insertCalls.find((c) => c && c.tokenHash && c.tokenLookupHash);
    expect(insertedRefresh).toBeDefined();
    expect(insertedRefresh.tenantId).toBe(1);
    expect(insertedRefresh.userId).toBe(10);
    expect(insertedRefresh.tokenLookupHash).toBe(
      createHash('sha256').update(loginRes.refreshToken).digest('hex'),
    );

    // Verify refresh rotates token cleanly via indexed lookup hash
    const rawOld = 'old-refresh-token-abc';
    const oldBcrypt = await bcrypt.hash(rawOld, 8);
    const oldLookup = createHash('sha256').update(rawOld).digest('hex');

    let selectCount = 0;
    mockDbService.db.select = jest.fn().mockImplementation(() => ({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockImplementation(async () => {
          selectCount += 1;
          if (selectCount === 1) {
            return [
              {
                id: 77,
                tenantId: 1,
                userId: 10,
                tokenHash: oldBcrypt,
                tokenLookupHash: oldLookup,
                expiresAt: new Date(Date.now() + 60_000),
                revokedAt: null,
              },
            ];
          }
          return [];
        }),
        innerJoin: jest.fn().mockReturnValue({
          innerJoin: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                { user: sampleUser, role: sampleRole, tenant: sampleTenant },
              ]),
            }),
          }),
        }),
      }),
    }));

    insertCalls.length = 0;
    const rotated = await service.refresh(rawOld);
    expect(rotated.accessToken).toBe('mock-jwt-access-token-xyz');
    expect(rotated.refreshToken).not.toBe(rawOld);
    const rotatedInsert = insertCalls.find((c) => c && c.tokenLookupHash);
    expect(rotatedInsert?.tenantId).toBe(1);
  });

  it('Phase 3: login blocks suspended workspace and admin portal blocks non-superadmin', async () => {
    mockDbService.db.select = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnValue({
          innerJoin: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                {
                  user: sampleUser,
                  role: sampleRole,
                  tenant: { ...sampleTenant, status: 'suspended' },
                },
              ]),
            }),
          }),
        }),
      }),
    });

    await expect(
      service.login({ username: 'store_mgr', password: 'pass123' }, sampleTenant as any),
    ).rejects.toThrow(ForbiddenException);

    mockDbService.db.select = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnValue({
          innerJoin: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                {
                  user: sampleUser,
                  role: sampleRole,
                  tenant: { ...sampleTenant, status: 'active' },
                },
              ]),
            }),
          }),
        }),
      }),
    });

    await expect(
      service.login(
        { username: 'store_mgr', password: 'pass123' },
        sampleTenant as any,
        '127.0.0.1',
        'jest',
        { isPlatformHost: true, resolvedHost: 'admin.nexbuilderp.com' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('Phase 3: disables master OTP 111111 when allowMasterOtp is false and validates mfaChallengeToken', async () => {
    mockConfigService.get = jest.fn().mockImplementation((key: string) => {
      if (key === 'auth.allowMasterOtp') return false;
      return '15m';
    });

    await expect(service.verifyMobileOtp(10, '111111')).rejects.toThrow(
      UnauthorizedException,
    );

    mockConfigService.get = jest.fn().mockImplementation((key: string) => {
      if (key === 'auth.requireMfaChallengeToken') return true;
      return '15m';
    });

    await expect(service.verifyMobileOtp(10, '111111')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('Phase 3: exchanges workspace handoff token atomically and blocks cross-tenant replay', async () => {
    const rawCode = 'one-time-handoff-code-xyz';
    const tokenHash = createHash('sha256').update(rawCode).digest('hex');
    let selectCall = 0;

    mockDbService.db.select = jest.fn().mockImplementation(() => {
      selectCall += 1;
      if (selectCall === 1) {
        return {
          from: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                {
                  id: 55,
                  tokenHash,
                  superAdminUserId: 1,
                  targetTenantId: 2,
                  targetUserId: 20,
                  expiresAt: new Date(Date.now() + 60_000),
                  usedAt: null,
                },
              ]),
            }),
          }),
        };
      }
      if (selectCall === 2) {
        return {
          from: jest.fn().mockReturnValue({
            innerJoin: jest.fn().mockReturnValue({
              where: jest.fn().mockReturnValue({
                limit: jest.fn().mockResolvedValue([{ id: 1, roleCode: 'super_admin' }]),
              }),
            }),
          }),
        };
      }
      if (selectCall === 3) {
        return {
          from: jest.fn().mockReturnValue({
            innerJoin: jest.fn().mockReturnValue({
              innerJoin: jest.fn().mockReturnValue({
                where: jest.fn().mockReturnValue({
                  limit: jest.fn().mockResolvedValue([
                    {
                      user: { ...sampleUser, id: 20, tenantId: 2, username: 'abc_boss' },
                      role: { id: 10, code: 'boss', name: 'Owner' },
                      tenant: { id: 2, name: 'ABC Infra', slug: 'abc', status: 'active', plan: 'enterprise' },
                    },
                  ]),
                }),
              }),
            }),
          }),
        };
      }
      return {
        from: jest.fn().mockReturnValue({
          innerJoin: jest.fn().mockReturnValue({
            where: jest.fn().mockResolvedValue([]),
          }),
          where: jest.fn().mockResolvedValue([]),
        }),
      };
    });

    const tenant2: any = { id: 2, name: 'ABC Infra', slug: 'abc', status: 'active', plan: 'enterprise' };
    const session = await service.exchangeWorkspaceHandoff(rawCode, tenant2);
    expect(session.accessToken).toBe('mock-jwt-access-token-xyz');
    expect(session.tenant.slug).toBe('abc');

    // Simulate race/replay where atomic update returns affectedRows: 0
    selectCall = 0;
    mockDbService.db.update = jest.fn().mockReturnValue({
      set: jest.fn().mockReturnValue({
        where: jest.fn().mockResolvedValue([{ affectedRows: 0 }]),
      }),
    });

    await expect(service.exchangeWorkspaceHandoff(rawCode, tenant2)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('Phase 3: confirms tenant-scoped password reset and rejects stale pwdStamp', async () => {
    mockJwtService.verifyAsync = jest.fn().mockResolvedValue({
      sub: 10,
      tenantId: 1,
      pwdStamp: samplePasswordHash.slice(0, 16),
      purpose: 'password_reset',
    });
    mockDbService.db.select = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([sampleUser]),
        }),
      }),
    });

    const okRes = await service.confirmPasswordReset(
      'reset-jwt-123',
      'NewStrong#2026',
      { ...sampleTenant, status: 'active' } as any,
    );
    expect(okRes.success).toBe(true);

    // Reject token minted for tenant 2 used on tenant 1
    mockJwtService.verifyAsync = jest.fn().mockResolvedValue({
      sub: 10,
      tenantId: 2,
      pwdStamp: samplePasswordHash.slice(0, 16),
      purpose: 'password_reset',
    });

    await expect(
      service.confirmPasswordReset(
        'reset-jwt-wrong-tenant',
        'NewStrong#2026',
        { ...sampleTenant, status: 'active' } as any,
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('allows tenant-scoped password reset with secret code and identifier', async () => {
    mockConfigService.get = jest.fn().mockImplementation((key: string) => {
      if (key === 'auth.allowPasswordResetSecret') return true;
      if (key === 'auth.passwordResetSecret') return 'NEXBUILD_RESET_2026';
      return '15m';
    });

    mockDbService.db.select = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue([sampleUser]),
        }),
      }),
    });

    const okRes = await service.confirmPasswordReset(
      'NEXBUILD_RESET_2026',
      'NewStrong#2026',
      { ...sampleTenant, status: 'active' } as any,
      '127.0.0.1',
      'jest',
      'testuser',
    );
    expect(okRes.success).toBe(true);

    // Reject secret code without identifier
    await expect(
      service.confirmPasswordReset(
        'NEXBUILD_RESET_2026',
        'NewStrong#2026',
        { ...sampleTenant, status: 'active' } as any,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('auto-resolves tenant across organizations when logging in on apex platform host without slug', async () => {
    const abcTenant = { id: 2, name: 'ABC Infra', slug: 'abc', status: 'active', plan: 'enterprise', mfaEnabled: false };
    const abcUser = {
      ...sampleUser,
      id: 22,
      tenantId: 2,
      username: 'rahul_abc',
      email: 'rahul@abc.in',
      passwordHash: bcrypt.hashSync('abcPass123', 8),
    };

    mockDbService.db.select = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnValue({
          innerJoin: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                { user: abcUser, role: sampleRole, tenant: abcTenant },
              ]),
            }),
          }),
        }),
      }),
    });

    const step1: any = await service.login(
      { username: 'rahul_abc', password: 'abcPass123', clientType: 'mobile' },
      undefined,
      '127.0.0.1',
      'jest',
      { isPlatformHost: true, resolvedHost: 'nexbuilderp.com' },
    );

    expect(step1.requireOtp).toBe(true);
    expect(step1.tenantSlug).toBe('abc');
    expect(step1.userId).toBe(22);
  });

  it('resolves exact workspace by password when multiple tenants share the same username, and rejects wrong passwords cleanly', async () => {
    const kingsTenant = { id: 1, name: 'Kings Builders', slug: 'kings', status: 'active', plan: 'enterprise', mfaEnabled: false };
    const abcTenant = { id: 2, name: 'ABC Infra', slug: 'abc', status: 'active', plan: 'enterprise', mfaEnabled: false };

    const kingsSiteMgr = {
      ...sampleUser,
      id: 10,
      tenantId: 1,
      username: 'sitemgr',
      passwordHash: bcrypt.hashSync('kingsPass!', 8),
    };
    const abcSiteMgr = {
      ...sampleUser,
      id: 25,
      tenantId: 2,
      username: 'sitemgr',
      passwordHash: bcrypt.hashSync('abcPass!', 8),
    };

    mockDbService.db.select = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnValue({
          innerJoin: jest.fn().mockReturnValue({
            where: jest.fn().mockReturnValue({
              limit: jest.fn().mockResolvedValue([
                { user: kingsSiteMgr, role: sampleRole, tenant: kingsTenant },
                { user: abcSiteMgr, role: sampleRole, tenant: abcTenant },
              ]),
            }),
          }),
        }),
      }),
    });

    const res: any = await service.login(
      { username: 'sitemgr', password: 'abcPass!', clientType: 'mobile' },
      undefined,
      '127.0.0.1',
      'jest',
      { isPlatformHost: true, resolvedHost: 'nexbuilderp.com' },
    );

    expect(res.requireOtp).toBe(true);
    expect(res.userId).toBe(25);
    expect(res.tenantSlug).toBe('abc');

    // Wrong password should throw Invalid credentials without incrementing any lockout counter
    const updateSpy = jest.fn();
    mockDbService.db.update = updateSpy;
    await expect(
      service.login(
        { username: 'sitemgr', password: 'wrongPassword', clientType: 'mobile' },
        undefined,
        '127.0.0.1',
        'jest',
        { isPlatformHost: true, resolvedHost: 'nexbuilderp.com' },
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(updateSpy).not.toHaveBeenCalled();
  });
});
