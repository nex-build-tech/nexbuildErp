CREATE TABLE `account_deletion_requests` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`user_id` bigint NOT NULL,
	`reason` varchar(500),
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`reviewed_by_id` bigint,
	`reviewed_at` timestamp,
	`reviewer_note` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `account_deletion_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `account_deletion_requests_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `attendance_regularizations` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`user_id` bigint NOT NULL,
	`site_id` bigint NOT NULL,
	`attendance_date` varchar(10) NOT NULL,
	`requested_in_time` varchar(10),
	`requested_out_time` varchar(10),
	`reason` varchar(150) NOT NULL,
	`remarks` varchar(500),
	`status` enum('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
	`reviewed_by_id` bigint,
	`reviewed_at` timestamp,
	`reviewer_note` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `attendance_regularizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `attendance_regularizations_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `attendance_shifts` (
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
	CONSTRAINT `shift_tenant_code_idx` UNIQUE(`tenant_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `companies` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`code` varchar(50) NOT NULL,
	`name` varchar(255) NOT NULL,
	`legal_name` varchar(255),
	`cin` varchar(25),
	`gstin` varchar(15),
	`pan` varchar(10),
	`address` text,
	`city` varchar(100) DEFAULT 'Mumbai',
	`state_code` varchar(2) DEFAULT '27',
	`pincode` varchar(10),
	`email` varchar(150),
	`phone` varchar(20),
	`bank_name` varchar(100),
	`bank_account_no` varchar(50),
	`bank_ifsc` varchar(20),
	`bank_branch` varchar(100),
	`logo_url` mediumtext,
	`icon_url` mediumtext,
	`favicon_url` mediumtext,
	`status` enum('active','inactive') NOT NULL DEFAULT 'active',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deleted_at` timestamp,
	CONSTRAINT `companies_id` PRIMARY KEY(`id`),
	CONSTRAINT `companies_uuid_unique` UNIQUE(`uuid`),
	CONSTRAINT `tenant_company_code_idx` UNIQUE(`tenant_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `demo_requests` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`name` varchar(150) NOT NULL,
	`company` varchar(200),
	`contact` varchar(150) NOT NULL,
	`focus` varchar(120) NOT NULL DEFAULT 'Both Construction & Realty',
	`source` varchar(64) NOT NULL DEFAULT 'nexbuild_landing',
	`status` enum('new','contacted','scheduled','closed') NOT NULL DEFAULT 'new',
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `demo_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `geofence_override_requests` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`user_id` bigint NOT NULL,
	`site_id` bigint NOT NULL,
	`punch_type` enum('check_in','check_out') NOT NULL DEFAULT 'check_in',
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`distance_meters` decimal(10,2) NOT NULL,
	`gps_accuracy_meters` decimal(8,2),
	`reason` varchar(500) NOT NULL,
	`status` enum('pending','approved','rejected','used') NOT NULL DEFAULT 'pending',
	`valid_until` timestamp,
	`reviewed_by_id` bigint,
	`reviewed_at` timestamp,
	`reviewer_note` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `geofence_override_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `geofence_override_requests_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `holidays` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`site_id` bigint,
	`holiday_date` varchar(10) NOT NULL,
	`name` varchar(150) NOT NULL,
	`category` varchar(64) NOT NULL DEFAULT 'Public Holiday',
	`applicable_sites_label` varchar(150) NOT NULL DEFAULT 'All Sites',
	`is_paid` boolean NOT NULL DEFAULT true,
	`year` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `holidays_id` PRIMARY KEY(`id`),
	CONSTRAINT `holidays_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `leave_requests` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`user_id` bigint NOT NULL,
	`leave_type_id` bigint NOT NULL,
	`from_date` varchar(10) NOT NULL,
	`to_date` varchar(10) NOT NULL,
	`days_count` decimal(5,1) NOT NULL,
	`half_day_part` varchar(20),
	`reason` varchar(500) NOT NULL,
	`status` enum('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
	`reviewed_by_id` bigint,
	`reviewed_at` timestamp,
	`reviewer_note` varchar(500),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `leave_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `leave_requests_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `leave_types` (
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
	CONSTRAINT `leave_type_tenant_code_idx` UNIQUE(`tenant_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `muster_roll_locks` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tenant_id` bigint NOT NULL,
	`month_key` varchar(7) NOT NULL,
	`site_id` bigint NOT NULL DEFAULT 0,
	`locked_by_id` bigint NOT NULL,
	`locked_at` timestamp NOT NULL DEFAULT (now()),
	`notes` varchar(255),
	CONSTRAINT `muster_roll_locks_id` PRIMARY KEY(`id`),
	CONSTRAINT `muster_lock_unique_idx` UNIQUE(`tenant_id`,`month_key`,`site_id`)
);
--> statement-breakpoint
CREATE TABLE `staff_attendance_logs` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`user_id` bigint NOT NULL,
	`site_id` bigint NOT NULL,
	`punch_type` enum('check_in','check_out') NOT NULL DEFAULT 'check_in',
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`distance_meters` decimal(10,2) NOT NULL,
	`geofence_radius_meters` int NOT NULL,
	`geofence_verified` boolean NOT NULL DEFAULT true,
	`photo_url` varchar(500) NOT NULL,
	`photo_public_id` varchar(255),
	`gps_accuracy_meters` decimal(8,2),
	`gps_captured_at` timestamp,
	`is_mock_location` boolean NOT NULL DEFAULT false,
	`liveness_verified` boolean NOT NULL DEFAULT false,
	`client_request_id` varchar(64),
	`sync_source` varchar(32) NOT NULL DEFAULT 'online',
	`device_id` varchar(128),
	`app_version` varchar(32),
	`integrity_status` varchar(32) NOT NULL DEFAULT 'unverified',
	`remarks` varchar(500),
	`punched_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `staff_attendance_logs_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_attendance_logs_uuid_unique` UNIQUE(`uuid`),
	CONSTRAINT `staff_att_client_req_idx` UNIQUE(`tenant_id`,`user_id`,`client_request_id`)
);
--> statement-breakpoint
CREATE TABLE `tenant_domains` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`hostname` varchar(255) NOT NULL,
	`subdomain` varchar(63),
	`domain_type` enum('subdomain','custom') NOT NULL DEFAULT 'subdomain',
	`is_primary` boolean NOT NULL DEFAULT false,
	`verification_status` enum('pending','verified','failed') NOT NULL DEFAULT 'verified',
	`verification_token` varchar(128),
	`verified_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenant_domains_id` PRIMARY KEY(`id`),
	CONSTRAINT `tenant_domains_uuid_unique` UNIQUE(`uuid`),
	CONSTRAINT `tenant_domains_hostname_idx` UNIQUE(`hostname`)
);
--> statement-breakpoint
CREATE TABLE `user_fcm_tokens` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tenant_id` bigint NOT NULL,
	`user_id` bigint NOT NULL,
	`token` varchar(512) NOT NULL,
	`platform` enum('android','ios','web') NOT NULL DEFAULT 'android',
	`device_id` varchar(128),
	`app_version` varchar(32),
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `user_fcm_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `fcm_user_token_idx` UNIQUE(`tenant_id`,`user_id`,`token`)
);
--> statement-breakpoint
CREATE TABLE `user_shift_assignments` (
	`user_id` bigint NOT NULL,
	`tenant_id` bigint NOT NULL,
	`shift_id` bigint NOT NULL,
	`weekly_off_days` varchar(32),
	`geofence_enforced` boolean NOT NULL DEFAULT true,
	`daily_wage_rate` decimal(10,2) NOT NULL DEFAULT '0.00',
	`overtime_hourly_rate` decimal(10,2) NOT NULL DEFAULT '0.00',
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `user_shift_assignments_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `user_week_off_overrides` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tenant_id` bigint NOT NULL,
	`user_id` bigint NOT NULL,
	`off_date` varchar(10) NOT NULL,
	`override_type` enum('wo','working') NOT NULL DEFAULT 'wo',
	`note` varchar(255),
	`assigned_by_id` bigint NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `user_week_off_overrides_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_wo_override_unique_idx` UNIQUE(`tenant_id`,`user_id`,`off_date`)
);
--> statement-breakpoint
CREATE TABLE `workspace_handoff_tokens` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`token_hash` varchar(128) NOT NULL,
	`super_admin_user_id` bigint NOT NULL,
	`target_tenant_id` bigint NOT NULL,
	`target_user_id` bigint NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_handoff_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `handoff_token_hash_idx` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `re_booking_activities` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`tenant_id` bigint NOT NULL,
	`booking_id` bigint NOT NULL,
	`type` varchar(50) NOT NULL DEFAULT 'note',
	`content` text NOT NULL,
	`performed_by` bigint,
	`performed_by_name` varchar(150),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `re_booking_activities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `re_price_lists` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`site_id` bigint NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`base_rate` decimal(15,2) NOT NULL,
	`floor_rise_rate` decimal(15,2) NOT NULL DEFAULT '0.00',
	`floor_rise_from_floor` int NOT NULL DEFAULT 4,
	`parking_price` decimal(15,2) NOT NULL DEFAULT '0.00',
	`parking_type` enum('open','stilt','podium','basement','tower') NOT NULL DEFAULT 'stilt',
	`parking_gst_pct` decimal(7,4) NOT NULL DEFAULT '5.0000',
	`effective_from` timestamp NOT NULL DEFAULT (now()),
	`effective_to` timestamp,
	`is_active` boolean NOT NULL DEFAULT true,
	`reason` text,
	`applied_to_available_units` boolean NOT NULL DEFAULT false,
	`created_by` bigint,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `re_price_lists_id` PRIMARY KEY(`id`),
	CONSTRAINT `re_price_lists_uuid_unique` UNIQUE(`uuid`)
);
--> statement-breakpoint
CREATE TABLE `re_sales_dropdown_masters` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`uuid` varchar(36) NOT NULL,
	`tenant_id` bigint NOT NULL,
	`category` varchar(50) NOT NULL,
	`code` varchar(50) NOT NULL,
	`name` varchar(100) NOT NULL,
	`description` text,
	`color` varchar(30) DEFAULT 'primary',
	`sequence` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	`is_default` boolean NOT NULL DEFAULT false,
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `re_sales_dropdown_masters_id` PRIMARY KEY(`id`),
	CONSTRAINT `re_sales_dropdown_masters_uuid_unique` UNIQUE(`uuid`),
	CONSTRAINT `re_sales_dm_uniq_idx` UNIQUE(`tenant_id`,`category`,`code`)
);
--> statement-breakpoint
ALTER TABLE `stock_balances` DROP INDEX `wh_item_unique_idx`;--> statement-breakpoint
ALTER TABLE `re_project_settings` DROP INDEX `re_project_settings_site_id_unique`;--> statement-breakpoint
ALTER TABLE `re_project_settings` DROP INDEX `re_project_settings_site_idx`;--> statement-breakpoint
ALTER TABLE `sites` MODIFY COLUMN `status` enum('planning','active','inactive','on_hold','completed') NOT NULL DEFAULT 'active';--> statement-breakpoint
ALTER TABLE `re_booking_documents` MODIFY COLUMN `file_url` mediumtext NOT NULL;--> statement-breakpoint
ALTER TABLE `re_parking_slots` MODIFY COLUMN `type` enum('open','stilt','podium','basement','tower') NOT NULL;--> statement-breakpoint
ALTER TABLE `refresh_tokens` ADD `tenant_id` bigint NOT NULL;--> statement-breakpoint
ALTER TABLE `refresh_tokens` ADD `token_lookup_hash` varchar(64);--> statement-breakpoint
ALTER TABLE `sites` ADD `company_id` bigint;--> statement-breakpoint
ALTER TABLE `sites` ADD `latitude` decimal(10,7);--> statement-breakpoint
ALTER TABLE `sites` ADD `longitude` decimal(10,7);--> statement-breakpoint
ALTER TABLE `sites` ADD `geofence_radius` int DEFAULT 200 NOT NULL;--> statement-breakpoint
ALTER TABLE `sites` ADD `max_accuracy_meters` int DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `sites` ADD `shift_id` bigint;--> statement-breakpoint
ALTER TABLE `sites` ADD `allow_offline_punch` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `sites` ADD `allow_for_sale` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `tenants` ADD `max_users` int DEFAULT 25 NOT NULL;--> statement-breakpoint
ALTER TABLE `tenants` ADD `secondary_color` varchar(20);--> statement-breakpoint
ALTER TABLE `tenants` ADD `accent_color` varchar(20);--> statement-breakpoint
ALTER TABLE `tenants` ADD `login_background_url` text;--> statement-breakpoint
ALTER TABLE `tenants` ADD `favicon_url` text;--> statement-breakpoint
ALTER TABLE `tenants` ADD `login_heading` varchar(200);--> statement-breakpoint
ALTER TABLE `users` ADD `profile_completed` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `profile_completed_at` timestamp;--> statement-breakpoint
ALTER TABLE `re_booking_documents` ADD `title` varchar(255);--> statement-breakpoint
ALTER TABLE `re_booking_documents` ADD `verification_status` enum('pending','verified','rejected') DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `re_booking_documents` ADD `verified_by` bigint;--> statement-breakpoint
ALTER TABLE `re_booking_documents` ADD `verified_by_name` varchar(150);--> statement-breakpoint
ALTER TABLE `re_booking_documents` ADD `verified_at` timestamp;--> statement-breakpoint
ALTER TABLE `re_booking_documents` ADD `verification_remarks` text;--> statement-breakpoint
ALTER TABLE `re_letter_templates` ADD `site_id` bigint;--> statement-breakpoint
ALTER TABLE `re_letter_templates` ADD `subject` varchar(255);--> statement-breakpoint
ALTER TABLE `re_letter_templates` ADD `active` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `re_letter_templates` ADD `is_default` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `tenant_id` bigint NOT NULL;--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `company_name` varchar(255);--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `address` text;--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `phone` varchar(50);--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `email` varchar(150);--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `cin` varchar(50);--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `gstin` varchar(30);--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `pan` varchar(20);--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `logo_url` mediumtext;--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `banner_url` mediumtext;--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `images_json` mediumtext;--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD `brochure_url` text;--> statement-breakpoint
ALTER TABLE `stock_balances` ADD CONSTRAINT `wh_item_unique_idx` UNIQUE(`tenant_id`,`warehouse_id`,`item_id`);--> statement-breakpoint
ALTER TABLE `re_project_settings` ADD CONSTRAINT `re_project_settings_tenant_site_idx` UNIQUE(`tenant_id`,`site_id`);--> statement-breakpoint
CREATE INDEX `acct_del_tenant_user_idx` ON `account_deletion_requests` (`tenant_id`,`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `acct_del_tenant_status_idx` ON `account_deletion_requests` (`tenant_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `att_reg_tenant_user_idx` ON `attendance_regularizations` (`tenant_id`,`user_id`,`attendance_date`);--> statement-breakpoint
CREATE INDEX `shift_tenant_idx` ON `attendance_shifts` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `company_tenant_idx` ON `companies` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `demo_requests_status_idx` ON `demo_requests` (`status`);--> statement-breakpoint
CREATE INDEX `demo_requests_created_idx` ON `demo_requests` (`created_at`);--> statement-breakpoint
CREATE INDEX `geo_ovr_tenant_user_idx` ON `geofence_override_requests` (`tenant_id`,`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `holiday_tenant_year_idx` ON `holidays` (`tenant_id`,`year`,`holiday_date`);--> statement-breakpoint
CREATE INDEX `leave_req_tenant_user_idx` ON `leave_requests` (`tenant_id`,`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `leave_req_dates_idx` ON `leave_requests` (`tenant_id`,`from_date`,`to_date`);--> statement-breakpoint
CREATE INDEX `leave_type_tenant_idx` ON `leave_types` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `staff_att_tenant_user_idx` ON `staff_attendance_logs` (`tenant_id`,`user_id`,`punched_at`);--> statement-breakpoint
CREATE INDEX `staff_att_tenant_site_idx` ON `staff_attendance_logs` (`tenant_id`,`site_id`,`punched_at`);--> statement-breakpoint
CREATE INDEX `tenant_domains_tenant_idx` ON `tenant_domains` (`tenant_id`,`is_primary`);--> statement-breakpoint
CREATE INDEX `tenant_domains_subdomain_idx` ON `tenant_domains` (`subdomain`);--> statement-breakpoint
CREATE INDEX `fcm_tenant_user_idx` ON `user_fcm_tokens` (`tenant_id`,`user_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `user_shift_tenant_idx` ON `user_shift_assignments` (`tenant_id`,`shift_id`);--> statement-breakpoint
CREATE INDEX `user_wo_override_tenant_date_idx` ON `user_week_off_overrides` (`tenant_id`,`off_date`);--> statement-breakpoint
CREATE INDEX `handoff_target_tenant_idx` ON `workspace_handoff_tokens` (`target_tenant_id`,`expires_at`);--> statement-breakpoint
CREATE INDEX `re_booking_activities_tenant_idx` ON `re_booking_activities` (`tenant_id`);--> statement-breakpoint
CREATE INDEX `re_booking_activities_booking_idx` ON `re_booking_activities` (`booking_id`);--> statement-breakpoint
CREATE INDEX `re_price_lists_tenant_site_idx` ON `re_price_lists` (`tenant_id`,`site_id`);--> statement-breakpoint
CREATE INDEX `re_price_lists_active_idx` ON `re_price_lists` (`tenant_id`,`site_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `re_sales_dm_cat_idx` ON `re_sales_dropdown_masters` (`tenant_id`,`category`);--> statement-breakpoint
CREATE INDEX `refresh_tenant_lookup_idx` ON `refresh_tokens` (`tenant_id`,`token_lookup_hash`);--> statement-breakpoint
CREATE INDEX `site_company_idx` ON `sites` (`company_id`);--> statement-breakpoint
CREATE INDEX `re_project_settings_tenant_idx` ON `re_project_settings` (`tenant_id`);