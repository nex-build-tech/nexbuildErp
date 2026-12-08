import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Optional,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';
import {
  tenants,
  tenantDomains,
  users,
  roles,
  sites,
  purchaseOrders,
  permissions,
  rolePermissions,
  units,
  tenantModules,
  auditLogs,
  workspaceHandoffTokens,
  demoRequests,
} from '../database/schema';
import { eq, desc, count, and, isNull, inArray, ne } from 'drizzle-orm';
import { createHash, randomBytes, randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { RESERVED_SUBDOMAINS } from '../common/middleware/tenant.middleware';
import { CloudinaryService } from '../common/storage/cloudinary.service';
import {
  AddTenantDomainDto,
  CreateTenantDto,
  UpdateBrandingDto,
  UpdateTenantDto,
  UpdateTenantPlanDto,
} from './dto/super-admin.dto';

const uuidv4 = () => randomUUID();

@Injectable()
export class SuperAdminService implements OnModuleInit {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly jwtService: JwtService,
    @Optional() private readonly configService?: ConfigService,
    @Optional() private readonly cloudinaryService?: CloudinaryService,
  ) {}

  async onModuleInit() {
    try {
      const [kingsd] = await this.databaseService.db
        .select()
        .from(tenants)
        .where(and(eq(tenants.slug, 'kingsd'), isNull(tenants.deletedAt)))
        .limit(1);

      const [kings] = await this.databaseService.db
        .select()
        .from(tenants)
        .where(and(eq(tenants.slug, 'kings'), isNull(tenants.deletedAt)))
        .limit(1);

      if (!kingsd || !kings) return;

      const hasCustomLogo = (val?: string | null) =>
        Boolean(val && val.trim() && val.trim() !== '/assets/kings-logo.svg');

      const updates: Partial<typeof tenants.$inferInsert> = {};
      if (hasCustomLogo(kingsd.logoUrl) && !hasCustomLogo(kings.logoUrl)) {
        updates.logoUrl = kingsd.logoUrl;
      }
      if (hasCustomLogo(kingsd.faviconUrl) && !hasCustomLogo(kings.faviconUrl)) {
        updates.faviconUrl = kingsd.faviconUrl;
      }

      if (Object.keys(updates).length > 0) {
        await this.databaseService.db
          .update(tenants)
          .set({ ...updates, updatedAt: new Date() })
          .where(eq(tenants.id, kings.id));
      }
    } catch {
      // Safe no-op in unit test mocks or when tenants table is empty
    }
  }

  private getRootDomain(): string {
    return (
      this.configService?.get<string>('app.rootDomain') ||
      process.env['ROOT_DOMAIN'] ||
      'nexbuilderp.com'
    )
      .toLowerCase()
      .trim()
      .replace(/^\.+/, '');
  }

  private assertSafeAssetUrl(value?: string | null, fieldName = 'URL'): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (
      /^https?:\/\//i.test(trimmed) ||
      trimmed.startsWith('/') ||
      /^data:image\/(png|jpeg|jpg|webp|svg\+xml|x-icon);base64,/i.test(trimmed)
    ) {
      return trimmed;
    }
    throw new BadRequestException(
      `${fieldName} must be an http(s) URL, relative asset path, or base64 image data URI.`,
    );
  }

  private async findTenantOrThrow(id: number) {
    const [t] = await this.databaseService.db
      .select()
      .from(tenants)
      .where(and(eq(tenants.id, id), isNull(tenants.deletedAt)))
      .limit(1);

    if (!t) {
      throw new NotFoundException(`Tenant with ID ${id} not found.`);
    }
    return t;
  }

  /**
   * List all onboarded tenants with real-time platform metrics and domain bindings
   */
  async getAllTenants() {
    const rootDomain = this.getRootDomain();
    const tenantList = await this.databaseService.db
      .select()
      .from(tenants)
      .where(isNull(tenants.deletedAt))
      .orderBy(desc(tenants.createdAt));

    const allDomains = await this.databaseService.db
      .select()
      .from(tenantDomains);

    const domainsByTenant = new Map<number, typeof allDomains>();
    for (const d of allDomains) {
      const arr = domainsByTenant.get(d.tenantId) ?? [];
      arr.push(d);
      domainsByTenant.set(d.tenantId, arr);
    }

    const enriched = await Promise.all(
      tenantList.map(async (t) => {
        const [siteCountRes] = await this.databaseService.db
          .select({ val: count() })
          .from(sites)
          .where(eq(sites.tenantId, t.id));

        const [userCountRes] = await this.databaseService.db
          .select({ val: count() })
          .from(users)
          .where(and(eq(users.tenantId, t.id), isNull(users.deletedAt)));

        const [poCountRes] = await this.databaseService.db
          .select({ val: count() })
          .from(purchaseOrders)
          .where(eq(purchaseOrders.tenantId, t.id));

        const modules = await this.databaseService.db
          .select()
          .from(tenantModules)
          .where(eq(tenantModules.tenantId, t.id));

        const domList = domainsByTenant.get(t.id) ?? [];
        const primaryDomain =
          domList.find((d) => d.isPrimary && d.verificationStatus === 'verified') || domList[0];

        return {
          id: t.id,
          uuid: t.uuid,
          name: t.name,
          slug: t.slug,
          primaryHostname: primaryDomain?.hostname || `${t.slug}.${rootDomain}`,
          domains: domList,
          status: t.status,
          plan: t.plan,
          maxUsers: t.maxUsers,
          gstin: t.gstin,
          pan: t.pan,
          stateCode: t.stateCode,
          address: t.address,
          primaryColor: t.primaryColor || '#c5a04e',
          secondaryColor: t.secondaryColor || null,
          accentColor: t.accentColor || null,
          logoUrl: t.logoUrl,
          loginBackgroundUrl: t.loginBackgroundUrl || null,
          faviconUrl: t.faviconUrl || null,
          loginHeading: t.loginHeading || null,
          tagline: t.tagline,
          mfaEnabled: t.mfaEnabled,
          createdAt: t.createdAt,
          modules: modules.map((m) => ({ moduleCode: m.moduleCode, enabled: m.enabled })),
          metrics: {
            sitesCount: Number(siteCountRes?.val || 0),
            usersCount: Number(userCountRes?.val || 0),
            posCount: Number(poCountRes?.val || 0),
          },
        };
      }),
    );

    return enriched;
  }

  /**
   * Get single tenant details including users, domains, and modules
   */
  async getTenantById(id: number) {
    const t = await this.findTenantOrThrow(id);

    const [tenantUsers, domains, modules] = await Promise.all([
      this.databaseService.db
        .select({
          id: users.id,
          username: users.username,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          status: users.status,
        })
        .from(users)
        .where(and(eq(users.tenantId, t.id), isNull(users.deletedAt))),
      this.databaseService.db
        .select()
        .from(tenantDomains)
        .where(eq(tenantDomains.tenantId, t.id)),
      this.databaseService.db
        .select()
        .from(tenantModules)
        .where(eq(tenantModules.tenantId, t.id)),
    ]);

    return {
      ...t,
      users: tenantUsers,
      domains,
      modules,
    };
  }

  /**
   * Create a new tenant, subdomain mapping, default modules, operational roles, and initial admin users
   */
  async createTenant(dto: CreateTenantDto, callerId?: number) {
    const cleanSlug = dto.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
    if (cleanSlug.length < 2 || !/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(cleanSlug)) {
      throw new BadRequestException(
        'Tenant subdomain slug must start and end with alphanumeric characters and be at least 2 characters.',
      );
    }
    if (RESERVED_SUBDOMAINS.has(cleanSlug)) {
      throw new BadRequestException(`Subdomain slug '${cleanSlug}' is reserved by the platform.`);
    }

    const [existing] = await this.databaseService.db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, cleanSlug))
      .limit(1);

    if (existing) {
      throw new BadRequestException(`Tenant subdomain slug '${cleanSlug}' is already taken.`);
    }

    const rootDomain = this.getRootDomain();
    const primaryHostname = `${cleanSlug}.${rootDomain}`;
    const [existingDomain] = await this.databaseService.db
      .select({ id: tenantDomains.id })
      .from(tenantDomains)
      .where(eq(tenantDomains.hostname, primaryHostname))
      .limit(1);

    if (existingDomain) {
      throw new BadRequestException(`Domain '${primaryHostname}' is already registered.`);
    }

    const tenantUuid = uuidv4();
    const primaryColor = dto.primaryColor || '#c5a04e';
    const logoUrl = this.assertSafeAssetUrl(dto.logoUrl, 'logoUrl') ?? null;
    const loginBackgroundUrl =
      this.assertSafeAssetUrl(dto.loginBackgroundUrl, 'loginBackgroundUrl') ?? null;
    const faviconUrl = this.assertSafeAssetUrl(dto.faviconUrl, 'faviconUrl') ?? null;

    // 1. Insert tenant
    await this.databaseService.db.insert(tenants).values({
      uuid: tenantUuid,
      name: dto.name.trim(),
      slug: cleanSlug,
      status: 'active',
      plan: dto.plan || 'enterprise',
      maxUsers:
        dto.maxUsers !== undefined && Number(dto.maxUsers) > 0
          ? Number(dto.maxUsers)
          : dto.plan === 'starter'
            ? 10
            : dto.plan === 'growth'
              ? 25
              : 100,
      gstin: dto.gstin || null,
      pan: dto.pan || null,
      stateCode: dto.stateCode || '27',
      address: dto.address || null,
      primaryColor,
      secondaryColor: dto.secondaryColor || null,
      accentColor: dto.accentColor || null,
      tagline: dto.tagline || 'Builders & Developers',
      loginHeading: dto.loginHeading || null,
      logoUrl,
      loginBackgroundUrl,
      faviconUrl,
    });

    const [created] = await this.databaseService.db
      .select()
      .from(tenants)
      .where(eq(tenants.uuid, tenantUuid))
      .limit(1);

    if (!created) {
      throw new BadRequestException('Failed to create tenant.');
    }

    // 1b. Register primary subdomain mapping in tenant_domains
    await this.databaseService.db.insert(tenantDomains).values({
      uuid: uuidv4(),
      tenantId: created.id,
      hostname: primaryHostname,
      subdomain: cleanSlug,
      domainType: 'subdomain',
      isPrimary: true,
      verificationStatus: 'verified',
      verifiedAt: new Date(),
    });

    // 1c. Enable initial modules (defaults to REALTY_SALES when omitted)
    const moduleCodes =
      dto.modules && dto.modules.length > 0
        ? Array.from(new Set(dto.modules.map((m) => m.trim().toUpperCase()).filter(Boolean)))
        : ['REALTY_SALES'];

    for (const moduleCode of moduleCodes) {
      await this.databaseService.db
        .insert(tenantModules)
        .values({
          tenantId: created.id,
          moduleCode,
          enabled: true,
        })
        .onDuplicateKeyUpdate({ set: { enabled: true } });
    }

    // 2. Provision default roles for this new tenant
    const defaultRoles = [
      { code: 'boss', name: 'Owner / Boss', description: 'Complete executive control' },
      { code: 'admin', name: 'Administrator', description: 'Tenant configuration & users' },
      { code: 'sales_head', name: 'Sales Head', description: 'Head of Sales and Marketing with full pipeline control' },
      { code: 'presales', name: 'Pre-Sales Executive', description: 'Lead generation, qualification & site visits' },
      { code: 'sales_exec', name: 'Sales Executive', description: 'Presentations, unit holds, cost sheets, and bookings' },
      { code: 'crm_exec', name: 'CRM / Post-Sales Executive', description: 'Post-sales management, demands, and documentation' },
      { code: 'crm_accounts', name: 'Collections Accountant', description: 'Receipt verification, bouncing, and ledger reconciliation' },
      { code: 'channel_partner', name: 'Channel Partner', description: 'External broker portal for lead tagging and brokerage' },
      { code: 'store', name: 'Store Keeper', description: 'GRN inspection, inventory management, material issues and transfers' },
      { code: 'purchase', name: 'Purchase Officer', description: 'Indents, RFQs, vendor quotations, and Purchase Orders' },
      { code: 'sitemgr', name: 'Site Manager', description: 'Site indents, material receipt at site, site-level consumption' },
      { code: 'employee', name: 'Employee', description: 'General field & office employee with TruShift attendance and self-service access' },
    ];

    const seededRoleIds: Record<string, number> = {};
    for (const r of defaultRoles) {
      await this.databaseService.db.insert(roles).values({
        uuid: uuidv4(),
        tenantId: created.id,
        name: r.name,
        code: r.code,
        description: r.description,
        isSystem: true,
      });

      const [rRow] = await this.databaseService.db
        .select({ id: roles.id })
        .from(roles)
        .where(and(eq(roles.tenantId, created.id), eq(roles.code, r.code)))
        .limit(1);

      if (rRow) seededRoleIds[r.code] = rRow.id;
    }

    // 3. Map role permissions cleanly
    const allPerms = await this.databaseService.db
      .select({ id: permissions.id, code: permissions.code, module: permissions.module })
      .from(permissions);

    const rolePermSets: Array<{
      roleId: number | undefined;
      filter: (p: (typeof allPerms)[number]) => boolean;
    }> = [
      { roleId: seededRoleIds['boss'], filter: () => true },
      {
        roleId: seededRoleIds['admin'],
        filter: (p) => !p.code.startsWith('super_admin.') && !p.code.startsWith('platform.'),
      },
      {
        roleId: seededRoleIds['store'],
        filter: (p) => ['grn', 'stock', 'warehouse', 'item'].includes(p.module),
      },
      {
        roleId: seededRoleIds['purchase'],
        filter: (p) => ['po', 'supplier', 'item'].includes(p.module) || p.code === 'report.view',
      },
      {
        roleId: seededRoleIds['sitemgr'],
        filter: (p) => ['po.view', 'grn.view', 'stock.view', 'stock.issue'].includes(p.code),
      },
    ];

    for (const { roleId, filter } of rolePermSets) {
      if (!roleId) continue;
      for (const p of allPerms) {
        if (!filter(p)) continue;
        await this.databaseService.db
          .insert(rolePermissions)
          .values({ roleId, permissionId: p.id })
          .onDuplicateKeyUpdate({ set: { roleId } });
      }
    }

    // 4. Create initial Boss user (Role: boss)
    const bossUsername = (dto.bossUsername || `${cleanSlug}_boss`).trim();
    const bossEmail = (dto.bossEmail || `boss@${cleanSlug}.com`).trim();
    const bossPassword = dto.bossPassword || 'Boss123!';
    const bossPasswordHash = await bcrypt.hash(bossPassword, 10);
    const bossPhone = dto.bossPhone || '+91 98200 11111';
    const bossFullName = dto.bossFullName || `${dto.name} Boss`;

    if (seededRoleIds['boss']) {
      await this.databaseService.db.insert(users).values({
        uuid: uuidv4(),
        tenantId: created.id,
        roleId: seededRoleIds['boss'],
        username: bossUsername,
        email: bossEmail,
        passwordHash: bossPasswordHash,
        fullName: bossFullName,
        phone: bossPhone,
        status: 'active',
      });
    }

    // 5. Create initial Admin user (Role: admin)
    let rawAdminUsername = (dto.adminUsername || `${cleanSlug}_admin`).trim();
    if (rawAdminUsername === bossUsername) {
      rawAdminUsername = `${rawAdminUsername}_admin`;
    }
    let rawAdminEmail = (dto.adminEmail || `admin@${cleanSlug}.com`).trim();
    if (rawAdminEmail === bossEmail) {
      rawAdminEmail = `admin@${cleanSlug}.com`;
    }
    const adminPassword = dto.adminPassword || 'Admin123!';
    const adminPasswordHash = await bcrypt.hash(adminPassword, 10);
    const adminPhone = dto.adminPhone || '+91 98200 22222';
    const adminFullName = dto.adminFullName || `${dto.name} Administrator`;

    if (seededRoleIds['admin']) {
      await this.databaseService.db.insert(users).values({
        uuid: uuidv4(),
        tenantId: created.id,
        roleId: seededRoleIds['admin'],
        username: rawAdminUsername,
        email: rawAdminEmail,
        passwordHash: adminPasswordHash,
        fullName: adminFullName,
        phone: adminPhone,
        status: 'active',
      });
    }

    // 6. Seed default Units of Measure
    const unitDefs = [
      { code: 'BAG', name: 'Bags', symbol: 'bag' },
      { code: 'MT', name: 'Metric Ton', symbol: 'mt' },
      { code: 'KG', name: 'Kilograms', symbol: 'kg' },
      { code: 'LTR', name: 'Litres', symbol: 'ltr' },
      { code: 'PCS', name: 'Pieces', symbol: 'pcs' },
      { code: 'SQFT', name: 'Square Feet', symbol: 'sq.ft' },
      { code: 'CU.M', name: 'Cubic Metre', symbol: 'cu.m' },
      { code: 'SQ.M', name: 'Square Metre', symbol: 'sq.m' },
    ];
    for (const u of unitDefs) {
      await this.databaseService.db.insert(units).values({
        uuid: uuidv4(),
        tenantId: created.id,
        code: u.code,
        name: u.name,
        symbol: u.symbol,
      });
    }

    if (callerId) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: created.id,
        userId: callerId,
        action: 'super_admin.tenant_created',
        entity: 'tenant',
        entityId: String(created.id),
        diffJson: {
          slug: cleanSlug,
          hostname: primaryHostname,
          plan: created.plan,
          maxUsers: created.maxUsers,
          modules: moduleCodes,
        },
      });
    }

    return {
      tenant: created,
      domain: {
        hostname: primaryHostname,
        url: `https://${primaryHostname}`,
      },
      boss: {
        username: bossUsername,
        email: bossEmail,
        temporaryPassword: bossPassword,
        phone: bossPhone,
      },
      admin: {
        username: rawAdminUsername,
        email: rawAdminEmail,
        temporaryPassword: adminPassword,
        phone: adminPhone,
      },
    };
  }

  private normalizeNullableText(value?: string | null): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }

  /**
   * Update all editable tenant attributes (org info, tax, status, plan, quota, and branding)
   */
  async updateTenant(id: number, dto: UpdateTenantDto, callerId?: number) {
    const existing = await this.findTenantOrThrow(id);
    const updates: Partial<typeof tenants.$inferInsert> = {};

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (!trimmedName) {
        throw new BadRequestException('Organization name cannot be empty.');
      }
      updates.name = trimmedName;
    }

    let nextSlug: string | undefined;
    let nextPrimaryHostname: string | undefined;
    if (dto.slug !== undefined) {
      const cleanSlug = dto.slug.trim().toLowerCase();
      if (RESERVED_SUBDOMAINS.has(cleanSlug)) {
        throw new BadRequestException(`The subdomain '${cleanSlug}' is reserved.`);
      }
      if (cleanSlug !== existing.slug) {
        const [slugConflict] = await this.databaseService.db
          .select({ id: tenants.id })
          .from(tenants)
          .where(and(eq(tenants.slug, cleanSlug), ne(tenants.id, id)))
          .limit(1);
        if (slugConflict) {
          throw new BadRequestException(`Subdomain slug '${cleanSlug}' is already in use.`);
        }

        nextPrimaryHostname = `${cleanSlug}.${this.getRootDomain()}`;
        const [hostConflict] = await this.databaseService.db
          .select({ id: tenantDomains.id, tenantId: tenantDomains.tenantId })
          .from(tenantDomains)
          .where(and(eq(tenantDomains.hostname, nextPrimaryHostname), ne(tenantDomains.tenantId, id)))
          .limit(1);
        if (hostConflict) {
          throw new BadRequestException(`Hostname '${nextPrimaryHostname}' is already bound to another tenant.`);
        }
        nextSlug = cleanSlug;
        updates.slug = cleanSlug;
      }
    }

    if (dto.status !== undefined) updates.status = dto.status;
    if (dto.plan !== undefined) updates.plan = dto.plan;

    if (dto.maxUsers !== undefined) {
      const targetMax = Number(dto.maxUsers);
      const [activeCountRes] = await this.databaseService.db
        .select({ val: count() })
        .from(users)
        .where(
          and(
            eq(users.tenantId, id),
            eq(users.status, 'active'),
            isNull(users.deletedAt),
          ),
        );
      const activeUsers = Number(activeCountRes?.val || 0);
      if (targetMax < activeUsers) {
        throw new BadRequestException(
          `Cannot set maxUsers (${targetMax}) below currently active user count (${activeUsers}).`,
        );
      }
      updates.maxUsers = targetMax;
    }

    if (dto.gstin !== undefined) {
      const val = this.normalizeNullableText(dto.gstin);
      updates.gstin = val ? val.toUpperCase() : val;
    }
    if (dto.pan !== undefined) {
      const val = this.normalizeNullableText(dto.pan);
      updates.pan = val ? val.toUpperCase() : val;
    }
    if (dto.stateCode !== undefined) updates.stateCode = this.normalizeNullableText(dto.stateCode);
    if (dto.address !== undefined) updates.address = this.normalizeNullableText(dto.address);
    if (dto.tagline !== undefined) updates.tagline = this.normalizeNullableText(dto.tagline);
    if (dto.loginHeading !== undefined) updates.loginHeading = this.normalizeNullableText(dto.loginHeading);

    if (dto.primaryColor !== undefined) {
      updates.primaryColor = this.normalizeNullableText(dto.primaryColor) || '#c5a04e';
    }
    if (dto.secondaryColor !== undefined) updates.secondaryColor = this.normalizeNullableText(dto.secondaryColor);
    if (dto.accentColor !== undefined) updates.accentColor = this.normalizeNullableText(dto.accentColor);
    if (dto.logoUrl !== undefined) updates.logoUrl = this.assertSafeAssetUrl(dto.logoUrl, 'logoUrl');
    if (dto.loginBackgroundUrl !== undefined) {
      updates.loginBackgroundUrl = this.assertSafeAssetUrl(dto.loginBackgroundUrl, 'loginBackgroundUrl');
    }
    if (dto.faviconUrl !== undefined) updates.faviconUrl = this.assertSafeAssetUrl(dto.faviconUrl, 'faviconUrl');
    if (dto.mfaEnabled !== undefined) updates.mfaEnabled = dto.mfaEnabled;

    if (Object.keys(updates).length > 0) {
      await this.databaseService.db
        .update(tenants)
        .set(updates)
        .where(eq(tenants.id, id));
    }

    if (nextSlug && nextPrimaryHostname) {
      const existingSubdomains = await this.databaseService.db
        .select()
        .from(tenantDomains)
        .where(and(eq(tenantDomains.tenantId, id), eq(tenantDomains.domainType, 'subdomain')));
      const targetDomain = existingSubdomains.find((d) => d.subdomain === existing.slug) || existingSubdomains[0];
      if (targetDomain) {
        await this.databaseService.db
          .update(tenantDomains)
          .set({
            subdomain: nextSlug,
            hostname: nextPrimaryHostname,
          })
          .where(eq(tenantDomains.id, targetDomain.id));
      } else {
        await this.databaseService.db.insert(tenantDomains).values({
          uuid: uuidv4(),
          tenantId: id,
          hostname: nextPrimaryHostname,
          subdomain: nextSlug,
          domainType: 'subdomain',
          isPrimary: true,
          verificationStatus: 'verified',
          verifiedAt: new Date(),
        });
      }
    }

    if (callerId) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: id,
        userId: callerId,
        action: 'super_admin.tenant_update',
        entity: 'tenant',
        entityId: String(id),
        diffJson: dto,
      });
    }

    return this.getTenantById(id);
  }

  /**
   * Update Tenant Branding & Theme Palette
   */
  async updateTenantBranding(id: number, dto: UpdateBrandingDto, callerId?: number) {
    await this.findTenantOrThrow(id);

    const updates: Partial<typeof tenants.$inferInsert> = {};
    if (dto.name !== undefined) updates.name = dto.name.trim();
    if (dto.primaryColor !== undefined) updates.primaryColor = dto.primaryColor;
    if (dto.secondaryColor !== undefined) updates.secondaryColor = dto.secondaryColor;
    if (dto.accentColor !== undefined) updates.accentColor = dto.accentColor;
    if (dto.logoUrl !== undefined) {
      updates.logoUrl = this.assertSafeAssetUrl(dto.logoUrl, 'logoUrl');
    }
    if (dto.loginBackgroundUrl !== undefined) {
      updates.loginBackgroundUrl = this.assertSafeAssetUrl(
        dto.loginBackgroundUrl,
        'loginBackgroundUrl',
      );
    }
    if (dto.faviconUrl !== undefined) {
      updates.faviconUrl = this.assertSafeAssetUrl(dto.faviconUrl, 'faviconUrl');
    }
    if (dto.loginHeading !== undefined) updates.loginHeading = dto.loginHeading;
    if (dto.tagline !== undefined) updates.tagline = dto.tagline;
    if (dto.branding !== undefined) updates.branding = dto.branding;

    if (Object.keys(updates).length > 0) {
      await this.databaseService.db
        .update(tenants)
        .set(updates)
        .where(eq(tenants.id, id));
    }

    if (callerId) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: id,
        userId: callerId,
        action: 'super_admin.tenant_branding_update',
        entity: 'tenant',
        entityId: String(id),
        diffJson: dto,
      });
    }

    const [updated] = await this.databaseService.db
      .select()
      .from(tenants)
      .where(eq(tenants.id, id))
      .limit(1);

    return updated;
  }

  /**
   * Upload a tenant branding asset (logo, loginBackground, favicon) to Cloudinary or local storage
   */
  async uploadTenantAsset(
    id: number,
    file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
    assetType: 'logo' | 'loginBackground' | 'favicon',
    callerId?: number,
  ) {
    const tenant = await this.findTenantOrThrow(id);
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please select an image file to upload.');
    }

    const allowedRules: Record<
      'logo' | 'loginBackground' | 'favicon',
      { maxBytes: number; maxLabel: string; mimes: Record<string, string> }
    > = {
      logo: {
        maxBytes: 2 * 1024 * 1024,
        maxLabel: '2 MB',
        mimes: {
          'image/png': 'png',
          'image/jpeg': 'jpg',
          'image/jpg': 'jpg',
          'image/webp': 'webp',
          'image/svg+xml': 'svg',
        },
      },
      loginBackground: {
        maxBytes: 5 * 1024 * 1024,
        maxLabel: '5 MB',
        mimes: {
          'image/png': 'png',
          'image/jpeg': 'jpg',
          'image/jpg': 'jpg',
          'image/webp': 'webp',
        },
      },
      favicon: {
        maxBytes: 512 * 1024,
        maxLabel: '512 KB',
        mimes: {
          'image/png': 'png',
          'image/x-icon': 'ico',
          'image/vnd.microsoft.icon': 'ico',
          'image/svg+xml': 'svg',
        },
      },
    };

    const rule = allowedRules[assetType];
    if (!rule) {
      throw new BadRequestException('Invalid assetType. Must be logo, loginBackground, or favicon.');
    }

    const ext = rule.mimes[(file.mimetype || '').toLowerCase()];
    if (!ext) {
      throw new BadRequestException(
        `Unsupported file format (${file.mimetype}). Allowed formats: ${Object.values(rule.mimes).join(', ').toUpperCase()}.`,
      );
    }

    if (file.size > rule.maxBytes) {
      throw new BadRequestException(
        `File is too large for ${assetType}. Maximum allowed size is ${rule.maxLabel}.`,
      );
    }

    let url: string;
    if (this.cloudinaryService?.isConfigured) {
      const uploaded = await this.cloudinaryService.uploadTenantAsset(file.buffer, {
        tenantSlug: tenant.slug,
        assetType,
        ext,
      });
      url = uploaded.secureUrl;
    } else {
      const uploadsDir = path.resolve(process.cwd(), 'uploads', 'tenants', String(tenant.id));
      await fs.promises.mkdir(uploadsDir, { recursive: true });
      const filename = `${assetType}-${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`;
      await fs.promises.writeFile(path.join(uploadsDir, filename), file.buffer);
      url = `/api/v1/public/tenant-assets/${tenant.id}/${filename}`;
    }

    if (callerId) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: id,
        userId: callerId,
        action: 'super_admin.tenant_asset_upload',
        entity: 'tenant',
        entityId: String(id),
        diffJson: { assetType, url },
      });
    }

    return { url, assetType };
  }

  /**
   * Update Tenant Lifecycle Status
   */
  async updateTenantStatus(
    id: number,
    status: 'trial' | 'active' | 'suspended' | 'cancelled',
    callerId?: number,
  ) {
    await this.findTenantOrThrow(id);

    await this.databaseService.db
      .update(tenants)
      .set({ status })
      .where(eq(tenants.id, id));

    if (callerId) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: id,
        userId: callerId,
        action: 'super_admin.tenant_status_update',
        entity: 'tenant',
        entityId: String(id),
        diffJson: { status },
      });
    }

    return { success: true, status };
  }

  /**
   * Update Tenant Tier / Plan and Max User Seat Limit
   */
  async updateTenantPlan(id: number, dto: UpdateTenantPlanDto, callerId?: number) {
    await this.findTenantOrThrow(id);

    const updates: Partial<typeof tenants.$inferInsert> = {};
    if (dto.plan !== undefined) updates.plan = dto.plan;
    if (dto.maxUsers !== undefined) {
      const targetMax = Number(dto.maxUsers);
      const [activeCountRes] = await this.databaseService.db
        .select({ val: count() })
        .from(users)
        .where(
          and(
            eq(users.tenantId, id),
            eq(users.status, 'active'),
            isNull(users.deletedAt),
          ),
        );
      const activeUsers = Number(activeCountRes?.val || 0);
      if (targetMax < activeUsers) {
        throw new BadRequestException(
          `Cannot set maxUsers (${targetMax}) below currently active user count (${activeUsers}).`,
        );
      }
      updates.maxUsers = targetMax;
    }

    if (Object.keys(updates).length > 0) {
      await this.databaseService.db
        .update(tenants)
        .set(updates)
        .where(eq(tenants.id, id));
    }

    if (callerId) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: id,
        userId: callerId,
        action: 'super_admin.tenant_plan_update',
        entity: 'tenant',
        entityId: String(id),
        diffJson: dto,
      });
    }

    const [updated] = await this.databaseService.db
      .select()
      .from(tenants)
      .where(eq(tenants.id, id))
      .limit(1);

    return updated;
  }

  private async resolveTargetAdminUserForTenant(tenantId: number) {
    const adminCandidates = await this.databaseService.db
      .select({
        id: users.id,
        uuid: users.uuid,
        username: users.username,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        roleId: users.roleId,
        totpEnabled: users.totpEnabled,
        roleCode: roles.code,
        roleName: roles.name,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(
        and(
          eq(users.tenantId, tenantId),
          eq(users.status, 'active'),
          isNull(users.deletedAt),
          inArray(roles.code, ['boss', 'admin']),
        ),
      );

    const preferred =
      adminCandidates.find((u) => u.roleCode === 'boss') || adminCandidates[0];

    if (!preferred) {
      throw new BadRequestException('Target tenant has no active boss or admin users.');
    }
    return preferred;
  }

  /**
   * 1-Click Tenant Impersonation Token for SuperAdmin
   */
  async impersonateTenant(tenantId: number, callerId?: number) {
    const tenant = await this.findTenantOrThrow(tenantId);
    if (tenant.status === 'suspended' || tenant.status === 'cancelled') {
      throw new BadRequestException(`Cannot open workspace while tenant is ${tenant.status}.`);
    }

    const targetUser = await this.resolveTargetAdminUserForTenant(tenant.id);

    const payload = {
      sub: targetUser.id,
      uuid: targetUser.uuid,
      username: targetUser.username,
      roleCode: targetUser.roleCode,
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      isImpersonation: true,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: '2h',
    });

    if (callerId) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId: tenant.id,
        userId: callerId,
        action: 'super_admin.tenant_impersonate',
        entity: 'user',
        entityId: String(targetUser.id),
        diffJson: { targetTenantSlug: tenant.slug, roleCode: targetUser.roleCode },
      });
    }

    return {
      accessToken,
      tenant: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        plan: tenant.plan,
        primaryColor: tenant.primaryColor,
        secondaryColor: tenant.secondaryColor,
        logoUrl: tenant.logoUrl,
      },
      user: {
        id: targetUser.id,
        uuid: targetUser.uuid,
        username: targetUser.username,
        fullName: targetUser.fullName,
        email: targetUser.email,
        phone: targetUser.phone,
        avatarUrl: targetUser.avatarUrl,
        roleId: targetUser.roleId,
        totpEnabled: targetUser.totpEnabled,
        role: {
          id: targetUser.roleId,
          code: targetUser.roleCode,
          name: targetUser.roleName,
        },
      },
    };
  }

  /**
   * Issues a short-lived (60s) one-time handoff code for cross-subdomain Workspace SSO
   */
  async createWorkspaceHandoff(tenantId: number, callerId: number) {
    const tenant = await this.findTenantOrThrow(tenantId);
    if (tenant.status === 'suspended' || tenant.status === 'cancelled') {
      throw new BadRequestException(`Cannot open workspace while tenant is ${tenant.status}.`);
    }

    const targetUser = await this.resolveTargetAdminUserForTenant(tenant.id);
    const rawCode = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawCode).digest('hex');
    const expiresAt = new Date(Date.now() + 60_000);

    await this.databaseService.db.insert(workspaceHandoffTokens).values({
      tokenHash,
      superAdminUserId: callerId,
      targetTenantId: tenant.id,
      targetUserId: targetUser.id,
      expiresAt,
    });

    const [primaryDom] = await this.databaseService.db
      .select({ hostname: tenantDomains.hostname })
      .from(tenantDomains)
      .where(
        and(
          eq(tenantDomains.tenantId, tenant.id),
          eq(tenantDomains.isPrimary, true),
          eq(tenantDomains.verificationStatus, 'verified'),
        ),
      )
      .limit(1);

    const targetHostname = primaryDom?.hostname || `${tenant.slug}.${this.getRootDomain()}`;

    await this.databaseService.db.insert(auditLogs).values({
      tenantId: tenant.id,
      userId: callerId,
      action: 'super_admin.workspace_handoff_issued',
      entity: 'tenant',
      entityId: String(tenant.id),
      diffJson: { targetHostname, targetUserId: targetUser.id },
    });

    return {
      handoffCode: rawCode,
      expiresAt,
      tenantSlug: tenant.slug,
      targetHostname,
      targetUrl: `https://${targetHostname}/sso?code=${encodeURIComponent(rawCode)}`,
    };
  }

  /**
   * List custom and subdomain hostnames bound to a tenant
   */
  async getTenantDomains(tenantId: number) {
    await this.findTenantOrThrow(tenantId);
    return this.databaseService.db
      .select()
      .from(tenantDomains)
      .where(eq(tenantDomains.tenantId, tenantId));
  }

  /**
   * Bind an additional domain or custom hostname to a tenant
   */
  async addTenantDomain(tenantId: number, dto: AddTenantDomainDto, callerId: number) {
    const tenant = await this.findTenantOrThrow(tenantId);
    const hostname = dto.hostname.toLowerCase().trim();

    const [dup] = await this.databaseService.db
      .select({ id: tenantDomains.id })
      .from(tenantDomains)
      .where(eq(tenantDomains.hostname, hostname))
      .limit(1);

    if (dup) {
      throw new BadRequestException(`Hostname '${hostname}' is already bound to a workspace.`);
    }

    if (dto.isPrimary) {
      await this.databaseService.db
        .update(tenantDomains)
        .set({ isPrimary: false })
        .where(eq(tenantDomains.tenantId, tenantId));
    }

    const domainUuid = uuidv4();
    await this.databaseService.db.insert(tenantDomains).values({
      uuid: domainUuid,
      tenantId: tenant.id,
      hostname,
      subdomain: dto.domainType === 'custom' ? null : hostname.split('.')[0] || null,
      domainType: dto.domainType || 'custom',
      isPrimary: Boolean(dto.isPrimary),
      verificationStatus: dto.domainType === 'subdomain' ? 'verified' : 'verified',
      verificationToken: randomBytes(16).toString('hex'),
      verifiedAt: new Date(),
    });

    await this.databaseService.db.insert(auditLogs).values({
      tenantId,
      userId: callerId,
      action: 'super_admin.tenant_domain_added',
      entity: 'tenant_domains',
      entityId: hostname,
      diffJson: dto,
    });

    return this.getTenantDomains(tenantId);
  }

  /**
   * Remove a custom domain binding (prevents removing the tenant's primary domain)
   */
  async removeTenantDomain(tenantId: number, domainId: number, callerId: number) {
    await this.findTenantOrThrow(tenantId);
    const [existing] = await this.databaseService.db
      .select()
      .from(tenantDomains)
      .where(and(eq(tenantDomains.id, domainId), eq(tenantDomains.tenantId, tenantId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException('Domain binding not found.');
    }
    if (existing.isPrimary) {
      throw new BadRequestException('Cannot remove the primary workspace domain.');
    }

    await this.databaseService.db
      .delete(tenantDomains)
      .where(and(eq(tenantDomains.id, domainId), eq(tenantDomains.tenantId, tenantId)));

    await this.databaseService.db.insert(auditLogs).values({
      tenantId,
      userId: callerId,
      action: 'super_admin.tenant_domain_removed',
      entity: 'tenant_domains',
      entityId: existing.hostname,
      diffJson: { domainId, hostname: existing.hostname },
    });

    return { success: true };
  }

  /**
   * Get all enabled/disabled feature modules for a tenant
   */
  async getTenantModules(tenantId: number) {
    await this.findTenantOrThrow(tenantId);
    return this.databaseService.db
      .select()
      .from(tenantModules)
      .where(eq(tenantModules.tenantId, tenantId));
  }

  /**
   * Toggle or update modules for a tenant
   */
  async updateTenantModules(
    tenantId: number,
    modules: { moduleCode: string; enabled: boolean }[],
    callerId?: number,
  ) {
    await this.findTenantOrThrow(tenantId);
    for (const m of modules) {
      const moduleCode = m.moduleCode.trim().toUpperCase();
      if (!moduleCode) continue;
      await this.databaseService.db
        .insert(tenantModules)
        .values({
          tenantId,
          moduleCode,
          enabled: m.enabled,
        })
        .onDuplicateKeyUpdate({ set: { enabled: m.enabled } });
    }

    if (callerId) {
      await this.databaseService.db.insert(auditLogs).values({
        tenantId,
        userId: callerId,
        action: 'super_admin.tenant_modules_update',
        entity: 'tenant_modules',
        entityId: String(tenantId),
        diffJson: { modules },
      });
    }

    return this.getTenantModules(tenantId);
  }

  async getDemoRequests() {
    return this.databaseService.db
      .select()
      .from(demoRequests)
      .orderBy(desc(demoRequests.createdAt));
  }

  async updateDemoRequestStatus(
    id: number,
    status: 'new' | 'contacted' | 'scheduled' | 'closed',
    notes?: string,
  ) {
    const [existing] = await this.databaseService.db
      .select()
      .from(demoRequests)
      .where(eq(demoRequests.id, id));
    if (!existing) {
      throw new NotFoundException(`Demo request #${id} not found`);
    }

    await this.databaseService.db
      .update(demoRequests)
      .set({
        status,
        ...(notes !== undefined ? { notes } : {}),
      })
      .where(eq(demoRequests.id, id));

    const [updated] = await this.databaseService.db
      .select()
      .from(demoRequests)
      .where(eq(demoRequests.id, id));
    return updated;
  }
}
