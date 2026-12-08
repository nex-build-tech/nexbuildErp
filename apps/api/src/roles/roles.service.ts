import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  OnModuleInit,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcryptjs';
import { DatabaseService } from '../database/database.service';
import { roles, permissions, rolePermissions, users, tenants, sites, userSites } from '../database/schema';
import { eq, and, asc, sql, inArray, isNull } from 'drizzle-orm';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';

const RESERVED_PRIVILEGED_ROLES = new Set(['super_admin', 'admin', 'boss']);
const KEPT_ROLE_CODES = new Set([
  'super_admin',
  'admin',
  'projects_head',
  'project_head',
  'sales_head',
  'sales_exec',
  'sales_executive',
  'site_engineer',
  'sitemgr',
  'staff_on_site',
  'site_staff',
  'employee',
]);

@Injectable()
export class RolesService implements OnModuleInit {
  constructor(private readonly dbService: DatabaseService) {}

  /**
   * On startup, remove deprecated roles on the server (reassigning any active users safely)
   * and keep only: Super Admin, Admin, Sales Head, Sales Executive, Site Engineer, Staff on Site.
   */
  async onModuleInit() {
    try {
      const allRoles = await this.dbService.db.select().from(roles);
      if (allRoles.length === 0) return;

      const byTenantAndCode = new Map<string, typeof allRoles[number]>();
      for (const r of allRoles) {
        const code = (r.code || '').toLowerCase().trim();
        byTenantAndCode.set(`${r.tenantId}:${code}`, r);
      }

      const findTargetRoleId = (tenantId: number | null, deprecatedCode: string): number | null => {
        const tId = tenantId ?? 1;
        const preferredCodes =
          deprecatedCode === 'boss'
            ? ['admin']
            : ['channel_partner', 'crm_accounts', 'crm_exec', 'presales'].includes(deprecatedCode)
              ? ['sales_exec', 'sales_executive', 'admin']
              : ['staff_on_site', 'site_staff', 'employee', 'site_engineer', 'sitemgr', 'admin'];

        for (const targetCode of preferredCodes) {
          const match = byTenantAndCode.get(`${tId}:${targetCode}`);
          if (match) return match.id;
        }
        return null;
      };

      const deprecatedIds: number[] = [];
      for (const r of allRoles) {
        const code = (r.code || '').toLowerCase().trim();
        if (!KEPT_ROLE_CODES.has(code)) {
          const targetId = findTargetRoleId(r.tenantId, code);
          if (targetId) {
            await this.dbService.db
              .update(users)
              .set({ roleId: targetId, updatedAt: new Date() })
              .where(eq(users.roleId, r.id));
          }
          deprecatedIds.push(r.id);
        }
      }

      if (deprecatedIds.length > 0) {
        await this.dbService.db
          .delete(rolePermissions)
          .where(inArray(rolePermissions.roleId, deprecatedIds));
        await this.dbService.db
          .delete(roles)
          .where(inArray(roles.id, deprecatedIds));
      }

      // Ensure `projects_head` role exists for each tenant that has `admin`
      const activeRoles = await this.dbService.db.select().from(roles);
      const tenantIds = Array.from(
        new Set(activeRoles.map((r) => r.tenantId).filter((t): t is number => t != null)),
      );
      for (const tId of tenantIds) {
        const hasProjectsHead = activeRoles.some(
          (r) =>
            r.tenantId === tId &&
            ['projects_head', 'project_head'].includes((r.code || '').toLowerCase().trim()),
        );
        if (!hasProjectsHead) {
          const adminRole = activeRoles.find(
            (r) => r.tenantId === tId && (r.code || '').toLowerCase().trim() === 'admin',
          );
          const phUuid = uuidv4();
          await this.dbService.db.insert(roles).values({
            uuid: phUuid,
            tenantId: tId,
            code: 'projects_head',
            name: 'Projects Head',
            description: 'Projects Head with full TruShift Attendance & Sales ERP access',
            isSystem: true,
          });
          const [createdPh] = await this.dbService.db
            .select()
            .from(roles)
            .where(eq(roles.uuid, phUuid))
            .limit(1);
          if (createdPh && adminRole) {
            const adminPerms = await this.dbService.db
              .select({ permissionId: rolePermissions.permissionId })
              .from(rolePermissions)
              .where(eq(rolePermissions.roleId, adminRole.id));
            if (adminPerms.length > 0) {
              await this.dbService.db.insert(rolePermissions).values(
                adminPerms.map((p) => ({
                  roleId: createdPh.id,
                  permissionId: p.permissionId,
                })),
              );
            }
          }
        }
      }

      // Idempotently seed Projects Head (Sachin Swamy) + Sales ERP & Management Users for Kings tenant
      await this.seedKingsErpUsersIfNeeded();
    } catch (err) {
      console.error('Failed to clean up deprecated roles on startup:', err);
    }
  }

