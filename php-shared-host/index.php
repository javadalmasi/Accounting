<?php
/**
 * Zarnegar — Complete Persian Accounting & Wealth Preservation Web App for PHP Shared Hosting
 * Upload all files in this folder to public_html on cPanel / DirectAdmin and open in browser.
 */
declare(strict_types=1);
require_once __DIR__ . '/jdf.php';
$todayJalali = today_jalali();
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>زرنگار — سامانه حسابداری شخصی (نسخه PHP هاست اشتراکی)</title>
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700&display=swap" rel="stylesheet" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js"></script>
  <style>
    body { font-family: 'Vazirmatn', sans-serif; background: #F8F9FA; color: #0F172A; }
    .num { font-variant-numeric: tabular-nums; }
  </style>
</head>
<body class="min-h-screen">
  <div class="max-w-7xl mx-auto px-4 py-6">
    <header class="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
      <div>
        <h1 class="text-xl font-bold text-slate-900">زرنگار — حسابداری شخصی و حفظ ارزش سرمایه</h1>
        <p class="text-xs text-slate-500 mt-1">نسخه آماده PHP + PDO برای هاست اشتراکی · امروز: <?= htmlspecialchars($todayJalali, ENT_QUOTES, 'UTF-8') ?></p>
      </div>
      <div class="flex items-center gap-2 text-xs">
        <button onclick="loadGoldChart('daily')" class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50">طلای روزانه</button>
        <button onclick="loadGoldChart('weekly')" class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50">هفتگی</button>
        <button onclick="loadGoldChart('monthly')" class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50">ماهانه</button>
      </div>
    </header>

    <section id="kpi-grid" class="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6"></section>

    <section class="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <div class="flex items-center justify-between mb-3">
          <h2 class="font-bold text-slate-900 text-sm">نمودار لحظه‌ای طلای ۱۸ عیار (API دیجی‌کالا)</h2>
          <span id="gold-live-price" class="text-sm font-bold text-amber-700 num">در حال دریافت...</span>
        </div>
        <canvas id="goldChart" height="140"></canvas>
      </div>
      <div class="bg-white border border-slate-200 rounded-xl p-5">
        <h2 class="font-bold text-slate-900 text-sm mb-3">مقایسه حفظ ارزش سرمایه در برابر تورم طلا و دلار</h2>
        <canvas id="preservationChart" height="140"></canvas>
      </div>
    </section>

    <section class="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
      <form id="account-form" class="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 class="font-bold text-sm">افزودن حساب بانکی</h3>
        <input name="bank_name" placeholder="نام بانک (مثلاً بانک ملت)" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <input name="account_title" placeholder="عنوان حساب" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <input name="account_number" placeholder="شماره حساب" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <input name="card_number" placeholder="شماره کارت ۱۶ رقمی" required maxlength="16" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <input name="initial_balance" type="number" min="0" placeholder="موجودی اولیه (تومان)" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <button class="w-full py-2 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800">ثبت حساب</button>
      </form>

      <form id="tx-form" class="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 class="font-bold text-sm">ثبت واریز و برداشت</h3>
        <select name="account_id" id="tx-account-select" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"></select>
        <select name="type" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg">
          <option value="deposit">واریز</option>
          <option value="withdrawal">برداشت</option>
        </select>
        <input name="amount" type="number" min="1" placeholder="مبلغ (تومان)" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <input name="date_jalali" value="<?= htmlspecialchars($todayJalali, ENT_QUOTES, 'UTF-8') ?>" placeholder="تاریخ شمسی (1405/09/23)" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <input name="description" placeholder="شرح تراکنش" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <button class="w-full py-2 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800">ثبت تراکنش</button>
      </form>

      <form id="gold-form" class="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 class="font-bold text-sm">ثبت دارایی طلا (آنلاین / فیزیکی)</h3>
        <select name="kind" class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg">
          <option value="online">طلای آنلاین (دیجیتال)</option>
          <option value="physical">طلای فیزیکی</option>
        </select>
        <input name="title" placeholder="عنوان (مثلاً طلای دیجی‌کالا / سکه)" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <input name="platform_or_source" placeholder="پلتفرم یا محل خرید" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <div class="grid grid-cols-2 gap-2">
          <input name="weight_grams" type="number" step="0.001" min="0.001" placeholder="وزن (گرم)" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          <input name="purchase_price_per_gram" type="number" min="1" placeholder="قیمت روز خرید (تومان)" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        </div>
        <input name="purchase_date_jalali" value="<?= htmlspecialchars($todayJalali, ENT_QUOTES, 'UTF-8') ?>" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
        <button class="w-full py-2 text-sm font-semibold rounded-lg bg-amber-700 text-white hover:bg-amber-800">ثبت دارایی طلا</button>
      </form>
    </section>

    <section id="khums-box" class="bg-white border border-slate-200 rounded-xl p-5 mt-6"></section>
  </div>

  <script>
    let state = null;
    let liveGoldPrice = 24734000;
    let goldChartInstance = null;
    let presChartInstance = null;

    const fmt = (n) => Math.round(n).toLocaleString('fa-IR') + ' تومان';

    async function api(action, body = null) {
      const res = await fetch('api.php?action=' + encodeURIComponent(action), body ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      } : {});
      return res.json();
    }

    async function loadGoldChart(range = 'daily') {
      const data = await fetch('api.php?action=gold_chart&range=' + range).then(r => r.json());
      if (data.current_price_per_gram) {
        liveGoldPrice = data.current_price_per_gram;
        document.getElementById('gold-live-price').textContent = fmt(liveGoldPrice) + ' / گرم';
        const ctx = document.getElementById('goldChart').getContext('2d');
        if (goldChartInstance) goldChartInstance.destroy();
        goldChartInstance = new Chart(ctx, {
          type: 'line',
          data: {
            labels: data.buckets.map(b => b.jalali_label),
            datasets: [{
              label: 'طلای ۱۸ عیار (تومان/گرم)',
              data: data.buckets.map(b => b.price_per_gram),
              borderColor: '#B45309',
              backgroundColor: 'rgba(180,83,9,0.08)',
              fill: true,
              tension: 0.3,
              pointRadius: 0
            }]
          },
          options: { plugins: { legend: { display: false } } }
        });
        if (state) render();
      }
    }

    function render() {
      const accounts = state.accounts || [];
      const txs = state.transactions || [];
      const golds = state.gold_assets || [];
      const settings = state.settings || {};

      let cashTotal = 0;
      const select = document.getElementById('tx-account-select');
      select.innerHTML = '';
      accounts.forEach(a => {
        let bal = Number(a.initial_balance);
        txs.forEach(t => { if (Number(t.account_id) === Number(a.id)) bal += (t.type === 'deposit' ? Number(t.amount) : -Number(t.amount)); });
        cashTotal += bal;
        const opt = document.createElement('option');
        opt.value = a.id;
        opt.textContent = `${a.bank_name} — ${a.account_title}`;
        select.appendChild(opt);
      });

      let goldVal = 0, goldCost = 0;
      golds.forEach(g => {
        goldVal += Number(g.weight_grams) * liveGoldPrice;
        goldCost += Number(g.weight_grams) * Number(g.purchase_price_per_gram) + Number(g.fee_amount || 0);
      });
      const preserved = goldVal - goldCost;

      const grossKhums = cashTotal + goldVal;
      const deduct = Number(settings.previous_khumsed_capital || 0) + Number(settings.deductible_living_debts || 0) + Number(settings.exempt_assets_amount || 0);
      const khumsPayable = Math.max(0, Math.round((grossKhums - deduct) * 0.2));

      document.getElementById('kpi-grid').innerHTML = `
        <div class="bg-white border border-slate-200 rounded-xl p-4"><div class="text-xs text-slate-500">موجودی نقد بانکی</div><div class="text-lg font-bold mt-1 num">${fmt(cashTotal)}</div></div>
        <div class="bg-white border border-slate-200 rounded-xl p-4"><div class="text-xs text-slate-500">ارزش روز دارایی طلا</div><div class="text-lg font-bold mt-1 text-amber-700 num">${fmt(goldVal)}</div></div>
        <div class="bg-white border border-slate-200 rounded-xl p-4"><div class="text-xs text-slate-500">جلوگیری از افت ارزش سرمایه</div><div class="text-lg font-bold mt-1 text-emerald-700 num">${fmt(preserved)}</div></div>
        <div class="bg-white border border-slate-200 rounded-xl p-4"><div class="text-xs text-slate-500">خمس قابل پرداخت (۲۰٪)</div><div class="text-lg font-bold mt-1 text-slate-900 num">${fmt(khumsPayable)}</div></div>
      `;

      document.getElementById('khums-box').innerHTML = `
        <h3 class="font-bold text-sm mb-2">خلاصه محاسبه خمس سالانه (${settings.khums_date_jalali || '1405/12/29'})</h3>
        <p class="text-xs text-slate-600">مجموع دارایی‌ها: ${fmt(grossKhums)} · کسورات (سرمایه مخمس و بدهی مؤونه): ${fmt(deduct)} · سهم امام (۱۰٪): ${fmt(khumsPayable / 2)} · سهم سادات (۱۰٪): ${fmt(khumsPayable / 2)}</p>
      `;

      const ctx2 = document.getElementById('preservationChart').getContext('2d');
      if (presChartInstance) presChartInstance.destroy();
      presChartInstance = new Chart(ctx2, {
        type: 'bar',
        data: {
          labels: ['ارزش فعلی سبد (نقد + طلا)', 'اگر کل سرمایه نقد می‌ماند'],
          datasets: [{
            data: [Math.round(cashTotal + goldVal), Math.round(cashTotal + goldCost)],
            backgroundColor: ['#0F766E', '#94A3B8'],
            borderRadius: 6
          }]
        },
        options: { plugins: { legend: { display: false } } }
      });
    }

    ['account-form', 'tx-form', 'gold-form'].forEach((id) => {
      const actionMap = { 'account-form': 'add_account', 'tx-form': 'add_transaction', 'gold-form': 'add_gold' };
      document.getElementById(id).addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        state = await api(actionMap[id], fd);
        e.target.reset();
        render();
      });
    });

    (async () => {
      state = await api('state');
      render();
      await loadGoldChart('daily');
    })();
  </script>
</body>
</html>
