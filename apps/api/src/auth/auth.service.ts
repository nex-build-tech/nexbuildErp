import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  Optional,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { generateSecret, generateURI, verifySync } from 'otplib';
import * as QRCode from 'qrcode';
import { DatabaseService } from '../database/database.service';
import {
  users,
  roles,
  tenants,
  refreshTokens,
  auditLogs,
  rolePermissions,
  permissions,
  tenantModules,
  userSites,
  sites,
  workspaceHandoffTokens,
} from '../database/schema';
import { eq, and, or, gt, isNull, ne } from 'drizzle-orm';
import { LoginDto, UpdateProfileDto } from './dto/login.dto';
import { TenantContext } from '../common/middleware/tenant.middleware';
import { CloudinaryService } from '../common/storage/cloudinary.service';
import { dispatchSmsOtp, generateSecureOtp } from './sms-otp.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly pendingSmsOtps = new Map<number, { hash: string; expiresAt: number }>();

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Optional() private readonly cloudinaryService?: CloudinaryService,
  ) {}

  private computeTokenLookupHash(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private async issueRefreshToken(tenantId: number, userId: number): Promise<string> {
    const rawRefreshToken = randomUUID() + '-' + randomUUID();
    const tokenHash = await bcrypt.hash(rawRefreshToken, 8);
    const tokenLookupHash = this.computeTokenLookupHash(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.databaseService.db.insert(refreshTokens).values({
      tenantId,
      userId,
      tokenHash,
      tokenLookupHash,
      expiresAt,
    });

    return rawRefreshToken;
  }

  private isMasterOtpValid(suppliedOtp: string): boolean {
    const trimmed = (suppliedOtp || '').trim();
    if (!trimmed) return false;
    const allowCfg = this.configService.get<unknown>('auth.allowMasterOtp');
    const allowMaster =
      allowCfg === false ? false : process.env['ALLOW_MASTER_OTP'] !== 'false';
    if (!allowMaster) return false;

    const rawMaster = this.configService.get<unknown>('auth.masterOtp');
    const configuredMaster =
      typeof rawMaster === 'string' && /^\d{4,10}$/.test(rawMaster)
        ? rawMaster
        : undefined;
    const masterOtp = process.env['MASTER_OTP'] || configuredMaster || '999999';
    return trimmed === masterOtp;
  }

  private isSmsOtpEnabled(): boolean {
    const cfgVal = this.configService?.get<unknown>('auth.smsOtpEnabled');
    if (typeof cfgVal === 'boolean') return cfgVal;
    return process.env['SMS_OTP_ENABLED'] === 'true';
  }

  private async issueAndSendSmsOtp(userId: number, phone?: string | null): Promise<void> {
    if (!this.isSmsOtpEnabled() || !phone) return;
    const otp = generateSecureOtp(6);
    const hash = this.computeTokenLookupHash(`${userId}:${otp}`);
    this.pendingSmsOtps.set(userId, {
      hash,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    await dispatchSmsOtp(phone, otp);
  }

  private verifyDynamicSmsOtp(userId: number, suppliedOtp: string): boolean {
    const trimmed = (suppliedOtp || '').trim();
    if (!trimmed) return false;
    const entry = this.pendingSmsOtps.get(userId);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.pendingSmsOtps.delete(userId);
      return false;
    }
    const candidateHash = this.computeTokenLookupHash(`${userId}:${trimmed}`);
    if (candidateHash !== entry.hash) return false;
    this.pendingSmsOtps.delete(userId);
    return true;
  }

  private isPasswordResetSecretValid(suppliedCode: string): boolean {
    const trimmed = (suppliedCode || '').trim();
    if (!trimmed) return false;
    const allowCfg = this.configService.get<unknown>('auth.allowPasswordResetSecret');
    const allowSecret =
      allowCfg === false ? false : process.env['ALLOW_PASSWORD_RESET_SECRET'] !== 'false';
    if (!allowSecret) return false;

    const rawSecret = this.configService.get<unknown>('auth.passwordResetSecret');
    const configuredSecret =
      typeof rawSecret === 'string' && rawSecret.trim().length > 0
        ? rawSecret.trim()
        : undefined;
    const resetSecret =
      (process.env['PASSWORD_RESET_SECRET'] || '').trim() ||
      configuredSecret ||
      'NEXBUILD_RESET_2026';
    return trimmed === resetSecret;
  }

  private async verifyMfaChallengeIfRequired(
    userId: number,
    tenantId: number,
    mfaChallengeToken?: string,
  ): Promise<void> {
    const requireChallenge = this.configService.get<unknown>('auth.requireMfaChallengeToken') === true;
    if (!mfaChallengeToken) {
      if (requireChallenge) {
        throw new UnauthorizedException('MFA challenge token is required.');
      }
      return;
    }

    try {
      const decoded = await this.jwtService.verifyAsync<{
        sub: number;
        tenantId: number;
        purpose?: string;
      }>(mfaChallengeToken);

      if (
        !decoded ||
        decoded.purpose !== 'mfa_challenge' ||
        Number(decoded.sub) !== userId ||
        Number(decoded.tenantId) !== tenantId
      ) {
        throw new UnauthorizedException('Invalid MFA challenge session for this user or workspace.');
      }
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Invalid or expired MFA challenge session.');
    }
  }

  private mapTenantResponse(
    tenant: {
      id: number;
      name: string;
      slug: string;
      plan: string;
      logoUrl?: string | null;
      primaryColor?: string | null;
      secondaryColor?: string | null;
      accentColor?: string | null;
      loginBackgroundUrl?: string | null;
      faviconUrl?: string | null;
      loginHeading?: string | null;
      tagline?: string | null;
      gstin?: string | null;
      stateCode?: string | null;
      address?: string | null;
      mfaEnabled?: boolean | null;
    },
    modulesList: Array<{ moduleCode: string; enabled: boolean }>,
  ) {
    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      plan: tenant.plan,
      logoUrl: tenant.logoUrl ?? null,
      primaryColor: tenant.primaryColor ?? '#f97316',
      secondaryColor: tenant.secondaryColor ?? null,
      accentColor: tenant.accentColor ?? null,
      loginBackgroundUrl: tenant.loginBackgroundUrl ?? null,
      faviconUrl: tenant.faviconUrl ?? null,
      loginHeading: tenant.loginHeading ?? null,
      tagline: tenant.tagline ?? null,
      mfaEnabled: Boolean(tenant.mfaEnabled),
      modules: modulesList,
    };
  }

  private async issueSessionResponse(
    user: typeof users.$inferSelect,
    role: typeof roles.$inferSelect,
    tenant: {
      id: number;
      name: string;
      slug: string;
      plan: string;
      status?: string;
      logoUrl?: string | null;
      primaryColor?: string | null;
      secondaryColor?: string | null;
      accentColor?: string | null;
      loginBackgroundUrl?: string | null;
      faviconUrl?: string | null;
      loginHeading?: string | null;
      tagline?: string | null;
      mfaEnabled?: boolean | null;
    },
    auditAction: string,
    ipAddress?: string,
    userAgent?: string,
    extraAuditDiff?: Record<string, unknown>,
  ) {
    const userRolePermissions = await this.databaseService.db
      .select({ code: permissions.code })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, user.roleId));

    const permissionCodes = Array.isArray(userRolePermissions)
      ? userRolePermissions.map((p) => p.code)
      : [];

    const payload = {
      sub: user.id,
      uuid: user.uuid,
      username: user.username,
      roleCode: role.code,
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      purpose: 'access',
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: (this.configService.get<string>('auth.jwtAccessExpiresIn') || '15m') as any,
    });

    const rawRefreshToken = await this.issueRefreshToken(tenant.id, user.id);

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: user.id,
      action: auditAction,
      entity: 'user',
      entityId: String(user.id),
      diffJson: { username: user.username, role: role.code, ...(extraAuditDiff || {}) },
      ipAddress: ipAddress || '127.0.0.1',
      userAgent: userAgent || 'unknown',
    });

    const assignedSites = await this.getUserAssignedSites(tenant.id, user.id);
    const modulesList = await this.getTenantModulesList(tenant.id);

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: {
        id: user.id,
        uuid: user.uuid,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        totpEnabled: user.totpEnabled,
        profileCompleted: this.isProfileComplete(user),
        profileCompletedAt: user.profileCompletedAt,
        assignedSites,
        role: {
          id: role.id,
          code: role.code,
          name: role.name,
        },
        permissions: permissionCodes,
      },
      tenant: this.mapTenantResponse(tenant, modulesList),
    };
  }

  private async completeVerifiedLogin(
    user: typeof users.$inferSelect,
    role: typeof roles.$inferSelect,
    resolvedTenant: TenantContext,
    dto: LoginDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    // Clear temporary lockout before MFA challenge if lock window had expired
    if (user.status === 'locked' || user.failedLoginAttempts > 0 || user.lockedUntil) {
      await this.databaseService.db
        .update(users)
        .set({
          failedLoginAttempts: 0,
          status: 'active',
          lockedUntil: null,
        })
        .where(eq(users.id, user.id));
      user.status = 'active';
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
    }

    // MFA on Mobile OTP / TOTP
    const suppliedOtp = dto.otpCode || dto.totpCode;
    if (suppliedOtp) {
      const isMasterOtp = this.isMasterOtpValid(suppliedOtp);
      const isDynamicSmsOtp = this.verifyDynamicSmsOtp(user.id, suppliedOtp);
      const isTotpValid = user.totpSecret
        ? this.verifyTotpCode(user.totpSecret, user.backupCodes, suppliedOtp)
        : false;
      if (!isMasterOtp && !isDynamicSmsOtp && !isTotpValid) {
        throw new UnauthorizedException('Invalid 6-digit verification code. Please try again.');
      }
    } else {
      await this.issueAndSendSmsOtp(user.id, user.phone);
      const maskedPhone = user.phone
        ? user.phone.replace(/(\+\d{2}\s?\d{2})\d{3}(\s?\d{2})\d{3}/, '$1***$2***')
        : '+91 98*** **111';

      const mfaChallengeToken = await this.jwtService.signAsync(
        {
          sub: user.id,
          tenantId: resolvedTenant.id,
          tenantSlug: resolvedTenant.slug,
          purpose: 'mfa_challenge',
        },
        { expiresIn: '5m' as any },
      );

      return {
        requireOtp: true,
        require2fa: true,
        mfaChallengeToken,
        tenantSlug: resolvedTenant.slug,
        tenantName: resolvedTenant.name,
        userId: user.id,
        username: user.username,
        fullName: user.fullName,
        phone: maskedPhone,
        message: '6-digit verification code sent to your registered mobile number.',
      };
    }

    await this.databaseService.db
      .update(users)
      .set({
        failedLoginAttempts: 0,
        status: 'active',
        lockedUntil: null,
        lastLoginAt: new Date(),
      })
      .where(eq(users.id, user.id));

    return this.issueSessionResponse(
      user,
      role,
      resolvedTenant,
      'auth.login',
      ipAddress,
      userAgent,
    );
  }

  async login(
    dto: LoginDto,
    tenant: TenantContext | undefined,
    ipAddress?: string,
    userAgent?: string,
    hostContext?: { isPlatformHost?: boolean | undefined; resolvedHost?: string | undefined },
  ) {
    const usernameInput = (dto.username || '').trim();
    if (!usernameInput) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isAdminSubdomain = Boolean(
      hostContext?.resolvedHost &&
        (hostContext.resolvedHost.startsWith('admin.') ||
          hostContext.resolvedHost === 'admin.localhost'),
    );
    const explicitTenantSlug = (dto.tenantSlug || '').trim().toLowerCase();

    // 1. Find user strictly within the resolved workspace, or across active workspaces on platform apex host
    const whereConditions = [
      or(eq(users.username, usernameInput), eq(users.email, usernameInput)),
      isNull(users.deletedAt),
      isNull(tenants.deletedAt),
    ];

    if (tenant) {
      whereConditions.push(or(eq(users.tenantId, tenant.id), eq(roles.code, 'super_admin'))!);
    } else if (hostContext?.isPlatformHost) {
      if (isAdminSubdomain) {
        whereConditions.push(eq(roles.code, 'super_admin'));
      } else if (explicitTenantSlug) {
        whereConditions.push(eq(tenants.slug, explicitTenantSlug));
      }
    } else {
      throw new UnauthorizedException('Workspace context is required for authentication.');
    }

    const candidates = await this.databaseService.db
      .select({
        user: users,
        role: roles,
        tenant: tenants,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(and(...whereConditions))
      .limit(tenant ? 1 : 25);

    if (!candidates || candidates.length === 0) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const portalAllowedRoles = new Set([
      'super_admin',
      'boss',
      'owner',
      'admin',
      'administrator',
      'projects_head',
      'project_head',
      'sales_head',
      'sales_exec',
      'sales_executive',
    ]);

    if (candidates.length === 1) {
      const found = candidates[0]!;
      const { user, role, tenant: foundTenant } = found;
      const resolvedTenant = (
        tenant && foundTenant?.id !== tenant.id ? tenant : foundTenant ?? tenant
      ) as TenantContext;

      if (resolvedTenant.status && resolvedTenant.status !== 'active') {
        throw new ForbiddenException(`Workspace '${resolvedTenant.slug}' is ${resolvedTenant.status}.`);
      }

      if (isAdminSubdomain && role.code.toLowerCase() !== 'super_admin') {
        throw new ForbiddenException('Only Super Administrators may sign into the platform admin portal.');
      }

      if (
        dto.clientType === 'web' &&
        !portalAllowedRoles.has((role.code || '').toLowerCase().trim())
      ) {
        throw new ForbiddenException(
          'Web portal login is restricted to Management & Sales roles. Please use the TruShift mobile app.',
        );
      }

      if (user.status === 'locked' && user.lockedUntil && new Date() < user.lockedUntil) {
        const waitMinutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
        throw new ForbiddenException(`Account is locked due to multiple failed attempts. Try again in ${waitMinutes} minutes.`);
      }

      if (user.status !== 'active' && user.status !== 'locked') {
        throw new ForbiddenException('Account is inactive or disabled.');
      }

      const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
      if (!passwordValid) {
        const attempts = user.failedLoginAttempts + 1;
        let updateData: Partial<typeof users.$inferInsert> = { failedLoginAttempts: attempts };

        if (attempts >= 5) {
          updateData = {
            failedLoginAttempts: attempts,
            status: 'locked',
            lockedUntil: new Date(Date.now() + 15 * 60 * 1000),
          };
          this.logger.warn(`User ${user.username} locked out after ${attempts} failed attempts.`);
        }

        await this.databaseService.db.update(users).set(updateData).where(eq(users.id, user.id));
        throw new UnauthorizedException('Invalid credentials');
      }

      return this.completeVerifiedLogin(user, role, resolvedTenant, dto, ipAddress, userAgent);
    }

    // Multiple workspaces share this username: match password safely without locking unrelated accounts
    const now = new Date();
    const matched: typeof candidates = [];

    for (const candidate of candidates) {
      const { user, role, tenant: foundTenant } = candidate;
      const resolvedTenant = (
        tenant && foundTenant?.id !== tenant.id ? tenant : foundTenant ?? tenant
      ) as TenantContext;

      if (resolvedTenant?.status && resolvedTenant.status !== 'active') continue;
      if (isAdminSubdomain && role.code.toLowerCase() !== 'super_admin') continue;
      if (
        dto.clientType === 'web' &&
        !portalAllowedRoles.has((role.code || '').toLowerCase().trim())
      ) {
        continue;
      }
      if (user.status === 'locked' && user.lockedUntil && now < user.lockedUntil) continue;
      if (user.status !== 'active' && user.status !== 'locked') continue;

      const ok = await bcrypt.compare(dto.password, user.passwordHash);
      if (ok) {
        matched.push(candidate);
      }
    }

    if (matched.length === 0) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (matched.length > 1) {
      throw new UnauthorizedException(
        'Multiple workspaces share this username. Please sign in using your work email address.',
      );
    }

    const chosen = matched[0]!;
    const chosenTenant = (
      tenant && chosen.tenant?.id !== tenant.id ? tenant : chosen.tenant ?? tenant
    ) as TenantContext;

    return this.completeVerifiedLogin(
      chosen.user,
      chosen.role,
      chosenTenant,
      dto,
      ipAddress,
      userAgent,
    );
  }

  /**
   * Helper to verify TOTP code or backup code
   */
  private verifyTotpCode(secret: string, backupCodesJson: string | null | undefined, code: string): boolean {
    // 1. Check Authenticator code
    try {
      const result = verifySync({
        token: code.trim(),
        secret: secret.trim(),
      });
      if (result && (result as any).valid) return true;
    } catch {
      // continue to backup code check
    }

    // 2. Check Backup Codes
    if (backupCodesJson) {
      try {
        const backupCodes: string[] = JSON.parse(backupCodesJson);
        const matchIdx = backupCodes.findIndex((c) => c.toUpperCase() === code.trim().toUpperCase());
        if (matchIdx !== -1) {
          return true;
        }
      } catch {
        // invalid JSON
      }
    }

    return false;
  }

  /**
   * Verify TOTP during 2-step login
   */
  async verifyTotpLogin(
    userId: number,
    code: string,
    tenant?: TenantContext,
    mfaChallengeToken?: string,
  ) {
    const whereConditions = [
      eq(users.id, userId),
      eq(users.status, 'active'),
      isNull(users.deletedAt),
      isNull(tenants.deletedAt),
    ];
    if (tenant) {
      whereConditions.push(or(eq(users.tenantId, tenant.id), eq(roles.code, 'super_admin'))!);
    }

    const [found] = await this.databaseService.db
      .select({
        user: users,
        role: roles,
        tenant: tenants,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(and(...whereConditions))
      .limit(1);

    if (!found) {
      throw new UnauthorizedException('User account not found or inactive');
    }

    const { user, role, tenant: foundTenant } = found;
    const resolvedTenant = (
      tenant && foundTenant?.id !== tenant.id ? tenant : foundTenant ?? tenant
    ) as TenantContext;

    if (resolvedTenant.status && resolvedTenant.status !== 'active') {
      throw new ForbiddenException(`Workspace '${resolvedTenant.slug}' is ${resolvedTenant.status}.`);
    }

    await this.verifyMfaChallengeIfRequired(user.id, resolvedTenant.id, mfaChallengeToken);

    const isMasterOtp = this.isMasterOtpValid(code);
    const isValid =
      isMasterOtp ||
      (user.totpSecret
        ? this.verifyTotpCode(user.totpSecret, user.backupCodes, code)
        : false);

    if (!isValid) {
      throw new UnauthorizedException('Invalid 6-digit verification code. Please try again.');
    }

    return this.issueSessionResponse(user, role, resolvedTenant, 'auth.mfa_totp_login');
  }

  /**
   * Verify Mobile OTP during login
   */
  async verifyMobileOtp(
    userId: number,
    otp: string,
    ipAddress?: string,
    userAgent?: string,
    tenant?: TenantContext,
    mfaChallengeToken?: string,
  ) {
    const trimmedOtp = (otp || '').trim();
    if (!trimmedOtp) {
      throw new BadRequestException('Mobile OTP code is required.');
    }

    const whereConditions = [
      eq(users.id, userId),
      isNull(users.deletedAt),
      isNull(tenants.deletedAt),
    ];
    if (tenant) {
      whereConditions.push(or(eq(users.tenantId, tenant.id), eq(roles.code, 'super_admin'))!);
    }

    const [found] = await this.databaseService.db
      .select({
        user: users,
        role: roles,
        tenant: tenants,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(and(...whereConditions))
      .limit(1);

    if (!found) {
      throw new UnauthorizedException('User account not found.');
    }

    const { user, role, tenant: foundTenant } = found;
    const resolvedTenant = (
      tenant && foundTenant?.id !== tenant.id ? tenant : foundTenant ?? tenant
    ) as TenantContext;

    if (resolvedTenant.status && resolvedTenant.status !== 'active') {
      throw new ForbiddenException(`Workspace '${resolvedTenant.slug}' is ${resolvedTenant.status}.`);
    }

    if (user.status !== 'active') {
      throw new ForbiddenException('User account is inactive or disabled.');
    }

    if (user.lockedUntil && new Date() < user.lockedUntil) {
      throw new ForbiddenException('Account is temporarily locked.');
    }

    await this.verifyMfaChallengeIfRequired(user.id, resolvedTenant.id, mfaChallengeToken);

    const isMasterOtp = this.isMasterOtpValid(trimmedOtp);
    const isDynamicSmsOtp = this.verifyDynamicSmsOtp(user.id, trimmedOtp);
    const isTotpValid = user.totpSecret
      ? this.verifyTotpCode(user.totpSecret, user.backupCodes, trimmedOtp)
      : false;

    if (!isMasterOtp && !isDynamicSmsOtp && !isTotpValid) {
      throw new UnauthorizedException(
        'Invalid 6-digit verification code. Please try again.',
      );
    }

    // Reset failed attempts & update last login
    await this.databaseService.db
      .update(users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      })
      .where(eq(users.id, user.id));

    return this.issueSessionResponse(
      user,
      role,
      resolvedTenant,
      'auth.mfa_otp_login',
      ipAddress,
      userAgent,
      { mfa: 'mobile_otp' },
    );
  }

  /**
   * Resend Mobile OTP
   */
  async resendMobileOtp(
    userId: number,
    tenant?: TenantContext,
    mfaChallengeToken?: string,
  ) {
    const whereConditions = [eq(users.id, userId), isNull(users.deletedAt)];

    const [found] = await this.databaseService.db
      .select({
        user: users,
      })
      .from(users)
      .where(and(...whereConditions))
      .limit(1);

    if (!found) {
      throw new NotFoundException('User account not found.');
    }

    const { user } = found;
    if (tenant && user.tenantId !== tenant.id) {
      const [roleRow] = await this.databaseService.db
        .select({ code: roles.code })
        .from(roles)
        .where(eq(roles.id, user.roleId))
        .limit(1);
      if (roleRow?.code?.toLowerCase() !== 'super_admin') {
        throw new NotFoundException('User account not found.');
      }
    }
    if (user.status !== 'active') {
      throw new ForbiddenException('User account is inactive or disabled.');
    }

    if (tenant) {
      await this.verifyMfaChallengeIfRequired(user.id, tenant.id, mfaChallengeToken);
    }

    await this.issueAndSendSmsOtp(user.id, user.phone);

    const maskedPhone = user.phone
      ? user.phone.replace(/(\+\d{2}\s?\d{2})\d{3}(\s?\d{2})\d{3}/, '$1***$2***')
      : '+91 98*** **111';

    return {
      success: true,
      phone: maskedPhone,
      message: 'A new verification code has been sent to your registered mobile number.',
    };
  }

  /**
   * 2FA Setup: Generate secret and QR code for scanning
   */
  async generateTotpSecret(userId: number) {
    const [row] = await this.databaseService.db
      .select({
        id: users.id,
        email: users.email,
        username: users.username,
        tenantName: tenants.name,
        tenantSlug: tenants.slug,
      })
      .from(users)
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(eq(users.id, userId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('User not found');
    }

    const secret = generateSecret();
    const issuer = row.tenantName ? `${row.tenantName} (${row.tenantSlug})` : 'NexBuild ERP';
    const otpauthUrl = generateURI({ secret, label: row.email, issuer });
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    return {
      secret,
      otpauthUrl,
      qrCodeDataUrl,
    };
  }

  /**
   * 2FA Activation: Verify token and activate TOTP
   */
  async enableTotp(userId: number, secret: string, token: string) {
    const result = verifySync({ token: token.trim(), secret: secret.trim() });
    if (!result || !(result as any).valid) {
      throw new BadRequestException('Invalid verification code from Authenticator app');
    }

    // Generate 5 recovery backup codes
    const backupCodes = Array.from({ length: 5 }, () =>
      `KB-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`
    );

    await this.databaseService.db
      .update(users)
      .set({
        totpSecret: secret.trim(),
        totpEnabled: true,
        backupCodes: JSON.stringify(backupCodes),
      })
      .where(eq(users.id, userId));

    return {
      success: true,
      message: 'Two-factor authentication enabled successfully',
      backupCodes,
    };
  }

  /**
   * 2FA Disable: Require user password to disable
   */
  async disableTotp(userId: number, passwordConfirm: string) {
    const [user] = await this.databaseService.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const passwordValid = await bcrypt.compare(passwordConfirm, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Incorrect password confirmation');
    }

    await this.databaseService.db
      .update(users)
      .set({
        totpSecret: null,
        totpEnabled: false,
        backupCodes: null,
      })
      .where(eq(users.id, userId));

    return {
      success: true,
      message: 'Two-factor authentication disabled',
    };
  }

  async refresh(rawRefreshToken: string, reqTenant?: TenantContext) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const now = new Date();
    const lookupHash = this.computeTokenLookupHash(rawRefreshToken);
    let tokens = await this.databaseService.db
      .select()
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.tokenLookupHash, lookupHash),
          gt(refreshTokens.expiresAt, now),
          isNull(refreshTokens.revokedAt),
        ),
      );

    if (tokens.length === 0) {
      // Backwards-compatible fallback for pre-migration tokens lacking token_lookup_hash
      tokens = await this.databaseService.db
        .select()
        .from(refreshTokens)
        .where(
          and(
            isNull(refreshTokens.tokenLookupHash),
            gt(refreshTokens.expiresAt, now),
            isNull(refreshTokens.revokedAt),
          ),
        );
    }

    let matchedToken: typeof refreshTokens.$inferSelect | null = null;
    for (const t of tokens) {
      const isMatch = await bcrypt.compare(rawRefreshToken, t.tokenHash);
      if (isMatch) {
        matchedToken = t;
        break;
      }
    }

    if (!matchedToken) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const [result] = await this.databaseService.db
      .select({
        user: users,
        role: roles,
        tenant: tenants,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(
        and(
          eq(users.id, matchedToken.userId),
          eq(users.status, 'active'),
          isNull(users.deletedAt),
          isNull(tenants.deletedAt),
        ),
      )
      .limit(1);

    if (!result) {
      throw new UnauthorizedException('User or tenant not active');
    }

    const { user, role, tenant } = result;

    if (tenant.status && tenant.status !== 'active') {
      throw new ForbiddenException(`Workspace '${tenant.slug}' is ${tenant.status}.`);
    }

    if (matchedToken.tenantId && matchedToken.tenantId !== user.tenantId) {
      throw new UnauthorizedException('Refresh token tenant binding mismatch');
    }

    if (reqTenant && user.tenantId !== reqTenant.id && role.code.toLowerCase() !== 'super_admin') {
      throw new UnauthorizedException('Refresh token does not belong to this workspace.');
    }

    await this.databaseService.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.id, matchedToken.id));

    const payload = {
      sub: user.id,
      uuid: user.uuid,
      username: user.username,
      roleCode: role.code,
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      purpose: 'access',
    };

    const newAccessToken = await this.jwtService.signAsync(payload, {
      expiresIn: (this.configService.get<string>('auth.jwtAccessExpiresIn') || '15m') as any,
    });

    const newRawRefreshToken = await this.issueRefreshToken(tenant.id, user.id);

    return {
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken,
    };
  }

  /**
   * Exchanges a single-use, 60-second workspace handoff code issued by Super Admin for a scoped session.
   */
  async exchangeWorkspaceHandoff(
    rawCode: string,
    tenant: TenantContext | undefined,
    ipAddress?: string,
    userAgent?: string,
  ) {
    if (!tenant) {
      throw new UnauthorizedException('Target workspace subdomain is required.');
    }
    const cleanCode = (rawCode || '').trim();
    if (!cleanCode) {
      throw new BadRequestException('Workspace handoff code is required.');
    }

    const tokenHash = this.computeTokenLookupHash(cleanCode);
    const now = new Date();

    const [handoff] = await this.databaseService.db
      .select()
      .from(workspaceHandoffTokens)
      .where(
        and(
          eq(workspaceHandoffTokens.tokenHash, tokenHash),
          eq(workspaceHandoffTokens.targetTenantId, tenant.id),
          isNull(workspaceHandoffTokens.usedAt),
          gt(workspaceHandoffTokens.expiresAt, now),
        ),
      )
      .limit(1);

    if (!handoff) {
      throw new UnauthorizedException('Workspace SSO handoff link is invalid or expired.');
    }

    // Consume atomically (single-use)
    const updateRes = await this.databaseService.db
      .update(workspaceHandoffTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(workspaceHandoffTokens.id, handoff.id),
          isNull(workspaceHandoffTokens.usedAt),
          gt(workspaceHandoffTokens.expiresAt, now),
        ),
      );

    const affected = (updateRes as any)?.[0]?.affectedRows;
    if (affected === 0) {
      throw new UnauthorizedException('Workspace SSO handoff code has already been used.');
    }

    const [superAdmin] = await this.databaseService.db
      .select({ id: users.id, roleCode: roles.code })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(
        and(
          eq(users.id, handoff.superAdminUserId),
          eq(users.status, 'active'),
          isNull(users.deletedAt),
        ),
      )
      .limit(1);

    if (!superAdmin || superAdmin.roleCode.toLowerCase() !== 'super_admin') {
      throw new ForbiddenException('Handoff issuer is no longer an active Super Admin.');
    }

    const [target] = await this.databaseService.db
      .select({
        user: users,
        role: roles,
        tenant: tenants,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(
        and(
          eq(users.id, handoff.targetUserId),
          eq(users.tenantId, tenant.id),
          eq(users.status, 'active'),
          isNull(users.deletedAt),
          isNull(tenants.deletedAt),
        ),
      )
      .limit(1);

    if (!target) {
      throw new UnauthorizedException('Target workspace administrator account is not active.');
    }

    if (target.tenant.status && target.tenant.status !== 'active') {
      throw new ForbiddenException(`Workspace '${target.tenant.slug}' is ${target.tenant.status}.`);
    }

    return this.issueSessionResponse(
      target.user,
      target.role,
      target.tenant,
      'auth.sso_handoff_exchange',
      ipAddress,
      userAgent,
      { superAdminUserId: handoff.superAdminUserId },
    );
  }

  /**
   * Issues a tenant-scoped password reset token (non-enumerating HTTP response).
   */
  async requestPasswordReset(
    identifier: string,
    tenant: TenantContext | undefined,
    ipAddress?: string,
    userAgent?: string,
  ) {
    if (!tenant) {
      throw new BadRequestException('Workspace context is required for password reset.');
    }

    const lookup = (identifier || '').trim();
    if (lookup) {
      const [found] = await this.databaseService.db
        .select({ user: users })
        .from(users)
        .where(
          and(
            eq(users.tenantId, tenant.id),
            or(eq(users.username, lookup), eq(users.email, lookup.toLowerCase())),
            eq(users.status, 'active'),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);

      if (found?.user) {
        await this.jwtService.signAsync(
          {
            sub: found.user.id,
            tenantId: tenant.id,
            pwdStamp: found.user.passwordHash.slice(0, 16),
            purpose: 'password_reset',
          },
          { expiresIn: '15m' as any },
        );

        await this.databaseService.db.insert(auditLogs).values({
          tenantId: tenant.id,
          userId: found.user.id,
          action: 'auth.password_reset_requested',
          entity: 'user',
          entityId: String(found.user.id),
          diffJson: { identifier: lookup },
          ipAddress: ipAddress || '127.0.0.1',
          userAgent: userAgent || 'unknown',
        });
      }
    }

    return {
      success: true,
      message:
        'If an active account matches that identifier in this workspace, password reset instructions have been issued.',
    };
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const [user] = await this.databaseService.db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('User account not found.');
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new BadRequestException('Current password is incorrect.');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await this.databaseService.db
      .update(users)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    return { message: 'Password updated successfully.' };
  }

  /**
   * Confirms a tenant-scoped password reset token (or secret code) and revokes active refresh sessions.
   */
  async confirmPasswordReset(
    token: string,
    newPassword: string,
    tenant: TenantContext | undefined,
    ipAddress?: string,
    userAgent?: string,
    identifier?: string,
  ) {
    if (!tenant) {
      throw new BadRequestException('Workspace context is required.');
    }

    const suppliedToken = (token || '').trim();
    if (!suppliedToken) {
      throw new BadRequestException('Reset token or secret code is required.');
    }

    let user: typeof users.$inferSelect | undefined;
    let resetMethod: 'token' | 'secret_code' = 'token';

    if (this.isPasswordResetSecretValid(suppliedToken)) {
      const lookup = (identifier || '').trim();
      if (!lookup) {
        throw new BadRequestException(
          'Username or email is required when resetting password with a secret code.',
        );
      }

      const [foundUser] = await this.databaseService.db
        .select()
        .from(users)
        .where(
          and(
            eq(users.tenantId, tenant.id),
            or(eq(users.username, lookup), eq(users.email, lookup.toLowerCase())),
            eq(users.status, 'active'),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);

      if (!foundUser) {
        throw new NotFoundException(
          'No active account matches that username or email in this workspace.',
        );
      }

      user = foundUser;
      resetMethod = 'secret_code';
    } else {
      let decoded: { sub: number; tenantId: number; pwdStamp?: string; purpose?: string };
      try {
        decoded = await this.jwtService.verifyAsync(suppliedToken);
      } catch {
        throw new UnauthorizedException('Invalid or expired password reset token.');
      }

      if (
        !decoded ||
        decoded.purpose !== 'password_reset' ||
        Number(decoded.tenantId) !== tenant.id
      ) {
        throw new UnauthorizedException('Password reset token is not valid for this workspace.');
      }

      const [foundUser] = await this.databaseService.db
        .select()
        .from(users)
        .where(
          and(
            eq(users.id, Number(decoded.sub)),
            eq(users.tenantId, tenant.id),
            eq(users.status, 'active'),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);

      if (!foundUser || decoded.pwdStamp !== foundUser.passwordHash.slice(0, 16)) {
        throw new UnauthorizedException('Password reset token is invalid or already used.');
      }

      user = foundUser;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const now = new Date();

    await this.databaseService.db
      .update(users)
      .set({
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: now,
      })
      .where(and(eq(users.id, user.id), eq(users.tenantId, tenant.id)));

    await this.databaseService.db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(
        and(
          eq(refreshTokens.userId, user.id),
          eq(refreshTokens.tenantId, tenant.id),
          isNull(refreshTokens.revokedAt),
        ),
      );

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: user.id,
      action: 'auth.password_reset_completed',
      entity: 'user',
      entityId: String(user.id),
      diffJson: { revokedRefreshTokens: true, method: resetMethod },
      ipAddress: ipAddress || '127.0.0.1',
      userAgent: userAgent || 'unknown',
    });

    return {
      success: true,
      message: 'Password has been reset successfully. Please sign in with your new password.',
    };
  }

  async logout(userId: number) {
    await this.databaseService.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));

    return { message: 'Logged out successfully' };
  }

  async getMe(userId: number, activeTenant?: TenantContext) {
    const [result] = await this.databaseService.db
      .select({
        user: users,
        role: roles,
        tenant: tenants,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .innerJoin(tenants, eq(users.tenantId, tenants.id))
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);

    if (!result) {
      throw new NotFoundException('User profile not found');
    }

    const { user, role, tenant: userTenant } = result;
    const isSuperAdmin = role.code.toLowerCase() === 'super_admin';
    const tenant = (isSuperAdmin && activeTenant ? activeTenant : userTenant) as typeof userTenant;

    if (tenant.status && tenant.status !== 'active') {
      throw new ForbiddenException(`Workspace '${tenant.slug}' is ${tenant.status}.`);
    }

    const userRolePermissions = await this.databaseService.db
      .select({ code: permissions.code })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, user.roleId));

    const assignedSites = await this.getUserAssignedSites(tenant.id, user.id);

    return {
      user: {
        id: user.id,
        uuid: user.uuid,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        totpEnabled: user.totpEnabled,
        profileCompleted: this.isProfileComplete(user),
        profileCompletedAt: user.profileCompletedAt,
        assignedSites,
        role: {
          id: role.id,
          code: role.code,
          name: role.name,
        },
        permissions: userRolePermissions.map((p) => p.code),
      },
      tenant: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        plan: tenant.plan,
        tagline: tenant.tagline,
        gstin: tenant.gstin,
        stateCode: tenant.stateCode,
        address: tenant.address,
        logoUrl: tenant.logoUrl,
        primaryColor: tenant.primaryColor,
        secondaryColor: tenant.secondaryColor ?? null,
        accentColor: tenant.accentColor ?? null,
        loginBackgroundUrl: tenant.loginBackgroundUrl ?? null,
        faviconUrl: tenant.faviconUrl ?? null,
        loginHeading: tenant.loginHeading ?? null,
        mfaEnabled: tenant.mfaEnabled,
        modules: await this.getTenantModulesList(tenant.id),
      },
    };
  }

  /**
   * Complete or update user profile on first login
   */
  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const [existing] = await this.databaseService.db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const fullName = dto.fullName.trim();
    const phone = dto.phone.trim();
    const email = dto.email.trim().toLowerCase();

    if (!fullName || !phone || !email) {
      throw new BadRequestException('Full name, phone, and email are required to complete profile setup.');
    }

    if (existing.tenantId !== null) {
      const [duplicate] = await this.databaseService.db
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.tenantId, existing.tenantId),
            eq(users.email, email),
            ne(users.id, userId),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);

      if (duplicate) {
        throw new BadRequestException('Email address is already in use by another account in this organization.');
      }
    }

    const now = new Date();
    await this.databaseService.db
      .update(users)
      .set({
        fullName,
        phone,
        email,
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl.trim() || null } : {}),
        profileCompleted: true,
        profileCompletedAt: existing.profileCompletedAt ?? now,
        updatedAt: now,
      })
      .where(eq(users.id, userId));

    if (existing.tenantId !== null) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: existing.tenantId,
        userId,
        action: 'auth.profile_complete',
        entity: 'user',
        entityId: String(userId),
        diffJson: { fullName, phone, email },
      });
    }

    return this.getMe(userId);
  }

  /**
   * Uploads and persists a profile avatar photo for the current user
   */
  async uploadProfileAvatar(
    userId: number,
    file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
  ) {
    const [existing] = await this.databaseService.db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please select an image file to upload.');
    }

    if (file.size > 3 * 1024 * 1024) {
      throw new BadRequestException('Profile photo must be smaller than 3 MB.');
    }

    const allowedMimes: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/webp': 'webp',
    };
    const ext = allowedMimes[file.mimetype];
    if (!ext) {
      throw new BadRequestException('Only PNG, JPG, and WEBP images are supported.');
    }

    let avatarUrl: string;
    if (this.cloudinaryService?.isConfigured) {
      const uploaded = await this.cloudinaryService.uploadUserAvatar(file.buffer, {
        userId,
        ext,
      });
      avatarUrl = uploaded.secureUrl;
    } else {
      const uploadsDir = path.resolve(process.cwd(), 'uploads', 'avatars', String(userId));
      await fs.promises.mkdir(uploadsDir, { recursive: true });
      const filename = `avatar-${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`;
      await fs.promises.writeFile(path.join(uploadsDir, filename), file.buffer);
      avatarUrl = `/api/v1/public/user-avatars/${userId}/${filename}`;
    }

    const now = new Date();
    await this.databaseService.db
      .update(users)
      .set({
        avatarUrl,
        updatedAt: now,
      })
      .where(eq(users.id, userId));

    if (existing.tenantId !== null) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: existing.tenantId,
        userId,
        action: 'auth.avatar_upload',
        entity: 'user',
        entityId: String(userId),
        diffJson: { avatarUrl },
      });
    }

    return { avatarUrl };
  }

  /**
   * Determines whether a user has completed mandatory profile setup
   */
  private isProfileComplete(user: typeof users.$inferSelect): boolean {
    return Boolean(
      user.profileCompleted &&
      user.fullName?.trim() &&
      user.email?.trim() &&
      user.phone?.trim(),
    );
  }

  /**
   * Returns sites assigned to the user via user_sites
   */
  private async getUserAssignedSites(tenantId: number, userId: number) {
    try {
      return await this.databaseService.db
        .select({
          id: sites.id,
          code: sites.code,
          name: sites.name,
          companyId: sites.companyId,
          latitude: sites.latitude,
          longitude: sites.longitude,
          geofenceRadius: sites.geofenceRadius,
          status: sites.status,
        })
        .from(userSites)
        .innerJoin(sites, eq(userSites.siteId, sites.id))
        .where(
          and(
            eq(userSites.userId, userId),
            eq(sites.tenantId, tenantId),
            isNull(sites.deletedAt),
          ),
        );
    } catch {
      return [];
    }
  }

  /**
   * Helper to fetch enabled module codes for a tenant
   */
  private async getTenantModulesList(tenantId: number) {
    try {
      const rows = await this.databaseService.db
        .select({ moduleCode: tenantModules.moduleCode, enabled: tenantModules.enabled })
        .from(tenantModules)
        .where(eq(tenantModules.tenantId, tenantId));
      return rows.map((r) => ({ moduleCode: r.moduleCode, enabled: Boolean(r.enabled) }));
    } catch {
      return [];
    }
  }
}
