import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { eq, and, isNull, sql, count } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import { users, roles, tenants, auditLogs } from '../database/schema';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

export interface CurrentUserPayload {
  id: number;
  uuid: string;
  username: string;
  fullName: string;
  email: string;
  tenantId: number;
  roleId: number;
  roleCode: string;
  roleName: string;
  permissions?: string[];
}

export const ADMIN_ROLE_CODES = ['super_admin', 'admin', 'boss'];

export const ADMIN_ASSIGNABLE_ROLE_CODES = ['sales_head', 'sales_exec'];

export function isLowerRole(roleCode: string): boolean {
  return !ADMIN_ROLE_CODES.includes((roleCode || '').toLowerCase().trim());
}

export function isAdminAssignableRole(roleCode: string): boolean {
  return ADMIN_ASSIGNABLE_ROLE_CODES.includes((roleCode || '').toLowerCase().trim());
}

@Injectable()
export class UsersService {
  constructor(private readonly databaseService: DatabaseService) {}

  /**
   * Helper to verify if caller is Super Admin
   */
  isSuperAdmin(caller: CurrentUserPayload): boolean {
    return (caller.roleCode || '').toLowerCase() === 'super_admin';
  }

  /**
   * Helper to verify if caller is Admin or Boss
   */
  isAdmin(caller: CurrentUserPayload): boolean {
    const code = (caller.roleCode || '').toLowerCase();
    return code === 'admin' || code === 'boss' || code === 'super_admin';
  }

