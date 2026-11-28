/* ============================================================
   تست واحد پول دوگانه (R-01) — تبدیل یک‌جای تومان ↔ ریال + پارسر پیامک
   اجرا: node --test tests/
   ============================================================ */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import C from '../app.core.js';

/* دیتابیس مینی با همهٔ خوشه‌های پولی (هم‌شکل فیکسچر core.test.mjs) */
function miniDb() {
  return {
    version: 4,
    settings: { shopName: 'تست', openingCash: 10000000, invSeq: 1000, purSeq: 5000, penaltyRate: 0.2 },
    products: [{ id: 'p1', name: 'شیر', buy: 28000, sell: 33000, sellWholesale: 31500, stock: 5, unit: 'عدد', min: 2 }],
    sales: [{ id: 's1', no: 1001, date: '2026-11-20', items: [{ pid: 'p1', qty: 2, price: 33000, cost: 28000, discPct: 10 }], total: 66000, type: 'cash' }],
    purchases: [{ id: 'pu1', no: 5001, date: '2026-11-15', items: [{ pid: 'p1', qty: 40, price: 28000 }], total: 1120000, pay: 'credit' }],
    returns: [{ id: 'r1', type: 'sale', refId: 's1', date: '2026-11-23', items: [{ pid: 'p1', qty: 1, price: 33000, cost: 28000 }], total: 33000 }],
    expenses: [{ id: 'e1', date: '2026-11-20', cat: 'اجاره', amount: 2500000, pay: 'cash', lines: [{ cat: 'حمل', amount: 180000 }] }],
    miscIncome: [{ id: 'mi1', date: '2026-11-27', cat: 'کمیسیون', amount: 400000, pay: 'cash' }],
    payments: [{ id: 'pm1', name: 'رضایی', dir: 'in', amount: 500000, date: '2026-11-26' }],
    cheques: [{ id: 'c1', dir: 'in', name: 'رضایی', no: '123', amount: 3000000, date: '2026-11-10', due: '2026-11-30', status: 'open' }],
    banks: [{ id: 'b1', name: 'ملی', opening: 8000000 }],
    bankTx: [{ id: 'bt1', bankId: 'b1', date: '2026-11-21', kind: 'fee', amount: 25000 }],
    openings: { 'آقای صادقی': { amount: 500000, dir: 'debtor' } },
    loans: [{ id: 'l1', type: 'in', principal: 20000000, fee: 100000, rate: 0, via: 'bank', startDate: '2026-11-01', installments: [
      { no: 1, dueDate: '2026-12-01', amount: 2000000, paid: false },
      { no: 2, dueDate: '2027-01-01', amount: 2000000, paid: true, paidDate: '2026-12-01', penaltyPaid: 50000 }] }],
    budgets: [{ id: 'bg1', cat: 'اجاره', month: '1405-08', amount: 3000000 }],
    orders: [{ id: 'o1', status: 'open', items: [{ pid: 'p1', qty: 5, price: 33000 }] }]
  };
}

test('R-01: تومان→ریال همهٔ فیلدهای پولی (حتی تو در تو) را ×۱۰ می‌کند', () => {
  const d = miniDb();
  const r = C.convertDbCurrency(d, 'rial');
  assert.equal(r.currency, 'rial');
  assert.equal(r.from, 'toman');
  assert.ok(r.changed >= 25, 'تعداد فیلد تبدیل‌شده منطقی است: ' + r.changed);
  assert.equal(d.settings.openingCash, 100000000);
  assert.equal(d.products[0].buy, 280000);
  assert.equal(d.products[0].sell, 330000);
  assert.equal(d.products[0].sellWholesale, 315000);
  assert.equal(d.sales[0].total, 660000);
  assert.equal(d.sales[0].items[0].price, 330000);
  assert.equal(d.sales[0].items[0].cost, 280000);
  assert.equal(d.purchases[0].items[0].price, 280000);
  assert.equal(d.returns[0].total, 330000);
  assert.equal(d.expenses[0].amount, 25000000);
  assert.equal(d.expenses[0].lines[0].amount, 1800000);
  assert.equal(d.miscIncome[0].amount, 4000000);
  assert.equal(d.payments[0].amount, 5000000);
  assert.equal(d.cheques[0].amount, 30000000);
  assert.equal(d.banks[0].opening, 80000000);
  assert.equal(d.bankTx[0].amount, 250000);
  assert.equal(d.openings['آقای صادقی'].amount, 5000000);
  assert.equal(d.loans[0].principal, 200000000);
  assert.equal(d.loans[0].fee, 1000000);
  assert.equal(d.loans[0].installments[0].amount, 20000000);
  assert.equal(d.loans[0].installments[1].penaltyPaid, 500000);
  assert.equal(d.budgets[0].amount, 30000000);
  assert.equal(d.orders[0].items[0].price, 330000);
  assert.equal(d.settings.currency, 'rial');
});

