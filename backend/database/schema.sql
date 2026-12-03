-- QueueLess Smart Queue Management System - MySQL 8.0+ Schema
-- Normalized relational schema with foreign keys, unique constraints, and indexes.

CREATE DATABASE IF NOT EXISTS `queueless_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `queueless_db`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `phone` VARCHAR(30) NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role_active` (`role`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `services` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `code` VARCHAR(12) NOT NULL,
  `description` TEXT NOT NULL,
  `average_service_minutes` INT NOT NULL DEFAULT 10,
  `max_daily_tokens` INT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `is_accepting_tokens` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_services_name` (`name`),
  UNIQUE KEY `uq_services_code` (`code`),
  KEY `idx_services_active_accepting` (`is_active`, `is_accepting_tokens`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `queues` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `service_id` BIGINT NOT NULL,
  `operating_date` DATE NOT NULL,
  `status` ENUM('open', 'paused', 'closed') NOT NULL DEFAULT 'open',
  `last_token_seq` INT NOT NULL DEFAULT 0,
  `current_serving_token_id` BIGINT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_queues_service_date` (`service_id`, `operating_date`),
  KEY `idx_queues_date_status` (`operating_date`, `status`),
  CONSTRAINT `fk_queues_service`
    FOREIGN KEY (`service_id`) REFERENCES `services` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `queue_tokens` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `token_uid` CHAR(36) NOT NULL,
  `queue_id` BIGINT NOT NULL,
  `service_id` BIGINT NOT NULL,
  `customer_id` BIGINT NOT NULL,
  `operating_date` DATE NOT NULL,
  `sequence_number` INT NOT NULL,
  `token_number` VARCHAR(32) NOT NULL,
  `status` ENUM('waiting', 'called', 'serving', 'completed', 'skipped', 'cancelled') NOT NULL DEFAULT 'waiting',
  `notes` VARCHAR(500) NULL,
  `estimated_wait_minutes` INT NOT NULL DEFAULT 0,
  `joined_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `called_at` DATETIME NULL,
  `serving_started_at` DATETIME NULL,
  `completed_at` DATETIME NULL,
  `skipped_at` DATETIME NULL,
  `cancelled_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_queue_tokens_uid` (`token_uid`),
  UNIQUE KEY `uq_queue_tokens_queue_seq` (`queue_id`, `sequence_number`),
  UNIQUE KEY `uq_queue_tokens_queue_number` (`queue_id`, `token_number`),
  KEY `idx_queue_tokens_queue_status_seq` (`queue_id`, `status`, `sequence_number`),
  KEY `idx_queue_tokens_customer_status` (`customer_id`, `status`),
  KEY `idx_queue_tokens_operating_date` (`operating_date`),
  CONSTRAINT `fk_queue_tokens_queue`
    FOREIGN KEY (`queue_id`) REFERENCES `queues` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_queue_tokens_service`
    FOREIGN KEY (`service_id`) REFERENCES `services` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_queue_tokens_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_activity_logs` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `admin_id` BIGINT NOT NULL,
  `action` VARCHAR(64) NOT NULL,
  `target_type` VARCHAR(40) NOT NULL,
  `target_id` BIGINT NULL,
  `details` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_logs_admin` (`admin_id`),
  KEY `idx_admin_logs_action` (`action`),
  KEY `idx_admin_logs_created` (`created_at`),
  CONSTRAINT `fk_admin_logs_admin`
    FOREIGN KEY (`admin_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