  /**
   * List users
   * - Super Admin: views all users across all tenants with tenant-specific details (or filtered by tenantId)
   * - Admin: views ONLY users of his tenant and ONLY with lower roles (no other admins, no boss, no super_admin)
   */
  async findAll(
    caller: CurrentUserPayload,
    query: {
      tenantId?: number | undefined;
      search?: string | undefined;
      roleId?: number | undefined;
      status?: string | undefined;
    },
  ) {
    if (!this.isAdmin(caller)) {
      throw new ForbiddenException(
        'Access Denied: Only Administrators can view and manage user accounts.',
      );
    }

    const isSuper = this.isSuperAdmin(caller);

    // Fetch users with joined roles and tenants
    const rows = await this.databaseService.db
      .select({
        user: users,
        role: roles,
        tenant: tenants,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .leftJoin(tenants, eq(users.tenantId, tenants.id))
      .where(isNull(users.deletedAt));

    // Filter in-memory for precise RBAC & tenant scoping
    const filtered = rows.filter(({ user, role }) => {
      const userRoleCode = (role.code || '').toLowerCase();

      if (isSuper) {
        // Super admin sees all tenants or filters by specific tenant
        if (query.tenantId && user.tenantId !== Number(query.tenantId)) {
          return false;
        }
      } else {
        // Admin: strictly limited to his own tenant AND strictly lower roles only
        if (user.tenantId !== caller.tenantId) {
          return false;
        }
        if (!isLowerRole(userRoleCode)) {
          return false; // hide super_admin, boss, and all other admins
        }
      }

      // Filter by roleId if specified
      if (query.roleId && user.roleId !== Number(query.roleId)) {
        return false;
      }

      // Filter by status if specified
      if (query.status && user.status !== query.status) {
        return false;
      }

      // Search term filter
      if (query.search) {
        const q = query.search.toLowerCase().trim();
        const matchesName = (user.fullName || '').toLowerCase().includes(q);
        const matchesUsername = (user.username || '').toLowerCase().includes(q);
        const matchesEmail = (user.email || '').toLowerCase().includes(q);
        const matchesPhone = (user.phone || '').toLowerCase().includes(q);
        const matchesRole = (role.name || '').toLowerCase().includes(q);
        if (!matchesName && !matchesUsername && !matchesEmail && !matchesPhone && !matchesRole) {
          return false;
        }
      }

      return true;
    });

    return filtered.map(({ user, role, tenant }) => ({
      id: user.id,
      uuid: user.uuid,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      status: user.status,
      avatarUrl: user.avatarUrl,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      role: {
        id: role.id,
        code: role.code,
        name: role.name,
        isSystem: role.isSystem,
      },
      tenant: tenant
        ? {
            id: tenant.id,
            name: tenant.name,
            slug: tenant.slug,
            primaryColor: tenant.primaryColor,
          }
        : null,
      canManage: isSuper || isLowerRole(role.code),
    }));
  }

  /**
   * Get single user by ID
   */
  async findOne(caller: CurrentUserPayload, id: number) {
    if (!this.isAdmin(caller)) {
      throw new ForbiddenException('Access Denied.');
    }

    const [found] = await this.databaseService.db
      .select({
        user: users,
        role: roles,
        tenant: tenants,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .leftJoin(tenants, eq(users.tenantId, tenants.id))
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);

    if (!found) {
      throw new NotFoundException(`User with ID ${id} not found.`);
    }

    const { user, role, tenant } = found;
    const isSuper = this.isSuperAdmin(caller);

    if (!isSuper) {
      if (user.tenantId !== caller.tenantId) {
        throw new NotFoundException(`User not found.`);
      }
      if (!isLowerRole(role.code)) {
        throw new ForbiddenException('You do not have permission to view this administrator.');
      }
    }

    return {
      id: user.id,
      uuid: user.uuid,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      status: user.status,
      avatarUrl: user.avatarUrl,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      role: {
        id: role.id,
        code: role.code,
        name: role.name,
      },
      tenant: tenant
        ? {
            id: tenant.id,
            name: tenant.name,
            slug: tenant.slug,
          }
        : null,
      canManage: isSuper || isLowerRole(role.code),
    };
  }

  /**
   * Get assignable roles for user creation/editing
   * - Super Admin: all roles
   * - Tenant Admin: only Sales Head and Sales Executive
   */
  async getAssignableRoles(caller: CurrentUserPayload, tenantId?: number | undefined) {
    if (!this.isAdmin(caller)) {
      throw new ForbiddenException('Access Denied.');
    }

    const isSuper = this.isSuperAdmin(caller);
    const targetTenantId = isSuper ? (tenantId ? Number(tenantId) : caller.tenantId) : caller.tenantId;

    const allRoles = await this.databaseService.db
      .select()
      .from(roles)
      .where(
        sql`${roles.tenantId} = ${targetTenantId} OR ${roles.isSystem} = 1`,
      );

    // Deduplicate by role code, preferring the target tenant's own role record
    const roleByCode = new Map<string, typeof allRoles[number]>();
    for (const r of allRoles) {
      const key = (r.code || '').toLowerCase().trim();
      const existing = roleByCode.get(key);
      if (!existing || (r.tenantId === targetTenantId && existing.tenantId !== targetTenantId)) {
        roleByCode.set(key, r);
      }
    }
    const uniqueRoles = Array.from(roleByCode.values());

    if (isSuper) {
      return uniqueRoles;
    }

    return uniqueRoles.filter((r) => isAdminAssignableRole(r.code));
  }

  /**
   * Get tenants list for Super Admin dropdown
   */
  async getTenants(caller: CurrentUserPayload) {
    if (!this.isSuperAdmin(caller)) {
      throw new ForbiddenException('Only Super Admin can list all tenants.');
    }

    return this.databaseService.db
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        status: tenants.status,
        plan: tenants.plan,
        maxUsers: tenants.maxUsers,
        primaryColor: tenants.primaryColor,
      })
      .from(tenants);
  }

  /**
   * Get quota and subscription stats for a tenant
   */
  async getTenantQuota(caller: CurrentUserPayload, tenantId?: number) {
    if (!this.isAdmin(caller)) {
      throw new ForbiddenException('Access Denied.');
    }

    const isSuper = this.isSuperAdmin(caller);
    const targetTenantId = isSuper ? (tenantId ? Number(tenantId) : caller.tenantId) : caller.tenantId;

    if (!targetTenantId) {
      return {
        tenantId: null,
        tenantName: 'Platform Global',
        plan: 'enterprise',
        maxUsers: 9999,
        activeUsers: 0,
        inactiveUsers: 0,
        lockedUsers: 0,
        totalUsers: 0,
        remainingSeats: 9999,
        isLimitReached: false,
      };
    }

    const [targetTenant] = await this.databaseService.db
      .select({
        id: tenants.id,
        name: tenants.name,
        slug: tenants.slug,
        plan: tenants.plan,
        maxUsers: tenants.maxUsers,
      })
      .from(tenants)
      .where(eq(tenants.id, targetTenantId))
      .limit(1);

    if (!targetTenant) {
      throw new NotFoundException(`Tenant ID ${targetTenantId} not found.`);
    }

    const [activeRes] = await this.databaseService.db
      .select({ count: count() })
      .from(users)
      .where(
        and(
          eq(users.tenantId, targetTenantId),
          eq(users.status, 'active'),
          isNull(users.deletedAt),
        ),
      );

    const [inactiveRes] = await this.databaseService.db
      .select({ count: count() })
      .from(users)
      .where(
        and(
          eq(users.tenantId, targetTenantId),
          eq(users.status, 'inactive'),
          isNull(users.deletedAt),
        ),
      );

    const [lockedRes] = await this.databaseService.db
      .select({ count: count() })
      .from(users)
      .where(
        and(
          eq(users.tenantId, targetTenantId),
          eq(users.status, 'locked'),
          isNull(users.deletedAt),
        ),
      );

    const activeUsers = Number(activeRes?.count || 0);
    const inactiveUsers = Number(inactiveRes?.count || 0);
    const lockedUsers = Number(lockedRes?.count || 0);
    const maxUsers = Number(targetTenant.maxUsers || 25);
    const remainingSeats = Math.max(0, maxUsers - activeUsers);

    return {
      tenantId: targetTenant.id,
      tenantName: targetTenant.name,
      tenantSlug: targetTenant.slug,
      plan: targetTenant.plan,
      maxUsers,
      activeUsers,
      inactiveUsers,
      lockedUsers,
      totalUsers: activeUsers + inactiveUsers + lockedUsers,
      remainingSeats,
      isLimitReached: activeUsers >= maxUsers,
    };
  }

  /**
   * Create a new user
   * - Admin can only create users in his tenant with lower roles
   * - Super Admin can create users in any tenant with any role
   */
  async create(caller: CurrentUserPayload, dto: CreateUserDto) {
    if (!this.isAdmin(caller)) {
      throw new ForbiddenException('Access Denied.');
    }

    const isSuper = this.isSuperAdmin(caller);
    const targetTenantId = isSuper && dto.tenantId ? Number(dto.tenantId) : caller.tenantId;

    // 1. Verify target role exists
    const [targetRole] = await this.databaseService.db
      .select()
      .from(roles)
      .where(eq(roles.id, dto.roleId))
      .limit(1);

    if (!targetRole) {
      throw new NotFoundException(`Selected role ID ${dto.roleId} not found.`);
    }

    // 2. Tenant Administrators can only create Sales Head and Sales Executive accounts
    if (!isSuper && !isAdminAssignableRole(targetRole.code)) {
      throw new ForbiddenException(
        'Tenant Administrators can only create Sales Head and Sales Executive accounts.',
      );
    }

    // 3. Check for username or email duplicate within the target tenant
    const existing = await this.databaseService.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.tenantId, targetTenantId),
          sql`(${users.username} = ${dto.username.trim()} OR ${users.email} = ${dto.email.trim()})`,
          isNull(users.deletedAt),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      throw new BadRequestException(
        'A user with this username or email already exists in this organization.',
      );
    }

