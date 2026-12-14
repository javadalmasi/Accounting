<?php
/**
 * Zarnegar REST API for PHP Shared Hosting (cPanel / DirectAdmin)
 * Uses 100% PDO prepared statements + strict input validation + live Digikala Gold18 cURL proxy.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/jdf.php';

$action = isset($_GET['action']) ? trim((string)$_GET['action']) : 'state';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function json_out(array $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function get_full_state(PDO $pdo): array {
    $accounts = $pdo->query('SELECT * FROM accounts ORDER BY id DESC')->fetchAll();
    $transactions = $pdo->query('SELECT * FROM transactions ORDER BY date_jalali DESC, id DESC')->fetchAll();
    $gold = $pdo->query('SELECT * FROM gold_assets ORDER BY id DESC')->fetchAll();
    $debts = $pdo->query('SELECT * FROM debts ORDER BY due_date_jalali ASC, id DESC')->fetchAll();
    $receivables = $pdo->query('SELECT * FROM receivables ORDER BY due_date_jalali ASC, id DESC')->fetchAll();
    $settingsRows = $pdo->query('SELECT setting_key, setting_value FROM settings')->fetchAll();
    $settings = [];
    foreach ($settingsRows as $r) {
        $settings[$r['setting_key']] = $r['setting_value'];
    }
    return [
        'today_jalali' => today_jalali(),
        'accounts' => $accounts,
        'transactions' => $transactions,
        'gold_assets' => $gold,
        'debts' => $debts,
        'receivables' => $receivables,
        'settings' => $settings,
    ];
}

// Live Digikala Wealth 18K Gold Chart Proxy (SSRF-safe allowlist + DigiCDN cookie redirect handling)
if ($action === 'gold_chart') {
    $range = isset($_GET['range']) ? trim((string)$_GET['range']) : 'daily';
    $allowed = [
        'daily'   => 'https://api.digikala.com/wealth/v1/prices/chart/daily/?asset_type=gold18',
        'weekly'  => 'https://api.digikala.com/wealth/v1/prices/chart/weekly/?asset_type=gold18',
        'monthly' => 'https://api.digikala.com/wealth/v1/prices/chart/monthly/?asset_type=gold18',
    ];
    if (!isset($allowed[$range])) {
        json_out(['error' => 'بازه نمودار نامعتبر است.'], 400);
    }

    $pdo = zarnegar_pdo();
    $multRow = $pdo->prepare('SELECT setting_value FROM settings WHERE setting_key = ?');
    $multRow->execute(['digikala_multiplier']);
    $multiplier = (int)($multRow->fetchColumn() ?: 100);

    $ch = curl_init($allowed[$range]);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 4,
        CURLOPT_COOKIEFILE => '', // Enable in-memory cookie jar for DigiCDN 307 redirect
        CURLOPT_TIMEOUT => 10,
        CURLOPT_HTTPHEADER => [
            'Accept: application/json',
            'Origin: https://www.digikala.com',
            'Referer: https://www.digikala.com/',
        ],
        CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    ]);
    $raw = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    if ($status === 200 && is_array($decoded) && !empty($decoded['buckets'])) {
        $buckets = [];
        foreach ($decoded['buckets'] as $b) {
            $price = (int)$b['price'];
            $buckets[] = [
                'date_time' => (string)$b['date_time'],
                'price' => $price,
                'price_per_gram' => $price * $multiplier,
                'jalali_label' => format_iso_to_jalali((string)$b['date_time'], $range !== 'monthly'),
            ];
        }
        $latest = end($buckets);
        json_out([
            'source' => 'digikala-live',
            'range' => $range,
            'current_price_per_gram' => $latest['price_per_gram'],
            'min_price_per_gram' => ((int)($decoded['min_price'] ?? $latest['price'])) * $multiplier,
            'max_price_per_gram' => ((int)($decoded['max_price'] ?? $latest['price'])) * $multiplier,
            'change_percentage' => (float)($decoded['change_percentage'] ?? 0),
            'trend_direction' => (string)($decoded['trend_direction'] ?? 'FLAT'),
            'buckets' => $buckets,
        ]);
    }

    json_out([
        'source' => 'offline',
        'error' => 'ارتباط با سرویس طلای دیجی‌کالا برقرار نشد.',
        'buckets' => [],
    ], 502);
}

try {
    $pdo = zarnegar_pdo();

    if ($action === 'state' && $method === 'GET') {
        json_out(get_full_state($pdo));
    }

    $body = read_json_body();

    if ($action === 'add_account' && $method === 'POST') {
        $bank = trim((string)($body['bank_name'] ?? ''));
        $title = trim((string)($body['account_title'] ?? ''));
        $accNum = trim((string)($body['account_number'] ?? ''));
        $cardNum = preg_replace('/\D/', '', (string)($body['card_number'] ?? ''));
        $iban = trim((string)($body['iban'] ?? ''));
        $initBal = (int)($body['initial_balance'] ?? 0);
        $date = trim((string)($body['created_at_jalali'] ?? today_jalali()));

        if ($bank === '' || $title === '' || $accNum === '' || strlen($cardNum) !== 16 || $initBal < 0) {
            json_out(['error' => 'اطلاعات حساب بانکی یا شماره کارت ۱۶ رقمی معتبر نیست.'], 400);
        }
        $stmt = $pdo->prepare(
            'INSERT INTO accounts (bank_name, account_title, account_number, card_number, iban, initial_balance, created_at_jalali) VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$bank, $title, $accNum, $cardNum, $iban, $initBal, $date]);
        json_out(get_full_state($pdo), 201);
    }

    if ($action === 'add_transaction' && $method === 'POST') {
        $accId = (int)($body['account_id'] ?? 0);
        $type = ($body['type'] ?? '') === 'deposit' ? 'deposit' : (($body['type'] ?? '') === 'withdrawal' ? 'withdrawal' : '');
        $amount = (int)($body['amount'] ?? 0);
        $cat = trim((string)($body['category'] ?? 'عمومی'));
        $date = trim((string)($body['date_jalali'] ?? today_jalali()));
        $desc = trim((string)($body['description'] ?? ''));

        if ($accId <= 0 || $type === '' || $amount <= 0 || !is_valid_jalali_date($date)) {
            json_out(['error' => 'ورودی تراکنش یا تاریخ شمسی نامعتبر است.'], 400);
        }
        $stmt = $pdo->prepare(
            'INSERT INTO transactions (account_id, type, amount, category, date_jalali, description) VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$accId, $type, $amount, $cat, $date, $desc]);
        json_out(get_full_state($pdo), 201);
    }

    if ($action === 'add_gold' && $method === 'POST') {
        $kind = ($body['kind'] ?? '') === 'online' ? 'online' : (($body['kind'] ?? '') === 'physical' ? 'physical' : '');
        $title = trim((string)($body['title'] ?? ''));
        $source = trim((string)($body['platform_or_source'] ?? ''));
        $weight = (float)($body['weight_grams'] ?? 0);
        $buyPrice = (int)($body['purchase_price_per_gram'] ?? 0);
        $fee = max(0, (int)($body['fee_amount'] ?? 0));
        $date = trim((string)($body['purchase_date_jalali'] ?? today_jalali()));
        $note = trim((string)($body['note'] ?? ''));

        if ($kind === '' || $title === '' || $weight <= 0 || $buyPrice <= 0 || !is_valid_jalali_date($date)) {
            json_out(['error' => 'مشخصات دارایی طلا معتبر نیست.'], 400);
        }
        $stmt = $pdo->prepare(
            'INSERT INTO gold_assets (kind, title, platform_or_source, weight_grams, purchase_price_per_gram, fee_amount, purchase_date_jalali, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$kind, $title, $source, $weight, $buyPrice, $fee, $date, $note]);
        json_out(get_full_state($pdo), 201);
    }

    if (($action === 'add_debt' || $action === 'add_receivable') && $method === 'POST') {
        $table = $action === 'add_debt' ? 'debts' : 'receivables';
        $paidCol = $action === 'add_debt' ? 'paid_amount' : 'received_amount';
        $cp = trim((string)($body['counterparty'] ?? ''));
        $title = trim((string)($body['title'] ?? ''));
        $total = (int)($body['total_amount'] ?? 0);
        $paid = max(0, min($total, (int)($body['settled_amount'] ?? 0)));
        $due = trim((string)($body['due_date_jalali'] ?? ''));
        $note = trim((string)($body['note'] ?? ''));

        if ($cp === '' || $title === '' || $total <= 0 || !is_valid_jalali_date($due)) {
            json_out(['error' => 'اطلاعات بدهی/طلب یا تاریخ سررسید نامعتبر است.'], 400);
        }
        $stmt = $pdo->prepare(
            "INSERT INTO {$table} (counterparty, title, total_amount, {$paidCol}, due_date_jalali, created_date_jalali, note) VALUES (?, ?, ?, ?, ?, ?, ?)"
        );
        $stmt->execute([$cp, $title, $total, $paid, $due, today_jalali(), $note]);
        json_out(get_full_state($pdo), 201);
    }

    if ($action === 'save_settings' && $method === 'POST') {
        $allowedKeys = [
            'khums_date_jalali',
            'previous_khumsed_capital',
            'deductible_living_debts',
            'exempt_assets_amount',
            'base_gold18_price',
            'base_usd_price',
            'current_usd_price',
        ];
        $stmt = $pdo->prepare('REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)');
        foreach ($allowedKeys as $key) {
            if (isset($body[$key])) {
                $stmt->execute([$key, trim((string)$body[$key])]);
            }
        }
        json_out(get_full_state($pdo));
    }

    if ($action === 'delete_item' && $method === 'POST') {
        $allowedTables = ['accounts', 'transactions', 'gold_assets', 'debts', 'receivables'];
        $table = (string)($body['table'] ?? '');
        $id = (int)($body['id'] ?? 0);
        if (!in_array($table, $allowedTables, true) || $id <= 0) {
            json_out(['error' => 'درخواست حذف نامعتبر است.'], 400);
        }
        $stmt = $pdo->prepare("DELETE FROM {$table} WHERE id = ?");
        $stmt->execute([$id]);
        json_out(get_full_state($pdo));
    }

    json_out(['error' => 'عملیات ناشناخته'], 404);
} catch (Throwable $e) {
    json_out(['error' => 'خطای سرور در پردازش درخواست'], 500);
}