  private async seedKingsErpUsersIfNeeded() {
    const [kingsTenant] = await this.dbService.db
      .select()
      .from(tenants)
      .where(and(eq(tenants.slug, 'kings'), isNull(tenants.deletedAt)))
      .limit(1);
    if (!kingsTenant) return;

    const tenantId = kingsTenant.id;
    const tenantRoles = await this.dbService.db
      .select()
      .from(roles)
      .where(eq(roles.tenantId, tenantId));

    const getRoleByCodes = (codes: string[]) =>
      tenantRoles.find((r) => codes.includes((r.code || '').toLowerCase().trim()));

    const adminRole = getRoleByCodes(['admin']);
    const projectsHeadRole = getRoleByCodes(['projects_head', 'project_head']);
    const salesHeadRole = getRoleByCodes(['sales_head']);
    const salesExecRole = getRoleByCodes(['sales_exec', 'sales_executive']);

    if (!projectsHeadRole || !adminRole || !salesHeadRole || !salesExecRole) return;

    // Resolve or create sites: Head Office, Sales Office, Om Sai
    const existingSites = await this.dbService.db
      .select()
      .from(sites)
      .where(and(eq(sites.tenantId, tenantId), isNull(sites.deletedAt)));

    const ensureSite = async (name: string, code: string): Promise<number | null> => {
      const found = existingSites.find(
        (s) =>
          (s.name || '').toLowerCase().trim() === name.toLowerCase() ||
          (s.code || '').toLowerCase().trim() === code.toLowerCase(),
      );
      if (found) return found.id;
      try {
        const sUuid = uuidv4();
        await this.dbService.db.insert(sites).values({
          uuid: sUuid,
          tenantId,
          code,
          name,
          address: 'Mumbai, Maharashtra',
          status: 'active',
        });
        const [created] = await this.dbService.db
          .select()
          .from(sites)
          .where(eq(sites.uuid, sUuid))
          .limit(1);
        if (created) {
          existingSites.push(created);
          return created.id;
        }
      } catch {
        // Ignore if site code already exists
      }
      return null;
    };

    const headOfficeId = await ensureSite('Head Office', 'HO');
    const salesOfficeId = await ensureSite('Sales Office', 'SO');
    const omSaiId = await ensureSite('Om Sai', 'OS');

    const existingUsers = await this.dbService.db
      .select()
      .from(users)
      .where(and(eq(users.tenantId, tenantId), isNull(users.deletedAt)));

    const normalizePhone = (p?: string | null) => (p || '').replace(/\D/g, '').slice(-10);

    const erpUsersSeed: Array<{
      username: string;
      fullName: string;
      phone: string;
      roleId: number;
      siteId: number | null;
      ensureRole?: boolean;
    }> = [
      { username: 'imran.shaikh', fullName: 'Imran Shaikh', phone: '8691969696', roleId: adminRole.id, siteId: headOfficeId },
      { username: 'sachin.swamy', fullName: 'Sachin Swamy', phone: '8652208309', roleId: projectsHeadRole.id, siteId: headOfficeId, ensureRole: true },
      { username: 'anand.das', fullName: 'ANAND Das', phone: '9004670691', roleId: salesHeadRole.id, siteId: salesOfficeId },
      { username: 'swapnil.pawar', fullName: 'Swapnil Pawar', phone: '8779769232', roleId: salesHeadRole.id, siteId: salesOfficeId },
      { username: 'vilas.kale', fullName: 'Vilas Kale', phone: '8169429365', roleId: salesHeadRole.id, siteId: headOfficeId },
      { username: 'tanisha.chalke', fullName: 'Tanisha Chalke', phone: '7400422406', roleId: salesExecRole.id, siteId: salesOfficeId },
      { username: 'sanket.tambe', fullName: 'Sanket Tambe', phone: '9168482595', roleId: salesExecRole.id, siteId: salesOfficeId },
      { username: 'mayuri.kadam', fullName: 'Mayuri Kadam', phone: '9545270943', roleId: salesExecRole.id, siteId: headOfficeId },
      { username: 'deepti', fullName: 'Deepti', phone: '8433923254', roleId: salesExecRole.id, siteId: omSaiId },
      { username: 'diksha', fullName: 'Diksha', phone: '9167248554', roleId: salesExecRole.id, siteId: omSaiId },
      { username: 'swamini.avhad', fullName: 'Swamini Avhad', phone: '9987034185', roleId: salesExecRole.id, siteId: omSaiId },
      { username: 'hemant.shinde', fullName: 'Hemant Shinde', phone: '9321160024', roleId: salesExecRole.id, siteId: omSaiId },
    ];

    const defaultPasswordHash = await bcrypt.hash('Kings@123', 10);

    for (const u of erpUsersSeed) {
      const targetPhone = normalizePhone(u.phone);
      const match = existingUsers.find(
        (ex) =>
          (targetPhone && normalizePhone(ex.phone) === targetPhone) ||
          (ex.username || '').toLowerCase() === u.username.toLowerCase() ||
          (ex.fullName || '').toLowerCase().trim() === u.fullName.toLowerCase().trim(),
      );

      if (match) {
        if (u.ensureRole && match.roleId !== u.roleId) {
          await this.dbService.db
            .update(users)
            .set({ roleId: u.roleId, updatedAt: new Date() })
            .where(eq(users.id, match.id));
        }
        continue;
      }

      const uUuid = uuidv4();
      await this.dbService.db.insert(users).values({
        uuid: uUuid,
        tenantId,
        roleId: u.roleId,
        username: u.username,
        email: `${u.username}@kingsbuilders.in`,
        passwordHash: defaultPasswordHash,
        fullName: u.fullName,
        phone: u.phone,
        status: 'active',
        profileCompleted: true,
        profileCompletedAt: new Date(),
      });

      if (u.siteId) {
        const [createdUser] = await this.dbService.db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.uuid, uUuid))
          .limit(1);
        if (createdUser) {
          await this.dbService.db.insert(userSites).values({
            userId: createdUser.id,
            siteId: u.siteId,
          });
        }
      }
    }
  }

  /**
   * List all roles for tenant (or all if super_admin) with user & permission counts
   */
  async getRoles(tenantId: number, isSuperAdmin: boolean = false) {
    const rolesList = await this.dbService.db
      .select({
        id: roles.id,
        uuid: roles.uuid,
        tenantId: roles.tenantId,
        code: roles.code,
        name: roles.name,
        description: roles.description,
        isSystem: roles.isSystem,
        createdAt: roles.createdAt,
        updatedAt: roles.updatedAt,
      })
      .from(roles)
      .where(isSuperAdmin ? undefined : eq(roles.tenantId, tenantId))
      .orderBy(asc(roles.name));

    // Get user counts per role (tenant-scoped unless Super Admin)
    const userCountQuery = this.dbService.db
      .select({
        roleId: users.roleId,
        count: sql<number>`count(*)`.as('count'),
      })
      .from(users);
    const userCounts = isSuperAdmin
      ? await userCountQuery.groupBy(users.roleId)
      : await userCountQuery.where(eq(users.tenantId, tenantId)).groupBy(users.roleId);

    const userCountMap = new Map<number, number>(
      userCounts.map((u) => [Number(u.roleId), Number(u.count)]),
    );

    // Get permission counts per role
    const permCounts = await this.dbService.db
      .select({
        roleId: rolePermissions.roleId,
        count: sql<number>`count(*)`.as('count'),
      })
      .from(rolePermissions)
      .groupBy(rolePermissions.roleId);

    const permCountMap = new Map<number, number>(
      permCounts.map((p) => [Number(p.roleId), Number(p.count)]),
    );

    return rolesList
      .filter((r) => {
        const code = (r.code || '').toLowerCase().trim();
        if (!KEPT_ROLE_CODES.has(code)) return false;
        return isSuperAdmin || !RESERVED_PRIVILEGED_ROLES.has(code);
      })
      .map((r) => ({
        ...r,
        userCount: userCountMap.get(r.id) || 0,
        permissionCount: permCountMap.get(r.id) || 0,
      }));
  }

  /**
   * Get all system permissions grouped by module
   */
  async getAllPermissions() {
    const allPerms = await this.dbService.db
      .select({
        id: permissions.id,
        code: permissions.code,
        module: permissions.module,
        action: permissions.action,
        description: permissions.description,
      })
      .from(permissions)
      .orderBy(asc(permissions.module), asc(permissions.action));

    // Group by module
    const grouped: Record<string, typeof allPerms> = {};
    for (const p of allPerms) {
      const mod = p.module.toUpperCase();
      if (!grouped[mod]) grouped[mod] = [];
      grouped[mod].push(p);
    }

    return {
      total: allPerms.length,
      grouped,
      all: allPerms,
    };
  }

  /**
   * Get single role details with list of assigned permission codes
   */
  async getRoleById(tenantId: number, roleId: number, isSuperAdmin: boolean = false) {
    const [role] = await this.dbService.db
      .select()
      .from(roles)
      .where(
        isSuperAdmin
          ? eq(roles.id, roleId)
          : and(eq(roles.id, roleId), eq(roles.tenantId, tenantId)),
      )
      .limit(1);

    if (!role) {
      throw new NotFoundException(`Role with ID ${roleId} not found`);
    }
    if (!isSuperAdmin && RESERVED_PRIVILEGED_ROLES.has((role.code || '').toLowerCase())) {
      throw new ForbiddenException('Access denied: cannot view privileged platform role.');
    }

    // Fetch assigned permissions
    const assigned = await this.dbService.db
      .select({
        id: permissions.id,
        code: permissions.code,
        module: permissions.module,
        action: permissions.action,
        description: permissions.description,
      })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, roleId));

    return {
      ...role,
      permissions: assigned.map((p) => p.code),
      permissionDetails: assigned,
    };
  }

  /**
   * Create custom role for tenant
   */
  async createRole(tenantId: number, dto: CreateRoleDto, isSuperAdmin: boolean = false) {
    const cleanCode = dto.code
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');

    if (!isSuperAdmin && RESERVED_PRIVILEGED_ROLES.has(cleanCode)) {
      throw new ForbiddenException(`Role code '${cleanCode}' is reserved.`);
    }

    // Check code uniqueness within tenant
    const existing = await this.dbService.db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.tenantId, tenantId), eq(roles.code, cleanCode)))
      .limit(1);

    if (existing.length > 0) {
      throw new BadRequestException(
        `Role with code '${cleanCode}' already exists for this tenant.`,
      );
    }

    const uuid = uuidv4();
    await this.dbService.db.insert(roles).values({
      uuid,
      tenantId,
      name: dto.name.trim(),
      code: cleanCode,
      description: dto.description || null,
      isSystem: false,
    });

    const [created] = await this.dbService.db
      .select()
      .from(roles)
      .where(and(eq(roles.uuid, uuid), eq(roles.tenantId, tenantId)))
      .limit(1);

    if (!created) {
      throw new BadRequestException('Failed to create role');
    }

    // Map permissions
    if (dto.permissions && dto.permissions.length > 0) {
      await this.syncRolePermissions(created.id, dto.permissions);
    }

    return this.getRoleById(tenantId, created.id);
  }

  /**
   * Update role details and assigned permissions
   */
  async updateRole(
    tenantId: number,
    roleId: number,
    dto: UpdateRoleDto,
    isSuperAdmin: boolean = false,
  ) {
    const [existing] = await this.dbService.db
      .select()
      .from(roles)
      .where(
        isSuperAdmin
          ? eq(roles.id, roleId)
          : and(eq(roles.id, roleId), eq(roles.tenantId, tenantId)),
      )
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Role with ID ${roleId} not found`);
    }
    if (!isSuperAdmin && (existing.isSystem || RESERVED_PRIVILEGED_ROLES.has((existing.code || '').toLowerCase()))) {
      throw new ForbiddenException('Tenant Administrators cannot modify built-in or privileged roles.');
    }

    const updatePayload: Record<string, any> = { updatedAt: new Date() };
    if (dto.name !== undefined) updatePayload.name = dto.name.trim();
    if (dto.description !== undefined) updatePayload.description = dto.description;

    await this.dbService.db
      .update(roles)
      .set(updatePayload)
      .where(
        isSuperAdmin
          ? eq(roles.id, roleId)
          : and(eq(roles.id, roleId), eq(roles.tenantId, tenantId)),
      );

    if (dto.permissions !== undefined) {
      await this.syncRolePermissions(roleId, dto.permissions);
    }

    return this.getRoleById(tenantId, roleId, isSuperAdmin);
  }

  /**
   * Delete custom role
   */
  async deleteRole(tenantId: number, roleId: number, isSuperAdmin: boolean = false) {
    const [existing] = await this.dbService.db
      .select()
      .from(roles)
      .where(
        isSuperAdmin
          ? eq(roles.id, roleId)
          : and(eq(roles.id, roleId), eq(roles.tenantId, tenantId)),
      )
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Role with ID ${roleId} not found`);
    }
    if (!isSuperAdmin && RESERVED_PRIVILEGED_ROLES.has((existing.code || '').toLowerCase())) {
      throw new ForbiddenException('Privileged roles cannot be deleted.');
    }

    if (existing.isSystem) {
      throw new BadRequestException('Standard system roles cannot be deleted.');
    }

    // Check if any users are currently assigned to this role
    const assignedUsers = await this.dbService.db
      .select({ id: users.id })
      .from(users)
      .where(
        isSuperAdmin
          ? eq(users.roleId, roleId)
          : and(eq(users.roleId, roleId), eq(users.tenantId, tenantId)),
      )
      .limit(1);

    if (assignedUsers.length > 0) {
      throw new BadRequestException(
        'Cannot delete role: active users are assigned to this role. Please reassign them first.',
      );
    }

    // Delete permissions mapping
    await this.dbService.db
      .delete(rolePermissions)
      .where(eq(rolePermissions.roleId, roleId));

    // Delete role
    await this.dbService.db
      .delete(roles)
      .where(
        isSuperAdmin
          ? eq(roles.id, roleId)
          : and(eq(roles.id, roleId), eq(roles.tenantId, tenantId)),
      );

    return { success: true, message: `Role '${existing.name}' deleted successfully.` };
  }

  /**
   * Sync permission codes to rolePermissions table
   */
  private async syncRolePermissions(roleId: number, permCodes: string[]) {
    // Delete existing
    await this.dbService.db
      .delete(rolePermissions)
      .where(eq(rolePermissions.roleId, roleId));

    if (permCodes.length === 0) return;

    // Resolve IDs
    const matchedPerms = await this.dbService.db
      .select({ id: permissions.id })
      .from(permissions)
      .where(inArray(permissions.code, permCodes));

    for (const p of matchedPerms) {
      await this.dbService.db.insert(rolePermissions).values({
        roleId,
        permissionId: p.id,
      });
    }
  }
}
