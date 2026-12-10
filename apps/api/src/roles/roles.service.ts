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
const TRUSHIFT_DIRECTORY_ROLES: Array<{ code: string; name: string }> = [
  { code: 'manager', name: 'Manager' },
  { code: 'sr_accountant', name: 'Sr. Accountant' },
  { code: 'receptionist', name: 'Receptionist' },
  { code: 'accounts_head', name: 'Accounts Head' },
  { code: 'jr_account_executive', name: 'Jr. Account Executive' },
  { code: 'office_assistant', name: 'Office Assistant' },
  { code: 'crm_head', name: 'CRM Head' },
  { code: 'crm_executive', name: 'CRM Executive' },
  { code: 'sr_account_executive', name: 'Sr. Account Executive' },
  { code: 'legal_consultant', name: 'Legal Consultant' },
  { code: 'projects_head', name: 'Projects Head' },
  { code: 'it_executive', name: 'IT Executive' },
  { code: 'driver', name: 'Driver' },
  { code: 'avp_sales_marketing', name: 'A.V.P. Sales & Marketing' },
  { code: 'sales_manager', name: 'Sales Manager' },
  { code: 'sales_exec', name: 'Sales Executive' },
  { code: 'jr_digital_marketing_exec', name: 'Junior Digital Marketing Executive' },
  { code: 'supervisor', name: 'Supervisor' },
  { code: 'electrician', name: 'Electrician' },
  { code: 'plumber', name: 'Plumber' },
  { code: 'procurement', name: 'Procurement' },
  { code: 'crm_account_executive', name: 'CRM & Account Executive' },
  { code: 'store_keeper', name: 'Store Keeper' },
  { code: 'safety', name: 'Safety' },
  { code: 'billing_engineer', name: 'Billing Engineer' },
  { code: 'site_head', name: 'Site head' },
  { code: 'site_engineer', name: 'Site Engineer' },
  { code: 'back_office', name: 'Back Office' },
  { code: 'crane_operator', name: 'Crane Operator' },
  { code: 'senior_engineer', name: 'Senior Engineer' },
  { code: 'signal_man', name: 'Signal Man' },
];

