import { Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { DatabaseService } from '../../database/database.service';
import { users, roles, rolePermissions, permissions, tenants } from '../../database/schema';
import { eq, and, isNull } from 'drizzle-orm';

export interface JwtPayload {
  sub: number;
  uuid: string;
  username: string;
  roleCode: string;
  tenantId: number;
  tenantSlug: string;
  purpose?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly databaseService: DatabaseService,
  ) {
    const secret = configService.get<string>('auth.jwtAccessSecret') || 'change_me_access_secret_min_32_chars_xx';
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: JwtPayload) {
    // Prevent non-access JWTs (e.g. mfa_challenge, password_reset) from authenticating API requests
    if (payload.purpose && payload.purpose !== 'access') {
      throw new UnauthorizedException('Invalid access token purpose');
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
          eq(users.id, payload.sub),
          eq(users.status, 'active'),
          isNull(users.deletedAt),
          isNull(tenants.deletedAt),
        ),
      )
      .limit(1);

    if (!result) {
      throw new UnauthorizedException('User not found or inactive');
    }

    const { user, role, tenant } = result;

    if (tenant.status !== 'active') {
      throw new ForbiddenException(`Workspace '${tenant.slug}' is ${tenant.status}.`);
    }

    if (payload.tenantId !== undefined && Number(payload.tenantId) !== user.tenantId) {
      throw new UnauthorizedException('Token tenant context mismatch');
    }

    const isSuperAdmin = role.code.toLowerCase() === 'super_admin';
    const rawPath = (req?.originalUrl || req?.url || '').split('?')[0] || '';
    const isSuperAdminEndpoint = rawPath.startsWith('/api/v1/super-admin');

    if (req?.isPlatformHost && !req?.tenant) {
      if (!isSuperAdmin) {
        throw new UnauthorizedException('Workspace subdomain or tenant context required.');
      }
    } else if (req?.tenant) {
      const allowCrossTenantSuperAdmin =
        isSuperAdmin && Boolean(req.isPlatformHost) && isSuperAdminEndpoint;
      if (!allowCrossTenantSuperAdmin && user.tenantId !== req.tenant.id) {
        throw new UnauthorizedException('Session does not belong to this workspace.');
      }
    } else if (!isSuperAdmin) {
      throw new UnauthorizedException('Workspace context missing.');
    }

    // Get permissions for user's role
    const userRolePermissions = await this.databaseService.db
      .select({ code: permissions.code })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, user.roleId));

    const permissionCodes = userRolePermissions.map((p) => p.code);

    return {
      id: user.id,
      userId: user.id,
      uuid: user.uuid,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      tenantId: user.tenantId,
      tenantSlug: tenant.slug,
      roleId: user.roleId,
      roleCode: role.code,
      roleName: role.name,
      roles: [role.code],
      profileCompleted: Boolean(
        user.profileCompleted &&
        user.fullName?.trim() &&
        user.email?.trim() &&
        user.phone?.trim(),
      ),
      permissions: permissionCodes,
    };
  }
}
