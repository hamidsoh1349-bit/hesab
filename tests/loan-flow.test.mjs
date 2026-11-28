/* ============================================================
   تست عملکرد (Functional Flow) — ماژول وام و اقساط (E-01)
   شبیه‌سازی گام‌به‌گام مسیر کاربر با همان توابعی که UI صدا می‌زند:
   ۱) ثبت وامِ از قبل (چند قسطش پرداخت شده — «ماندهٔ وام از قبل»)
   ۲) بررسی ماندهٔ وام و بدهی آن در ترازنامه
   ۳) ویرایش وام: تغییر پارامترهای جدول با حفظ پرداخت‌شده‌ها
   ۴) ویرایش دستی جدول اقساط (مبلغ/سررسید/وضعیت)
   ۵) پرداخت قسط و تسویهٔ کامل → ماندهٔ صفر
   اجرا: node --test tests/
   ============================================================ */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import C from '../app.core.js';

/* دیتابیس حداقلی با شکل واقعی اپ */
function newDb() {
  return {
    version: 3,
    settings: { shopName: 'فروشگاه تست', openingCash: 5000000 },
    products: [], sales: [], purchases: [], expenses: [], payments: [],
    cheques: [], returns: [], miscIncome: [], stockAdjust: [], transfers: [],
    banks: [{ id: 'b1', name: 'بانک تست', opening: 10000000 }],
    bankTx: [], parties: [], openings: {}, stockOpenings: {},
    loans: [], budgets: [], orders: [], warehouses: []
  };
}

test('FLOW-۱: ثبت وام قدیمی با ۶ قسط پرداخت‌شدهٔ از قبل → مانده و ترازنامه', () => {
  const db = newDb();
  /* کاربر وامی که سال گذشته گرفته را ثبت می‌کند: ۲۴م تومان، ۲۴ قسط، ۶ قسط اول پرداخت شده */
  const sch = C.loanSchedule({ principal: 24000000, n: 24, rate: 0, fee: 0, mode: 'simple', start: '2025-11-01' });
  assert.equal(sch.installments.length, 24);
  C.loanApplyPaidCount(sch.installments, 6); /* همان کاری که دکمهٔ ثبت با «اقساط پرداخت‌شدهٔ از قبل = ۶» می‌کند */
  db.loans.push({ id: 'L1', type: 'in', principal: 24000000, fee: 0, rate: 0, mode: 'simple', startDate: '2025-11-01', via: 'bank', bankId: 'b1', party: 'بانک ملی', note: '', installments: sch.installments });

  const l = db.loans[0];
  const st = C.loanStatus(l);
  assert.equal(st.paidCount, 6);
  assert.equal(st.n, 24);
  const paidSum = C.sum(l.installments.filter(i => i.paid).map(i => i.amount));
  assert.equal(st.remaining, sch.totalPayable - paidSum);
  assert.equal(st.remaining, 18000000); /* ۲۴ قسط مساوی ۱۰۰۰۰۰۰ تومانی − ۶ قسط پرداختی */

  /* ترازنامه: بدهی وام باید همان مانده باشد */
  const bs = C.balanceSheet(db, '9999-12-31');
  assert.equal(bs.liabilities.loans, 18000000);
  assert.equal(bs.balanced, true);
});

test('FLOW-۲: ویرایش وام (اصل ۲۰م و تعداد ۱۲) → حفظ پرداخت‌شده‌ها و ترازنامهٔ به‌روز', () => {
  const db = newDb();
  const sch = C.loanSchedule({ principal: 24000000, n: 24, rate: 0, fee: 0, mode: 'simple', start: '2025-11-01' });
  C.loanApplyPaidCount(sch.installments, 6);
  db.loans.push({ id: 'L2', type: 'in', principal: 24000000, fee: 0, rate: 0, mode: 'simple', startDate: '2025-11-01', via: 'cash', party: 'بانک ملی', note: '', installments: sch.installments });
  const l = db.loans[0];
  const remBefore = C.loanRemaining(l);

  /* کاربر در مودال ویرایش اصل و تعداد را تغییر می‌دهد؛ UI همان patch را می‌سازد */
  C.loanApplyEdits(l, { principal: 20000000, n: 12, fee: 0, rate: 0, mode: 'simple', startDate: '2025-11-01', party: 'بانک ملی', note: 'اصلاح شد', via: 'cash' });
  const st = C.loanStatus(l);
  assert.equal(l.installments.length, 12);
  assert.equal(st.paidCount, 6); /* ۶ قسط پرداخت‌شدهٔ قبلی حفظ شد */
  assert.equal(l.installments[0].amount, 1666667); /* ۲۰م / ۱۲ = ۱٬۶۶۶٬۶۶۷ (گرد شده) */
  assert.equal(st.remaining, 10000002); /* ۶ قسط باقیمانده × ۱٬۶۶۶٬۶۶۷ */
  assert.ok(st.remaining !== remBefore); /* مانده واقعاً به‌روز شد */

  const bs = C.balanceSheet(db, '9999-12-31');
  assert.equal(bs.liabilities.loans, 10000002);
  assert.equal(bs.balanced, true);
});

