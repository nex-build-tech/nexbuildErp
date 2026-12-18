/* Idempotent schema sync for TruShift Stage 1 & 2 (safe for fresh or partially migrated MySQL DBs) */
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { createRequire } = require('module');

const apiDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(apiDir, '..', '..');

function readDatabaseUrlFromEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return '';
  const envText = fs.readFileSync(filePath, 'utf8');
  const dbLine = envText.split(/\r?\n/).find((l) => l.startsWith('DATABASE_URL='));
  if (!dbLine) return '';
  return dbLine.slice('DATABASE_URL='.length).trim().replace(/^['"]|['"]$/g, '');
}

let dbUrl =
  process.env.DATABASE_URL ||
  readDatabaseUrlFromEnvFile(path.join(apiDir, '.env')) ||
  readDatabaseUrlFromEnvFile(path.join(rootDir, '.env'));

if (!dbUrl) {
  const ecoPath = path.join(rootDir, 'ecosystem.config.cjs');
  if (fs.existsSync(ecoPath)) {
    try {
      const eco = require(ecoPath);
      const appsList = Array.isArray(eco?.apps) ? eco.apps : [];
      for (const a of appsList) {
        dbUrl = a?.env_production?.DATABASE_URL || a?.env?.DATABASE_URL || '';
        if (dbUrl) break;
      }
    } catch {
      // Ignore ecosystem parse fallback failure
    }
  }
}

if (!dbUrl) {
  console.error('DATABASE_URL is not set and could not be resolved from .env or ecosystem.config.cjs.');
  process.exit(1);
}

const apiRequire = createRequire(path.join(apiDir, 'package.json'));
const mysql = apiRequire('mysql2/promise');

async function ensureColumn(conn, table, column, ddl) {
  const [rows] = await conn.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]);
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${ddl}`);
    return `${table}.${column}`;
  }
  return null;
}

async function tableExists(conn, table) {
  const [rows] = await conn.query('SHOW TABLES LIKE ?', [table]);
  return rows.length > 0;
}

async function getIndexColumns(conn, table, indexName) {
  const [rows] = await conn.query(
    `SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`,
    [indexName],
  );
  return rows
    .slice()
    .sort((a, b) => Number(a.Seq_in_index) - Number(b.Seq_in_index))
    .map((r) => String(r.Column_name));
}

async function ensureIndex(conn, table, indexName, ddl) {
  const [rows] = await conn.query(`SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`, [indexName]);
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD ${ddl}`);
    return `${table}.${indexName}`;
  }
  return null;
}

async function ensureExactIndex(conn, table, indexName, expectedColumns, ddl) {
  const cols = await getIndexColumns(conn, table, indexName);
  if (cols.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD ${ddl}`);
    return `${table}.${indexName}`;
  }
  if (cols.join(',') !== expectedColumns.join(',')) {
    await conn.query(`ALTER TABLE \`${table}\` DROP INDEX \`${indexName}\`, ADD ${ddl}`);
    return `${table}.${indexName}(widened)`;
  }
  return null;
}

async function ensureNotNullBigint(conn, table, column) {
  const [cols] = await conn.query(`SHOW COLUMNS FROM \`${table}\` LIKE ?`, [column]);
  if (cols.length > 0 && cols[0].Null === 'YES') {
    const [nullRows] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM \`${table}\` WHERE \`${column}\` IS NULL`,
    );
    if (Number(nullRows[0]?.cnt || 0) === 0) {
      await conn.query(`ALTER TABLE \`${table}\` MODIFY COLUMN \`${column}\` bigint NOT NULL`);
      return `${table}.${column}(NOT NULL)`;
    }
  }
  return null;
}

