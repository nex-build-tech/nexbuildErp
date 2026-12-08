import {
  Injectable,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import {
  reProjectSettings,
  rePhases,
  reWings,
  reFloors,
  reUnitTypes,
  reUnits,
  reParkingSlots,
  reChargeHeads,
  rePriceLists,
  rePayStages,
  reSchemes,
  reSchemeStages,
  reSalesDropdownMasters,
  reLetterTemplates,
  auditLogs,
  users,
  sites,
  companies,
  tenants,
} from '../../database/schema';
import { eq, ne, and, asc, desc, sql, isNull, or, inArray } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { validateSchemeStages, SchemeStageInput } from './scheme-validation.util';
import {
  LETTER_TEMPLATE_TYPES,
  LETTER_MERGE_FIELDS,
  DEFAULT_LETTER_TEMPLATES,
  LetterTemplateType,
} from './letter-templates.constants';

@Injectable()
export class SetupService implements OnModuleInit {
  constructor(private readonly dbService: DatabaseService) {}

  async onModuleInit() {
    try {
      await this.dbService.db.execute(sql`
        CREATE TABLE IF NOT EXISTS re_sales_dropdown_masters (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          uuid VARCHAR(36) NOT NULL UNIQUE,
          tenant_id BIGINT NOT NULL,
          category VARCHAR(50) NOT NULL,
          code VARCHAR(50) NOT NULL,
          name VARCHAR(100) NOT NULL,
          description TEXT,
          color VARCHAR(30) DEFAULT 'primary',
          sequence INT NOT NULL DEFAULT 0,
          active TINYINT(1) NOT NULL DEFAULT 1,
          is_default TINYINT(1) NOT NULL DEFAULT 0,
          metadata JSON,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX re_sales_dm_cat_idx (tenant_id, category),
          UNIQUE KEY re_sales_dm_uniq_idx (tenant_id, category, code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      await this.dbService.db.execute(sql`
        CREATE TABLE IF NOT EXISTS companies (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          uuid VARCHAR(36) NOT NULL UNIQUE,
          tenant_id BIGINT NOT NULL,
          code VARCHAR(50) NOT NULL,
          name VARCHAR(255) NOT NULL,
          legal_name VARCHAR(255),
          cin VARCHAR(25),
          gstin VARCHAR(15),
          pan VARCHAR(10),
          address TEXT,
          city VARCHAR(100) DEFAULT 'Mumbai',
          state_code VARCHAR(2) DEFAULT '27',
          pincode VARCHAR(10),
          email VARCHAR(150),
          phone VARCHAR(20),
          bank_name VARCHAR(100),
          bank_account_no VARCHAR(50),
          bank_ifsc VARCHAR(20),
          bank_branch VARCHAR(100),
          logo_url MEDIUMTEXT,
          status ENUM('active', 'inactive') DEFAULT 'active' NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
          deleted_at TIMESTAMP NULL,
          INDEX company_tenant_idx (tenant_id),
          UNIQUE KEY tenant_company_code_idx (tenant_id, code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      const existing = await this.dbService.db
        .select({ count: sql<number>`count(*)` })
        .from(reSalesDropdownMasters);
      if (Number(existing[0]?.count || 0) === 0) {
        const [defaultTenant] = await this.dbService.db
          .select({ id: tenants.id })
          .from(tenants)
          .where(isNull(tenants.deletedAt))
          .orderBy(asc(tenants.id))
          .limit(1);
        if (defaultTenant) {
          await this.seedDefaultSalesMasters(defaultTenant.id);
        }
      }

      // Ensure logo, banner and images columns exist on re_project_settings
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_project_settings ADD COLUMN logo_url MEDIUMTEXT NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_project_settings ADD COLUMN banner_url MEDIUMTEXT NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_project_settings ADD COLUMN images_json MEDIUMTEXT NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_project_settings ADD COLUMN brochure_url TEXT NULL;
        `);
      } catch {}
      for (const colSql of [
        sql`ALTER TABLE re_project_settings ADD COLUMN company_name VARCHAR(255) NULL;`,
        sql`ALTER TABLE re_project_settings ADD COLUMN address TEXT NULL;`,
        sql`ALTER TABLE re_project_settings ADD COLUMN phone VARCHAR(50) NULL;`,
        sql`ALTER TABLE re_project_settings ADD COLUMN email VARCHAR(150) NULL;`,
        sql`ALTER TABLE re_project_settings ADD COLUMN cin VARCHAR(50) NULL;`,
        sql`ALTER TABLE re_project_settings ADD COLUMN gstin VARCHAR(30) NULL;`,
        sql`ALTER TABLE re_project_settings ADD COLUMN pan VARCHAR(20) NULL;`,
      ]) {
        try {
          await this.dbService.db.execute(colSql);
        } catch {}
      }
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_project_settings
            MODIFY COLUMN logo_url MEDIUMTEXT NULL,
            MODIFY COLUMN banner_url MEDIUMTEXT NULL,
            MODIFY COLUMN images_json MEDIUMTEXT NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE companies ADD COLUMN icon_url MEDIUMTEXT NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE companies ADD COLUMN favicon_url MEDIUMTEXT NULL;
        `);
      } catch {}
      // Upgrade existing TEXT image columns to MEDIUMTEXT for base64 data URIs
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE companies
            MODIFY COLUMN logo_url MEDIUMTEXT NULL,
            MODIFY COLUMN icon_url MEDIUMTEXT NULL,
            MODIFY COLUMN favicon_url MEDIUMTEXT NULL;
        `);
      } catch {}

      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_booking_documents
            MODIFY COLUMN file_url MEDIUMTEXT NOT NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_letter_templates ADD COLUMN site_id BIGINT NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_letter_templates ADD COLUMN subject VARCHAR(255) NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_letter_templates ADD COLUMN active TINYINT(1) NOT NULL DEFAULT 1;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_letter_templates ADD COLUMN is_default TINYINT(1) NOT NULL DEFAULT 0;
        `);
      } catch {}

      await this.dbService.db.execute(sql`
        CREATE TABLE IF NOT EXISTS re_price_lists (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          uuid VARCHAR(36) NOT NULL UNIQUE,
          tenant_id BIGINT NOT NULL,
          site_id BIGINT NOT NULL,
          version INT NOT NULL DEFAULT 1,
          base_rate DECIMAL(15,2) NOT NULL,
          floor_rise_rate DECIMAL(15,2) NOT NULL DEFAULT 0.00,
          floor_rise_from_floor INT NOT NULL DEFAULT 4,
          parking_price DECIMAL(15,2) NOT NULL DEFAULT 0.00,
          parking_type ENUM('open', 'stilt', 'podium', 'basement', 'tower') NOT NULL DEFAULT 'stilt',
          parking_gst_pct DECIMAL(7,4) NOT NULL DEFAULT 5.0000,
          effective_from TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          effective_to TIMESTAMP NULL,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          reason TEXT NULL,
          applied_to_available_units TINYINT(1) NOT NULL DEFAULT 0,
          created_by BIGINT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX re_price_lists_tenant_site_idx (tenant_id, site_id),
          INDEX re_price_lists_active_idx (tenant_id, site_id, is_active)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      // Ensure 'tower' parking type is supported on existing tables
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_parking_slots
            MODIFY COLUMN type ENUM('open', 'stilt', 'podium', 'basement', 'tower') NOT NULL;
        `);
      } catch {}
      try {
        await this.dbService.db.execute(sql`
          ALTER TABLE re_price_lists
            MODIFY COLUMN parking_type ENUM('open', 'stilt', 'podium', 'basement', 'tower') NOT NULL DEFAULT 'stilt';
        `);
      } catch {}
    } catch (err) {
      console.error('Failed to initialize re_sales_dropdown_masters:', err);
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 1. PROJECT SETTINGS
  // ═════════════════════════════════════════════════════════════════════════
  async getProjectSettings(tenantId: number, siteId: number) {
    const [site] = await this.dbService.db
      .select()
      .from(sites)
      .where(and(eq(sites.tenantId, tenantId), eq(sites.id, siteId)))
      .limit(1);

    if (!site) {
      throw new NotFoundException(`Site ID ${siteId} not found for this tenant`);
    }

    const [settings] = await this.dbService.db
      .select()
      .from(reProjectSettings)
      .where(and(eq(reProjectSettings.tenantId, tenantId), eq(reProjectSettings.siteId, siteId)))
      .limit(1);

    return {
      site,
      settings: settings || null,
    };
  }

  async upsertProjectSettings(tenantId: number, siteId: number, data: Partial<typeof reProjectSettings.$inferInsert> & Record<string, any>) {
    const [site] = await this.dbService.db
      .select()
      .from(sites)
      .where(and(eq(sites.tenantId, tenantId), eq(sites.id, siteId)))
      .limit(1);

    if (!site) {
      throw new NotFoundException(`Site ID ${siteId} not found`);
    }

    const parseDateOrNull = (val: any): Date | null => {
      if (!val) return null;
      if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (!trimmed) return null;
        const d = new Date(trimmed);
        return isNaN(d.getTime()) ? null : d;
      }
      return null;
    };

    const parseDecimalString = (val: any, fallback?: string): string | undefined => {
      if (val === undefined || val === null || val === '') {
        return fallback;
      }
      return String(val);
    };

    const parseNumber = (val: any, fallback?: number): number | undefined => {
      if (val === undefined || val === null || val === '') {
        return fallback;
      }
      const num = Number(val);
      return isNaN(num) ? fallback : num;
    };

    const sanitizedData = {
      reraNo: data.reraNo || null,
      launchDate: parseDateOrNull(data.launchDate),
      possessionDate: parseDateOrNull(data.possessionDate),
      stampDutyPct: parseDecimalString(data.stampDutyPct, '6.0000'),
      metroCessPct: parseDecimalString(data.metroCessPct, '0.0000'),
      registrationPct: parseDecimalString(data.registrationPct, '1.0000'),
      registrationCap: parseDecimalString(data.registrationCap, '30000.00'),
      interestRatePa: parseDecimalString(data.interestRatePa),
      interestGraceDays: parseNumber(data.interestGraceDays, 10),
      gstRateUnderConstruction: parseDecimalString(data.gstRateUnderConstruction, '5.0000'),
      holdHoursDefault: parseNumber(data.holdHoursDefault, 48),
      cpTagValidityDays: parseNumber(data.cpTagValidityDays, 60),
      letterheadHtml: data.letterheadHtml || null,
      bankDetailsText: data.bankDetailsText || null,
      companyName: data.companyName ? String(data.companyName).trim() : null,
      address: data.address ? String(data.address).trim() : null,
      phone: data.phone ? String(data.phone).trim() : null,
      email: data.email ? String(data.email).trim() : null,
      cin: data.cin ? String(data.cin).trim().toUpperCase() : null,
      gstin: data.gstin ? String(data.gstin).trim().toUpperCase() : null,
      pan: data.pan ? String(data.pan).trim().toUpperCase() : null,
      logoUrl: data.logoUrl || null,
      bannerUrl: data.bannerUrl || null,
      imagesJson: data.imagesJson ? (typeof data.imagesJson === 'string' ? data.imagesJson : JSON.stringify(data.imagesJson)) : null,
      brochureUrl: data.brochureUrl || null,
    };

    const [existing] = await this.dbService.db
      .select()
      .from(reProjectSettings)
      .where(and(eq(reProjectSettings.tenantId, tenantId), eq(reProjectSettings.siteId, siteId)))
      .limit(1);

    if (existing) {
      await this.dbService.db
        .update(reProjectSettings)
        .set({
          ...sanitizedData,
          updatedAt: new Date(),
        })
        .where(and(eq(reProjectSettings.id, existing.id), eq(reProjectSettings.tenantId, tenantId)));

      const [updated] = await this.dbService.db
        .select()
        .from(reProjectSettings)
        .where(eq(reProjectSettings.id, existing.id));
      return updated;
    } else {
      await this.dbService.db.insert(reProjectSettings).values({
        uuid: uuidv4(),
        tenantId,
        siteId,
        ...sanitizedData,
      });

      const [created] = await this.dbService.db
        .select()
        .from(reProjectSettings)
        .where(and(eq(reProjectSettings.tenantId, tenantId), eq(reProjectSettings.siteId, siteId)));
      return created;
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 2. PHASES, WINGS & FLOORS
  // ═════════════════════════════════════════════════════════════════════════
  async getPhases(tenantId: number, siteId?: number) {
    if (siteId) {
      return this.dbService.db
        .select()
        .from(rePhases)
        .where(and(eq(rePhases.tenantId, tenantId), eq(rePhases.siteId, siteId)))
        .orderBy(asc(rePhases.name));
    }
    return this.dbService.db
      .select()
      .from(rePhases)
      .where(eq(rePhases.tenantId, tenantId))
      .orderBy(asc(rePhases.name));
  }

  async createPhase(tenantId: number, data: { siteId: number; name: string }, userId?: number) {
    const uuid = uuidv4();
    await this.dbService.db.insert(rePhases).values({
      uuid,
      tenantId,
      siteId: data.siteId,
      name: data.name,
      createdBy: userId,
    });
    const [created] = await this.dbService.db
      .select()
      .from(rePhases)
      .where(and(eq(rePhases.tenantId, tenantId), eq(rePhases.uuid, uuid)));
    return created;
  }

  async getWings(tenantId: number, phaseId?: number, siteId?: number) {
    if (phaseId) {
      return this.dbService.db
        .select()
        .from(reWings)
        .where(and(eq(reWings.tenantId, tenantId), eq(reWings.phaseId, phaseId), isNull(reWings.deletedAt)))
        .orderBy(asc(reWings.name));
    }
    if (siteId) {
      return this.dbService.db
        .select({
          id: reWings.id,
          uuid: reWings.uuid,
          tenantId: reWings.tenantId,
          phaseId: reWings.phaseId,
          name: reWings.name,
          totalFloors: reWings.totalFloors,
          createdBy: reWings.createdBy,
          createdAt: reWings.createdAt,
          updatedAt: reWings.updatedAt,
          deletedAt: reWings.deletedAt,
        })
        .from(reWings)
        .innerJoin(rePhases, eq(reWings.phaseId, rePhases.id))
        .where(and(eq(reWings.tenantId, tenantId), eq(rePhases.siteId, siteId), isNull(reWings.deletedAt)))
        .orderBy(asc(reWings.name));
    }
    return this.dbService.db
      .select()
      .from(reWings)
      .where(and(eq(reWings.tenantId, tenantId), isNull(reWings.deletedAt)))
      .orderBy(asc(reWings.name));
  }

  async updateWing(
    tenantId: number,
    id: number,
    data: { name?: string; totalFloors?: number }
  ) {
    const [wing] = await this.dbService.db
      .select()
      .from(reWings)
      .where(and(eq(reWings.tenantId, tenantId), eq(reWings.id, id), isNull(reWings.deletedAt)))
      .limit(1);
    if (!wing) throw new NotFoundException('Wing not found');

    const updateData: any = { updatedAt: new Date() };
    if (data.name) updateData.name = data.name;
    if (data.totalFloors !== undefined) updateData.totalFloors = Number(data.totalFloors);

    await this.dbService.db
      .update(reWings)
      .set(updateData)
      .where(and(eq(reWings.tenantId, tenantId), eq(reWings.id, id)));

    const [updated] = await this.dbService.db
      .select()
      .from(reWings)
      .where(and(eq(reWings.tenantId, tenantId), eq(reWings.id, id)));
    return updated;
  }

  async deleteWing(tenantId: number, id: number) {
    const [wing] = await this.dbService.db
      .select()
      .from(reWings)
      .where(and(eq(reWings.tenantId, tenantId), eq(reWings.id, id), isNull(reWings.deletedAt)))
      .limit(1);
    if (!wing) throw new NotFoundException('Wing not found');

    const unitCount = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(reUnits)
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.wingId, id), isNull(reUnits.deletedAt)));

    if (Number(unitCount[0]?.count || 0) > 0) {
      throw new BadRequestException(
        `Cannot delete wing "${wing.name}" because it has ${unitCount[0]?.count || 0} unit(s) linked to it. Please remove or reassign the units first.`
      );
    }

    await this.dbService.db
      .update(reWings)
      .set({ deletedAt: new Date() })
      .where(and(eq(reWings.tenantId, tenantId), eq(reWings.id, id)));

    return { success: true, message: `Wing "${wing.name}" deleted successfully` };
  }

  async createWing(
    tenantId: number,
    data: { phaseId: number; name: string; totalFloors: number; generateFloors?: boolean; groundFloor?: boolean },
    userId?: number,
  ) {
    const uuid = uuidv4();
    await this.dbService.db.insert(reWings).values({
      uuid,
      tenantId,
      phaseId: data.phaseId,
      name: data.name,
      totalFloors: data.totalFloors,
      createdBy: userId,
    });
    const [wing] = await this.dbService.db
      .select()
      .from(reWings)
      .where(and(eq(reWings.tenantId, tenantId), eq(reWings.uuid, uuid)));

    if (!wing) throw new BadRequestException('Failed to create wing');

    if (data.generateFloors !== false) {
      const floorsToInsert = [];
      if (data.groundFloor !== false) {
        floorsToInsert.push({
          uuid: uuidv4(),
          tenantId,
          wingId: wing.id,
          name: 'Ground Floor',
          levelNo: 0,
          createdBy: userId,
        });
      }
      for (let level = 1; level <= data.totalFloors; level++) {
        floorsToInsert.push({
          uuid: uuidv4(),
          tenantId,
          wingId: wing.id,
          name: `Floor ${level}`,
          levelNo: level,
          createdBy: userId,
        });
      }
      if (floorsToInsert.length > 0) {
        await this.dbService.db.insert(reFloors).values(floorsToInsert);
      }
    }

    return wing;
  }

  async getFloors(tenantId: number, wingId?: number, siteId?: number) {
    if (wingId) {
      return this.dbService.db
        .select()
        .from(reFloors)
        .where(and(eq(reFloors.tenantId, tenantId), eq(reFloors.wingId, wingId), isNull(reFloors.deletedAt)))
        .orderBy(asc(reFloors.levelNo));
    }
    if (siteId) {
      return this.dbService.db
        .select({
          id: reFloors.id,
          uuid: reFloors.uuid,
          tenantId: reFloors.tenantId,
          wingId: reFloors.wingId,
          name: reFloors.name,
          levelNo: reFloors.levelNo,
          createdBy: reFloors.createdBy,
          createdAt: reFloors.createdAt,
          updatedAt: reFloors.updatedAt,
          deletedAt: reFloors.deletedAt,
        })
        .from(reFloors)
        .innerJoin(reWings, eq(reFloors.wingId, reWings.id))
        .innerJoin(rePhases, eq(reWings.phaseId, rePhases.id))
        .where(and(eq(reFloors.tenantId, tenantId), eq(rePhases.siteId, siteId), isNull(reFloors.deletedAt)))
        .orderBy(asc(reFloors.levelNo));
    }
    return this.dbService.db
      .select()
      .from(reFloors)
      .where(and(eq(reFloors.tenantId, tenantId), isNull(reFloors.deletedAt)))
      .orderBy(asc(reFloors.levelNo));
  }

  async createBulkStructure(
    tenantId: number,
    data: {
      siteId: number;
      phaseName: string;
      wingName: string;
      totalFloors: number;
      groundFloor?: boolean;
    },
    userId?: number,
  ) {
    let [phase] = await this.dbService.db
      .select()
      .from(rePhases)
      .where(and(eq(rePhases.tenantId, tenantId), eq(rePhases.siteId, data.siteId), eq(rePhases.name, data.phaseName)))
      .limit(1);

    if (!phase) {
      phase = await this.createPhase(tenantId, { siteId: data.siteId, name: data.phaseName }, userId);
    }
    if (!phase) {
      throw new BadRequestException('Failed to create or locate phase');
    }

    const wing = await this.createWing(
      tenantId,
      {
        phaseId: phase.id,
        name: data.wingName,
        totalFloors: data.totalFloors,
        generateFloors: true,
        groundFloor: data.groundFloor ?? true,
      },
      userId,
    );

    const generatedFloors = await this.getFloors(tenantId, wing.id);

    return {
      phase,
      wing,
      floors: generatedFloors,
    };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 3. UNIT TYPES
  // ═════════════════════════════════════════════════════════════════════════
  async getUnitTypes(tenantId: number) {
    return this.dbService.db
      .select()
      .from(reUnitTypes)
      .where(and(eq(reUnitTypes.tenantId, tenantId), isNull(reUnitTypes.deletedAt)))
      .orderBy(asc(reUnitTypes.code));
  }

  async createUnitType(
    tenantId: number,
    data: {
      code: string;
      name: string;
      category: 'RES' | 'COM';
      defaultCarpetArea?: number | string;
    },
    userId?: number,
  ) {
    const uuid = uuidv4();
    await this.dbService.db.insert(reUnitTypes).values({
      uuid,
      tenantId,
      code: data.code,
      name: data.name,
      category: data.category,
      defaultCarpetArea: data.defaultCarpetArea ? String(data.defaultCarpetArea) : undefined,
      createdBy: userId,
    });
    const [created] = await this.dbService.db
      .select()
      .from(reUnitTypes)
      .where(and(eq(reUnitTypes.tenantId, tenantId), eq(reUnitTypes.uuid, uuid)));
    return created;
  }

  async updateUnitType(tenantId: number, id: number, data: Partial<typeof reUnitTypes.$inferInsert>) {
    await this.dbService.db
      .update(reUnitTypes)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(reUnitTypes.tenantId, tenantId), eq(reUnitTypes.id, id), isNull(reUnitTypes.deletedAt)));

    const [updated] = await this.dbService.db
      .select()
      .from(reUnitTypes)
      .where(and(eq(reUnitTypes.tenantId, tenantId), eq(reUnitTypes.id, id)));
    return updated;
  }

  async deleteUnitType(tenantId: number, id: number) {
    const [ut] = await this.dbService.db
      .select()
      .from(reUnitTypes)
      .where(and(eq(reUnitTypes.tenantId, tenantId), eq(reUnitTypes.id, id), isNull(reUnitTypes.deletedAt)))
      .limit(1);
    if (!ut) throw new NotFoundException('Unit configuration not found');

    const unitCount = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(reUnits)
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.unitTypeId, id), isNull(reUnits.deletedAt)));

    if (Number(unitCount[0]?.count || 0) > 0) {
      throw new BadRequestException(
        `Cannot delete configuration "${ut.code}" because ${unitCount[0]?.count || 0} unit(s) are linked to it. Reassign or delete those units first.`
      );
    }

    await this.dbService.db
      .update(reUnitTypes)
      .set({ deletedAt: new Date() })
      .where(and(eq(reUnitTypes.tenantId, tenantId), eq(reUnitTypes.id, id)));

    return { success: true, message: `Configuration "${ut.code}" deleted successfully` };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 4. UNITS & BULK GENERATOR
  // ═════════════════════════════════════════════════════════════════════════
  async getUnits(
    tenantId: number,
    query: { siteId?: number | undefined; wingId?: number | undefined; floorId?: number | undefined; status?: string | undefined },
  ) {
    const conditions = [eq(reUnits.tenantId, tenantId), isNull(reUnits.deletedAt)];
    if (query.siteId) conditions.push(eq(reUnits.siteId, query.siteId));
    if (query.wingId) conditions.push(eq(reUnits.wingId, query.wingId));
    if (query.floorId) conditions.push(eq(reUnits.floorId, query.floorId));
    if (query.status) conditions.push(eq(reUnits.status, query.status as any));

    const rows = await this.dbService.db
      .select({
        id: reUnits.id,
        uuid: reUnits.uuid,
        tenantId: reUnits.tenantId,
        siteId: reUnits.siteId,
        wingId: reUnits.wingId,
        floorId: reUnits.floorId,
        unitNo: reUnits.unitNo,
        unitTypeId: reUnits.unitTypeId,
        carpetArea: reUnits.carpetArea,
        balconyArea: reUnits.balconyArea,
        terraceArea: reUnits.terraceArea,
        saleableArea: reUnits.saleableArea,
        facing: reUnits.facing,
        baseRate: reUnits.baseRate,
        floorRiseRate: reUnits.floorRiseRate,
        plcAmount: reUnits.plcAmount,
        status: reUnits.status,
        holdBy: reUnits.holdBy,
        holdTill: reUnits.holdTill,
        isInvestor: reUnits.isInvestor,
        createdBy: reUnits.createdBy,
        createdAt: reUnits.createdAt,
        updatedAt: reUnits.updatedAt,
        unitType: {
          id: reUnitTypes.id,
          name: reUnitTypes.name,
          code: reUnitTypes.code,
        },
        floor: {
          id: reFloors.id,
          name: reFloors.name,
          levelNo: reFloors.levelNo,
        },
      })
      .from(reUnits)
      .leftJoin(reUnitTypes, eq(reUnits.unitTypeId, reUnitTypes.id))
      .leftJoin(reFloors, eq(reUnits.floorId, reFloors.id))
      .where(and(...conditions))
      .orderBy(asc(reUnits.unitNo));

    return rows;
  }

  async createUnit(tenantId: number, data: typeof reUnits.$inferInsert, userId?: number) {
    const uuid = uuidv4();
    await this.dbService.db.insert(reUnits).values({
      ...data,
      uuid,
      tenantId,
      createdBy: userId,
    });
    const [created] = await this.dbService.db
      .select()
      .from(reUnits)
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.uuid, uuid)));
    return created;
  }

  async updateUnit(
    tenantId: number,
    id: number,
    data: {
      unitNo?: string;
      unitTypeId?: number;
      floorId?: number;
      wingId?: number;
      carpetArea?: number | string;
      balconyArea?: number | string;
      saleableArea?: number | string;
      facing?: string;
      baseRate?: number | string;
      floorRiseRate?: number | string;
      plcAmount?: number | string;
      status?: any;
    }
  ) {
    const [unit] = await this.dbService.db
      .select()
      .from(reUnits)
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.id, id), isNull(reUnits.deletedAt)))
      .limit(1);
    if (!unit) throw new NotFoundException('Unit not found');

    const updateData: any = { updatedAt: new Date() };
    if (data.unitNo) updateData.unitNo = data.unitNo;
    if (data.unitTypeId) updateData.unitTypeId = Number(data.unitTypeId);
    if (data.floorId) updateData.floorId = Number(data.floorId);
    if (data.wingId) updateData.wingId = Number(data.wingId);
    if (data.carpetArea !== undefined) updateData.carpetArea = data.carpetArea ? String(data.carpetArea) : null;
    if (data.balconyArea !== undefined) updateData.balconyArea = data.balconyArea ? String(data.balconyArea) : null;
    if (data.saleableArea !== undefined) updateData.saleableArea = data.saleableArea ? String(data.saleableArea) : null;
    if (data.facing !== undefined) updateData.facing = data.facing || null;
    if (data.baseRate !== undefined) updateData.baseRate = data.baseRate ? String(data.baseRate) : null;
    if (data.floorRiseRate !== undefined) updateData.floorRiseRate = data.floorRiseRate ? String(data.floorRiseRate) : null;
    if (data.plcAmount !== undefined) updateData.plcAmount = data.plcAmount ? String(data.plcAmount) : null;
    if (data.status) updateData.status = data.status;

    await this.dbService.db
      .update(reUnits)
      .set(updateData)
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.id, id)));

    const [updated] = await this.dbService.db
      .select()
      .from(reUnits)
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.id, id)));
    return updated;
  }

  async deleteUnit(tenantId: number, id: number) {
    const [unit] = await this.dbService.db
      .select()
      .from(reUnits)
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.id, id), isNull(reUnits.deletedAt)))
      .limit(1);
    if (!unit) throw new NotFoundException('Unit not found');

    if (['booked', 'agreement', 'registered', 'possession'].includes(unit.status)) {
      throw new BadRequestException(`Cannot delete unit ${unit.unitNo} because it is in '${unit.status}' status.`);
    }

    await this.dbService.db
      .update(reUnits)
      .set({ deletedAt: new Date() })
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.id, id)));

    return { success: true, message: `Unit ${unit.unitNo} deleted successfully` };
  }

  async bulkGenerateUnits(
    tenantId: number,
    data: {
      siteId: number;
      wingId: number;
      units: Array<{
        floorId: number;
        unitNo: string;
        unitTypeId: number;
        carpetArea?: number;
        balconyArea?: number;
        saleableArea?: number;
        facing?: string;
        baseRate?: number;
        floorRiseRate?: number;
        plcAmount?: number;
      }>;
    },
    userId?: number,
  ) {
    if (!data.units || data.units.length === 0) {
      throw new BadRequestException('No units provided for generation');
    }

    // Deduplicate within the incoming payload by unitNo
    const uniqueInputMap = new Map<string, typeof data.units[number]>();
    for (const u of data.units) {
      const normalizedUnitNo = String(u.unitNo).trim();
      if (normalizedUnitNo && !uniqueInputMap.has(normalizedUnitNo)) {
        uniqueInputMap.set(normalizedUnitNo, { ...u, unitNo: normalizedUnitNo });
      }
    }
    const dedupedInput = Array.from(uniqueInputMap.values());

    // Fetch existing units in this wing (both active and soft-deleted)
    const existingUnits = await this.dbService.db
      .select({
        id: reUnits.id,
        unitNo: reUnits.unitNo,
        deletedAt: reUnits.deletedAt,
      })
      .from(reUnits)
      .where(and(eq(reUnits.tenantId, tenantId), eq(reUnits.wingId, data.wingId)));

    const activeUnitNos = new Set<string>();
    const softDeletedIdsToPurge: number[] = [];
    const incomingUnitNos = new Set(dedupedInput.map((u) => u.unitNo));

    for (const ex of existingUnits) {
      if (ex.deletedAt) {
        if (incomingUnitNos.has(ex.unitNo)) {
          softDeletedIdsToPurge.push(ex.id);
        }
      } else {
        activeUnitNos.add(ex.unitNo);
      }
    }

    // Purge soft-deleted rows that are being re-generated so the unique index doesn't block them
    if (softDeletedIdsToPurge.length > 0) {
      await this.dbService.db
        .delete(reUnits)
        .where(
          and(
            eq(reUnits.tenantId, tenantId),
            sql`${reUnits.id} IN (${sql.join(softDeletedIdsToPurge.map((id) => sql`${id}`), sql`, `)})`,
          ),
        );
    }

    const unitsToCreate = dedupedInput.filter((u) => !activeUnitNos.has(u.unitNo));
    if (unitsToCreate.length === 0) {
      throw new BadRequestException(
        'All generated unit numbers already exist in this wing. Please choose a different floor range or wing.',
      );
    }

    const rowsToInsert = unitsToCreate.map((u) => ({
      uuid: uuidv4(),
      tenantId,
      siteId: data.siteId,
      wingId: data.wingId,
      floorId: u.floorId,
      unitNo: u.unitNo,
      unitTypeId: u.unitTypeId,
      carpetArea: u.carpetArea !== undefined && u.carpetArea !== null ? String(u.carpetArea) : undefined,
      balconyArea: u.balconyArea !== undefined && u.balconyArea !== null ? String(u.balconyArea) : undefined,
      saleableArea: u.saleableArea !== undefined && u.saleableArea !== null ? String(u.saleableArea) : undefined,
      facing: u.facing || undefined,
      baseRate: u.baseRate !== undefined && u.baseRate !== null ? String(u.baseRate) : undefined,
      floorRiseRate: u.floorRiseRate !== undefined && u.floorRiseRate !== null ? String(u.floorRiseRate) : undefined,
      plcAmount: u.plcAmount !== undefined && u.plcAmount !== null ? String(u.plcAmount) : undefined,
      status: 'available' as const,
      createdBy: userId,
    }));

    try {
      const CHUNK_SIZE = 200;
      for (let i = 0; i < rowsToInsert.length; i += CHUNK_SIZE) {
        await this.dbService.db.insert(reUnits).values(rowsToInsert.slice(i, i + CHUNK_SIZE));
      }
    } catch (err: any) {
      const sqlMsg = err?.cause?.sqlMessage || err?.cause?.message || err?.message || 'Database insert failed';
      throw new BadRequestException(`Failed to generate units: ${sqlMsg}`);
    }

    return {
      success: true,
      count: rowsToInsert.length,
      skipped: dedupedInput.length - rowsToInsert.length,
    };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 5. PARKING SLOTS
  // ═════════════════════════════════════════════════════════════════════════
  async getParkingSlots(tenantId: number, query: { siteId?: number | undefined; wingId?: number | undefined; status?: string | undefined }) {
    const conditions = [eq(reParkingSlots.tenantId, tenantId), isNull(reParkingSlots.deletedAt)];
    if (query.siteId) conditions.push(eq(reParkingSlots.siteId, query.siteId));
    if (query.wingId) conditions.push(eq(reParkingSlots.wingId, query.wingId));
    if (query.status) conditions.push(eq(reParkingSlots.status, query.status as any));

    return this.dbService.db
      .select()
      .from(reParkingSlots)
      .where(and(...conditions))
      .orderBy(asc(reParkingSlots.slotNo));
  }

  async createParkingSlot(
    tenantId: number,
    data: {
      siteId: number;
      wingId?: number;
      type: 'open' | 'stilt' | 'podium' | 'basement' | 'tower';
      slotNo: string;
      price: number;
    },
    userId?: number,
  ) {
    const uuid = uuidv4();
    await this.dbService.db.insert(reParkingSlots).values({
      uuid,
      tenantId,
      siteId: data.siteId,
      wingId: data.wingId,
      type: data.type,
      slotNo: data.slotNo,
      price: String(data.price),
      status: 'available',
      createdBy: userId,
    });
    const [created] = await this.dbService.db
      .select()
      .from(reParkingSlots)
      .where(and(eq(reParkingSlots.tenantId, tenantId), eq(reParkingSlots.uuid, uuid)));
    return created;
  }

  async updateParkingSlot(
    tenantId: number,
    id: number,
    data: {
      slotNo?: string;
      type?: 'open' | 'stilt' | 'podium' | 'basement' | 'tower';
      price?: number | string;
      status?: 'available' | 'hold' | 'booked';
    }
  ) {
    const [slot] = await this.dbService.db
      .select()
      .from(reParkingSlots)
      .where(and(eq(reParkingSlots.tenantId, tenantId), eq(reParkingSlots.id, id), isNull(reParkingSlots.deletedAt)))
      .limit(1);
    if (!slot) throw new NotFoundException('Parking slot not found');

    const updateData: any = { updatedAt: new Date() };
    if (data.slotNo) updateData.slotNo = data.slotNo;
    if (data.type) updateData.type = data.type;
    if (data.price !== undefined) updateData.price = String(data.price);
    if (data.status) updateData.status = data.status;

    await this.dbService.db
      .update(reParkingSlots)
      .set(updateData)
      .where(and(eq(reParkingSlots.tenantId, tenantId), eq(reParkingSlots.id, id)));

    const [updated] = await this.dbService.db
      .select()
      .from(reParkingSlots)
      .where(and(eq(reParkingSlots.tenantId, tenantId), eq(reParkingSlots.id, id)));
    return updated;
  }

  async deleteParkingSlot(tenantId: number, id: number) {
    const [slot] = await this.dbService.db
      .select()
      .from(reParkingSlots)
      .where(and(eq(reParkingSlots.tenantId, tenantId), eq(reParkingSlots.id, id), isNull(reParkingSlots.deletedAt)))
      .limit(1);
    if (!slot) throw new NotFoundException('Parking slot not found');

    if (slot.status === 'booked') {
      throw new BadRequestException(`Cannot delete parking slot ${slot.slotNo} because it is booked.`);
    }

    await this.dbService.db
      .update(reParkingSlots)
      .set({ deletedAt: new Date() })
      .where(and(eq(reParkingSlots.tenantId, tenantId), eq(reParkingSlots.id, id)));

    return { success: true, message: `Parking slot ${slot.slotNo} deleted successfully` };
  }

  async deleteAllParkingSlotsForSite(tenantId: number, siteId: number) {
    const existingSlots = await this.dbService.db
      .select({
        id: reParkingSlots.id,
        status: reParkingSlots.status,
      })
      .from(reParkingSlots)
      .where(
        and(
          eq(reParkingSlots.tenantId, tenantId),
          eq(reParkingSlots.siteId, siteId),
          isNull(reParkingSlots.deletedAt),
        ),
      );

    if (existingSlots.length === 0) {
      return { success: true, deletedCount: 0, message: 'No parking slots found for this project.' };
    }

    const bookedCount = existingSlots.filter((s) => s.status === 'booked').length;
    if (bookedCount > 0) {
      throw new BadRequestException(
        `Cannot delete all parking bays because ${bookedCount} bay(s) are currently booked. Unlink or cancel those bookings first.`,
      );
    }

    await this.dbService.db
      .update(reParkingSlots)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(reParkingSlots.tenantId, tenantId),
          eq(reParkingSlots.siteId, siteId),
          isNull(reParkingSlots.deletedAt),
        ),
      );

    return {
      success: true,
      deletedCount: existingSlots.length,
      message: `Deleted ${existingSlots.length} parking bay(s) for this project.`,
    };
  }

  async bulkGenerateParkingSlots(
    tenantId: number,
    data: {
      siteId: number;
      wingId?: number;
      type: 'open' | 'stilt' | 'podium' | 'basement' | 'tower';
      prefix: string;
      from: number;
      to: number;
      price: number;
      replaceExisting?: boolean;
    },
    userId?: number,
  ) {
    if (data.replaceExisting) {
      await this.deleteAllParkingSlotsForSite(tenantId, data.siteId);
    }

    const slots = [];
    for (let i = data.from; i <= data.to; i++) {
      const padNum = String(i).padStart(2, '0');
      slots.push({
        uuid: uuidv4(),
        tenantId,
        siteId: data.siteId,
        wingId: data.wingId,
        type: data.type,
        slotNo: `${data.prefix}-${padNum}`,
        price: String(data.price),
        status: 'available' as const,
        createdBy: userId,
      });
    }

    if (slots.length > 0) {
      await this.dbService.db.insert(reParkingSlots).values(slots);
    }

    return {
      success: true,
      count: slots.length,
    };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 6. CHARGE HEADS & PRICE LIST (WITH REVISION & AUDIT HISTORY)
  // ═════════════════════════════════════════════════════════════════════════
  private async logAuditChange(
    tenantId: number,
    userId: number | undefined,
    action: string,
    entity: string,
    entityId: string,
    diffJson: Record<string, any>,
  ) {
    try {
      await this.dbService.db.insert(auditLogs).values({
        tenantId,
        userId: userId ?? null,
        action,
        entity,
        entityId,
        diffJson,
      });
    } catch (err) {
      console.error('Failed to write realty setup audit log:', err);
    }
  }

  async getPriceList(tenantId: number, siteId?: number) {
    const conditions = [eq(rePriceLists.tenantId, tenantId), eq(rePriceLists.isActive, true)];
    if (siteId) {
      conditions.push(eq(rePriceLists.siteId, siteId));
    }

    const [row] = await this.dbService.db
      .select({
        id: rePriceLists.id,
        uuid: rePriceLists.uuid,
        tenantId: rePriceLists.tenantId,
        siteId: rePriceLists.siteId,
        siteName: sites.name,
        version: rePriceLists.version,
        baseRate: rePriceLists.baseRate,
        floorRiseRate: rePriceLists.floorRiseRate,
        floorRiseFromFloor: rePriceLists.floorRiseFromFloor,
        parkingPrice: rePriceLists.parkingPrice,
        parkingType: rePriceLists.parkingType,
        parkingGstPct: rePriceLists.parkingGstPct,
        effectiveFrom: rePriceLists.effectiveFrom,
        effectiveTo: rePriceLists.effectiveTo,
        isActive: rePriceLists.isActive,
        reason: rePriceLists.reason,
        appliedToAvailableUnits: rePriceLists.appliedToAvailableUnits,
        createdBy: rePriceLists.createdBy,
        createdByName: users.fullName,
        createdAt: rePriceLists.createdAt,
      })
      .from(rePriceLists)
      .leftJoin(users, eq(rePriceLists.createdBy, users.id))
      .leftJoin(sites, eq(rePriceLists.siteId, sites.id))
      .where(and(...conditions))
      .orderBy(desc(rePriceLists.version), desc(rePriceLists.id))
      .limit(1);

    return row || null;
  }

  async upsertPriceList(
    tenantId: number,
    data: {
      siteId: number;
      baseRate: number;
      floorRiseRate: number;
      floorRiseFromFloor?: number;
      parkingPrice: number;
      parkingType?: 'open' | 'stilt' | 'podium' | 'basement' | 'tower';
      parkingGstPct?: number;
      effectiveFrom?: string;
      reason?: string;
      applyToAvailableUnits?: boolean;
    },
    userId?: number,
  ) {
    const [site] = await this.dbService.db
      .select()
      .from(sites)
      .where(and(eq(sites.tenantId, tenantId), eq(sites.id, data.siteId)))
      .limit(1);

    if (!site) {
      throw new NotFoundException(`Site ID ${data.siteId} not found`);
    }

    const [prev] = await this.dbService.db
      .select()
      .from(rePriceLists)
      .where(
        and(
          eq(rePriceLists.tenantId, tenantId),
          eq(rePriceLists.siteId, data.siteId),
          eq(rePriceLists.isActive, true),
        ),
      )
      .orderBy(desc(rePriceLists.version), desc(rePriceLists.id))
      .limit(1);

    const nextVersion = (prev?.version ?? 0) + 1;
    const effectiveFromDate = data.effectiveFrom ? new Date(data.effectiveFrom) : new Date();
    const validEffectiveFrom = isNaN(effectiveFromDate.getTime()) ? new Date() : effectiveFromDate;

    const nextValues = {
      baseRate: Number(data.baseRate || 0).toFixed(2),
      floorRiseRate: Number(data.floorRiseRate || 0).toFixed(2),
      floorRiseFromFloor: Number(data.floorRiseFromFloor ?? 4),
      parkingPrice: Number(data.parkingPrice || 0).toFixed(2),
      parkingType: data.parkingType || 'stilt',
      parkingGstPct: Number(data.parkingGstPct ?? 5).toFixed(4),
    };

    const changes: Array<{ field: string; label: string; from: any; to: any }> = [];
    const compareField = (field: string, label: string, oldVal: any, newVal: any, numeric = false) => {
      const normalizedOld = oldVal === undefined || oldVal === null ? null : numeric ? Number(oldVal) : String(oldVal);
      const normalizedNew = newVal === undefined || newVal === null ? null : numeric ? Number(newVal) : String(newVal);
      if (normalizedOld !== normalizedNew) {
        changes.push({ field, label, from: normalizedOld, to: normalizedNew });
      }
    };

    compareField('baseRate', 'Base Carpet Rate (₹/sq ft)', prev?.baseRate ?? null, nextValues.baseRate, true);
    compareField('floorRiseRate', 'Floor Rise Escalation (₹/sq ft/floor)', prev?.floorRiseRate ?? null, nextValues.floorRiseRate, true);
    compareField('floorRiseFromFloor', 'Floor Rise Applies Above Floor', prev?.floorRiseFromFloor ?? null, nextValues.floorRiseFromFloor, true);
    compareField('parkingPrice', 'Car Parking Charges (₹)', prev?.parkingPrice ?? null, nextValues.parkingPrice, true);
    compareField('parkingType', 'Parking Type', prev?.parkingType ?? null, nextValues.parkingType, false);
    compareField('parkingGstPct', 'Parking GST (%)', prev?.parkingGstPct ?? null, nextValues.parkingGstPct, true);

    if (prev) {
      await this.dbService.db
        .update(rePriceLists)
        .set({
          isActive: false,
          effectiveTo: new Date(),
        })
        .where(
          and(
            eq(rePriceLists.tenantId, tenantId),
            eq(rePriceLists.siteId, data.siteId),
            eq(rePriceLists.isActive, true),
          ),
        );
    }

    const uuid = uuidv4();
    await this.dbService.db.insert(rePriceLists).values({
      uuid,
      tenantId,
      siteId: data.siteId,
      version: nextVersion,
      baseRate: nextValues.baseRate,
      floorRiseRate: nextValues.floorRiseRate,
      floorRiseFromFloor: nextValues.floorRiseFromFloor,
      parkingPrice: nextValues.parkingPrice,
      parkingType: nextValues.parkingType,
      parkingGstPct: nextValues.parkingGstPct,
      effectiveFrom: validEffectiveFrom,
      isActive: true,
      reason: data.reason || null,
      appliedToAvailableUnits: Boolean(data.applyToAvailableUnits),
      createdBy: userId ?? null,
    });

    let updatedUnitsCount = 0;
    if (data.applyToAvailableUnits) {
      const availUnits = await this.dbService.db
        .select({ id: reUnits.id })
        .from(reUnits)
        .where(
          and(
            eq(reUnits.tenantId, tenantId),
            eq(reUnits.siteId, data.siteId),
            eq(reUnits.status, 'available'),
            isNull(reUnits.deletedAt),
          ),
        );
      updatedUnitsCount = availUnits.length;

      if (updatedUnitsCount > 0) {
        await this.dbService.db
          .update(reUnits)
          .set({
            baseRate: nextValues.baseRate,
            floorRiseRate: nextValues.floorRiseRate,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(reUnits.tenantId, tenantId),
              eq(reUnits.siteId, data.siteId),
              eq(reUnits.status, 'available'),
              isNull(reUnits.deletedAt),
            ),
          );
      }
    }

    await this.logAuditChange(
      tenantId,
      userId,
      prev ? 'UPDATE_PRICE_LIST' : 'CREATE_PRICE_LIST',
      're_price_list',
      String(data.siteId),
      {
        where: `Project: ${site.name} (Price List v${nextVersion})`,
        siteId: data.siteId,
        siteName: site.name,
        version: nextVersion,
        reason: data.reason || null,
        applyToAvailableUnits: Boolean(data.applyToAvailableUnits),
        updatedUnitsCount,
        changes,
      },
    );

    return this.getPriceList(tenantId, data.siteId);
  }

  async getPriceAndChargeHistory(tenantId: number, siteId?: number) {
    const revisionsConditions = [eq(rePriceLists.tenantId, tenantId)];
    if (siteId) {
      revisionsConditions.push(eq(rePriceLists.siteId, siteId));
    }

    const revisions = await this.dbService.db
      .select({
        id: rePriceLists.id,
        uuid: rePriceLists.uuid,
        siteId: rePriceLists.siteId,
        siteName: sites.name,
        version: rePriceLists.version,
        baseRate: rePriceLists.baseRate,
        floorRiseRate: rePriceLists.floorRiseRate,
        floorRiseFromFloor: rePriceLists.floorRiseFromFloor,
        parkingPrice: rePriceLists.parkingPrice,
        parkingType: rePriceLists.parkingType,
        parkingGstPct: rePriceLists.parkingGstPct,
        effectiveFrom: rePriceLists.effectiveFrom,
        effectiveTo: rePriceLists.effectiveTo,
        isActive: rePriceLists.isActive,
        reason: rePriceLists.reason,
        appliedToAvailableUnits: rePriceLists.appliedToAvailableUnits,
        createdBy: rePriceLists.createdBy,
        createdByName: users.fullName,
        createdByEmail: users.email,
        createdAt: rePriceLists.createdAt,
      })
      .from(rePriceLists)
      .leftJoin(users, eq(rePriceLists.createdBy, users.id))
      .leftJoin(sites, eq(rePriceLists.siteId, sites.id))
      .where(and(...revisionsConditions))
      .orderBy(desc(rePriceLists.createdAt), desc(rePriceLists.id))
      .limit(100);

    const auditConditions = [
      eq(auditLogs.tenantId, tenantId),
      inArray(auditLogs.entity, ['re_price_list', 're_charge_head']),
    ];

    const rawLogs = await this.dbService.db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entity: auditLogs.entity,
        entityId: auditLogs.entityId,
        diffJson: auditLogs.diffJson,
        createdAt: auditLogs.createdAt,
        userId: auditLogs.userId,
        userName: users.fullName,
        userEmail: users.email,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(and(...auditConditions))
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(150);

    const filteredLogs = siteId
      ? rawLogs.filter((l) => l.entity !== 're_price_list' || l.entityId === String(siteId))
      : rawLogs;

    return {
      revisions,
      auditLogs: filteredLogs,
    };
  }

  async getChargeHeads(tenantId: number, includeInactive: boolean = false) {
    const conditions = [eq(reChargeHeads.tenantId, tenantId)];
    if (!includeInactive) {
      conditions.push(isNull(reChargeHeads.deletedAt));
    }
    return this.dbService.db
      .select()
      .from(reChargeHeads)
      .where(and(...conditions))
      .orderBy(asc(reChargeHeads.sequence));
  }

  async createChargeHead(
    tenantId: number,
    data: {
      code: string;
      name: string;
      calcType: 'fixed' | 'per_sqft' | 'pct_of_agreement' | 'per_month';
      defaultValue?: number;
      gstApplicable?: boolean;
      gstRate?: number;
      sequence?: number;
    },
    userId?: number,
  ) {
    const uuid = uuidv4();
    await this.dbService.db.insert(reChargeHeads).values({
      uuid,
      tenantId,
      code: data.code,
      name: data.name,
      calcType: data.calcType,
      defaultValue: data.defaultValue ? String(data.defaultValue) : '0.00',
      gstApplicable: data.gstApplicable ?? false,
      gstRate: data.gstRate ? String(data.gstRate) : undefined,
      sequence: data.sequence ?? 0,
      createdBy: userId,
    });
    const [created] = await this.dbService.db
      .select()
      .from(reChargeHeads)
      .where(and(eq(reChargeHeads.tenantId, tenantId), eq(reChargeHeads.uuid, uuid)));

    if (created) {
      await this.logAuditChange(
        tenantId,
        userId,
        'CREATE_CHARGE_HEAD',
        're_charge_head',
        String(created.id),
        {
          where: `Charge Head: ${created.name} (${created.code})`,
          code: created.code,
          name: created.name,
          changes: [
            { field: 'code', label: 'Code', from: null, to: created.code },
            { field: 'name', label: 'Name', from: null, to: created.name },
            { field: 'calcType', label: 'Calculation Type', from: null, to: created.calcType },
            { field: 'defaultValue', label: 'Standard Amount / Rate', from: null, to: Number(created.defaultValue || 0) },
            { field: 'gstApplicable', label: 'GST Applicable', from: null, to: created.gstApplicable },
          ],
        },
      );
    }
    return created;
  }

  async updateChargeHead(
    tenantId: number,
    id: number,
    data: Partial<typeof reChargeHeads.$inferInsert>,
    userId?: number,
  ) {
    const [before] = await this.dbService.db
      .select()
      .from(reChargeHeads)
      .where(and(eq(reChargeHeads.tenantId, tenantId), eq(reChargeHeads.id, id)))
      .limit(1);

    await this.dbService.db
      .update(reChargeHeads)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(reChargeHeads.tenantId, tenantId), eq(reChargeHeads.id, id)));

    const [updated] = await this.dbService.db
      .select()
      .from(reChargeHeads)
      .where(and(eq(reChargeHeads.tenantId, tenantId), eq(reChargeHeads.id, id)));

    if (before && updated) {
      const changes: Array<{ field: string; label: string; from: any; to: any }> = [];
      const track = (field: keyof typeof updated, label: string, numeric = false) => {
        const oldVal = numeric ? Number(before[field] ?? 0) : before[field];
        const newVal = numeric ? Number(updated[field] ?? 0) : updated[field];
        if (oldVal !== newVal) {
          changes.push({ field: String(field), label, from: oldVal, to: newVal });
        }
      };
      track('code', 'Code');
      track('name', 'Charge Name');
      track('calcType', 'Calculation Type');
      track('defaultValue', 'Standard Amount / Rate', true);
      track('gstApplicable', 'GST Applicable');
      track('gstRate', 'GST Rate (%)', true);
      track('sequence', 'Sequence', true);

      if (changes.length > 0) {
        await this.logAuditChange(
          tenantId,
          userId,
          'UPDATE_CHARGE_HEAD',
          're_charge_head',
          String(id),
          {
            where: `Charge Head: ${updated.name} (${updated.code})`,
            code: updated.code,
            name: updated.name,
            changes,
          },
        );
      }
    }
    return updated;
  }

  async deleteChargeHead(tenantId: number, id: number, userId?: number) {
    const [before] = await this.dbService.db
      .select()
      .from(reChargeHeads)
      .where(and(eq(reChargeHeads.tenantId, tenantId), eq(reChargeHeads.id, id)))
      .limit(1);

    await this.dbService.db
      .update(reChargeHeads)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(reChargeHeads.tenantId, tenantId), eq(reChargeHeads.id, id)));

    if (before) {
      await this.logAuditChange(
        tenantId,
        userId,
        'DELETE_CHARGE_HEAD',
        're_charge_head',
        String(id),
        {
          where: `Charge Head: ${before.name} (${before.code})`,
          code: before.code,
          name: before.name,
          changes: [
            { field: 'status', label: 'Status', from: 'Active', to: 'Deleted' },
          ],
        },
      );
    }
    return { success: true };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 7. PAY STAGES & SCHEMES (100% RULE & COPY SCHEME)
  // ═════════════════════════════════════════════════════════════════════════
  async getPayStages(tenantId: number, siteId?: number) {
    if (siteId) {
      return this.dbService.db
        .select()
        .from(rePayStages)
        .where(and(eq(rePayStages.tenantId, tenantId), eq(rePayStages.siteId, siteId)))
        .orderBy(asc(rePayStages.sequence), asc(rePayStages.code));
    }
    return this.dbService.db
      .select()
      .from(rePayStages)
      .where(eq(rePayStages.tenantId, tenantId))
      .orderBy(asc(rePayStages.sequence), asc(rePayStages.code));
  }

  async createPayStage(tenantId: number, data: typeof rePayStages.$inferInsert, userId?: number) {
    const uuid = uuidv4();
    await this.dbService.db.insert(rePayStages).values({
      ...data,
      defaultPct: data.defaultPct !== undefined ? String(data.defaultPct) : '0.0000',
      uuid,
      tenantId,
      createdBy: userId,
    });
    const [created] = await this.dbService.db
      .select()
      .from(rePayStages)
      .where(and(eq(rePayStages.tenantId, tenantId), eq(rePayStages.uuid, uuid)));
    return created;
  }

  async seedDefaultPayStages(tenantId: number, siteId: number, userId?: number) {
    if (!siteId) {
      throw new BadRequestException('siteId is required');
    }

    const existing = await this.getPayStages(tenantId, siteId);
    const existingCodes = new Set(existing.map((s) => s.code.toUpperCase()));

    const standardStages = [
      { code: 'A', name: 'Call Money / Token Agreement', defaultPct: '13.0000', sequence: 1, isConstructionLinked: false },
      { code: 'B', name: 'On Registration of Agreement', defaultPct: '10.0000', sequence: 2, isConstructionLinked: false },
      { code: 'C', name: 'On Completion of Plinth', defaultPct: '17.0000', sequence: 3, isConstructionLinked: true },
      { code: 'D', name: 'On Commencement of Slab 1/2', defaultPct: '4.0000', sequence: 4, isConstructionLinked: true },
      { code: 'E', name: 'On Commencement of Slab 3/4', defaultPct: '4.0000', sequence: 5, isConstructionLinked: true },
      { code: 'F', name: 'On Commencement of Slab 5/6', defaultPct: '4.0000', sequence: 6, isConstructionLinked: true },
      { code: 'G', name: 'On Commencement of Slab 7/8', defaultPct: '4.0000', sequence: 7, isConstructionLinked: true },
      { code: 'H', name: 'On Commencement of Slab 9/10', defaultPct: '4.0000', sequence: 8, isConstructionLinked: true },
      { code: 'I', name: 'On Commencement of Slab 11/12', defaultPct: '4.0000', sequence: 9, isConstructionLinked: true },
      { code: 'J', name: 'On Commencement of Slab 13/14', defaultPct: '4.0000', sequence: 10, isConstructionLinked: true },
      { code: 'K', name: 'On Commencement of Slab 15/16', defaultPct: '4.0000', sequence: 11, isConstructionLinked: true },
      { code: 'L', name: 'On Commencement of Slab 17/18', defaultPct: '4.0000', sequence: 12, isConstructionLinked: true },
      { code: 'M', name: 'On Commencement of Slab 19/20', defaultPct: '4.0000', sequence: 13, isConstructionLinked: true },
      { code: 'N', name: 'On Commencement of Slab 21/22', defaultPct: '4.0000', sequence: 14, isConstructionLinked: true },
      { code: 'O', name: 'On Commencement of Slab 23 / Terrace', defaultPct: '4.0000', sequence: 15, isConstructionLinked: true },
      { code: 'P', name: 'On Completion of Internal Masonry', defaultPct: '2.0000', sequence: 16, isConstructionLinked: true },
      { code: 'Q', name: 'On Completion of External Masonry', defaultPct: '2.0000', sequence: 17, isConstructionLinked: true },
      { code: 'R', name: 'On Completion of Internal Plaster', defaultPct: '2.0000', sequence: 18, isConstructionLinked: true },
      { code: 'S', name: 'On Completion of External Plaster', defaultPct: '2.0000', sequence: 19, isConstructionLinked: true },
      { code: 'T', name: 'On Installation of Lift & Lobby', defaultPct: '2.0000', sequence: 20, isConstructionLinked: true },
      { code: 'U', name: 'On Intimation of Possession', defaultPct: '2.0000', sequence: 21, isConstructionLinked: false },
    ];

    const toInsert = standardStages
      .filter((st) => !existingCodes.has(st.code))
      .map((st) => ({
        uuid: uuidv4(),
        tenantId,
        siteId,
        code: st.code,
        name: st.name,
        defaultPct: st.defaultPct,
        sequence: st.sequence,
        isConstructionLinked: st.isConstructionLinked,
        status: 'pending' as const,
        createdBy: userId,
      }));

    if (toInsert.length > 0) {
      await this.dbService.db.insert(rePayStages).values(toInsert);
    }

    return this.getPayStages(tenantId, siteId);
  }

  async updatePayStage(tenantId: number, id: number, data: Partial<typeof rePayStages.$inferInsert>) {
    await this.dbService.db
      .update(rePayStages)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(rePayStages.tenantId, tenantId), eq(rePayStages.id, id)));

    const [updated] = await this.dbService.db
      .select()
      .from(rePayStages)
      .where(and(eq(rePayStages.tenantId, tenantId), eq(rePayStages.id, id)));
    return updated;
  }

  async getSchemes(tenantId: number, siteId?: number, includeInactive: boolean = false) {
    const conditions = [eq(reSchemes.tenantId, tenantId), isNull(reSchemes.deletedAt)];
    if (siteId) {
      conditions.push(eq(reSchemes.siteId, siteId));
    }
    if (!includeInactive) {
      conditions.push(eq(reSchemes.active, true));
    }
    return this.dbService.db
      .select()
      .from(reSchemes)
      .where(and(...conditions))
      .orderBy(desc(reSchemes.createdAt));
  }

  async getSchemeById(tenantId: number, id: number) {
    const [scheme] = await this.dbService.db
      .select()
      .from(reSchemes)
      .where(and(eq(reSchemes.tenantId, tenantId), eq(reSchemes.id, id)))
      .limit(1);

    if (!scheme) {
      throw new NotFoundException(`Scheme ID ${id} not found`);
    }

    const stages = await this.dbService.db
      .select({
        schemeId: reSchemeStages.schemeId,
        payStageId: reSchemeStages.payStageId,
        pct: reSchemeStages.pct,
        code: rePayStages.code,
        name: rePayStages.name,
        sequence: rePayStages.sequence,
        isConstructionLinked: rePayStages.isConstructionLinked,
        status: rePayStages.status,
      })
      .from(reSchemeStages)
      .innerJoin(rePayStages, eq(reSchemeStages.payStageId, rePayStages.id))
      .where(eq(reSchemeStages.schemeId, id))
      .orderBy(asc(rePayStages.sequence), asc(rePayStages.code));

    return {
      ...scheme,
      stages,
    };
  }

  async createScheme(
    tenantId: number,
    data: {
      siteId: number;
      name: string;
      gstMode: 'with' | 'without';
      unitTypeIds?: number[] | undefined;
      floorFrom?: number | undefined;
      floorTo?: number | undefined;
      stampByBuilder?: boolean | undefined;
      registrationByBuilder?: boolean | undefined;
      maxDiscountPct?: number | undefined;
      stages: SchemeStageInput[];
    },
    userId?: number,
  ) {
    const validation = validateSchemeStages(data.stages);
    if (!validation.valid) {
      throw new BadRequestException(validation.error);
    }

    const uuid = uuidv4();
    await this.dbService.db.insert(reSchemes).values({
      uuid,
      tenantId,
      siteId: data.siteId,
      name: data.name,
      gstMode: data.gstMode,
      unitTypeIds: data.unitTypeIds || [],
      floorFrom: data.floorFrom,
      floorTo: data.floorTo,
      stampByBuilder: data.stampByBuilder ?? false,
      registrationByBuilder: data.registrationByBuilder ?? false,
      maxDiscountPct: data.maxDiscountPct ? String(data.maxDiscountPct) : undefined,
      active: true,
      createdBy: userId,
    });

    const [scheme] = await this.dbService.db
      .select()
      .from(reSchemes)
      .where(and(eq(reSchemes.tenantId, tenantId), eq(reSchemes.uuid, uuid)));

    if (!scheme) throw new BadRequestException('Failed to create scheme');

    const stageRows = data.stages.map((s) => ({
      schemeId: scheme.id,
      payStageId: s.payStageId,
      pct: String(s.pct),
    }));

    await this.dbService.db.insert(reSchemeStages).values(stageRows);

    return this.getSchemeById(tenantId, scheme.id);
  }

  async copyScheme(tenantId: number, id: number, newName: string, userId?: number) {
    const original = await this.getSchemeById(tenantId, id);

    const stagesInput: SchemeStageInput[] = original.stages.map((s) => ({
      payStageId: s.payStageId,
      pct: s.pct,
    }));

    return this.createScheme(
      tenantId,
      {
        siteId: original.siteId,
        name: newName || `${original.name} (Copy)`,
        gstMode: original.gstMode,
        unitTypeIds: (original.unitTypeIds as number[]) || [],
        floorFrom: original.floorFrom ?? undefined,
        floorTo: original.floorTo ?? undefined,
        stampByBuilder: original.stampByBuilder,
        registrationByBuilder: original.registrationByBuilder,
        maxDiscountPct: original.maxDiscountPct ? Number(original.maxDiscountPct) : undefined,
        stages: stagesInput,
      },
      userId,
    );
  }

  async updateScheme(
    tenantId: number,
    id: number,
    data: Partial<typeof reSchemes.$inferInsert> & { stages?: SchemeStageInput[] },
  ) {
    const [existing] = await this.dbService.db
      .select()
      .from(reSchemes)
      .where(and(eq(reSchemes.tenantId, tenantId), eq(reSchemes.id, id)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Scheme ID ${id} not found`);
    }

    if (data.stages) {
      const validation = validateSchemeStages(data.stages);
      if (!validation.valid) {
        throw new BadRequestException(validation.error);
      }

      await this.dbService.db.delete(reSchemeStages).where(eq(reSchemeStages.schemeId, id));

      const stageRows = data.stages.map((s) => ({
        schemeId: id,
        payStageId: s.payStageId,
        pct: String(s.pct),
      }));
      await this.dbService.db.insert(reSchemeStages).values(stageRows);
    }

    const { stages, ...schemeData } = data;
    if (Object.keys(schemeData).length > 0) {
      await this.dbService.db
        .update(reSchemes)
        .set({
          ...schemeData,
          updatedAt: new Date(),
        })
        .where(eq(reSchemes.id, id));
    }

    return this.getSchemeById(tenantId, id);
  }

  async deleteScheme(tenantId: number, id: number, userId?: number) {
    const [existing] = await this.dbService.db
      .select()
      .from(reSchemes)
      .where(and(eq(reSchemes.tenantId, tenantId), eq(reSchemes.id, id), isNull(reSchemes.deletedAt)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Scheme ID ${id} not found`);
    }

    await this.dbService.db
      .update(reSchemes)
      .set({
        active: false,
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(reSchemes.tenantId, tenantId), eq(reSchemes.id, id)));

    await this.logAuditChange(
      tenantId,
      userId,
      'DELETE_PAYMENT_SCHEME',
      're_scheme',
      String(id),
      {
        where: `Payment Scheme: ${existing.name}`,
        schemeId: id,
        name: existing.name,
        changes: [{ field: 'status', label: 'Status', from: 'Active', to: 'Deleted' }],
      },
    );

    return { success: true };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 8. SALES DROPDOWN MASTERS
  // ═════════════════════════════════════════════════════════════════════════
  async getSalesMasters(tenantId: number, category?: string, includeInactive: boolean = false) {
    const conditions = [eq(reSalesDropdownMasters.tenantId, tenantId)];
    if (category) {
      conditions.push(eq(reSalesDropdownMasters.category, category));
    }
    if (!includeInactive) {
      conditions.push(eq(reSalesDropdownMasters.active, true));
    }
    return this.dbService.db
      .select()
      .from(reSalesDropdownMasters)
      .where(and(...conditions))
      .orderBy(asc(reSalesDropdownMasters.sequence), asc(reSalesDropdownMasters.name));
  }

  async createSalesMaster(
    tenantId: number,
    data: {
      category: string;
      code: string;
      name: string;
      description?: string;
      color?: string;
      sequence?: number;
      active?: boolean;
      metadata?: any;
    },
  ) {
    const uuid = uuidv4();
    await this.dbService.db.insert(reSalesDropdownMasters).values({
      uuid,
      tenantId,
      category: data.category,
      code: data.code.toLowerCase().trim().replace(/[^a-z0-9_]/g, '_'),
      name: data.name.trim(),
      description: data.description,
      color: data.color || 'primary',
      sequence: data.sequence ?? 0,
      active: data.active ?? true,
      metadata: data.metadata,
    });
    const [created] = await this.dbService.db
      .select()
      .from(reSalesDropdownMasters)
      .where(and(eq(reSalesDropdownMasters.tenantId, tenantId), eq(reSalesDropdownMasters.uuid, uuid)));
    return created;
  }

  async updateSalesMaster(
    tenantId: number,
    id: number,
    data: {
      name?: string;
      description?: string;
      color?: string;
      sequence?: number;
      active?: boolean;
      metadata?: any;
    },
  ) {
    await this.dbService.db
      .update(reSalesDropdownMasters)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(and(eq(reSalesDropdownMasters.tenantId, tenantId), eq(reSalesDropdownMasters.id, id)));
    const [updated] = await this.dbService.db
      .select()
      .from(reSalesDropdownMasters)
      .where(and(eq(reSalesDropdownMasters.tenantId, tenantId), eq(reSalesDropdownMasters.id, id)));
    return updated;
  }

  async deleteSalesMaster(tenantId: number, id: number) {
    await this.dbService.db
      .delete(reSalesDropdownMasters)
      .where(and(eq(reSalesDropdownMasters.tenantId, tenantId), eq(reSalesDropdownMasters.id, id)));
    return { success: true, id };
  }

  async seedDefaultSalesMasters(tenantId: number) {
    const defaults = [
      // 1. Lead Stages
      { category: 'lead_stage', code: 'new', name: 'New Inquiry', color: 'primary', sequence: 1 },
      { category: 'lead_stage', code: 'contacted', name: 'Contacted', color: 'info', sequence: 2 },
      { category: 'lead_stage', code: 'site_visit_scheduled', name: 'Site Visit Scheduled', color: 'warning', sequence: 3 },
      { category: 'lead_stage', code: 'site_visit_done', name: 'Site Visit Completed', color: 'secondary', sequence: 4 },
      { category: 'lead_stage', code: 'negotiation', name: 'Negotiation / Price Offer', color: 'purple', sequence: 5 },
      { category: 'lead_stage', code: 'booked', name: 'Deal Closed / Booked', color: 'success', sequence: 6 },
      { category: 'lead_stage', code: 'lost', name: 'Lost / Disqualified', color: 'danger', sequence: 7 },

      // 2. Lead Sources
      { category: 'lead_source', code: 'walk_in', name: 'Direct Walk-in', color: 'success', sequence: 1 },
      { category: 'lead_source', code: 'google_ads', name: 'Google Ads (Search & PPC)', color: 'primary', sequence: 2 },
      { category: 'lead_source', code: 'magicbricks', name: 'MagicBricks Portal', color: 'danger', sequence: 3 },
      { category: 'lead_source', code: '99acres', name: '99acres Portal', color: 'info', sequence: 4 },
      { category: 'lead_source', code: 'facebook_ads', name: 'Meta / Instagram Ads', color: 'blue', sequence: 5 },
      { category: 'lead_source', code: 'channel_partner', name: 'Channel Partner (CP Broker)', color: 'purple', sequence: 6 },
      { category: 'lead_source', code: 'referral', name: 'Customer Referral', color: 'amber', sequence: 7 },
      { category: 'lead_source', code: 'newspaper', name: 'Newspaper Print Campaign', color: 'gray', sequence: 8 },
      { category: 'lead_source', code: 'hoarding', name: 'Outdoor Hoarding / Billboard', color: 'emerald', sequence: 9 },

      // 3. Purchase Purposes
      { category: 'purchase_purpose', code: 'end_use', name: 'Self / End Use (Primary Home)', color: 'primary', sequence: 1 },
      { category: 'purchase_purpose', code: 'investment', name: 'Pure Investment (Capital Gain)', color: 'success', sequence: 2 },
      { category: 'purchase_purpose', code: 'rental_income', name: 'Rental Income / Yield', color: 'info', sequence: 3 },
      { category: 'purchase_purpose', code: 'second_home', name: 'Second Home / Vacation', color: 'amber', sequence: 4 },

      // 4. Interaction / Follow-up Types
      { category: 'interaction_type', code: 'call', name: 'Phone Call', color: 'primary', sequence: 1 },
      { category: 'interaction_type', code: 'whatsapp', name: 'WhatsApp Chat', color: 'success', sequence: 2 },
      { category: 'interaction_type', code: 'meeting', name: 'In-Person Sales Lounge Meeting', color: 'indigo', sequence: 3 },
      { category: 'interaction_type', code: 'email', name: 'Email Correspondence', color: 'blue', sequence: 4 },
      { category: 'interaction_type', code: 'video_call', name: 'Virtual Video Tour', color: 'purple', sequence: 5 },
      { category: 'interaction_type', code: 'site_visit', name: 'Site / Sample Flat Tour', color: 'emerald', sequence: 6 },

      // 5. Loss / Disqualification Reasons
      { category: 'loss_reason', code: 'budget_mismatch', name: 'High Price / Budget Out of Range', color: 'danger', sequence: 1 },
      { category: 'loss_reason', code: 'location_connectivity', name: 'Location / Distant Commute', color: 'warning', sequence: 2 },
      { category: 'loss_reason', code: 'layout_size', name: 'Carpet Area / Floor Plan Layout Disliked', color: 'amber', sequence: 3 },
      { category: 'loss_reason', code: 'delayed_possession', name: 'Possession Date Too Far', color: 'orange', sequence: 4 },
      { category: 'loss_reason', code: 'competitor', name: 'Booked with Competitor Developer', color: 'purple', sequence: 5 },
      { category: 'loss_reason', code: 'loan_rejected', name: 'Bank Home Loan Rejected', color: 'red', sequence: 6 },
      { category: 'loss_reason', code: 'vaastu', name: 'Vaastu / Facing Non-Compliant', color: 'gray', sequence: 7 },

      // 6. Site Visit Ratings
      { category: 'visit_rating', code: '5_star', name: '5 Stars - Extremely High (Ready to Book)', color: 'success', sequence: 1 },
      { category: 'visit_rating', code: '4_star', name: '4 Stars - Very Interested (Family Review)', color: 'primary', sequence: 2 },
      { category: 'visit_rating', code: '3_star', name: '3 Stars - Moderate (Comparing Projects)', color: 'warning', sequence: 3 },
      { category: 'visit_rating', code: '2_star', name: '2 Stars - Casual / Exploring Market', color: 'amber', sequence: 4 },
      { category: 'visit_rating', code: '1_star', name: '1 Star - Not Interested / Low Fit', color: 'danger', sequence: 5 },

      // 7. Unit Configurations
      { category: 'unit_type', code: '1RK', name: '1 RK Compact', color: 'gray', sequence: 1, metadata: { carpet: 203, category: 'RES' } },
      { category: 'unit_type', code: '1BHK', name: '1 BHK Smart', color: 'blue', sequence: 2, metadata: { carpet: 300, category: 'RES' } },
      { category: 'unit_type', code: '2BHK', name: '2 BHK Deluxe', color: 'primary', sequence: 3, metadata: { carpet: 650, category: 'RES' } },
      { category: 'unit_type', code: '3BHK', name: '3 BHK Premium Luxury', color: 'purple', sequence: 4, metadata: { carpet: 1050, category: 'RES' } },
      { category: 'unit_type', code: '4BHK', name: '4 BHK Sky Penthouse', color: 'amber', sequence: 5, metadata: { carpet: 1850, category: 'RES' } },
      { category: 'unit_type', code: 'COMM_SHOP', name: 'Retail Commercial Shop', color: 'emerald', sequence: 6, metadata: { carpet: 350, category: 'COM' } },
      { category: 'unit_type', code: 'COMM_OFFICE', name: 'Corporate Office Space', color: 'indigo', sequence: 7, metadata: { carpet: 850, category: 'COM' } },

      // 8. CP Tiers
      { category: 'cp_tier', code: 'silver', name: 'Silver Tier (Base 2.0%)', color: 'gray', sequence: 1, metadata: { pct: 2.0 } },
      { category: 'cp_tier', code: 'gold', name: 'Gold Tier (Preferred 2.5%)', color: 'amber', sequence: 2, metadata: { pct: 2.5 } },
      { category: 'cp_tier', code: 'platinum', name: 'Platinum Tier (Elite 3.0%)', color: 'purple', sequence: 3, metadata: { pct: 3.0 } },

      // 9. Booking Statuses
      { category: 'booking_status', code: 'booked', name: 'Booked (Token Advance Received)', color: 'primary', sequence: 1 },
      { category: 'booking_status', code: 'pending_approval', name: 'Pending Management Approval', color: 'warning', sequence: 2 },
      { category: 'booking_status', code: 'agreement', name: 'Agreement For Sale Executed', color: 'indigo', sequence: 3 },
      { category: 'booking_status', code: 'registered', name: 'Registered with Sub-Registrar', color: 'purple', sequence: 4 },
      { category: 'booking_status', code: 'possession', name: 'Key Handover & Possession Given', color: 'success', sequence: 5 },
      { category: 'booking_status', code: 'cancelled', name: 'Booking Cancelled / Refunded', color: 'danger', sequence: 6 },
    ];

    for (const d of defaults) {
      await this.dbService.db.insert(reSalesDropdownMasters).values({
        uuid: uuidv4(),
        tenantId,
        category: d.category,
        code: d.code,
        name: d.name,
        color: d.color,
        sequence: d.sequence,
        active: true,
        isDefault: true,
        metadata: (d as any).metadata,
      });
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 11. COMPANIES (Subsidiaries / Legal Entities under Tenant)
  // ═════════════════════════════════════════════════════════════════════════
  async getCompanies(tenantId: number, status?: string, includeInactive: boolean = false) {
    const conditions = [
      eq(companies.tenantId, tenantId),
      isNull(companies.deletedAt),
    ];

    if (status && status !== 'all') {
      conditions.push(eq(companies.status, status as 'active' | 'inactive'));
    } else if (!includeInactive && status !== 'all') {
      // By default, only return active companies
      conditions.push(eq(companies.status, 'active'));
    }

    const companyList = await this.dbService.db
      .select()
      .from(companies)
      .where(and(...conditions))
      .orderBy(asc(companies.name));

    // Get project counts for each company (only counting active, non-deleted sites)
    const sitesList = await this.dbService.db
      .select({
        id: sites.id,
        name: sites.name,
        code: sites.code,
        companyId: sites.companyId,
      })
      .from(sites)
      .where(and(
        eq(sites.tenantId, tenantId),
        isNull(sites.deletedAt),
        ne(sites.status, 'inactive')
      ));

    return companyList.map((c) => {
      const linkedSites = sitesList.filter((s) => s.companyId === c.id);
      return {
        ...c,
        projectsCount: linkedSites.length,
        projects: linkedSites,
      };
    });
  }

  async getCompanyById(tenantId: number, id: number) {
    const [c] = await this.dbService.db
      .select()
      .from(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.id, id)));

    if (!c) throw new NotFoundException('Company not found');

    const linkedSites = await this.dbService.db
      .select({
        id: sites.id,
        name: sites.name,
        code: sites.code,
      })
      .from(sites)
      .where(and(eq(sites.tenantId, tenantId), eq(sites.companyId, id)));

    return {
      ...c,
      projectsCount: linkedSites.length,
      projects: linkedSites,
    };
  }

  async createCompany(tenantId: number, data: any) {
    if (!data.name || !data.code) {
      throw new BadRequestException('Company name and code are required');
    }
    const cleanCode = String(data.code).toUpperCase().trim().replace(/[^A-Z0-9_]/g, '_');

    const [existing] = await this.dbService.db
      .select()
      .from(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.code, cleanCode)));

    if (existing) {
      throw new BadRequestException(`Company code '${cleanCode}' already exists`);
    }

    const uuid = uuidv4();
    await this.dbService.db.insert(companies).values({
      uuid,
      tenantId,
      code: cleanCode,
      name: data.name,
      legalName: data.legalName || data.name,
      cin: data.cin || null,
      gstin: data.gstin || null,
      pan: data.pan || null,
      address: data.address || null,
      city: data.city || 'Mumbai',
      stateCode: data.stateCode || '27',
      pincode: data.pincode || null,
      email: data.email || null,
      phone: data.phone || null,
      bankName: data.bankName || null,
      bankAccountNo: data.bankAccountNo || null,
      bankIfsc: data.bankIfsc || null,
      bankBranch: data.bankBranch || null,
      logoUrl: data.logoUrl || null,
      iconUrl: data.iconUrl || null,
      faviconUrl: data.faviconUrl || null,
      status: data.status || 'active',
    });

    const [created] = await this.dbService.db
      .select()
      .from(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.uuid, uuid)));

    return created;
  }

  async updateCompany(tenantId: number, id: number, data: any) {
    const [existing] = await this.dbService.db
      .select()
      .from(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.id, id)));

    if (!existing) throw new NotFoundException('Company not found');

    const updateValues: Record<string, any> = {};
    if (data.name !== undefined) updateValues.name = data.name;
    if (data.legalName !== undefined) updateValues.legalName = data.legalName;
    if (data.cin !== undefined) updateValues.cin = data.cin;
    if (data.gstin !== undefined) updateValues.gstin = data.gstin;
    if (data.pan !== undefined) updateValues.pan = data.pan;
    if (data.address !== undefined) updateValues.address = data.address;
    if (data.city !== undefined) updateValues.city = data.city;
    if (data.stateCode !== undefined) updateValues.stateCode = data.stateCode;
    if (data.pincode !== undefined) updateValues.pincode = data.pincode;
    if (data.email !== undefined) updateValues.email = data.email;
    if (data.phone !== undefined) updateValues.phone = data.phone;
    if (data.bankName !== undefined) updateValues.bankName = data.bankName;
    if (data.bankAccountNo !== undefined) updateValues.bankAccountNo = data.bankAccountNo;
    if (data.bankIfsc !== undefined) updateValues.bankIfsc = data.bankIfsc;
    if (data.bankBranch !== undefined) updateValues.bankBranch = data.bankBranch;
    if (data.logoUrl !== undefined) updateValues.logoUrl = data.logoUrl;
    if (data.iconUrl !== undefined) updateValues.iconUrl = data.iconUrl;
    if (data.faviconUrl !== undefined) updateValues.faviconUrl = data.faviconUrl;
    if (data.status !== undefined) updateValues.status = data.status;

    if (Object.keys(updateValues).length > 0) {
      await this.dbService.db
        .update(companies)
        .set(updateValues)
        .where(and(eq(companies.tenantId, tenantId), eq(companies.id, id)));
    }

    const [updated] = await this.dbService.db
      .select()
      .from(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.id, id)));

    return updated;
  }

  async deleteCompany(tenantId: number, id: number) {
    const [c] = await this.dbService.db
      .select()
      .from(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.id, id)));

    if (!c) throw new NotFoundException('Company not found');

    // Check if sites are linked
    const linkedSites = await this.dbService.db
      .select({ count: sql<number>`count(*)` })
      .from(sites)
      .where(and(eq(sites.tenantId, tenantId), eq(sites.companyId, id), isNull(sites.deletedAt)));

    if (Number(linkedSites[0]?.count || 0) > 0) {
      // Soft-deactivate instead of deleting
      await this.dbService.db
        .update(companies)
        .set({ status: 'inactive', deletedAt: new Date() })
        .where(and(eq(companies.tenantId, tenantId), eq(companies.id, id)));
      return { message: 'Company deactivated because projects are linked to it' };
    }

    await this.dbService.db
      .delete(companies)
      .where(and(eq(companies.tenantId, tenantId), eq(companies.id, id)));

    return { message: 'Company deleted successfully' };
  }

  // ═════════════════════════════════════════════════════════════════════════
  // 12. LETTER TEMPLATES
  // ═════════════════════════════════════════════════════════════════════════

  getLetterMergeFields() {
    return LETTER_MERGE_FIELDS;
  }

  getLetterTemplatePresets() {
    return DEFAULT_LETTER_TEMPLATES;
  }

  async getLetterTemplates(
    tenantId: number,
    filters?: {
      type?: string | undefined;
      siteId?: number | undefined;
      includeInactive?: boolean | undefined;
    },
  ) {
    const conditions = [
      eq(reLetterTemplates.tenantId, tenantId),
      isNull(reLetterTemplates.deletedAt),
    ];

    if (filters?.type && filters.type !== 'all') {
      conditions.push(eq(reLetterTemplates.type, filters.type as LetterTemplateType));
    }

    if (filters?.siteId) {
      conditions.push(
        or(eq(reLetterTemplates.siteId, filters.siteId), isNull(reLetterTemplates.siteId))!,
      );
    }

    if (!filters?.includeInactive) {
      conditions.push(eq(reLetterTemplates.active, true));
    }

    const rows = await this.dbService.db
      .select({
        id: reLetterTemplates.id,
        uuid: reLetterTemplates.uuid,
        tenantId: reLetterTemplates.tenantId,
        siteId: reLetterTemplates.siteId,
        siteName: sites.name,
        type: reLetterTemplates.type,
        name: reLetterTemplates.name,
        subject: reLetterTemplates.subject,
        bodyHtml: reLetterTemplates.bodyHtml,
        active: reLetterTemplates.active,
        isDefault: reLetterTemplates.isDefault,
        createdBy: reLetterTemplates.createdBy,
        createdAt: reLetterTemplates.createdAt,
        updatedAt: reLetterTemplates.updatedAt,
      })
      .from(reLetterTemplates)
      .leftJoin(sites, eq(reLetterTemplates.siteId, sites.id))
      .where(and(...conditions))
      .orderBy(asc(reLetterTemplates.type), desc(reLetterTemplates.isDefault), asc(reLetterTemplates.id));

    return rows;
  }

  async getLetterTemplateById(tenantId: number, id: number) {
    const [tpl] = await this.dbService.db
      .select()
      .from(reLetterTemplates)
      .where(
        and(
          eq(reLetterTemplates.tenantId, tenantId),
          eq(reLetterTemplates.id, id),
          isNull(reLetterTemplates.deletedAt),
        ),
      );
    if (!tpl) throw new NotFoundException('Letter template not found');
    return tpl;
  }

  async createLetterTemplate(
    tenantId: number,
    data: {
      type: string;
      name: string;
      subject?: string | null;
      bodyHtml?: string | null;
      siteId?: number | null;
      active?: boolean;
      isDefault?: boolean;
    },
    userId?: number,
  ) {
    if (!data.name?.trim()) {
      throw new BadRequestException('Template name is required');
    }
    if (!LETTER_TEMPLATE_TYPES.includes(data.type as LetterTemplateType)) {
      throw new BadRequestException(`Invalid template type: ${data.type}`);
    }

    const isDefault = Boolean(data.isDefault);
    if (isDefault) {
      await this.dbService.db
        .update(reLetterTemplates)
        .set({ isDefault: false })
        .where(
          and(
            eq(reLetterTemplates.tenantId, tenantId),
            eq(reLetterTemplates.type, data.type as LetterTemplateType),
            isNull(reLetterTemplates.deletedAt),
          ),
        );
    }

    const [result] = await this.dbService.db.insert(reLetterTemplates).values({
      uuid: uuidv4(),
      tenantId,
      siteId: data.siteId ? Number(data.siteId) : null,
      type: data.type as LetterTemplateType,
      name: data.name.trim(),
      subject: data.subject?.trim() || null,
      bodyHtml: data.bodyHtml || '',
      active: data.active !== undefined ? Boolean(data.active) : true,
      isDefault,
      createdBy: userId || null,
    });

    return this.getLetterTemplateById(tenantId, result.insertId);
  }

  async updateLetterTemplate(
    tenantId: number,
    id: number,
    data: {
      type?: string;
      name?: string;
      subject?: string | null;
      bodyHtml?: string | null;
      siteId?: number | null;
      active?: boolean;
      isDefault?: boolean;
    },
  ) {
    const existing = await this.getLetterTemplateById(tenantId, id);

    const targetType = (data.type || existing.type) as LetterTemplateType;
    if (data.type && !LETTER_TEMPLATE_TYPES.includes(targetType)) {
      throw new BadRequestException(`Invalid template type: ${data.type}`);
    }

    if (data.isDefault === true) {
      await this.dbService.db
        .update(reLetterTemplates)
        .set({ isDefault: false })
        .where(
          and(
            eq(reLetterTemplates.tenantId, tenantId),
            eq(reLetterTemplates.type, targetType),
            ne(reLetterTemplates.id, id),
            isNull(reLetterTemplates.deletedAt),
          ),
        );
    }

    const updateValues: Record<string, any> = {};
    if (data.type !== undefined) updateValues.type = targetType;
    if (data.name !== undefined) {
      if (!data.name.trim()) throw new BadRequestException('Template name cannot be empty');
      updateValues.name = data.name.trim();
    }
    if (data.subject !== undefined) updateValues.subject = data.subject?.trim() || null;
    if (data.bodyHtml !== undefined) updateValues.bodyHtml = data.bodyHtml;
    if (data.siteId !== undefined) updateValues.siteId = data.siteId ? Number(data.siteId) : null;
    if (data.active !== undefined) updateValues.active = Boolean(data.active);
    if (data.isDefault !== undefined) updateValues.isDefault = Boolean(data.isDefault);

    if (Object.keys(updateValues).length > 0) {
      await this.dbService.db
        .update(reLetterTemplates)
        .set(updateValues)
        .where(and(eq(reLetterTemplates.tenantId, tenantId), eq(reLetterTemplates.id, id)));
    }

    return this.getLetterTemplateById(tenantId, id);
  }

  async duplicateLetterTemplate(tenantId: number, id: number, userId?: number) {
    const existing = await this.getLetterTemplateById(tenantId, id);
    return this.createLetterTemplate(
      tenantId,
      {
        type: existing.type,
        name: `${existing.name} (Copy)`,
        subject: existing.subject,
        bodyHtml: existing.bodyHtml,
        siteId: existing.siteId,
        active: existing.active,
        isDefault: false,
      },
      userId,
    );
  }

  async seedDefaultLetterTemplates(
    tenantId: number,
    userId?: number,
    options?: { types?: string[]; siteId?: number | null },
  ) {
    const targetSiteId = options?.siteId ? Number(options.siteId) : null;
    const scopeCondition = targetSiteId
      ? eq(reLetterTemplates.siteId, targetSiteId)
      : isNull(reLetterTemplates.siteId);

    const existing = await this.dbService.db
      .select({ type: reLetterTemplates.type })
      .from(reLetterTemplates)
      .where(
        and(
          eq(reLetterTemplates.tenantId, tenantId),
          scopeCondition,
          isNull(reLetterTemplates.deletedAt),
        ),
      );

    const existingTypes = new Set(existing.map((e) => e.type));
    const requestedTypes =
      options?.types && options.types.length > 0 ? new Set(options.types) : null;

    const toInsert = DEFAULT_LETTER_TEMPLATES.filter((t) => {
      if (requestedTypes && !requestedTypes.has(t.type)) return false;
      return !existingTypes.has(t.type);
    });

    let seededCount = 0;
    for (const tpl of toInsert) {
      await this.dbService.db.insert(reLetterTemplates).values({
        uuid: uuidv4(),
        tenantId,
        siteId: targetSiteId,
        type: tpl.type,
        name: tpl.name,
        subject: tpl.subject,
        bodyHtml: tpl.bodyHtml,
        active: true,
        isDefault: tpl.isDefault,
        createdBy: userId || null,
      });
      seededCount++;
    }

    const totalConsidered = requestedTypes
      ? DEFAULT_LETTER_TEMPLATES.filter((t) => requestedTypes.has(t.type)).length
      : DEFAULT_LETTER_TEMPLATES.length;

    return {
      seeded: seededCount,
      skipped: Math.max(0, totalConsidered - seededCount),
      message:
        seededCount > 0
          ? `Generated ${seededCount} standard RERA letter template(s). You can now edit or customize any of them.`
          : 'All selected standard template categories already exist for this scope.',
    };
  }

  async deleteLetterTemplate(tenantId: number, id: number) {
    await this.getLetterTemplateById(tenantId, id);
    await this.dbService.db
      .update(reLetterTemplates)
      .set({
        deletedAt: new Date(),
        active: false,
        isDefault: false,
      })
      .where(and(eq(reLetterTemplates.tenantId, tenantId), eq(reLetterTemplates.id, id)));

    return { message: 'Letter template deleted successfully' };
  }
}