const KEPT_ROLE_CODES = new Set([
  'super_admin',
  'boss',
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
  ...TRUSHIFT_DIRECTORY_ROLES.map((r) => r.code),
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

      // Consolidate all `sales_exec` roles to role ID 9 ("Sales Executive"),
      // shifting users from other sales_exec roles to ID 9 and deleting the rest.
      const remainingRolesAfterCleanup = await this.dbService.db.select().from(roles);
      const primarySalesExec = remainingRolesAfterCleanup.find((r) => r.id === 9 && (r.code || '').toLowerCase().trim() === 'sales_exec');
      if (primarySalesExec) {
        if (primarySalesExec.name !== 'Sales Executive' || !primarySalesExec.isSystem) {
          await this.dbService.db
            .update(roles)
            .set({ name: 'Sales Executive', isSystem: true, updatedAt: new Date() })
            .where(eq(roles.id, 9));
        }

        const otherSalesExecIds = remainingRolesAfterCleanup
          .filter((r) => r.id !== 9 && ['sales_exec', 'sales_executive'].includes((r.code || '').toLowerCase().trim()))
          .map((r) => r.id);

        if (otherSalesExecIds.length > 0) {
          await this.dbService.db
            .update(users)
            .set({ roleId: 9, updatedAt: new Date() })
            .where(inArray(users.roleId, otherSalesExecIds));
          await this.dbService.db
            .delete(rolePermissions)
            .where(inArray(rolePermissions.roleId, otherSalesExecIds));
          await this.dbService.db
            .delete(roles)
            .where(inArray(roles.id, otherSalesExecIds));
        }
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

        for (const dirRole of TRUSHIFT_DIRECTORY_ROLES) {
          const exists = activeRoles.some(
            (r) => r.tenantId === tId && (r.code || '').toLowerCase().trim() === dirRole.code,
          );
          if (!exists) {
            await this.dbService.db.insert(roles).values({
              uuid: uuidv4(),
              tenantId: tId,
              code: dirRole.code,
              name: dirRole.name,
              description: `${dirRole.name} (TruShift Staff Directory)`,
              isSystem: false,
            });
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
    const allPlatformRoles = await this.dbService.db.select().from(roles);
    const tenantRoles = allPlatformRoles.filter((r) => r.tenantId === tenantId);

    const getRoleByCodes = (codes: string[]) =>
      tenantRoles.find((r) => codes.includes((r.code || '').toLowerCase().trim())) ||
      allPlatformRoles.find((r) => r.isSystem && codes.includes((r.code || '').toLowerCase().trim()));

    const adminRole = getRoleByCodes(['admin']);
    let bossRole = getRoleByCodes(['boss', 'owner']);
    if (!bossRole && adminRole) {
      const bUuid = uuidv4();
      await this.dbService.db.insert(roles).values({
        uuid: bUuid,
        tenantId,
        code: 'boss',
        name: 'Boss / Owner',
        description: 'Complete executive control and overview',
        isSystem: true,
      });
      const [createdBoss] = await this.dbService.db
        .select()
        .from(roles)
        .where(eq(roles.uuid, bUuid))
        .limit(1);
      if (createdBoss) {
        bossRole = createdBoss;
        const adminPerms = await this.dbService.db
          .select({ permissionId: rolePermissions.permissionId })
          .from(rolePermissions)
          .where(eq(rolePermissions.roleId, adminRole.id));
        if (adminPerms.length > 0) {
          await this.dbService.db.insert(rolePermissions).values(
            adminPerms.map((p) => ({
              roleId: createdBoss.id,
              permissionId: p.permissionId,
            })),
          );
        }
      }
    }
    const projectsHeadRole = getRoleByCodes(['projects_head', 'project_head']);
    const salesHeadRole = getRoleByCodes(['sales_head']);
    const salesExecRole =
      allPlatformRoles.find((r) => r.id === 9 && (r.code || '').toLowerCase().trim() === 'sales_exec') ||
      getRoleByCodes(['sales_exec', 'sales_executive']);
    const siteEngineerRole = getRoleByCodes(['site_engineer', 'sitemgr']);
    const staffOnSiteRole = getRoleByCodes(['staff_on_site', 'site_staff', 'employee']);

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
    const kingsMyHomeId = await ensureSite('Kings My Home', 'KMH');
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
      ...(bossRole
        ? [{ username: 'NileshKudalkar', fullName: 'Kings Builders & Developers Boss', phone: '9821098001', roleId: bossRole.id, siteId: headOfficeId, ensureRole: true }]
        : []),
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

    // 42 TruShift-only users (App-only: Site Engineer & Staff on Site)
    const trushiftUsersSeed: Array<{
      username: string;
      fullName: string;
      phone: string;
      roleId: number;
      siteId: number | null;
    }> = [];

    if (staffOnSiteRole && siteEngineerRole) {
      trushiftUsersSeed.push(
        // Head Office (14) - Staff on Site
        { username: 'kashish.b', fullName: 'Kashish Brahmarakshe', phone: '8652438525', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'amit.gurav', fullName: 'Amit Gurav', phone: '9664446900', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'kalpesh.rahate', fullName: 'Kalpesh Rahate', phone: '9967057220', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'bipin.singh', fullName: 'Bipin Singh', phone: '8097628245', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'namrata.patil', fullName: 'Namrata Patil', phone: '8652461869', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'mrunali.more', fullName: 'Mrunali More', phone: '9082757026', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'vinayak.rahate', fullName: 'Vinayak Rahate', phone: '8454827293', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'vaidyanath.sir', fullName: 'Vaidyanath Sir', phone: '9821279202', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'purvesh.patil', fullName: 'Purvesh Patil', phone: '8329404170', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'priya.shetye', fullName: 'Priya Shetye', phone: '9324407812', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'pravin.panchal', fullName: 'Pravin Panchal', phone: '9326773597', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'viraj.agare', fullName: 'Viraj Agare', phone: '7517097291', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'sahil.driver', fullName: 'Sahil', phone: '7985809924', roleId: staffOnSiteRole.id, siteId: headOfficeId },
        { username: 'santosh.driver', fullName: 'Santosh', phone: '9967214146', roleId: staffOnSiteRole.id, siteId: headOfficeId },

        // Kings My Home (7) - 4 Site Engineer + 3 Staff on Site
        { username: 'atul.nikam', fullName: 'Atul Nikam', phone: '9833448448', roleId: siteEngineerRole.id, siteId: kingsMyHomeId },
        { username: 'satish.rana', fullName: 'Satish Rana', phone: '9222122299', roleId: siteEngineerRole.id, siteId: kingsMyHomeId },
        { username: 'dhiraj.bhingarde', fullName: 'Dhiraj Bhingarde', phone: '9821413556', roleId: siteEngineerRole.id, siteId: kingsMyHomeId },
        { username: 'rohit.sharma', fullName: 'Rohit Sharma', phone: '7080078622', roleId: siteEngineerRole.id, siteId: kingsMyHomeId },
        { username: 'suraj.prajapti', fullName: 'Suraj Prajapti', phone: '9696088481', roleId: staffOnSiteRole.id, siteId: kingsMyHomeId },
        { username: 'saurabh.gupta', fullName: 'Saurabh Gupta', phone: '7045200775', roleId: staffOnSiteRole.id, siteId: kingsMyHomeId },
        { username: 'bharat.singh', fullName: 'Bharat Singh', phone: '9120616725', roleId: staffOnSiteRole.id, siteId: kingsMyHomeId },

        // Om Sai (21) - 9 Site Engineer + 12 Staff on Site
        { username: 'shekhar.lad', fullName: 'Shekhar Lad', phone: '9323225266', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'siddhesh.dalvi', fullName: 'Siddhesh Dalvi', phone: '8850111617', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'vishal.tajane', fullName: 'Vishal Tajane', phone: '8692824345', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'manisha.jadhav', fullName: 'Manisha Jadhav', phone: '9545563911', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'vinod.jadhav', fullName: 'Vinod Jadhav', phone: '7506412042', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'ravi.kishan', fullName: 'Ravi Kishan Kumar', phone: '9082249429', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'shashikant', fullName: 'Shashikant', phone: '8928289541', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'vipul', fullName: 'Vipul', phone: '8433500164', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'naresh', fullName: 'Naresh', phone: '9819555143', roleId: siteEngineerRole.id, siteId: omSaiId },
        { username: 'amit.wairkar', fullName: 'Amit Wairkar', phone: '9223304243', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'pramod.store', fullName: 'Pramod', phone: '8097139541', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'ashok.solkar', fullName: 'Ashok Solkar', phone: '9820838180', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'alkesh.gharat', fullName: 'Alkesh Gharat', phone: '9307925330', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'ashok.nirmal', fullName: 'Ashok Nirmal', phone: '9326419436', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'vaishali.yadav', fullName: 'Vaishali Yadav', phone: '7678034966', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'vijay.ghorpade', fullName: 'Vijay Ghorpade', phone: '7977445540', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'ashok.gaikwad', fullName: 'Ashok Gaikwad', phone: '7756948793', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'someshwar', fullName: 'Someshwar', phone: '9623251160', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'badal.saket', fullName: 'Badal Saket', phone: '9004210895', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'vastav', fullName: 'Vastav', phone: '9833166153', roleId: staffOnSiteRole.id, siteId: omSaiId },
        { username: 'balu.rathod', fullName: 'Balu Rathod', phone: '9321042862', roleId: staffOnSiteRole.id, siteId: omSaiId },
      );
    }

    const allSeedUsers: Array<{
      username: string;
      fullName: string;
      phone: string;
      roleId: number;
      siteId: number | null;
      ensureRole?: boolean;
    }> = [...erpUsersSeed, ...trushiftUsersSeed];

    const defaultPasswordHash = await bcrypt.hash('Kings@123', 10);

    for (const u of allSeedUsers) {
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