test('R-01: فیلدهای درصدی/تعدادی/سکانس دست‌نخورده می‌مانند', () => {
  const d = miniDb();
  C.convertDbCurrency(d, 'rial');
  assert.equal(d.settings.invSeq, 1000);
  assert.equal(d.settings.purSeq, 5000);
  assert.equal(d.settings.penaltyRate, 0.2); /* درصد روزانهٔ جریمه */
  assert.equal(d.sales[0].items[0].discPct, 10); /* درصد تخفیف */
  assert.equal(d.sales[0].items[0].qty, 2);
  assert.equal(d.products[0].stock, 5);
  assert.equal(d.products[0].min, 2);
  assert.equal(d.loans[0].rate, 0); /* نرخ سود وام درصد است */
  assert.equal(d.sales[0].no, 1001);
});

test('R-01: رفت‌وبرگشت ریال→تومان عیناً مقدارهای اول را می‌دهد', () => {
  const d = miniDb();
  const original = JSON.parse(JSON.stringify(d));
  C.convertDbCurrency(d, 'rial');
  const back = C.convertDbCurrency(d, 'toman');
  assert.equal(back.currency, 'toman');
  delete d.settings.currency;
  assert.deepEqual(d, original);
});

test('R-01: تبدیل تکراری در همان واحد کاری نمی‌کند (idempotent)', () => {
  const d = miniDb();
  C.convertDbCurrency(d, 'rial');
  const r2 = C.convertDbCurrency(d, 'rial');
  assert.equal(r2.changed, 0);
  assert.equal(d.products[0].buy, 280000); /* دوباره ×۱۰ نشده */
});

test('R-01: مقدار اعشاری (.۵) رفت‌وبرگشت دقیق دارد', () => {
  const d = miniDb();
  d.settings.openingCash = 1234.5;
  C.convertDbCurrency(d, 'rial');
  assert.equal(d.settings.openingCash, 12345);
  C.convertDbCurrency(d, 'toman');
  assert.equal(d.settings.openingCash, 1234.5);
});

test('G-01/R-01: پارسر پیامک با هدف ریال — تومان ×۱۰ و ریال ثابت', () => {
  const p1 = C.parseBankSms('واریز 500,000 تومان از بانک ملت به کارت 6037****1234', { target: 'rial' });
  assert.ok(p1 && p1.amount === 5000000 && p1.rial === false, JSON.stringify(p1));
  const p2 = C.parseBankSms('برداشت 900000 ریال از بانک ملت، کارت 5859****5678', { target: 'rial' });
  assert.ok(p2 && p2.amount === 900000 && p2.rial === true, JSON.stringify(p2));
});

test('G-01/R-01: هدف پیش‌فرض تومان — رفتار قبلی حفظ شده', () => {
  assert.equal(C.parseBankSms('واریز 2,500,000 تومان از بانک ملت').amount, 2500000);
  assert.equal(C.parseBankSms('برداشت 900000 ریال از بانک ملت').amount, 90000);
  const p3 = C.parseBankSms('واریز 2,000,000 تومان از بانک ملت', { target: 'toman' });
  assert.equal(p3.amount, 2000000);
});

test('D-05/R-01: قالب بدهی {unit} — واحد از متغیر یا پیش‌فرض تومان', () => {
  assert.equal(C.debtTemplateFill('ماندهٔ شما: {amount} {unit}', { amount: 5980000, unit: 'ریال' }), 'ماندهٔ شما: 5,980,000 ریال');
  assert.equal(C.debtTemplateFill('ماندهٔ شما: {amount} {unit}', { amount: 598000 }), 'ماندهٔ شما: 598,000 تومان');
});

test('R-01: C.money با پارامتر واحد اختیاری', () => {
  assert.equal(C.money(25000, 'ریال'), '25,000 ریال');
  assert.equal(C.money(25000), '25,000 تومان');
});

test('R-01: migrateX واحد را نرمال می‌کند (دیتای قدیمی = تومان)', () => {
  const d = miniDb();
  delete d.settings.currency;
  C.migrateX(d);
  assert.equal(d.settings.currency, 'toman');
  d.settings.currency = 'rial';
  C.migrateX(d);
  assert.equal(d.settings.currency, 'rial');
  d.settings.currency = 'پاری'; /* مقدار نامعتبر → تومان */
  C.migrateX(d);
  assert.equal(d.settings.currency, 'toman');
});
