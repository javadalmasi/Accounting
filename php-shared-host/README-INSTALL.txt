=============================================================
راهنمای نصب سامانه حسابداری «زرنگار» روی هاست اشتراکی (cPanel / DirectAdmin)
=============================================================

پیش‌نیازها:
- PHP نسخه 7.4 یا 8.0 به بالا (با افزونه‌های pdo_sqlite یا pdo_mysql و curl فعال)
- بدون نیاز به Composer، Node.js یا SSH

روش ۱ — راه‌اندازی فوری بدون ساخت دیتابیس (SQLite پیش‌فرض):
1. فایل فشرده zarnegar-php-shared-host.zip را در مسیر public_html (یا یک پوشه دلخواه مثل public_html/accounting) آپلود و Extract کنید.
2. آدرس سایت خود را در مرورگر باز کنید.
3. سیستم به صورت خودکار پوشه storage/ و پایگاه‌داده zarnegar.sqlite را همراه با فایل حفاظتی .htaccess ایجاد می‌کند.

روش ۲ — اتصال به پایگاه‌داده MySQL / MariaDB در cPanel:
1. از بخش MySQL Databases در cPanel یک دیتابیس و کاربر بسازید و دسترسی ALL PRIVILEGES بدهید.
2. وارد phpMyAdmin شوید و فایل database.sql را Import کنید.
3. فایل config.php را باز کرده، مقدار $DB_DRIVER را برابر 'mysql' قرار دهید و نام دیتابیس، نام کاربری و رمز عبور را وارد کنید (یا از طریق متغیرهای محیطی ZARNEGAR_DB_* تنظیم نمایید).

نکته درباره API نمودار طلای دیجی‌کالا:
- فایل api.php به صورت مستقیم از طریق cURL به آدرس‌های زیر متصل می‌شود و ریدایرکت کوکی DigiCDN را به طور خودکار مدیریت می‌کند:
  * https://api.digikala.com/wealth/v1/prices/chart/daily/?asset_type=gold18
  * https://api.digikala.com/wealth/v1/prices/chart/weekly/?asset_type=gold18
  * https://api.digikala.com/wealth/v1/prices/chart/monthly/?asset_type=gold18
- روی هاست‌های اشتراکی ایران اتصال مستقیم و بسیار سریع است.