    // 4. Check tenant user limit based on tier
    if ((dto.status || 'active') === 'active' && targetTenantId) {
      const [targetTenant] = await this.databaseService.db
        .select({
          id: tenants.id,
          name: tenants.name,
          plan: tenants.plan,
          maxUsers: tenants.maxUsers,
        })
        .from(tenants)
        .where(eq(tenants.id, targetTenantId))
        .limit(1);

      if (targetTenant && targetTenant.maxUsers) {
        const [activeCountRes] = await this.databaseService.db
          .select({ activeCount: count() })
          .from(users)
          .where(
            and(
              eq(users.tenantId, targetTenantId),
              eq(users.status, 'active'),
              isNull(users.deletedAt),
            ),
          );

        const currentActive = Number(activeCountRes?.activeCount || 0);
        if (currentActive >= targetTenant.maxUsers) {
          throw new BadRequestException(
            `User limit reached: Organization "${targetTenant.name}" has reached its maximum login quota (${currentActive}/${targetTenant.maxUsers} seats used on ${targetTenant.plan.toUpperCase()} tier). Please upgrade your subscription tier in Super Admin to allow more user logins.`,
          );
        }
      }
    }

    // 5. Hash password
    const rawPassword = dto.password || `${dto.username.trim()}123`;
    const passwordHash = await bcrypt.hash(rawPassword, 10);

