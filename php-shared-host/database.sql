-- Zarnegar Accounting System — MySQL / MariaDB Schema for cPanel Shared Hosting
-- Charset: utf8mb4 for full Persian support

CREATE TABLE IF NOT EXISTS `accounts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `bank_name` VARCHAR(100) NOT NULL,
  `account_title` VARCHAR(120) NOT NULL,
  `account_number` VARCHAR(40) NOT NULL,
  `card_number` VARCHAR(16) NOT NULL,
  `iban` VARCHAR(34) DEFAULT '',
  `initial_balance` BIGINT NOT NULL DEFAULT 0,
  `created_at_jalali` VARCHAR(12) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `transactions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `account_id` INT UNSIGNED NOT NULL,
  `type` ENUM('deposit','withdrawal') NOT NULL,
  `amount` BIGINT NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `date_jalali` VARCHAR(12) NOT NULL,
  `description` VARCHAR(255) DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_tx_account` (`account_id`),
  CONSTRAINT `fk_tx_account` FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `gold_assets` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kind` ENUM('online','physical') NOT NULL,
  `title` VARCHAR(140) NOT NULL,
  `platform_or_source` VARCHAR(120) NOT NULL,
  `weight_grams` DECIMAL(10,3) NOT NULL,
  `purchase_price_per_gram` BIGINT NOT NULL,
  `fee_amount` BIGINT NOT NULL DEFAULT 0,
  `purchase_date_jalali` VARCHAR(12) NOT NULL,
  `note` VARCHAR(255) DEFAULT '',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `debts` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `counterparty` VARCHAR(120) NOT NULL,
  `title` VARCHAR(140) NOT NULL,
  `total_amount` BIGINT NOT NULL,
  `paid_amount` BIGINT NOT NULL DEFAULT 0,
  `due_date_jalali` VARCHAR(12) NOT NULL,
  `created_date_jalali` VARCHAR(12) NOT NULL,
  `settled_date_jalali` VARCHAR(12) DEFAULT '',
  `note` VARCHAR(255) DEFAULT '',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `receivables` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `counterparty` VARCHAR(120) NOT NULL,
  `title` VARCHAR(140) NOT NULL,
  `total_amount` BIGINT NOT NULL,
  `received_amount` BIGINT NOT NULL DEFAULT 0,
  `due_date_jalali` VARCHAR(12) NOT NULL,
  `created_date_jalali` VARCHAR(12) NOT NULL,
  `settled_date_jalali` VARCHAR(12) DEFAULT '',
  `note` VARCHAR(255) DEFAULT '',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `settings` (
  `setting_key` VARCHAR(64) NOT NULL,
  `setting_value` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `settings` (`setting_key`, `setting_value`) VALUES
('khums_date_jalali', '1405/12/29'),
('previous_khumsed_capital', '160000000'),
('deductible_living_debts', '12000000'),
('exempt_assets_amount', '25000000'),
('base_gold18_price', '17400000'),
('base_usd_price', '128000'),
('current_usd_price', '178500'),
('digikala_multiplier', '100');
