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

async function ensureIndex(conn, table, indexName, ddl) {
  const [rows] = await conn.query(`SHOW INDEX FROM \`${table}\` WHERE Key_name = ?`, [indexName]);
  if (rows.length === 0) {
    await conn.query(`ALTER TABLE \`${table}\` ADD ${ddl}`);
    return `${table}.${indexName}`;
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
    const [tenantRows] = await conn.query('SELECT id FROM `tenants` WHERE deleted_at IS NULL');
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