async function main() {
  const conn = await mysql.createConnection(dbUrl);
  const applied = [];

  try {
    const colChecks = [
      ['tenants', 'max_users', 'int NOT NULL DEFAULT 25 AFTER `plan`'],
      ['users', 'profile_completed', 'boolean NOT NULL DEFAULT false'],
      ['users', 'profile_completed_at', 'timestamp NULL'],
      ['sites', 'latitude', 'decimal(10,7) NULL'],
      ['sites', 'longitude', 'decimal(10,7) NULL'],
      ['sites', 'geofence_radius', 'int NOT NULL DEFAULT 200'],
      ['sites', 'max_accuracy_meters', 'int NOT NULL DEFAULT 30'],
      ['sites', 'shift_id', 'bigint NULL'],
      ['sites', 'allow_offline_punch', 'boolean NOT NULL DEFAULT false'],
    ];

    for (const [table, col, ddl] of colChecks) {
      const res = await ensureColumn(conn, table, col, ddl);
      if (res) applied.push(res);
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`staff_attendance_logs\` (
        \`id\` bigint AUTO_INCREMENT NOT NULL,
        \`uuid\` varchar(36) NOT NULL,
        \`tenant_id\` bigint NOT NULL,
        \`user_id\` bigint NOT NULL,
        \`site_id\` bigint NOT NULL,
        \`punch_type\` enum('check_in','check_out') NOT NULL DEFAULT 'check_in',
        \`latitude\` decimal(10,7) NOT NULL,
        \`longitude\` decimal(10,7) NOT NULL,
        \`distance_meters\` decimal(10,2) NOT NULL,
        \`geofence_radius_meters\` int NOT NULL,
        \`geofence_verified\` boolean NOT NULL DEFAULT true,
        \`photo_url\` varchar(500) NOT NULL,
        \`remarks\` varchar(500) NULL,
        \`punched_at\` timestamp NOT NULL DEFAULT (now()),
        \`created_at\` timestamp NOT NULL DEFAULT (now()),
        CONSTRAINT \`staff_attendance_logs_id\` PRIMARY KEY(\`id\`),
        CONSTRAINT \`staff_attendance_logs_uuid_unique\` UNIQUE(\`uuid\`),
        INDEX \`staff_att_tenant_user_idx\` (\`tenant_id\`, \`user_id\`, \`punched_at\`),
        INDEX \`staff_att_tenant_site_idx\` (\`tenant_id\`, \`site_id\`, \`punched_at\`)
      );
    `);

    const attCols = [
      ['photo_public_id', 'varchar(255) NULL'],
      ['gps_accuracy_meters', 'decimal(8,2) NULL'],
      ['gps_captured_at', 'timestamp NULL'],
      ['is_mock_location', 'boolean NOT NULL DEFAULT false'],
      ['liveness_verified', 'boolean NOT NULL DEFAULT false'],
      ['client_request_id', 'varchar(64) NULL'],
      ['sync_source', "varchar(32) NOT NULL DEFAULT 'online'"],
      ['device_id', 'varchar(128) NULL'],
      ['app_version', 'varchar(32) NULL'],
      ['integrity_status', "varchar(32) NOT NULL DEFAULT 'unverified'"],
    ];

    for (const [col, ddl] of attCols) {
      const res = await ensureColumn(conn, 'staff_attendance_logs', col, ddl);
      if (res) applied.push(res);
    }

    const idxRes = await ensureIndex(
      conn,
      'staff_attendance_logs',
      'staff_att_client_req_idx',
      'CONSTRAINT `staff_att_client_req_idx` UNIQUE (`tenant_id`, `user_id`, `client_request_id`)',
    );
    if (idxRes) applied.push(idxRes);

    const migrationSql = fs.readFileSync(
      path.join(apiDir, 'drizzle', '0007_trushift_production.sql'),
      'utf8',
    );
    const createStatements = migrationSql
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter((s) => /^CREATE TABLE/i.test(s));

    for (const stmt of createStatements) {
      await conn.query(stmt);
    }

    const woColRes = await ensureColumn(
      conn,
      'user_shift_assignments',
      'weekly_off_days',
      'varchar(32) NULL AFTER `shift_id`',
    );
    if (woColRes) applied.push(woColRes);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`user_week_off_overrides\` (
        \`id\` bigint AUTO_INCREMENT NOT NULL,
        \`tenant_id\` bigint NOT NULL,
        \`user_id\` bigint NOT NULL,
        \`off_date\` varchar(10) NOT NULL,
        \`override_type\` enum('wo','working') NOT NULL DEFAULT 'wo',
        \`note\` varchar(255) NULL,
        \`assigned_by_id\` bigint NOT NULL,
        \`created_at\` timestamp NOT NULL DEFAULT (now()),
        \`updated_at\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`user_week_off_overrides_id\` PRIMARY KEY(\`id\`),
        UNIQUE INDEX \`user_wo_override_unique_idx\` (\`tenant_id\`, \`user_id\`, \`off_date\`),
        INDEX \`user_wo_override_tenant_date_idx\` (\`tenant_id\`, \`off_date\`)
      );
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`account_deletion_requests\` (
        \`id\` bigint AUTO_INCREMENT NOT NULL,
        \`uuid\` varchar(36) NOT NULL,
        \`tenant_id\` bigint NOT NULL,
        \`user_id\` bigint NOT NULL,
        \`reason\` varchar(500) NULL,
        \`status\` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
        \`reviewed_by_id\` bigint NULL,
        \`reviewed_at\` timestamp NULL,
        \`reviewer_note\` varchar(500) NULL,
        \`created_at\` timestamp NOT NULL DEFAULT (now()),
        \`updated_at\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`account_deletion_requests_id\` PRIMARY KEY(\`id\`),
        CONSTRAINT \`account_deletion_requests_uuid_unique\` UNIQUE(\`uuid\`),
        INDEX \`acct_del_tenant_user_idx\` (\`tenant_id\`, \`user_id\`, \`status\`),
        INDEX \`acct_del_tenant_status_idx\` (\`tenant_id\`, \`status\`, \`created_at\`)
      );
    `);

    const sharedPermsPath = path.resolve(apiDir, '..', '..', 'packages', 'shared', 'dist', 'permissions', 'index.js');
    if (fs.existsSync(sharedPermsPath)) {
      const sharedPerms = require(sharedPermsPath);
      let permCount = 0;
      for (const code of Object.values(sharedPerms.PERMISSIONS || {})) {
        const parts = String(code).split(/[.:]/);
        const mod = parts[0] || 'general';
        const act = parts.slice(1).join('.') || 'access';
        const [r] = await conn.query(
          "INSERT INTO `permissions` (`code`, `module`, `action`, `description`) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE `module` = IF(`action` = 'access', VALUES(`module`), `module`), `description` = IF(`action` = 'access', VALUES(`description`), `description`), `action` = IF(`action` = 'access', VALUES(`action`), `action`)",
          [code, mod, act, `${mod} ${act}`],
        );
        if (r.affectedRows === 1) permCount += 1;
      }
      if (permCount > 0) applied.push(`permissions(+${permCount})`);
    }

    // Ensure every tenant has the Employee operational role available
    const [tenantRows] = await conn.query('SELECT id, slug FROM `tenants` WHERE deleted_at IS NULL');
    let employeeRolesAdded = 0;
    for (const t of tenantRows) {
      const [existingEmp] = await conn.query(
        "SELECT id FROM `roles` WHERE tenant_id = ? AND LOWER(code) = 'employee' LIMIT 1",
        [t.id],
      );
      if (existingEmp.length === 0) {
        await conn.query(
          'INSERT INTO `roles` (`uuid`, `tenant_id`, `name`, `code`, `description`, `is_system`) VALUES (?, ?, ?, ?, ?, ?)',
          [
            randomUUID(),
            t.id,
            'Employee',
            'employee',
            'General field & office employee with TruShift attendance and self-service access',
            true,
          ],
        );
        employeeRolesAdded += 1;
      }
    }
    if (employeeRolesAdded > 0) applied.push(`roles.employee(+${employeeRolesAdded})`);

    // ── PHASE 1 MULTI-TENANT SAAS FOUNDATION ─────────────────────────────────
    const tenantBrandingCols = [
      ['attendance_shifts', 'attendance_mode', "enum('shift_wise','free') NOT NULL DEFAULT 'shift_wise' AFTER `weekly_off_day`"],
      ['user_shift_assignments', 'attendance_mode', "enum('shift_wise','free') NULL AFTER `shift_id`"],
      ['tenants', 'secondary_color', 'varchar(20) NULL AFTER `primary_color`'],
      ['tenants', 'accent_color', 'varchar(20) NULL AFTER `secondary_color`'],
      ['tenants', 'login_background_url', 'text NULL AFTER `logo_url`'],
      ['tenants', 'favicon_url', 'text NULL AFTER `login_background_url`'],
      ['tenants', 'login_heading', 'varchar(200) NULL AFTER `tagline`'],
    ];
    for (const [table, col, ddl] of tenantBrandingCols) {
      const res = await ensureColumn(conn, table, col, ddl);
      if (res) applied.push(res);
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`tenant_domains\` (
        \`id\` bigint AUTO_INCREMENT NOT NULL,
        \`uuid\` varchar(36) NOT NULL,
        \`tenant_id\` bigint NOT NULL,
        \`hostname\` varchar(255) NOT NULL,
        \`subdomain\` varchar(63) NULL,
        \`domain_type\` enum('subdomain','custom') NOT NULL DEFAULT 'subdomain',
        \`is_primary\` boolean NOT NULL DEFAULT false,
        \`verification_status\` enum('pending','verified','failed') NOT NULL DEFAULT 'verified',
        \`verification_token\` varchar(128) NULL,
        \`verified_at\` timestamp NULL,
        \`created_at\` timestamp NOT NULL DEFAULT (now()),
        \`updated_at\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`tenant_domains_id\` PRIMARY KEY(\`id\`),
        CONSTRAINT \`tenant_domains_uuid_unique\` UNIQUE(\`uuid\`),
        UNIQUE INDEX \`tenant_domains_hostname_idx\` (\`hostname\`),
        INDEX \`tenant_domains_tenant_idx\` (\`tenant_id\`, \`is_primary\`),
        INDEX \`tenant_domains_subdomain_idx\` (\`subdomain\`)
      );
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`workspace_handoff_tokens\` (
        \`id\` bigint AUTO_INCREMENT NOT NULL,
        \`token_hash\` varchar(128) NOT NULL,
        \`super_admin_user_id\` bigint NOT NULL,
        \`target_tenant_id\` bigint NOT NULL,
        \`target_user_id\` bigint NOT NULL,
        \`expires_at\` timestamp NOT NULL,
        \`used_at\` timestamp NULL,
        \`created_at\` timestamp NOT NULL DEFAULT (now()),
        CONSTRAINT \`workspace_handoff_tokens_id\` PRIMARY KEY(\`id\`),
        UNIQUE INDEX \`handoff_token_hash_idx\` (\`token_hash\`),
        INDEX \`handoff_target_tenant_idx\` (\`target_tenant_id\`, \`expires_at\`)
      );
    `);

    if (await tableExists(conn, 'refresh_tokens')) {
      const rtTenantCol = await ensureColumn(conn, 'refresh_tokens', 'tenant_id', 'bigint NULL AFTER `id`');
      if (rtTenantCol) applied.push(rtTenantCol);
      const rtLookupCol = await ensureColumn(
        conn,
        'refresh_tokens',
        'token_lookup_hash',
        'varchar(64) NULL AFTER `token_hash`',
      );
      if (rtLookupCol) applied.push(rtLookupCol);

      await conn.query(
        'UPDATE `refresh_tokens` rt INNER JOIN `users` u ON rt.user_id = u.id SET rt.tenant_id = COALESCE(u.tenant_id, 0) WHERE rt.tenant_id IS NULL',
      );
      await conn.query('DELETE FROM `refresh_tokens` WHERE `tenant_id` IS NULL');
      const rtNotNull = await ensureNotNullBigint(conn, 'refresh_tokens', 'tenant_id');
      if (rtNotNull) applied.push(rtNotNull);

      const rtIdx = await ensureIndex(
        conn,
        'refresh_tokens',
        'refresh_tenant_lookup_idx',
        'INDEX `refresh_tenant_lookup_idx` (`tenant_id`, `token_lookup_hash`)',
      );
      if (rtIdx) applied.push(rtIdx);
    }

    if (await tableExists(conn, 'stock_balances')) {
      const sbIdx = await ensureExactIndex(
        conn,
        'stock_balances',
        'wh_item_unique_idx',
        ['tenant_id', 'warehouse_id', 'item_id'],
        'UNIQUE INDEX `wh_item_unique_idx` (`tenant_id`, `warehouse_id`, `item_id`)',
      );
      if (sbIdx) applied.push(sbIdx);
    }

    if (await tableExists(conn, 'user_fcm_tokens')) {
      const fcmIdx = await ensureExactIndex(
        conn,
        'user_fcm_tokens',
        'fcm_user_token_idx',
        ['tenant_id', 'user_id', 'token'],
        'UNIQUE INDEX `fcm_user_token_idx` (`tenant_id`, `user_id`, `token`)',
      );
      if (fcmIdx) applied.push(fcmIdx);
    }

    if (await tableExists(conn, 're_project_settings')) {
      const rpsCol = await ensureColumn(conn, 're_project_settings', 'tenant_id', 'bigint NULL AFTER `uuid`');
      if (rpsCol) applied.push(rpsCol);

      await conn.query(
        'UPDATE `re_project_settings` rps INNER JOIN `sites` s ON rps.site_id = s.id SET rps.tenant_id = s.tenant_id WHERE rps.tenant_id IS NULL',
      );
      const rpsNotNull = await ensureNotNullBigint(conn, 're_project_settings', 'tenant_id');
      if (rpsNotNull) applied.push(rpsNotNull);

      // Drop legacy single-column unique indexes on site_id before applying (tenant_id, site_id)
      const [rpsIndexes] = await conn.query(
        'SHOW INDEX FROM `re_project_settings` WHERE Non_unique = 0',
      );
      rpsIndexes.sort((a, b) =>
        String(a.Key_name).localeCompare(String(b.Key_name)) ||
        Number(a.Seq_in_index) - Number(b.Seq_in_index),
      );
      const colsByKey = new Map();
      for (const row of rpsIndexes) {
        const key = String(row.Key_name);
        if (key === 'PRIMARY') continue;
        const arr = colsByKey.get(key) || [];
        arr.push(String(row.Column_name));
        colsByKey.set(key, arr);
      }
      for (const [keyName, cols] of colsByKey.entries()) {
        if (cols.length === 1 && cols[0] === 'site_id') {
          await conn.query(`ALTER TABLE \`re_project_settings\` DROP INDEX \`${keyName}\``);
          applied.push(`re_project_settings.-${keyName}`);
        }
      }

      const rpsTenantIdx = await ensureIndex(
        conn,
        're_project_settings',
        're_project_settings_tenant_idx',
        'INDEX `re_project_settings_tenant_idx` (`tenant_id`)',
      );
      if (rpsTenantIdx) applied.push(rpsTenantIdx);

      const rpsTenantSiteIdx = await ensureExactIndex(
        conn,
        're_project_settings',
        're_project_settings_tenant_site_idx',
        ['tenant_id', 'site_id'],
        'UNIQUE INDEX `re_project_settings_tenant_site_idx` (`tenant_id`, `site_id`)',
      );
      if (rpsTenantSiteIdx) applied.push(rpsTenantSiteIdx);
    }

    // Ensure baseline tenant ('kings') has core modules provisioned when missing (never override explicit false)
    let kingsModulesAdded = 0;
    const [kingsRow] = await conn.query(
      "SELECT id FROM `tenants` WHERE slug = 'kings' AND deleted_at IS NULL LIMIT 1",
    );
    if (kingsRow.length > 0 && (await tableExists(conn, 'tenant_modules'))) {
      const kingsId = kingsRow[0].id;
      for (const modCode of ['REALTY_SALES', 'CONSTRUCTION_ERP', 'ATTENDANCE']) {
        const [modRows] = await conn.query(
          'SELECT id FROM `tenant_modules` WHERE tenant_id = ? AND module_code = ? LIMIT 1',
          [kingsId, modCode],
        );
        if (modRows.length === 0) {
          await conn.query(
            'INSERT INTO `tenant_modules` (`tenant_id`, `module_code`, `enabled`) VALUES (?, ?, true)',
            [kingsId, modCode],
          );
          kingsModulesAdded += 1;
        }
      }
    }
    if (kingsModulesAdded > 0) applied.push(`kings.tenant_modules(+${kingsModulesAdded})`);

    // Backfill primary subdomain mappings into tenant_domains for existing tenants
    const rootDomain = String(process.env.ROOT_DOMAIN || 'nexbuilderp.com')
      .toLowerCase()
      .trim()
      .replace(/^\.+/, '');
    let domainsAdded = 0;
    for (const t of tenantRows) {
      const cleanSlug = String(t.slug || '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
      if (!cleanSlug || !rootDomain) continue;
      const hostname = `${cleanSlug}.${rootDomain}`;
      const [existingDom] = await conn.query(
        'SELECT id FROM `tenant_domains` WHERE hostname = ? LIMIT 1',
        [hostname],
      );
      if (existingDom.length === 0) {
        const [hasPrimary] = await conn.query(
          'SELECT id FROM `tenant_domains` WHERE tenant_id = ? AND is_primary = true LIMIT 1',
          [t.id],
        );
        await conn.query(
          "INSERT INTO `tenant_domains` (`uuid`, `tenant_id`, `hostname`, `subdomain`, `domain_type`, `is_primary`, `verification_status`, `verified_at`) VALUES (?, ?, ?, ?, 'subdomain', ?, 'verified', NOW())",
          [randomUUID(), t.id, hostname, cleanSlug, hasPrimary.length === 0],
        );
        domainsAdded += 1;
      }
    }
    if (domainsAdded > 0) applied.push(`tenant_domains(+${domainsAdded})`);

    console.log(
      applied.length > 0
        ? `TruShift DB sync applied: ${applied.join(', ')}`
        : 'TruShift DB schema is already up to date.',
    );
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('TruShift DB sync failed:', err.message || err);
  process.exit(1);
});
