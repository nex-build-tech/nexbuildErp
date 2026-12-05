/* Idempotent Super Admin user seed script (runs on production server with plain Node.js) */
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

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
      // ignore
    }
  }
}

if (!dbUrl) {
  dbUrl = 'mysql://root:@localhost:3307/builderp';
}

async function main() {
  const username = (process.env.SUPERADMIN_USERNAME || 'superadmin').trim();
  const password = process.env.SUPERADMIN_PASSWORD || 'superadmin123';
  const email = (process.env.SUPERADMIN_EMAIL || 'superadmin@nexbuilderp.com').trim().toLowerCase();
  const phone = (process.env.SUPERADMIN_PHONE || '+919999900000').trim();
  const fullName = (process.env.SUPERADMIN_FULLNAME || 'Platform Super Administrator').trim();
  const requestedTenantId = process.env.SUPERADMIN_TENANT_ID ? Number(process.env.SUPERADMIN_TENANT_ID) : null;

  const conn = await mysql.createConnection(dbUrl);
  try {
    // 1. Ensure super_admin role exists
    let [roleRows] = await conn.execute(
      'SELECT id FROM roles WHERE code = ? LIMIT 1',
      ['super_admin'],
    );
    if (!roleRows.length) {
      const [res] = await conn.execute(
        'INSERT INTO roles (uuid, code, name, description, is_system) VALUES (?, ?, ?, ?, ?)',
        [
          randomUUID(),
          'super_admin',
          'Platform Super Administrator',
          'Complete SaaS platform control over all tenants, organizations, subscriptions, and palettes',
          1,
        ],
      );
      roleRows = [{ id: res.insertId }];
    }
    const roleId = roleRows[0].id;

    // 2. Resolve tenantId
    let tenantId = requestedTenantId;
    if (!tenantId) {
      const [tRows] = await conn.execute(
        'SELECT id FROM tenants WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1',
      );
      if (tRows.length) {
        tenantId = tRows[0].id;
      } else {
        const [res] = await conn.execute(
          'INSERT INTO tenants (uuid, name, slug, status, plan) VALUES (?, ?, ?, ?, ?)',
          [randomUUID(), 'NexBuild Platform', 'platform', 'active', 'enterprise'],
        );
        tenantId = res.insertId;
      }
    }

    // 3. Create or update user
    const passwordHash = await bcrypt.hash(password, 10);
    const [existingRows] = await conn.execute(
      'SELECT id FROM users WHERE username = ? AND deleted_at IS NULL LIMIT 1',
      [username],
    );

    if (existingRows.length) {
      const userId = existingRows[0].id;
      await conn.execute(
        `UPDATE users
         SET password_hash = ?, role_id = ?, tenant_id = ?, full_name = ?, email = ?, phone = ?, status = 'active', failed_login_attempts = 0, locked_until = NULL, profile_completed = 1, updated_at = NOW()
         WHERE id = ?`,
        [passwordHash, roleId, tenantId, fullName, email, phone, userId],
      );
      console.log(`✅ Updated existing Super Admin user "${username}" (id=${userId}, tenantId=${tenantId}).`);
    } else {
      const [res] = await conn.execute(
        `INSERT INTO users (uuid, tenant_id, role_id, username, password_hash, full_name, email, phone, status, profile_completed, profile_completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, NOW())`,
        [randomUUID(), tenantId, roleId, username, passwordHash, fullName, email, phone],
      );
      console.log(`✅ Created new Super Admin user "${username}" (id=${res.insertId}, tenantId=${tenantId}).`);
    }
  } finally {
    await conn.end();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Failed to seed Super Admin user:', err);
    process.exit(1);
  });
