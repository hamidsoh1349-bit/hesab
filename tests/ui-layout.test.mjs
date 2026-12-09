/* ============================================================
   تست گارد چیدمان (L-01) — جلوگیری از بازگشت باگ سرریز افقی
   ریشهٔ باگ ۱.۵.۰: ردیف دکمه‌های کارت وام با کلاس .nowrap در گوشی
   از عرض صفحه بیرون می‌زد و کل صفحه به‌صورت افقی بریده می‌شد.
   این تست در سطح سورس (و نسخهٔ inline) تضمین می‌کند:
   ۱) هدر کارت وام از .card-actions (flex-wrap) استفاده می‌کند
   ۲) تعریف CSS کلاس card-actions با flex-wrap:wrap و min-width:0 موجود است
   ۳) دکمهٔ ویرایش وام + اکشن آن + جدول ویرایش اقساط حذف نشده‌اند
   ۴) نسخهٔ inline داخل index.html با سورس هم‌گاه است (build_inline فراموش نشود)
   اجرا: node --test tests/
   ============================================================ */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const feats = readFileSync(path.join(root, 'app.features.js'), 'utf8');
const css = readFileSync(path.join(root, 'app.features.css'), 'utf8');
const index = readFileSync(path.join(root, 'index.html'), 'utf8');

test('L-01: ردیف دکمه‌های کارت وام با card-actions می‌شکند (نه nowrap)', () => {
  const from = feats.indexOf('function loanCard');
  const to = feats.indexOf('function loanModal');
  assert.ok(from > -1 && to > from, 'بخش loanCard پیدا شد');
  const loanCardSrc = feats.slice(from, to);
  assert.ok(loanCardSrc.includes('class="card-actions"'), 'کلاس card-actions روی ردیف دکمه‌ها');
  assert.ok(!/class="nowrap"><button/.test(loanCardSrc), 'هیچ ردیف دکمهٔ nowrap در کارت وام نمانده');
  assert.ok(loanCardSrc.includes('min-width:0'), 'عنوان کارت min-width:0 دارد تا متن بلند بشکند');
});

test('L-01: تعریف CSS کلاس card-actions با flex-wrap و min-width:0', () => {
  const m = css.match(/\.card-actions\{[^}]*\}/);
  assert.ok(m, 'کلاس card-actions در app.features.css تعریف شده');
  assert.match(m[0], /flex-wrap:wrap/);
  assert.match(m[0], /min-width:0/);
});

test('L-01: دکمهٔ ویرایش وام، اکشن آن و جدول ویرایش اقساط موجودند', () => {
  assert.ok(feats.includes('data-act="x-loan-edit"'), 'دکمهٔ ویرایش در کارت وام');
  assert.ok(feats.includes("'x-loan-edit': () => loanModal(t.dataset.id)"), 'اتصال اکشن ویرایش');
  assert.ok(feats.includes('function loanInstEditor'), 'جدول ویرایش اقساط داخل مودال');
});

test('L-01: نسخهٔ inline داخل index.html با سورس هم‌گاه است', () => {
  assert.ok(index.includes('card-actions'), 'CSS کلاس card-actions در inline هست');
  assert.ok(index.includes('x-loan-edit'), 'کد inline features به‌روز است — build_inline را اجرا کنید');
  assert.ok(!index.includes('<script src="app.features.js"></script>'), 'تگ src باقی نمانده');
});

test('R-01/I-01: سوییچ واحد پول و دموی راهنما در سورس و نسخهٔ inline موجودند', () => {
  for (const marker of ['function switchCurrency', 'function showIntroDemo', "'x-intro-replay'", 'name="wz-curr"', 'name="x-curr"', 'C.convertDbCurrency', 'CUR_KEY()']) {
    assert.ok(feats.includes(marker), 'features: ' + marker);
    assert.ok(index.includes(marker), 'inline index: ' + marker + ' — build_inline را اجرا کنید');
  }
  assert.ok(css.includes('#x-intro'), 'CSS دموی راهنما در app.features.css');
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'), 'احترام به کاهش حرکت');
  assert.ok(!/(مبلغ|قیمت|کارمزد|سقف|مانده)[^\n<]{0,12}\(تومان\)/.test(index), 'برچسب ثابت (تومان) در نسخهٔ inline نمانده باشد');
});