test('FLOW-۳: ویرایش دستی جدول (مبلغ قسط آخر کم شود) + پرداخت قسط بعدی', () => {
  const db = newDb();
  const sch = C.loanSchedule({ principal: 12000000, n: 12, rate: 0, fee: 0, mode: 'simple', start: '2026-01-01' });
  C.loanApplyPaidCount(sch.installments, 3);
  db.loans.push({ id: 'L3', type: 'out', principal: 12000000, fee: 0, rate: 0, mode: 'simple', startDate: '2026-01-01', via: 'cash', party: 'آقای رضایی', note: '', installments: sch.installments });
  const l = db.loans[0];

  /* جدول دستی مودال ویرایش: مبلغ قسط آخر به ۵۰۰,۰۰۰ کاهش یافته */
  const manual = l.installments.map((i, ix) => ({ dueDate: i.dueDate, amount: ix === 11 ? 500000 : i.amount, paid: i.paid }));
  C.loanApplyEdits(l, { installments: manual, principal: 12000000 });
  assert.equal(l.installments.length, 12);
  assert.equal(l.installments[11].amount, 500000);
  assert.equal(l.installments[11].no, 12);
  assert.equal(C.loanStatus(l).paidCount, 3);

  /* پرداخت قسط بعدی (شمارهٔ ۴) — همان کاری که payInstallment می‌کند */
  const nxt = l.installments.find(i => !i.paid);
  nxt.paid = true; nxt.paidDate = '2026-05-01';
  const st = C.loanStatus(l);
  assert.equal(st.paidCount, 4);
  assert.equal(st.nextDue, l.installments[4].dueDate);
  const expectedRem = C.sum(l.installments.filter(i => !i.paid).map(i => i.amount));
  assert.equal(st.remaining, expectedRem);
});

test('FLOW-۴: تسویهٔ کامل بعد از ویرایش → ماندهٔ صفر و حذف بدهی وام از ترازنامه', () => {
  const db = newDb();
  const sch = C.loanSchedule({ principal: 6000000, n: 6, rate: 0, fee: 0, mode: 'simple', start: '2026-01-01' });
  C.loanApplyPaidCount(sch.installments, 2);
  db.loans.push({ id: 'L4', type: 'in', principal: 6000000, fee: 0, rate: 0, mode: 'simple', startDate: '2026-01-01', via: 'cash', party: 'وام‌دهنده', note: '', installments: sch.installments });
  const l = db.loans[0];
  assert.equal(C.loanRemaining(l), 4000000);

  /* تسویهٔ کامل — همان کاری که settleAll می‌کند */
  l.installments.forEach(i => { if (!i.paid) { i.paid = true; i.paidDate = '2026-06-01'; } });
  const st = C.loanStatus(l);
  assert.equal(st.remaining, 0);
  assert.equal(st.closed, true);

  const bs = C.balanceSheet(db, '9999-12-31');
  assert.equal(bs.liabilities.loans, 0);
  assert.equal(bs.balanced, true);
});

test('FLOW-۵: فیلدهای نامعتبر ورودی ویرایش باعث خرابی وضعیت نمی‌شوند', () => {
  const db = newDb();
  const sch = C.loanSchedule({ principal: 3000000, n: 3, rate: 0, fee: 0, mode: 'simple', start: '2026-01-01' });
  db.loans.push({ id: 'L5', type: 'in', principal: 3000000, fee: 0, rate: 0, mode: 'simple', startDate: '2026-01-01', via: 'cash', party: '', note: '', installments: sch.installments });
  const l = db.loans[0];
  /* مقادیر گم‌شده/منفی/غیرعددی در patch */
  C.loanApplyEdits(l, { principal: NaN, n: 0, fee: -500, rate: 'abc', party: undefined, note: null, via: 'نامعتبر' });
  assert.equal(l.principal, 3000000); /* اصل نامعتبر نادیده گرفته شد و مقدار قبلی ماند */
  assert.ok(l.installments.length >= 1);
  assert.ok(l.fee >= 0);
  assert.equal(l.via, 'cash'); /* مقدار نامعتبر → cash */
  assert.ok(C.loanRemaining(l) >= 0);
  const bs = C.balanceSheet(db, '9999-12-31');
  assert.equal(bs.balanced, true);
});
