-- TruShift Production Stage 1 & 2 Schema Migration
-- Adds anti-spoofing, Cloudinary photo metadata, Shifts, Holidays, Leaves,
-- Regularizations, Geofence Override Requests, Muster Roll Locks, and FCM Tokens.

ALTER TABLE `sites`
  ADD COLUMN `max_accuracy_meters` int NOT NULL DEFAULT 30,
  ADD COLUMN `shift_id` bigint NULL,
  ADD COLUMN `allow_offline_punch` boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE `staff_attendance_logs`
  ADD COLUMN `photo_public_id` varchar(255) NULL,
  ADD COLUMN `gps_accuracy_meters` decimal(8,2) NULL,
  ADD COLUMN `gps_captured_at` timestamp NULL,
  ADD COLUMN `is_mock_location` boolean NOT NULL DEFAULT false,
  ADD COLUMN `liveness_verified` boolean NOT NULL DEFAULT false,
  ADD COLUMN `client_request_id` varchar(64) NULL,
  ADD COLUMN `sync_source` varchar(32) NOT NULL DEFAULT 'online',
  ADD COLUMN `device_id` varchar(128) NULL,
  ADD COLUMN `app_version` varchar(32) NULL,
  ADD COLUMN `integrity_status` varchar(32) NOT NULL DEFAULT 'unverified',
  ADD CONSTRAINT `staff_att_client_req_idx` UNIQUE (`tenant_id`, `user_id`, `client_request_id`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attendance_shifts` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `uuid` varchar(36) NOT NULL,
  `tenant_id` bigint NOT NULL,
  `code` varchar(32) NOT NULL,
  `name` varchar(150) NOT NULL,
  `start_time` varchar(10) NOT NULL DEFAULT '09:00',
  `end_time` varchar(10) NOT NULL DEFAULT '18:00',
  `grace_period_mins` int NOT NULL DEFAULT 15,
  `half_day_after_mins` int NOT NULL DEFAULT 120,
  `min_work_hours_full_day` decimal(4,1) NOT NULL DEFAULT '8.0',
  `min_work_hours_half_day` decimal(4,1) NOT NULL DEFAULT '4.0',
  `weekly_off_day` int NOT NULL DEFAULT 7,
  `is_default` boolean NOT NULL DEFAULT false,
  `status` enum('active','inactive') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `attendance_shifts_id` PRIMARY KEY(`id`),
  CONSTRAINT `attendance_shifts_uuid_unique` UNIQUE(`uuid`),
  INDEX `shift_tenant_idx` (`tenant_id`),
  UNIQUE INDEX `shift_tenant_code_idx` (`tenant_id`, `code`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `user_shift_assignments` (
  `user_id` bigint NOT NULL,
  `tenant_id` bigint NOT NULL,
  `shift_id` bigint NOT NULL,
  `geofence_enforced` boolean NOT NULL DEFAULT true,
  `daily_wage_rate` decimal(10,2) NOT NULL DEFAULT '0.00',
  `overtime_hourly_rate` decimal(10,2) NOT NULL DEFAULT '0.00',
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `user_shift_assignments_pk` PRIMARY KEY(`user_id`),
  INDEX `user_shift_tenant_idx` (`tenant_id`, `shift_id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `holidays` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `uuid` varchar(36) NOT NULL,
  `tenant_id` bigint NOT NULL,
  `site_id` bigint NULL,
  `holiday_date` varchar(10) NOT NULL,
  `name` varchar(150) NOT NULL,
  `category` varchar(64) NOT NULL DEFAULT 'Public Holiday',
  `applicable_sites_label` varchar(150) NOT NULL DEFAULT 'All Sites',
  `is_paid` boolean NOT NULL DEFAULT true,
  `year` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `holidays_id` PRIMARY KEY(`id`),
  CONSTRAINT `holidays_uuid_unique` UNIQUE(`uuid`),
  INDEX `holiday_tenant_year_idx` (`tenant_id`, `year`, `holiday_date`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `leave_types` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `uuid` varchar(36) NOT NULL,
  `tenant_id` bigint NOT NULL,
  `code` varchar(20) NOT NULL,
  `name` varchar(120) NOT NULL,
  `annual_quota` int NOT NULL DEFAULT 12,
  `carry_forward_max` int NOT NULL DEFAULT 0,
  `is_paid` boolean NOT NULL DEFAULT true,
  `min_notice_days` int NOT NULL DEFAULT 0,
  `requires_approval` boolean NOT NULL DEFAULT true,
  `encashable` boolean NOT NULL DEFAULT false,
  `status` enum('active','inactive') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `leave_types_id` PRIMARY KEY(`id`),
  CONSTRAINT `leave_types_uuid_unique` UNIQUE(`uuid`),
  INDEX `leave_type_tenant_idx` (`tenant_id`),
  UNIQUE INDEX `leave_type_tenant_code_idx` (`tenant_id`, `code`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `leave_requests` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `uuid` varchar(36) NOT NULL,
  `tenant_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `leave_type_id` bigint NOT NULL,
  `from_date` varchar(10) NOT NULL,
  `to_date` varchar(10) NOT NULL,
  `days_count` decimal(5,1) NOT NULL,
  `half_day_part` varchar(20) NULL,
  `reason` varchar(500) NOT NULL,
  `status` enum('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  `reviewed_by_id` bigint NULL,
  `reviewed_at` timestamp NULL,
  `reviewer_note` varchar(500) NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `leave_requests_id` PRIMARY KEY(`id`),
  CONSTRAINT `leave_requests_uuid_unique` UNIQUE(`uuid`),
  INDEX `leave_req_tenant_user_idx` (`tenant_id`, `user_id`, `status`),
  INDEX `leave_req_dates_idx` (`tenant_id`, `from_date`, `to_date`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `attendance_regularizations` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `uuid` varchar(36) NOT NULL,
  `tenant_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `site_id` bigint NOT NULL,
  `attendance_date` varchar(10) NOT NULL,
  `requested_in_time` varchar(10) NULL,
  `requested_out_time` varchar(10) NULL,
  `reason` varchar(150) NOT NULL,
  `remarks` varchar(500) NULL,
  `status` enum('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
  `reviewed_by_id` bigint NULL,
  `reviewed_at` timestamp NULL,
  `reviewer_note` varchar(500) NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `attendance_regularizations_id` PRIMARY KEY(`id`),
  CONSTRAINT `attendance_regularizations_uuid_unique` UNIQUE(`uuid`),
  INDEX `att_reg_tenant_user_idx` (`tenant_id`, `user_id`, `attendance_date`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `geofence_override_requests` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `uuid` varchar(36) NOT NULL,
  `tenant_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `site_id` bigint NOT NULL,
  `punch_type` enum('check_in','check_out') NOT NULL DEFAULT 'check_in',
  `latitude` decimal(10,7) NOT NULL,
  `longitude` decimal(10,7) NOT NULL,
  `distance_meters` decimal(10,2) NOT NULL,
  `gps_accuracy_meters` decimal(8,2) NULL,
  `reason` varchar(500) NOT NULL,
  `status` enum('pending','approved','rejected','used') NOT NULL DEFAULT 'pending',
  `valid_until` timestamp NULL,
  `reviewed_by_id` bigint NULL,
  `reviewed_at` timestamp NULL,
  `reviewer_note` varchar(500) NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `geofence_override_requests_id` PRIMARY KEY(`id`),
  CONSTRAINT `geofence_override_requests_uuid_unique` UNIQUE(`uuid`),
  INDEX `geo_ovr_tenant_user_idx` (`tenant_id`, `user_id`, `status`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `muster_roll_locks` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `tenant_id` bigint NOT NULL,
  `month_key` varchar(7) NOT NULL,
  `site_id` bigint NOT NULL DEFAULT 0,
  `locked_by_id` bigint NOT NULL,
  `locked_at` timestamp NOT NULL DEFAULT (now()),
  `notes` varchar(255) NULL,
  CONSTRAINT `muster_roll_locks_id` PRIMARY KEY(`id`),
  UNIQUE INDEX `muster_lock_unique_idx` (`tenant_id`, `month_key`, `site_id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `user_fcm_tokens` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `tenant_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `token` varchar(512) NOT NULL,
  `platform` enum('android','ios','web') NOT NULL DEFAULT 'android',
  `device_id` varchar(128) NULL,
  `app_version` varchar(32) NULL,
  `is_active` boolean NOT NULL DEFAULT true,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `user_fcm_tokens_id` PRIMARY KEY(`id`),
  INDEX `fcm_tenant_user_idx` (`tenant_id`, `user_id`, `is_active`),
  UNIQUE INDEX `fcm_user_token_idx` (`user_id`, `token`)
);
