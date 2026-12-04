ALTER TABLE `tenants` ADD COLUMN `secondary_color` varchar(20) NULL AFTER `primary_color`;
--> statement-breakpoint
ALTER TABLE `tenants` ADD COLUMN `accent_color` varchar(20) NULL AFTER `secondary_color`;
--> statement-breakpoint
ALTER TABLE `tenants` ADD COLUMN `login_background_url` text NULL AFTER `logo_url`;
--> statement-breakpoint
ALTER TABLE `tenants` ADD COLUMN `favicon_url` text NULL AFTER `login_background_url`;
--> statement-breakpoint
ALTER TABLE `tenants` ADD COLUMN `login_heading` varchar(200) NULL AFTER `tagline`;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `tenant_domains` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `uuid` varchar(36) NOT NULL,
  `tenant_id` bigint NOT NULL,
  `hostname` varchar(255) NOT NULL,
  `subdomain` varchar(63) NULL,
  `domain_type` enum('subdomain','custom') NOT NULL DEFAULT 'subdomain',
  `is_primary` boolean NOT NULL DEFAULT false,
  `verification_status` enum('pending','verified','failed') NOT NULL DEFAULT 'verified',
  `verification_token` varchar(128) NULL,
  `verified_at` timestamp NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `tenant_domains_id` PRIMARY KEY(`id`),
  CONSTRAINT `tenant_domains_uuid_unique` UNIQUE(`uuid`),
  UNIQUE INDEX `tenant_domains_hostname_idx` (`hostname`),
  INDEX `tenant_domains_tenant_idx` (`tenant_id`, `is_primary`),
  INDEX `tenant_domains_subdomain_idx` (`subdomain`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `workspace_handoff_tokens` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `token_hash` varchar(128) NOT NULL,
  `super_admin_user_id` bigint NOT NULL,
  `target_tenant_id` bigint NOT NULL,
  `target_user_id` bigint NOT NULL,
  `expires_at` timestamp NOT NULL,
  `used_at` timestamp NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `workspace_handoff_tokens_id` PRIMARY KEY(`id`),
  UNIQUE INDEX `handoff_token_hash_idx` (`token_hash`),
  INDEX `handoff_target_tenant_idx` (`target_tenant_id`, `expires_at`)
);
--> statement-breakpoint
ALTER TABLE `refresh_tokens` ADD COLUMN `tenant_id` bigint NULL AFTER `id`;
--> statement-breakpoint
ALTER TABLE `refresh_tokens` ADD COLUMN `token_lookup_hash` varchar(64) NULL AFTER `token_hash`;
--> statement-breakpoint
UPDATE `refresh_tokens` rt INNER JOIN `users` u ON rt.user_id = u.id SET rt.tenant_id = COALESCE(u.tenant_id, 0) WHERE rt.tenant_id IS NULL;
--> statement-breakpoint
DELETE FROM `refresh_tokens` WHERE `tenant_id` IS NULL;
--> statement-breakpoint
ALTER TABLE `refresh_tokens` MODIFY COLUMN `tenant_id` bigint NOT NULL;
--> statement-breakpoint
ALTER TABLE `refresh_tokens` ADD INDEX `refresh_tenant_lookup_idx` (`tenant_id`, `token_lookup_hash`);
--> statement-breakpoint
ALTER TABLE `stock_balances` DROP INDEX `wh_item_unique_idx`, ADD UNIQUE INDEX `wh_item_unique_idx` (`tenant_id`, `warehouse_id`, `item_id`);
--> statement-breakpoint
ALTER TABLE `user_fcm_tokens` DROP INDEX `fcm_user_token_idx`, ADD UNIQUE INDEX `fcm_user_token_idx` (`tenant_id`, `user_id`, `token`);
--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD COLUMN `tenant_id` bigint NULL AFTER `uuid`;
--> statement-breakpoint
UPDATE `re_project_settings` rps INNER JOIN `sites` s ON rps.site_id = s.id SET rps.tenant_id = s.tenant_id WHERE rps.tenant_id IS NULL;
--> statement-breakpoint
ALTER TABLE `re_project_settings` MODIFY COLUMN `tenant_id` bigint NOT NULL;
--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD INDEX `re_project_settings_tenant_idx` (`tenant_id`);
--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD UNIQUE INDEX `re_project_settings_tenant_site_idx` (`tenant_id`, `site_id`);