test('R-03/I-01: «عملیات اولیه» ابتدای همهٔ منوها + حالت تمرکز + دموی تمام‌صفحه', () => {
  /* سایدبار (نوار کناری ☰): گروه درست بعد از «خانه» — ابتدای منو */
  assert.ok(index.includes('<div class="navgroup">عملیات اولیه</div>'), 'گروه عملیات اولیه در سایدبار');
  assert.ok(index.includes('data-act="navsub" data-view="settings" data-anchor="frm-settings"'), 'دکمهٔ مشخصات فروشگاه در سایدبار');
  assert.ok(index.indexOf('navgroup">عملیات اولیه') < index.indexOf('navgroup">عملیات کالایی'), 'ابتدای منوی سایدبار');
  /* کشوها: گروه اول در عملیات/گزارش‌ها/پشتیبانی */
  assert.ok(index.includes('groups:[SETUP_GROUP,NAV_GROUPS[0],NAV_GROUPS[1]]'), 'کشوی عملیات — گروه اول');
  assert.ok(feats.includes('DRAWERS.ops.groups = [SETUP_GROUP, NAV_GROUPS[0], NAV_GROUPS[1]]'), 'بازنویسی کشوی عملیات در features');
  assert.ok(feats.includes('DRAWERS.reports.groups = [SETUP_GROUP, NAV_GROUPS[2]'), 'کشوی گزارش‌ها — گروه اول');
  assert.ok(index.includes('else h=sec(SETUP_GROUP)'), 'کشوی پشتیبانی — گروه اول');
  /* حالت تمرکز: هر عملیات فقط پنل خودش + نوار بازگشت */
  for (const marker of ['let settingsFocus=null', 'function applySettingsFocus', 'focus-mode', 'focusbar', 'id="focus-exit"', "settingsFocus=t.dataset.anchor||null", "if(v!=='settings')settingsFocus=null"]) {
    assert.ok(index.includes(marker), 'shell/inline: ' + marker);
  }
  assert.ok(feats.includes('applySettingsFocus();'), 'اعمال حالت تمرکز در wrapper تنظیمات');
  assert.ok(css.includes('#view-settings.focus-mode .panel{display:none}'), 'CSS حالت تمرکز');
  assert.ok(css.includes('body.theme-light .focusbar'), 'CSS حالت تمرکز در تم روشن');
  assert.ok(!css.includes('panelFlash') && !index.includes('function jumpToPanel'), 'کد قدیمی پرش حذف شده');
  /* دموی راهنمای تمام‌صفحه */
  assert.ok(css.includes('justify-content:center;padding:0;'), 'پس‌زمینهٔ تمام‌صفحهٔ دمو');
  assert.ok(css.includes('.xi-card{width:100%;max-width:none;height:100%'), 'کارت دمو تمام‌صفحه');
  /* شناسهٔ پنل‌های هدف + پرچم مستقل دموی اولین اجرا */
  for (const marker of ['id="panel-currency"', 'id="panel-cats"', 'id="panel-fiscal"', 'hesabdar_intro_done']) {
    assert.ok(feats.includes(marker), 'features: ' + marker);
    assert.ok(index.includes(marker), 'inline index: ' + marker + ' — build_inline را اجرا کنید');
  }
  /* خوانایی کاشی‌ها و دکمه‌های کشو در تم روشن (R-02) حفظ شود */
  for (const marker of ['body.theme-light .card .t', 'body.theme-light #drawer .dgrid button']) {
    assert.ok(css.includes(marker), 'css: ' + marker);
  }
});

test('E-03/E-04/E-05: ویرایش مانده اول بانک + دفتر معین بانک + بازگشت به منوی گزارش', () => {
  /* E-03 — «موجودی اول دوره» حتی پس از گردش (واریز/برداشت/انتقال/پیامک) قابل ویرایش بماند */
  assert.ok(index.includes('همچنان قابل ویرایش است'), 'راهنمای ویرایش در مودال حساب');
  assert.ok(index.includes("if($('#bk-open'))b.opening=parseMoney($('#bk-open'));"), 'ذخیرهٔ مانده اول در ویرایش');
  assert.ok(index.includes("+'<label>موجودی اول دوره ('+UNIT()+')</label><input id=\"bk-open\""), 'فیلد همیشه در فرم است');
  assert.ok(!index.includes('فقط نام قابل ویرایش است'), 'متن قدیمی حذف شده');
  /* E-04 — دفتر معین حساب بانکی: نما، رندر، چاپ و دسترسی */
  for (const marker of ['id="view-bankledger"', 'bankledger:renderBankLedger', 'function bankLedgerRows',
    'function renderBankLedger', 'function printBankLedger', "'bank-ledger-open'", "'print-bankledger'",
    "'pdf-bankledger'", "'jpg-bankledger'", 'data-view="bankledger"', "'blg-all'", "'blg-30'",
    "else if(el.id==='bankLedgerSel'){bankLedgerId=el.value;bankLedgerRefresh()}"]) {
    assert.ok(index.includes(marker), 'shell/inline: ' + marker);
  }
  assert.ok(feats.includes("{ v: 'bankledger', l: 'دفتر معین بانک', ic: '🏦' }"), 'آیتم کشوی گزارش‌ها (نویگیشن بار)');
  assert.ok(index.includes("{ v: 'bankledger', l: 'دفتر معین بانک', ic: '🏦' }"), 'inline index — build_inline را اجرا کنید');
  assert.ok(feats.includes("bankledger: 'دفتر معین بانک'"), 'برچسب چیدمان منو');
  /* E-05 — بازگشت در نماهای گزارش همیشه منوی گزارش‌ها را باز می‌کند */
  for (const marker of ['const REPORT_VIEWS=', "if(REPORT_VIEWS.includes(view)){openDrawer('reports');return}",
    "const rep=backToDrawer==='reports'||REPORT_VIEWS.includes(view)"]) {
    assert.ok(index.includes(marker), 'shell/inline: ' + marker);
  }
});

