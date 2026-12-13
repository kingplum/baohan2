-- Schema MySQL / MariaDB cho Website Bảo Hân Hotel (CloudPanel)
-- Server sẽ tự động tạo các bảng này nếu chưa tồn tại khi khởi chạy,
-- hoặc bạn có thể import trực tiếp tệp này qua phpMyAdmin / mysql CLI.

CREATE TABLE IF NOT EXISTS `hotel_cms_documents` (
  `doc_key` VARCHAR(64) NOT NULL,
  `payload` LONGTEXT NOT NULL,
  `updated_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`doc_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `hotel_bookings` (
  `id` VARCHAR(64) NOT NULL,
  `guest_name` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(64) NOT NULL,
  `room_id` VARCHAR(64) NOT NULL,
  `room_name` VARCHAR(255) NOT NULL,
  `check_in` VARCHAR(32) NOT NULL,
  `check_out` VARCHAR(32) NOT NULL,
  `guests` INT NOT NULL DEFAULT 2,
  `notes` TEXT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  `created_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_hotel_bookings_created_at` (`created_at`),
  KEY `idx_hotel_bookings_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `hotel_admin_auth` (
  `id` VARCHAR(32) NOT NULL,
  `passcode_hash` VARCHAR(255) NOT NULL,
  `updated_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `hotel_admin_profile` (
  `id` VARCHAR(32) NOT NULL,
  `full_name` VARCHAR(255) NOT NULL,
  `role_title` VARCHAR(255) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(64) NOT NULL,
  `avatar_url` MEDIUMTEXT NOT NULL,
  `bio` TEXT NOT NULL,
  `updated_at` VARCHAR(64) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
