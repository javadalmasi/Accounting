import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2, Server } from 'lucide-react';
import { formatNumberFa } from '../utils/jalali';

interface PhpFileItem {
  name: string;
  available: boolean;
  sizeBytes: number;
  content: string;
}

export const PhpExportView: React.FC = () => {
  const [files, setFiles] = useState<PhpFileItem[]>([]);
  const [selectedName, setSelectedName] = useState<string>('index.php');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/php-files')
      .then((res) => res.json())
      .then((data: { files?: PhpFileItem[] }) => {
        if (!active) return;
        const list = data.files ?? [];
        setFiles(list);
        if (list.length > 0 && !list.some((f) => f.name === selectedName)) {
          setSelectedName(list[0].name);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentFile = files.find((f) => f.name === selectedName) ?? files[0];

  const handleCopy = async () => {
    if (!currentFile) return;
    try {
      await navigator.clipboard.writeText(currentFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some iframe contexts
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner & Download CTA */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-slate-900">
            <Server className="w-5 h-5 text-amber-700" />
            <h2 className="text-base font-bold">
              بسته کامل PHP 8 آماده نصب روی هاست اشتراکی (cPanel / DirectAdmin)
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            این بسته بدون نیاز به Composer یا Node.js مستقیماً با آپلود در پوشه <code className="font-mono-num bg-slate-100 px-1.5 py-0.5 rounded">public_html</code> اجرا می‌شود. به صورت پیش‌فرض با SQLite بدون تنظیمات کار می‌کند و اسکریپت <code className="font-mono-num bg-slate-100 px-1.5 py-0.5 rounded">database.sql</code> برای اتصال به MySQL/MariaDB و پروکسی cURL زنده API طلای دیجی‌کالا را در خود دارد.
          </p>
        </div>

        <a
          href="/api/download-php-package"
          download="zarnegar-php-shared-host.zip"
          className="h-11 px-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          دانلود فایل ZIP هاست اشتراکی
        </a>
      </section>

      {/* Deployment Quick Steps */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-bold text-amber-700">۰۱. آپلود در هاست اشتراکی</div>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            فایل ZIP را در File Manager هاست cPanel یا DirectAdmin آپلود و Extract کنید. PHP 7.4 یا 8+ کافی است.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-bold text-amber-700">۰۲. پایگاه‌داده SQLite یا MySQL</div>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            بلافاصله با SQLite خودکار و امن بالا می‌آید؛ یا فایل database.sql را در phpMyAdmin ایمپورت و config.php را تنظیم کنید.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-bold text-amber-700">۰۳. اتصال مستقیم به API دیجی‌کالا</div>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            فایل api.php از طریق cURL با مدیریت کوکی ریدایرکت، نمودار روزانه، هفتگی و ماهانه طلای ۱۸ عیار دیجی‌کالا را می‌خواند.
          </p>
        </div>
      </section>

      {/* Source Code Inspector */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {files.map((file) => {
              const active = file.name === currentFile?.name;
              return (
                <button
                  key={file.name}
                  type="button"
                  onClick={() => setSelectedName(file.name)}
                  className={`px-3 py-1.5 text-xs font-mono-num rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {file.name}
                </button>
              );
            })}
          </div>

          {currentFile && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 tabular-nums">
                {formatNumberFa(Math.max(1, Math.round(currentFile.sizeBytes / 1024)), 0)} کیلوبایت
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'کپی شد' : 'کپی کد فایل'}
              </button>
            </div>
          )}
        </div>

        <div className="bg-[#0F172A] text-slate-100 p-5 overflow-x-auto max-h-[540px]" dir="ltr">
          {loading ? (
            <div className="text-xs text-slate-400 py-8 text-center">در حال بارگذاری فایل‌های PHP...</div>
          ) : currentFile ? (
            <pre className="text-xs font-mono-num leading-relaxed whitespace-pre">
              <code>{currentFile.content}</code>
            </pre>
          ) : (
            <div className="text-xs text-slate-400 flex items-center justify-center gap-2 py-8">
              <FileCode2 className="w-4 h-4" />
              فایلی یافت نشد.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