test('E-06: «معین حساب‌های بانکی» در قسمت گزارش (تب نمای گزارش‌ها + منو + خروجی چاپ)', () => {
  for (const marker of ["['bankledger','🏦 معین حساب‌های بانکی']", 'bankledger:bankLedgerTabHtml',
    'function bankLedgerTabHtml', 'function bankLedgerContentHtml', 'function bankLedgerRefresh',
    "{v:'reports',tab:'bankledger',l:'🏦 معین حساب‌های بانکی',ic:'🏦'}",
    'data-view="reports" data-tab="bankledger"',
    "if(view==='reports')renderReports();else renderBankLedger()"]) {
    assert.ok(index.includes(marker), 'shell/inline: ' + marker);
  }
  /* رندر تب و نمای کامل از یک محتوای مشترک استفاده می‌کنند */
  assert.ok(index.includes('+bankLedgerContentHtml();'), 'محتوای مشترک در هر دو زمینه');
  assert.ok(/const APP_VER='1\.\d+\.\d+';/.test(index), 'ثابت نسخه در شل');
});

test('F-01: اصلاح سود و زیان و ترازنامه', () => {
  /* ترازنامه — طلب از طرف‌حساب‌ها در دارایی‌ها + ماندهٔ وام به تاریخ */
  for (const marker of ['C.loanRemainingAsOf', 'C.loanFeePart', 'C.loanPnl',
    "row('🤝 طلب از طرف‌حساب‌ها', A.receivables || 0, 'plus')",
    "['طلب از طرف‌حساب‌ها', A.receivables || 0]",
    'assets.receivables = receivables;',
    'assets.total += loansGiven + receivables;',
    "if (b < 0) partyDebt += -b; else receivables += b;"]) {
    assert.ok(index.includes(marker), 'shell: ' + marker);
  }
  assert.ok((index.match(/C\.loanRemainingAsOf\(l, asOf\)/g) || []).length >= 2, 'وام گرفته و داده‌شده هر دو به تاریخ');
  /* سود و زیان — کارمزد بانک + سود اقساط */
  for (const marker of ["if (bankFees) byCat['کارمزد بانک'] = (byCat['کارمزد بانک'] || 0) + bankFees;",
    "if (lp.expense) byCat['کارمزد و جریمهٔ اقساط وام'] = (byCat['کارمزد و جریمهٔ اقساط وام'] || 0) + lp.expense;",
    'loanIncome: lp.income', 'loanExpense: lp.expense',
    "const net = gross + misc + lp.income - expenses;",
    "(pl.loanIncome ? '<tr><td>+ سود فروش اقساطی و جریمهٔ دریافتی</td><td class=\"nowrap plus\">'",
    ".concat(pl.loanIncome ? [['سود فروش اقساطی و جریمه', pl.loanIncome]] : [])"]) {
    assert.ok(index.includes(marker), 'shell: ' + marker);
  }
  assert.ok(/const APP_VER='1\.\d+\.\d+';/.test(index), 'ثابت نسخه در شل');
});

test('K-01: قفل فعال‌سازی — صفحهٔ قفل، دروازهٔ boot و کلیدساز مالک', () => {
  for (const marker of ['C.hdDeviceCode', 'C.hdActivationFor', 'C.hdCheckActivation',
    'C.hdIsActive', 'C.hdActivate', 'C.hdOwnerUnlock', 'C.hdOwnerActivate',
    "if (!hdGate()) return;", "d.id = 'hd-lock';", 'id="hl-code"', "hl-own-go",
    'hdKeygenShow', 'window.hdOpenKeygen', "'x-hd-keygen'", '🔑 فعال‌سازی دستگاه‌ها (K-01)',
    "const APP_VER='1.11.0';"]) {
    assert.ok(index.includes(marker), 'shell: ' + marker);
  }
});
