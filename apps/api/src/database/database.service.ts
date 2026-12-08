import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as mysql from 'mysql2/promise';
import { drizzle, MySql2Database } from 'drizzle-orm/mysql2';
import { randomUUID } from 'crypto';
import * as schema from './schema';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool!: mysql.Pool;
  public db!: MySql2Database<typeof schema>;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const dbUrl = this.configService.get<string>('database.url') || 'mysql://root:@localhost:3307/builderp';
    this.logger.log(`Initializing MySQL connection pool to ${dbUrl.replace(/:[^:@]+@/, ':****@')}...`);

    try {
      this.pool = mysql.createPool({
        uri: dbUrl,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
      });

      this.db = drizzle(this.pool, { schema, mode: 'default' });
      await this.ping();
      await this.ensureSaasFoundationSchema();
      this.logger.log('✅ Database connected successfully (MySQL)');
    } catch (err: unknown) {
      this.logger.warn(`⚠️ Database connection deferred / error: ${(err as Error)?.message ?? err}`);
    }
  }

  /**
   * Idempotently guarantees Phase 1-3 SaaS columns/tables exist even if the API
   * boots before a manual SQL migration or sync script runs.
   */
  private async ensureSaasFoundationSchema(): Promise<void> {
    const conn = await this.pool.getConnection();
    try {
      const [tenantTable] = await conn.query<any[]>("SHOW TABLES LIKE 'tenants'");
      if (tenantTable.length === 0) return;

      const tenantCols: Array<[string, string]> = [
        ['max_users', 'int NOT NULL DEFAULT 25 AFTER `plan`'],
        ['secondary_color', 'varchar(20) NULL AFTER `primary_color`'],
        ['accent_color', 'varchar(20) NULL AFTER `secondary_color`'],
        ['login_background_url', 'text NULL AFTER `logo_url`'],
        ['favicon_url', 'text NULL AFTER `login_background_url`'],
        ['login_heading', 'varchar(200) NULL AFTER `tagline`'],
      ];
      for (const [col, ddl] of tenantCols) {
        const [cols] = await conn.query<any[]>('SHOW COLUMNS FROM `tenants` LIKE ?', [col]);
        if (cols.length === 0) {
          await conn.query(`ALTER TABLE \`tenants\` ADD COLUMN \`${col}\` ${ddl}`);
          this.logger.log(`Auto-synced missing column tenants.${col}`);
        }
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

      const [rtCols] = await conn.query<any[]>("SHOW COLUMNS FROM `refresh_tokens` LIKE 'tenant_id'");
      if (rtCols.length === 0) {
        await conn.query('ALTER TABLE `refresh_tokens` ADD COLUMN `tenant_id` bigint NULL AFTER `id`');
        await conn.query(
          'UPDATE `refresh_tokens` rt INNER JOIN `users` u ON rt.user_id = u.id SET rt.tenant_id = COALESCE(u.tenant_id, 0) WHERE rt.tenant_id IS NULL',
        );
      }
      const [rtHashCols] = await conn.query<any[]>(
        "SHOW COLUMNS FROM `refresh_tokens` LIKE 'token_lookup_hash'",
      );
      if (rtHashCols.length === 0) {
        await conn.query(
          'ALTER TABLE `refresh_tokens` ADD COLUMN `token_lookup_hash` varchar(64) NULL AFTER `token_hash`',
        );
      }

      // Ensure kings has core SaaS modules enabled if rows do not exist yet
      const [kingsRows] = await conn.query<any[]>(
        "SELECT id, slug FROM `tenants` WHERE slug = 'kings' AND deleted_at IS NULL LIMIT 1",
      );
      if (kingsRows.length > 0) {
        const kingsId = kingsRows[0].id;
        for (const modCode of ['REALTY_SALES', 'CONSTRUCTION_ERP', 'ATTENDANCE']) {
          const [modRows] = await conn.query<any[]>(
            'SELECT id FROM `tenant_modules` WHERE tenant_id = ? AND module_code = ? LIMIT 1',
            [kingsId, modCode],
          );
          if (modRows.length === 0) {
            await conn.query(
              'INSERT INTO `tenant_modules` (`tenant_id`, `module_code`, `enabled`) VALUES (?, ?, true)',
              [kingsId, modCode],
            );
          }
        }
        const rootDomain =
          this.configService.get<string>('app.rootDomain') ||
          process.env['ROOT_DOMAIN'] ||
          'nexbuilderp.com';
        const kingsHost = `kings.${rootDomain}`;
        const [domRows] = await conn.query<any[]>(
          'SELECT id FROM `tenant_domains` WHERE hostname = ? LIMIT 1',
          [kingsHost],
        );
        if (domRows.length === 0) {
          await conn.query(
            "INSERT INTO `tenant_domains` (`uuid`, `tenant_id`, `hostname`, `subdomain`, `domain_type`, `is_primary`, `verification_status`, `verified_at`) VALUES (?, ?, ?, 'kings', 'subdomain', true, 'verified', NOW())",
            [randomUUID(), kingsId, kingsHost],
          );
        }
      }
    } catch (err: unknown) {
      this.logger.warn(
        `SaaS startup schema check encountered a non-fatal warning: ${(err as Error)?.message ?? err}`,
      );
    } finally {
      conn.release();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      this.logger.log('Closing MySQL connection pool...');
      await this.pool.end();
    }
  }

  /**
   * Health check query
   */
  async ping(): Promise<void> {
    if (!this.pool) {
      throw new Error('Database connection pool is not initialized');
    }
    const connection = await this.pool.getConnection();
    try {
      await connection.query('SELECT 1');
    } finally {
      connection.release();
    }
  }
}