    // 5. Insert user
    const uuid = randomUUID();
    const [insertResult] = await this.databaseService.db.insert(users).values({
      uuid,
      tenantId: targetTenantId,
      roleId: targetRole.id,
      username: dto.username.trim(),
      email: dto.email.trim().toLowerCase(),
      fullName: dto.fullName.trim(),
      phone: dto.phone?.trim() || null,
      passwordHash,
      status: dto.status || 'active',
      failedLoginAttempts: 0,
    });

    const newUserId = insertResult.insertId;

    // 6. Audit log
    await this.databaseService.db.insert(auditLogs).values({
      tenantId: targetTenantId,
      userId: caller.id,
      action: 'user.create',
      entity: 'user',
      entityId: String(newUserId),
      diffJson: {
        username: dto.username,
        role: targetRole.code,
        createdBy: caller.username,
      },
      ipAddress: '127.0.0.1',
      userAgent: 'internal-api',
    });

    return {
      id: newUserId,
      uuid,
      username: dto.username.trim(),
      fullName: dto.fullName.trim(),
      email: dto.email.trim().toLowerCase(),
      phone: dto.phone?.trim() || null,
      role: {
        id: targetRole.id,
        code: targetRole.code,
        name: targetRole.name,
      },
      status: dto.status || 'active',
      message: 'User successfully created.',
    };
  }

  /**
   * Update user details
   * - Admin can only update users of his tenant who have lower roles
   * - Cannot elevate role to admin or higher
   */
  async update(caller: CurrentUserPayload, id: number, dto: UpdateUserDto) {
    if (!this.isAdmin(caller)) {
      throw new ForbiddenException('Access Denied.');
    }

    const isSuper = this.isSuperAdmin(caller);

    // 1. Fetch existing user and current role
    const [target] = await this.databaseService.db
      .select({
        user: users,
        role: roles,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);

    if (!target) {
      throw new NotFoundException(`User with ID ${id} not found.`);
    }

    const { user: targetUser, role: currentRole } = target;

    // 2. Admin permission checks on target user
    if (!isSuper) {
      if (targetUser.tenantId !== caller.tenantId) {
        throw new NotFoundException(`User not found.`);
      }
      if (!isLowerRole(currentRole.code)) {
        throw new ForbiddenException(
          'Tenant Administrators can only manage lower role users and cannot modify Administrator accounts.',
        );
      }
    }

    // 3. If updating roleId, verify new role permissions
    let newRoleId = targetUser.roleId;
    if (dto.roleId && dto.roleId !== targetUser.roleId) {
      const [newRole] = await this.databaseService.db
        .select()
        .from(roles)
        .where(eq(roles.id, dto.roleId))
        .limit(1);

      if (!newRole) {
        throw new NotFoundException(`Role with ID ${dto.roleId} not found.`);
      }

      if (!isSuper && !isAdminAssignableRole(newRole.code)) {
        throw new ForbiddenException(
          'Tenant Administrators can only assign Sales Head and Sales Executive roles.',
        );
      }
      newRoleId = newRole.id;
    }

    // 4. Build update payload
    const updateData: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (dto.fullName) updateData.fullName = dto.fullName.trim();
    if (dto.email) updateData.email = dto.email.trim().toLowerCase();
    if (dto.phone !== undefined) updateData.phone = dto.phone ? dto.phone.trim() : null;
    if (dto.status) {
      if (dto.status === 'active' && targetUser.status !== 'active' && targetUser.tenantId) {
        const [targetTenant] = await this.databaseService.db
          .select({
            id: tenants.id,
            name: tenants.name,
            plan: tenants.plan,
            maxUsers: tenants.maxUsers,
          })
          .from(tenants)
          .where(eq(tenants.id, targetUser.tenantId))
          .limit(1);

        if (targetTenant && targetTenant.maxUsers) {
          const [activeCountRes] = await this.databaseService.db
            .select({ activeCount: count() })
            .from(users)
            .where(
              and(
                eq(users.tenantId, targetUser.tenantId),
                eq(users.status, 'active'),
                isNull(users.deletedAt),
              ),
            );

          const currentActive = Number(activeCountRes?.activeCount || 0);
          if (currentActive >= targetTenant.maxUsers) {
            throw new BadRequestException(
              `Cannot activate user: Organization "${targetTenant.name}" has reached its maximum login quota (${currentActive}/${targetTenant.maxUsers} seats used on ${targetTenant.plan.toUpperCase()} tier). Please upgrade tier in Super Admin to allow more user logins.`,
            );
          }
        }
      }
      updateData.status = dto.status;
    }
    if (dto.roleId) updateData.roleId = newRoleId;

    if (dto.password && dto.password.trim().length > 0) {
      updateData.passwordHash = await bcrypt.hash(dto.password.trim(), 10);
    }

    await this.databaseService.db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id));

    // 5. Audit log
    await this.databaseService.db.insert(auditLogs).values({
      tenantId: targetUser.tenantId,
      userId: caller.id,
      action: 'user.edit',
      entity: 'user',
      entityId: String(id),
      diffJson: {
        updatedBy: caller.username,
        changes: Object.keys(updateData),
      },
      ipAddress: '127.0.0.1',
      userAgent: 'internal-api',
    });

    return this.findOne(caller, id);
  }

  /**
   * Delete user (soft delete)
   * - Admin can only delete lower role users in his tenant
   */
  async delete(caller: CurrentUserPayload, id: number) {
    if (!this.isAdmin(caller)) {
      throw new ForbiddenException('Access Denied.');
    }

    if (caller.id === id) {
      throw new BadRequestException('You cannot delete your own account.');
    }

    const isSuper = this.isSuperAdmin(caller);

    // 1. Fetch user
    const [target] = await this.databaseService.db
      .select({
        user: users,
        role: roles,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);

    if (!target) {
      throw new NotFoundException(`User with ID ${id} not found.`);
    }

    const { user: targetUser, role: targetRole } = target;

    // 2. Admin permission checks
    if (!isSuper) {
      if (targetUser.tenantId !== caller.tenantId) {
        throw new NotFoundException(`User not found.`);
      }
      if (!isLowerRole(targetRole.code)) {
        throw new ForbiddenException(
          'Tenant Administrators can only delete lower role users and cannot delete Administrator accounts.',
        );
      }
    }

    // 3. Soft delete
    await this.databaseService.db
      .update(users)
      .set({
        deletedAt: new Date(),
        status: 'inactive',
      })
      .where(eq(users.id, id));

    // 4. Audit log
    await this.databaseService.db.insert(auditLogs).values({
      tenantId: targetUser.tenantId,
      userId: caller.id,
      action: 'user.delete',
      entity: 'user',
      entityId: String(id),
      diffJson: {
        username: targetUser.username,
        role: targetRole.code,
        deletedBy: caller.username,
      },
      ipAddress: '127.0.0.1',
      userAgent: 'internal-api',
    });

    return {
      success: true,
      message: `User ${targetUser.username} successfully deleted.`,
    };
  }
}
