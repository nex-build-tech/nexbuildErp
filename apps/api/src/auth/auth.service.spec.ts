import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { DatabaseService } from '../database/database.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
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
      service.verifyMobileOtp(10, '999999'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('verifyMobileOtp: accepts Master Static OTP 111111 and issues tokens', async () => {
    const result = await service.verifyMobileOtp(10, '111111');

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
});
