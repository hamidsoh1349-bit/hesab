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

test('R-02/I-01: منوی «عملیات اولیه»، پرش به پنل و خوانایی تم روشن', () => {
  /* گروه منو با ۵ آیتم به ترتیب درخواست کاربر + پرش به پنل هدف */
  for (const marker of ['عملیات اولیه', "a:'frm-settings'", "a:'panel-cats'", "a:'panel-currency'", "a:'panel-fiscal'", "v:'help',l:'راهنما و پرسش‌های متداول'", 'SETUP_GROUP', 'data-anchor', 'function jumpToPanel']) {
    assert.ok(index.includes(marker), 'shell/inline index: ' + marker);
  }
  /* شناسهٔ پنل‌های هدف + پرچم مستقل دموی اولین اجرا */
  for (const marker of ['id="panel-currency"', 'id="panel-cats"', 'id="panel-fiscal"', 'hesabdar_intro_done']) {
    assert.ok(feats.includes(marker), 'features: ' + marker);
    assert.ok(index.includes(marker), 'inline index: ' + marker + ' — build_inline را اجرا کنید');
  }
  /* خوانایی کاشی‌ها و دکمه‌های کشو در تم روشن + هایلایت پنل */
  for (const marker of ['body.theme-light .card .t', 'body.theme-light #drawer .dgrid button', '.panel-flash']) {
    assert.ok(css.includes(marker), 'css: ' + marker);
  }
});
