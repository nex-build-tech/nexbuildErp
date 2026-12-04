ALTER TABLE `user_shift_assignments` ADD COLUMN `weekly_off_days` varchar(32) NULL AFTER `shift_id`;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `user_week_off_overrides` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `tenant_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `off_date` varchar(10) NOT NULL,
  `override_type` enum('wo','working') NOT NULL DEFAULT 'wo',
  `note` varchar(255) NULL,
  `assigned_by_id` bigint NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `user_week_off_overrides_id` PRIMARY KEY(`id`),
  UNIQUE INDEX `user_wo_override_unique_idx` (`tenant_id`, `user_id`, `off_date`),
  INDEX `user_wo_override_tenant_date_idx` (`tenant_id`, `off_date`)
);
