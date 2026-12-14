<?php
/**
 * Zarnegar Personal Accounting System — Shared Hosting Configuration
 * Compatible with cPanel & DirectAdmin (PHP 7.4+ / PHP 8.x)
 *
 * Default mode uses SQLite (zero database setup required).
 * To switch to MySQL / MariaDB on cPanel, change $DB_DRIVER to 'mysql'
 * and fill in your cPanel database credentials below or via environment variables.
 */

declare(strict_types=1);

$DB_DRIVER = getenv('ZARNEGAR_DB_DRIVER') ?: 'sqlite'; // 'sqlite' or 'mysql'
$MYSQL_HOST = getenv('ZARNEGAR_DB_HOST') ?: 'localhost';
$MYSQL_NAME = getenv('ZARNEGAR_DB_NAME') ?: 'zarnegar_db';
$MYSQL_USER = getenv('ZARNEGAR_DB_USER') ?: 'root';
$MYSQL_PASS = getenv('ZARNEGAR_DB_PASS') ?: '';

function zarnegar_pdo(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    global $DB_DRIVER, $MYSQL_HOST, $MYSQL_NAME, $MYSQL_USER, $MYSQL_PASS;

    if ($DB_DRIVER === 'mysql') {
        $dsn = "mysql:host={$MYSQL_HOST};dbname={$MYSQL_NAME};charset=utf8mb4";
        $pdo = new PDO($dsn, $MYSQL_USER, $MYSQL_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } else {
        $storageDir = __DIR__ . '/storage';
        if (!is_dir($storageDir)) {
            mkdir($storageDir, 0750, true);
        }
        $htaccessPath = $storageDir . '/.htaccess';
        if (!file_exists($htaccessPath)) {
            file_put_contents($htaccessPath, "Deny from all\n");
        }
        $dbPath = $storageDir . '/zarnegar.sqlite';
        $pdo = new PDO('sqlite:' . $dbPath, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
        $pdo->exec('PRAGMA foreign_keys = ON;');
        zarnegar_init_sqlite_schema($pdo);
    }

    return $pdo;
}

function zarnegar_init_sqlite_schema(PDO $pdo): void {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bank_name TEXT NOT NULL,
            account_title TEXT NOT NULL,
            account_number TEXT NOT NULL,
            card_number TEXT NOT NULL,
            iban TEXT DEFAULT '',
            initial_balance INTEGER NOT NULL DEFAULT 0,
            created_at_jalali TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id INTEGER NOT NULL,
            type TEXT NOT NULL CHECK (type IN ('deposit','withdrawal')),
            amount INTEGER NOT NULL,
            category TEXT NOT NULL,
            date_jalali TEXT NOT NULL,
            description TEXT DEFAULT '',
            FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS gold_assets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            kind TEXT NOT NULL CHECK (kind IN ('online','physical')),
            title TEXT NOT NULL,
            platform_or_source TEXT NOT NULL,
            weight_grams REAL NOT NULL,
            purchase_price_per_gram INTEGER NOT NULL,
            fee_amount INTEGER NOT NULL DEFAULT 0,
            purchase_date_jalali TEXT NOT NULL,
            note TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS debts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            counterparty TEXT NOT NULL,
            title TEXT NOT NULL,
            total_amount INTEGER NOT NULL,
            paid_amount INTEGER NOT NULL DEFAULT 0,
            due_date_jalali TEXT NOT NULL,
            created_date_jalali TEXT NOT NULL,
            settled_date_jalali TEXT DEFAULT '',
            note TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS receivables (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            counterparty TEXT NOT NULL,
            title TEXT NOT NULL,
            total_amount INTEGER NOT NULL,
            received_amount INTEGER NOT NULL DEFAULT 0,
            due_date_jalali TEXT NOT NULL,
            created_date_jalali TEXT NOT NULL,
            settled_date_jalali TEXT DEFAULT '',
            note TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS settings (
            setting_key TEXT PRIMARY KEY,
            setting_value TEXT NOT NULL
        );
    ");

    // Seed default Khums & Inflation settings if empty
    $stmt = $pdo->prepare('INSERT OR IGNORE INTO settings (setting_key, setting_value) VALUES (?, ?)');
    $defaults = [
        'khums_date_jalali' => '1405/12/29',
        'previous_khumsed_capital' => '160000000',
        'deductible_living_debts' => '12000000',
        'exempt_assets_amount' => '25000000',
        'base_gold18_price' => '17400000',
        'base_usd_price' => '128000',
        'current_usd_price' => '178500',
        'digikala_multiplier' => '100',
    ];
    foreach ($defaults as $k => $v) {
        $stmt->execute([$k, $v]);
    }
}
