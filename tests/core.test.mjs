/* تست‌های واحد هستهٔ محاسباتی حسابدار — اجرا: node --test tests/ */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import C from '../app.core.js';

/* ---------- فیکسچر مشترک (شکل db واقعی اپ) ---------- */
function fixture() {
  return {
    version: 3,
    settings: { shopName: 'فروشگاه تست', openingCash: 10000000, invSeq: 1000, purSeq: 5000 },
    products: [
      { id: 'p1', name: 'شیر ۱ لیتری', buy: 28000, sell: 33000, stock: 26, unit: 'عدد', packQty: 12, min: 5 },
      { id: 'p2', name: 'برنج ۵ کیلویی', buy: 520000, sell: 598000, stock: 9, unit: 'عدد', min: 0 },
      { id: 'p3', name: 'نوشابه', buy: 24000, sell: 30000, stock: 0, unit: 'عدد', min: 10 }
    ],
    sales: [
      { id: 's1', no: 1001, date: '2026-11-20', items: [{ pid: 'p1', name: 'شیر', qty: 2, price: 33000, cost: 28000 }], total: 66000, customer: '', type: 'cash', settled: true },
      { id: 's2', no: 1002, date: '2026-11-24', items: [{ pid: 'p2', name: 'برنج', qty: 1, price: 598000, cost: 520000 }], total: 598000, customer: 'آقای رضایی', type: 'credit' },
      { id: 's3', no: 1003, date: '2026-12-05', items: [{ pid: 'p1', name: 'شیر', qty: 1, price: 33000, cost: 28000, discPct: 10 }], total: 29700, customer: 'خانم محمدی', type: 'credit' }
    ],
    purchases: [
      { id: 'pu1', no: 5001, date: '2026-11-15', items: [{ pid: 'p1', name: 'شیر', qty: 40, price: 28000 }], total: 1120000, supplier: 'پخش بهار', pay: 'credit' },
      { id: 'pu2', no: 5002, date: '2026-11-18', items: [{ pid: 'p2', name: 'برنج', qty: 10, price: 520000 }], total: 5200000, supplier: 'عمده علی‌ها', pay: 'cash' }
    ],
    expenses: [
      { id: 'e1', date: '2026-11-20', cat: 'اجاره', amount: 2500000, party: 'آقای حسینی', pay: 'cash' },
      { id: 'e2', date: '2026-11-22', cat: 'متفرقه', amount: 300000, pay: 'credit', lines: [{ cat: 'حمل و نقل', amount: 180000 }, { cat: 'تعمیرات', amount: 120000 }] }
    ],
    payments: [
      { id: 'pm1', name: 'آقای رضایی', dir: 'in', amount: 500000, date: '2026-11-26' }
    ],
    cheques: [
      { id: 'c1', dir: 'in', name: 'آقای رضایی', no: '123', amount: 3000000, date: '2026-11-10', due: '2026-11-30', status: 'open' },
      { id: 'c2', dir: 'out', name: 'پخش بهار', no: '456', amount: 1500000, date: '2026-11-05', due: '2026-12-15', status: 'open' },
      { id: 'c3', dir: 'in', name: 'قدیمی', no: '789', amount: 1000000, date: '2026-01-10', due: '2026-01-30', status: 'cleared', clearDate: '2026-02-01' }
    ],
    returns: [
      { id: 'r1', type: 'sale', refId: 's1', date: '2026-11-23', party: '', items: [{ pid: 'p1', qty: 1, price: 33000, cost: 28000 }], total: 33000 }
    ],
    banks: [{ id: 'b1', name: 'ملی ۴۵۶۷', opening: 8000000 }],
    bankTx: [
      { id: 'bt1', bankId: 'b1', date: '2026-11-21', kind: 'fee', amount: 25000 },
      { id: 'bt2', bankId: 'b1', date: '2026-11-25', kind: 'interest', amount: 120000 }
    ],
    parties: [{ id: 'pt1', name: 'آقای رضایی', phone: '0912' }],
    openings: { 'آقای صادقی': { amount: 500000, dir: 'debtor' } },
    stockOpenings: {},
    stockAdjust: [],
    miscIncome: [{ id: 'mi1', date: '2026-11-27', cat: 'کمیسیون فروش', amount: 400000, pay: 'cash' }],
    loans: [
      { id: 'l1', type: 'in', principal: 20000000, via: 'bank', bankId: 'b1', startDate: '2026-11-01', installments: [
        { no: 1, dueDate: '2026-12-01', amount: 2000000, paid: false },
        { no: 2, dueDate: '2027-01-01', amount: 2000000, paid: false }] },
      { id: 'l2', type: 'out', principal: 6000000, via: 'cash', startDate: '2026-11-10', installments: [
        { no: 1, dueDate: '2026-11-11', amount: 2000000, paid: true, paidDate: '2026-11-11' },
        { no: 2, dueDate: '2027-05-01', amount: 4000000, paid: false }] }
    ],
    budgets: [{ id: 'bg1', cat: 'اجاره', month: '1405-08', amount: 3000000 }],
    orders: [
      { id: 'o1', status: 'open', items: [{ pid: 'p1', qty: 5, uScale: 1 }] },
      { id: 'o2', status: 'done', items: [{ pid: 'p1', qty: 4, uScale: 1 }] }
    ],
    transfers: [{ id: 'tr1', date: '2026-11-20', pid: 'p1', qty: 6, fromW: 'w1', toW: 'w2' }],
    warehouses: [{ id: 'w1', name: 'انبار اصلی' }, { id: 'w2', name: 'شعبهٔ ۲' }],
    tags: [], templates: [], changeLog: [], fiscalYears: [], productCats: [], incomes: [], stockAdjust: []
  };
}

/* ---------- ۱. SHA-256 هم‌سان با crypto استاندارد ---------- */
test('A-01: sha256 با node:crypto برابر است (متن فارسی هم)', () => {
  for (const s of ['', 'abc', '123456', 'رمز فروشگاه ۱۲۳', 'x'.repeat(200)]) {
    assert.equal(C.sha256hex(s), crypto.createHash('sha256').update(s, 'utf8').digest('hex'));
  }
});
test('A-01: pinSet/pinCheck با نمک کار می‌کند و رمز اشتباه رد می‌شود', () => {
  const rec = C.pinSet('1375');
  assert.ok(C.pinCheck('1375', rec));
  assert.ok(!C.pinCheck('1376', rec));
  assert.ok(!C.pinCheck('1375', { salt: rec.salt, hash: 'deadbeef' }));
  assert.ok(rec.hash !== C.sha256hex('1375')); /* نمک‌دار — هش خام نیست */
});

/* ---------- ۲. تقویم شمسی — مرزها و سال کبیسه (الزام بخش ۸ برنامه) ---------- */
test('G-1: تاریخ شمسی رفت‌وبرگشت درست است', () => {
  const iso = C.jalToIso(1405, 9, 6);
  const j = C.isoToJal(iso);
  assert.deepEqual([j.jy, j.jm, j.jd], [1405, 9, 6]);
});
test('G-1: اسفند ۱۴۰۳ کبیسه ۳۰ روز دارد و ۱۴۰۴ ۲۹ روز', () => {
  assert.equal(C.jalMonthLen(1403, 12), 30);
  assert.equal(C.isJalLeap(1403), true);
  assert.equal(C.jalMonthLen(1404, 12), 29);
  assert.equal(C.isJalLeap(1404), false);
  assert.equal(C.jalToIso(1403, 12, 30), '2025-03-20');
  assert.equal(C.jalToIso(1404, 1, 1), '2025-03-21');
  assert.equal(C.jalToIso(1404, 12, 29), '2026-03-20');
  assert.equal(C.jalToIso(1405, 1, 1), '2026-03-21');
});
test('G-1: addJalMonths از مرز سال درست عبور می‌کند', () => {
  assert.equal(C.addJalMonths('2025-02-19', 1), C.jalToIso(1404, 1, 1)); /* ۱اسفند → فروردین بعد */
  assert.equal(C.addJalMonths('2025-03-20', 12), '2026-03-20'); /* ۳۰اسفند کبیسه → مهار در ۲۹اسفند */
  assert.equal(C.addJalMonths(C.jalToIso(1405, 1, 1), 6), C.jalToIso(1405, 7, 1));
  assert.equal(C.addJalMonths(C.jalToIso(1405, 8, 11), 1), C.jalToIso(1405, 9, 11));
});

/* ---------- ۳. CSV (A-05) ---------- */
test('A-05: رفت‌وبرگشت CSV با ویرگول/گیومه/خط جدید', () => {
  const rows = [['نام', 'مبلغ', 'یادداشت'], ['کالای "ویژه"،', 150000, 'خط۱\nخط۲']];
  const csv = C.toCSV(rows[0], [rows[1]], ',');
  assert.ok(csv.startsWith('\uFEFF')); /* BOM برای اکسل فارسی */
  const back = C.csvParse(csv, ',');
  assert.deepEqual(back[1][0], 'کالای "ویژه"،');
  assert.deepEqual(back[1][2], 'خط۱\nخط۲');
});
test('A-05: جداکنندهٔ نقطه‌ویرگول و اعداد فارسی/هزارگان', () => {
  const csv = C.toCSV(['نام', 'مبلغ'], [['شیر', '1,500,000']], ';');
  const back = C.csvParse(csv, ';');
  assert.equal(C.csvNum(back[1][1]), 1500000);
  assert.equal(C.csvNum('۱٬۵۰۰'), C.csvNum('۱,۵۰۰'));
});
test('A-05: ضد تزریق فرمول اکسل', () => {
  const r = C.csvRow(['=SUM(A1:A2)', '+cmd', '@x']);
  assert.ok(r.includes("'=SUM"));
});

/* ---------- ۴. محاسبات فاکتور با تخفیف (C-06) ---------- */
test('C-06: تخفیف ردیفی درصدی + مبلغی + تخفیف کل فاکتور', () => {
  const items = [
    { price: 100000, qty: 2, discPct: 10 },           /* 200000−20000 */
    { price: 50000, qty: 1, discAmt: 5000 },           /* 50000−5000 */
    { price: 20000, qty: 3 }                            /* 60000 */
  ];
  const t = C.saleTotals(items, { pct: 5 });
  assert.equal(t.gross, 310000);
  assert.equal(t.lineDisc, 25000);
  assert.equal(t.invDisc, 14250); /* 5% از 285000 */
  assert.equal(t.net, 270750);
});
test('C-06: تخفیف بزرگ‌تر از مبلغ فاکتور مهار می‌شود', () => {
  const t = C.saleTotals([{ price: 1000, qty: 1 }], { amt: 999999 });
  assert.equal(t.net, 0);
  const t2 = C.saleTotals([{ price: 1000, qty: 1, discAmt: 5000 }]);
  assert.equal(t2.net, 0);
});

/* ---------- ۵. واحد شمارش (C-02) ---------- */
test('C-02: فروش ۱ کارتن ۱۲تایی دقیقاً ۱۲ واحد مبنا کم می‌کند', () => {
  assert.equal(C.toBaseQty(1, 12), 12);
  assert.equal(C.toBaseQty(2.5, 4), 10);
  assert.equal(C.toBaseQty(3, 0), 3); /* بدون واحد بسته‌ای */
  assert.equal(C.toSaleLabel(26, 'کارتن', 12), '2 کارتن و 2 عدد');
  assert.equal(C.toSaleLabel(24, 'کارتن', 12), '2 کارتن');
  assert.equal(C.toSaleLabel(5, '', 0), '5 عدد');
});

/* ---------- ۶. کاردکس رویدادمحور (C-04) ---------- */
test('C-04: کاردکس خرید/فروش/برگشت/اصلاح با ماندهٔrunning درست است', () => {
  const db = fixture();
  /* p1: خرید 40، فروش 2 و 1، برگشت فروش +1 → ورود ۴۱، خروج ۳، ماندهٔ ۳۸ */
  const k = C.kardex(db, 'p1');
  assert.equal(k.totIn, 41);
  assert.equal(k.totOut, 3);
  assert.equal(k.balance, 38);
  assert.ok(k.rows.every(r => typeof r.bal === 'number'));
  /* آخرین مانده = آخرین سطر */
  assert.equal(k.rows[k.rows.length - 1].bal, k.balance);
});
test('C-04: کاردکس به تاریخ گذشته درست محاسبه می‌شود', () => {
  const db = fixture();
  /* تا قبل از فروش ۱۱۰۳ و برگشت: فقط خرید ۴۰ و فروش س۱ (۲ عدد) */
  const k = C.kardex(db, 'p1', { to: '2026-11-21' });
  assert.equal(k.balance, 38);
  assert.equal(C.stockAsOf(db, 'p1', '2026-11-16'), 40); /* پیش از فروش نخست */
});
test('C-04: هم‌ترازسازی افتتاحیه ماندهٔ کاردکس را با stock برابر می‌کند', () => {
  const db = fixture();
  db.products.find(p => p.id === 'p1').stock = 40; /* شمارش واقعی ۴۰ ولی کاردکس ۳۸ */
  const res = C.alignStockOpening(db, 'p1');
  assert.equal(res.diff, 2);
  const k2 = C.kardex(db, 'p1');
  assert.equal(k2.balance, 40);
});
test('C-04: سند اصلاح موجودی ± در کاردکس می‌آید', () => {
  const db = fixture();
  db.stockAdjust.push({ id: 'sa1', pid: 'p2', qty: -2, date: '2026-11-25', reason: 'شکست' });
  const k = C.kardex(db, 'p2');
  assert.equal(k.balance, 7); /* stock 9 − 2 اصلاح */
});

/* ---------- ۷. وضعیت موجودی هوشمند (C-03) ---------- */
test('C-03: گروه‌بندی تمام‌شده/زیرحداقل/سالم', () => {
  const { zero, low, ok } = C.stockStatus(fixture().products);
  assert.deepEqual(zero.map(p => p.id), ['p3']);
  assert.deepEqual(low.map(p => p.id), []); /* p1 موجودی ۲۶ ≥ حداقل ۵ */
  assert.ok(ok.length >= 1);
});

/* ---------- ۸. دورهٔ مالی و انتقال مانده (B-01) ---------- */
test('B-01: تشخیص دورهٔ مالی و تاریخ بسته‌شده', () => {
  const fys = [
    { id: 'fy1', name: '۱۴۰۴', start: '2025-03-21', end: '2026-03-20', closed: true },
    { id: 'fy2', name: '۱۴۰۵', start: '2026-03-21', end: '2027-03-20', closed: false }
  ];
  assert.equal(C.fyOf('2026-03-20', fys).id, 'fy1');
  assert.equal(C.fyOf('2026-03-21', fys).id, 'fy2');
  assert.equal(C.fyOf('2024-01-01', fys), null);
  assert.equal(C.isClosedDate('2026-03-20', fys), true);
  assert.equal(C.isClosedDate('2026-11-01', fys), false);
});
test('B-01: ماندهٔ پایانی دورهٔ قبل = افتتاحیهٔ دورهٔ جدید (صندوق و طرف‌حساب)', () => {
  const db = fixture();
  /* همهٔ اسناد در بازهٔ fy1 (تا 2026-03-20) فقط چک وصول‌شدهٔ قدیمی و افتتاحیهٔ صادقی */
  const fy1 = { id: 'fy1', name: '۱۴۰۴', start: '2025-03-21', end: '2026-03-20', closed: false };
  const snap = C.closingSnapshot(db, fy1);
  assert.equal(snap.cash, 11000000); /* افتتاحیهٔ صندوق + چک وصول‌شدهٔ ۱۴۰۴/۱۱ */
  assert.equal(snap.parties['آقای صادقی'], 500000);
  /* با افزودن سند داخل دوره، ماندهٔ پایانی تغییر می‌کند و به افتتاحیهٔ دورهٔ بعد منتقل می‌شود */
  db.payments.push({ id: 'pm9', name: 'مشتری تازه', dir: 'in', amount: 700000, date: '2026-03-01' });
  const snap2 = C.closingSnapshot(db, fy1);
  assert.equal(snap2.cash, 11700000);
  const fy2 = { id: 'fy2', name: '۱۴۰۵', start: '2026-03-21', end: '2027-03-20', closed: false, opening: snap2 };
  assert.equal(fy2.opening.cash, snap2.cash);
});

/* ---------- ۹. صندوق/بانک/طرف‌حساب به تاریخ ---------- */
test('محاسبهٔ صندوق به تاریخ T با چک وصول‌شده', () => {
  const db = fixture();
  /* تا 2026-01-15: فقط افتتاحیهٔ صندوق + چک وصول‌شدهٔ c3 (clearDate 2026-02-01 بعد از T) */
  assert.equal(C.cashBalanceAsOf(db, '2026-01-15'), 10000000);
  assert.equal(C.cashBalanceAsOf(db, '2026-02-01'), 11000000);
});
test('B-02: ترازنامه متوازن است — دارایی − بدهی = سرمایه', () => {
  const db = fixture();
  const bs = C.balanceSheet(db);
  assert.equal(bs.balanced, true);
  assert.equal(bs.assets.total - bs.liabilities.total, bs.equity);
});
test('B-02: ترازنامه به تاریخ گذشته با اسناد بعد از آن تغییری ندارد', () => {
  const db = fixture();
  const before = C.balanceSheet(db, '2026-11-14');
  const after = C.balanceSheet(db);
  assert.ok(after.assets.total !== before.assets.total);
  assert.equal(C.balanceSheet(db, '2026-11-14').balanced, true);
});

/* ---------- ۱۰. سود و زیان (B-03) ---------- */
test('B-03: سود و زیان با جمع دستی برابر است (شامل برگشت، درآمد متفرقه و کارمزد بانک — F-01)', () => {
  const db = fixture();
  const pl = C.profitLoss(db, '2026-11-01', '2026-11-30');
  /* فروش 66000+598000=664000 − برگشت 33000 − بهای (2×28000 + 1×520000 − 1×28000)=548000
     − هزینه 2800000 + کارمزد بانک 25000 + درآمد 400000 + سود بانکی 120000 */
  assert.equal(pl.revenue, 664000);
  assert.equal(pl.returnsAmt, 33000);
  assert.equal(pl.cogs, 548000);
  assert.equal(pl.gross, 83000);
  assert.equal(pl.expenses, 2825000); /* 2800000 + 25000 کارمزد بانک (F-01) */
  assert.equal(pl.bankFees, 25000);
  assert.equal(pl.loanIncome, 0); /* اقساط پرداخت‌شدهٔ فیکسچر سهم کارمزد ندارد */
  assert.equal(pl.loanExpense, 0);
  assert.equal(pl.misc, 520000); /* 400000 درآمد + 120000 سود بانکی */
  assert.equal(pl.net, 83000 + 520000 - 2825000);
  assert.equal(pl.byCat['اجاره'], 2500000);
  assert.equal(pl.byCat['حمل و نقل'], 180000); /* سند چندردیفی به تفکیک خط */
  assert.equal(pl.byCat['کارمزد بانک'], 25000);
});
test('B-03: سند چندردیفی جمع ردیف‌ها = مبلغ سند', () => {
  const db = fixture();
  const e2 = db.expenses.find(x => x.id === 'e2');
  assert.equal(C.sum(e2.lines.map(l => l.amount)), 300000);
});

/* ---------- ۱۱. دفتر روزنامه (B-04) ---------- */
test('B-04: جمع دفتر روزنامه با فیلتر هم‌جمع معین است', () => {
  const db = fixture();
  const rows = C.journalRows(db, { from: '2026-11-01', to: '2026-11-30', types: ['sale'] });
  assert.equal(C.sum(rows.map(r => r.amount)), 664000);
  const all = C.journalRows(db, { from: '2026-11-01', to: '2026-11-30' });
  const saleSum = C.sum(all.filter(r => r.type === 'sale').map(r => r.amount));
  assert.equal(saleSum, 664000);
});
test('B-04: مرتب‌سازی نزولی تاریخ و فیلتر متن', () => {
  const db = fixture();
  const rows = C.journalRows(db, { q: 'برنج' });
  assert.ok(rows.length >= 1);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].date >= rows[i].date);
});
test('B-04: عملکرد با ۱۰هزار سند زیر ۲۰۰ میلی‌ثانیه', () => {
  const db = fixture();
  for (let i = 0; i < 10000; i++) {
    db.sales.push({ id: 'x' + i, no: 2000 + i, date: '2026-11-' + String(1 + i % 28).padStart(2, '0'), items: [{ pid: 'p1', qty: 1, price: 33000, cost: 28000 }], total: 33000, customer: i % 2 ? 'مشتری ' + i : '', type: i % 2 ? 'credit' : 'cash' });
  }
  const t0 = performance.now();
  const rows = C.journalRows(db, { from: '2026-11-01', to: '2026-11-30' });
  const ms = performance.now() - t0;
  assert.ok(rows.length >= 10000);
  assert.ok(ms < 200, 'زمان اجرا: ' + ms + 'ms');
});

/* ---------- ۱۲. وام و اقساط (D-01) ---------- */
test('D-01: جدول اقساط ساده جمعش با کل قابل پرداخت برابر است', () => {
  const s = C.loanSchedule({ principal: 20000000, n: 10, rate: 0, fee: 0, mode: 'simple', start: '2026-11-01' });
  assert.equal(s.installments.length, 10);
  assert.equal(C.sum(s.installments.map(i => i.amount)), s.totalPayable);
  assert.equal(C.addJalMonths(C.jalToIso(1405, 8, 10), 1), C.jalToIso(1405, 9, 10)); /* قسط ماه بعد — همان روز ماه */
});
test('D-01: اقساط پیشرفته = اصل مساوی + کارمزد روی مانده', () => {
  const s = C.loanSchedule({ principal: 12000000, n: 3, fee: 100000, rate: 0, mode: 'advanced', start: '2026-11-01' });
  assert.equal(s.installments[0].principal, 4000000);
  assert.equal(s.installments[0].amount, 4100000);
  assert.equal(s.installments[2].fee, 100000); /* ماندهٔ آخر صفر است */
  assert.equal(s.installments[2].amount, 4100000);
});
test('D-01: ماندهٔ باقیمانده و پرداخت زودتر از موعد', () => {
  const l = fixture().loans.find(x => x.id === 'l2');
  assert.equal(C.loanRemaining(l), 4000000);
  assert.equal(C.loanPaidTotal(l), 2000000);
  const st = C.loanStatus(l, '2026-12-01');
  assert.equal(st.paidCount, 1);
  assert.equal(st.overdue, 0);
  assert.equal(st.nextDue, '2027-05-01');
});
test('D-01: جریمهٔ دیرکرد درصد روزانه درست است', () => {
  const inst = { amount: 1000000, dueDate: '2026-11-01', paid: false };
  assert.equal(C.penaltyOf(inst, 0.1, '2026-11-11'), 10000); /* ۱۰ روز × ۰٫۱٪ */
  assert.equal(C.penaltyOf(inst, 0.1, '2026-10-20'), 0);
  assert.equal(C.penaltyOf({ ...inst, paid: true }, 0.1, '2026-12-01'), 0);
});

/* ---------- ۱۳. بودجه (D-02) ---------- */
test('D-02: مصرف به‌سفار و هشدار تجاوز', () => {
  const db = fixture();
  const u = C.budgetUsage(db.budgets, db.expenses, '1405-08'); /* 2026-11-20 → ۱۴۰۵/۰۸ */
  /* اسناد آبان ۱۴۰۵ */
  const bg = u.find(b => b.cat === 'اجاره');
  assert.equal(bg.used, 2500000);
  assert.equal(bg.pct, 83);
  assert.equal(bg.over, false);
  db.expenses.push({ id: 'e9', date: '2026-11-19', cat: 'اجاره', amount: 700000, pay: 'cash' }); /* هنوز آبان */
  const u2 = C.budgetUsage(db.budgets, db.expenses, '1405-08');
  assert.equal(u2[0].over, true);
  assert.equal(u2[0].pct, 107);
});

/* ---------- ۱۴. جستجوی سراسری (E-04) ---------- */
test('E-04: جستجوی نام/مبلغ/شماره چک درست و سریع است', () => {
  const db = fixture();
  const r1 = C.searchAll(db, 'رضایی');
  assert.ok(r1.parties.length >= 1 || r1.docs.length >= 1);
  const r2 = C.searchAll(db, '598,000');
  assert.ok(r2.docs.some(d => d.name.includes('فروش')));
  const r3 = C.searchAll(db, '123');
  assert.ok(r3.cheques.length >= 1);
  assert.ok(r1.ms < 200);
});
test('E-04: جستجو با ۱۰هزار سند زیر ۲۰۰ میلی‌ثانیه', () => {
  const db = fixture();
  for (let i = 0; i < 10000; i++) db.sales.push({ id: 'y' + i, no: i, date: '2026-01-01', items: [], total: i * 1000, customer: 'ک' + i, type: 'cash' });
  const r = C.searchAll(db, 'ک999');
  assert.ok(r.ms < 200);
});

/* ---------- ۱۵. برچسب‌ها (E-05) ---------- */
test('E-05: گزارش برچسب جمع و تعداد را می‌دهد', () => {
  const db = fixture();
  db.sales[0].tags = ['نوروز'];
  db.sales[1].tags = ['نوروز'];
  db.expenses[0].tags = ['اجاره‌نامه'];
  const rep = C.tagReport(db);
  const n = rep.find(r => r.tag === 'نوروز');
  assert.equal(n.count, 2);
  assert.equal(n.total, 664000);
});

/* ---------- ۱۶. سفارش و رزرو (D-04) ---------- */
test('D-04: موجودی در دسترس = موجودی − سفارش‌های باز', () => {
  const db = fixture();
  /* p1: stock 26، سفارش باز ۵ عدد → ۲۱ */
  assert.equal(C.availableStock(db, db.products[0]), 21);
  db.orders[0].status = 'canceled';
  assert.equal(C.availableStock(db, db.products[0]), 26);
});
test('D-04: رزرو با واحد کارتن درست حساب می‌شود', () => {
  const db = fixture();
  db.orders.push({ id: 'o3', status: 'open', items: [{ pid: 'p1', qty: 1, uScale: 12 }] });
  assert.equal(C.availableStock(db, db.products[0]), 9);
});

/* ---------- ۱۷. سطل زباله (A-04) ---------- */
test('A-04: لیست سطل و یافتن سند حذف‌شده', () => {
  const db = fixture();
  db.sales[0].deletedAt = '2026-11-27T10:00';
  db.products[1].deletedAt = '2026-11-27T11:00';
  const list = C.trashList(db);
  assert.equal(list.length, 2);
  assert.equal(list[0].type, 'product'); /* جدیدتر اول */
  const doc = C.trashFind(db, 'sale', 's1');
  assert.equal(doc.no, 1001);
  assert.ok(doc.deletedAt);
});

/* ---------- ۱۸. یادآورها (D-03) ---------- */
test('D-03: چک ۳ روز مانده و قسط معوق در یادآور می‌آید', () => {
  const db = fixture();
  const rem = C.reminders(db, '2026-11-27', [1, 3, 7]);
  /* c1 سررسید 2026-11-30 → ۳ روز */
  assert.ok(rem.cheques.some(c => c.id === 'c1' && c.days === 3));
  /* قسط وام l1 سررسید 2026-12-01 → ۴ روز؛ در پنجره نیست */
  assert.ok(!rem.installments.some(i => i.loanId === 'l1'));
  /* چک قدیمی سررسیدگذشته حذف وضعیت open نیست... c2 صادرهٔ سررسید 2026-12-15 → ۱۸ روز؛ نیست */
  assert.ok(!rem.cheques.some(c => c.id === 'c2'));
  const rem2 = C.reminders(db, '2026-12-02', [1, 3, 7]);
  assert.ok(rem2.installments.some(i => i.loanId === 'l1' && i.overdue));
});
test('D-02: بودجهٔ نزدیک به سقف در یادآور می‌آید', () => {
  const db = fixture();
  db.budgets[0].amount = 2700000; /* مصرف ۲.۵م از ۲.۷م = ۹۳٪ */
  const rem = C.reminders(db, '2026-11-20');
  assert.ok(rem.budgets.some(b => b.cat === 'اجاره' && b.pct >= 90));
});

/* ---------- ۱۹. قالب یادآوری بدهی (D-05) ---------- */
test('D-05: قالب متن مبلغ و نام و فروشگاه را درست پر می‌کند', () => {
  const txt = C.debtTemplateFill('{name} گرامی؛ ماندهٔ حساب شما {amount} تومان است. — {shop}', { name: 'آقای رضایی', amount: 598000, shop: 'فروشگاه تست' });
  assert.equal(txt, 'آقای رضایی گرامی؛ ماندهٔ حساب شما ۵۹۸٬۰۰۰ تومان است. — فروشگاه تست'.replace('۵۹۸٬۰۰۰', '598,000'));
});

/* ---------- ۲۰. مهاجرت و سازگاری پشتیبان قدیمی (الزام A-0x) ---------- */
test('مهاجرت پشتیبان قدیمی v3 بدون از دست رفتن داده', () => {
  const old = {
    version: 3,
    settings: { shopName: 'قدیمی', openingCash: 5000000, invSeq: 1010, purSeq: 5010 },
    products: [{ id: 'p9', name: 'کالای قدیمی', buy: 1000, sell: 1500, stock: 7 }],
    sales: [{ id: 's9', no: 1009, date: '2026-05-01', items: [{ pid: 'p9', qty: 2, price: 1500, cost: 1000 }], total: 3000, customer: '', type: 'cash', settled: true }],
    purchases: [], expenses: [], payments: [], cheques: [], returns: [], banks: [], bankTx: [], parties: [], openings: {}
  };
  const m = C.migrateX(JSON.parse(JSON.stringify(old)));
  assert.equal(m.version, 4);
  assert.equal(m.products[0].name, 'کالای قدیمی');
  assert.equal(m.sales.length, 1);
  assert.equal(m.products[0].min, 0);
  assert.equal(m.products[0].unit, 'عدد');
  assert.deepEqual(m.cats.expense, C.DEFAULT_CATS);
  assert.ok(Array.isArray(m.loans) && m.loans.length === 0);
  assert.ok(Array.isArray(m.budgets));
  assert.equal(m.settings.lockMins, 5);
  assert.equal(m.settings.autoBackup, true);
  /* دوباره مهاجرت روی دیتای مهاجرت‌شده نباید چیزی خراب کند */
  const m2 = C.migrateX(m);
  assert.equal(m2.version, 4);
  assert.equal(m2.sales.length, 1);
});
test('مهاجرت دادهٔ دمو (seed کامل) همهٔ آرایه‌ها را حفظ می‌کند', () => {
  const db = fixture();
  const before = JSON.stringify({ sales: db.sales.length, products: db.products.length, purchases: db.purchases.length, expenses: db.expenses.length, cheques: db.cheques.length });
  const m = C.migrateX(db);
  const after = JSON.stringify({ sales: m.sales.length, products: m.products.length, purchases: m.purchases.length, expenses: m.expenses.length, cheques: m.cheques.length });
  assert.equal(before, after);
  assert.equal(m.settings.theme, 'dark');
  assert.deepEqual(m.warehouses.map(w => w.id), ['w1', 'w2']);
});

/* ---------- ۲۱. لاگ تغییر (A-04) ---------- */
test('A-04: diff لاگ تغییر فیلد را از/به ثبت می‌کند', () => {
  const a = fixture();
  const b = JSON.parse(JSON.stringify(a));
  b.expenses[0].amount = 2600000;
  b.sales[1].customer = 'خانم سارا';
  const log = C.diffChangeLog(a, b, '2026-11-27T12:00');
  const amt = log.find(l => l.entity === 'expense' && l.field === 'amount');
  assert.ok(amt);
  assert.ok(amt.to.includes('2600000'));
  const cust = log.find(l => l.entity === 'sale' && l.field === 'customer');
  assert.ok(cust && cust.to.includes('سارا'));
});
test('A-04: ویرایش بدون تغییر لاگ نمی‌سازد', () => {
  const a = fixture();
  const b = JSON.parse(JSON.stringify(a));
  assert.equal(C.diffChangeLog(a, b, 'x').length, 0);
});

/* ---------- ۲۲. ادغام سرفصل (B-05) ---------- */
test('B-05: ادغام دو دسته اسناد را منتقل و مانده را به‌روز می‌کند', () => {
  const db = fixture();
  const n = C.mergeExpenseCats(db, 'حمل و نقل', 'متفرقه');
  assert.equal(n, 1);
  assert.equal(db.expenses.find(e => e.id === 'e2').lines[0].cat, 'متفرقه');
  assert.ok(!db.cats.expense.includes('حمل و نقل'));
  assert.ok(db.cats.expense.includes('متفرقه'));
  const pl = C.profitLoss(db, '2026-11-01', '2026-11-30');
  /* e2 خودش cat=متفرقه است ولی چون lines دارد، ردیف‌هایش جدا شمرده می‌شوند: حمل→متفرقه ۱۸۰ + تعمیرات ۱۲۰ */
  assert.equal(pl.byCat['متفرقه'], 180000);
  assert.equal(pl.byCat['تعمیرات'], 120000);
  assert.ok(!pl.byCat['حمل و نقل']);
});

/* ---------- ۲۳. پشتیبان خودکار (A-02) ---------- */
test('A-02: چرخش snapshot فقط N نسخهٔ آخر را نگه می‌دارد', () => {
  const snaps = [
    { ts: 1, name: 'a' }, { ts: 5, name: 'e' }, { ts: 3, name: 'c' }, { ts: 2, name: 'b' }, { ts: 4, name: 'd' }
  ];
  const kept = C.rotateSnaps(snaps, 3);
  assert.deepEqual(kept.map(s => s.name), ['e', 'd', 'c']);
});

/* ---------- ۲۴. گردش کالا (F-03) ---------- */
test('F-03: گردش کالا ورود/خروج/حاشیهٔ سود را می‌دهد', () => {
  const db = fixture();
  const rep = C.turnoverReport(db, '2026-11-01', '2026-11-30');
  const p1 = rep.find(r => r.pid === 'p1');
  assert.equal(p1.inQty, 41); /* خرید ۴۰ + برگشت فروش ۱ */
  assert.equal(p1.outQty, 2); /* در بازهٔ آبان فقط فروش س۱ */
  assert.equal(p1.margin, 66000 - 56000 - 5000); /* فروش ۲ عدد منهای بهای آن منهای سود برگشت */
  assert.equal(p1.stagnant, false);
  const p3 = rep.find(r => r.pid === 'p3');
  assert.equal(p3.stagnant, true);
});

/* ---------- ۲۵. انبارها (C-05) ---------- */
test('C-05: انتقال بین انبارها جمع کل را ثابت نگه می‌دارد', () => {
  const db = fixture();
  const ws = C.warehouseStock(db);
  assert.equal(ws.list[1].stock, 6); /* ۶ عدد به شعبهٔ ۲ رفته */
  assert.equal(ws.movedOut, 6);
  const total = ws.list.reduce((a, x) => a + (x.stock == null ? 26 - ws.movedOut : x.stock), 0);
  assert.equal(total, 26);
});

/* ---------- ۲۶. ماندهٔ بانک با وام و کارمزد ---------- */
test('ماندهٔ بانک: واریز وام اضافه و اقساط کم می‌شود', () => {
  const db = fixture();
  /* b1: افتتاحیه ۸م + سود ۱۲۰هزار − کارمزد ۲۵هزار + وام ۲۰م − اقساط ۰ = ۲۸.۰۹۵.۰۰۰ */
  assert.equal(C.bankBalanceAsOf(db, 'b1'), 8000000 + 120000 - 25000 + 20000000);
  db.loans[0].installments[0].paid = true;
  db.loans[0].installments[0].paidDate = '2026-12-01';
  assert.equal(C.bankBalanceAsOf(db, 'b1', '2026-12-02'), 8000000 + 120000 - 25000 + 20000000 - 2000000);
});
test('صندوق با وام نقدی و قسط آن درست تغییر می‌کند', () => {
  /* دیتای مینیمال: فقط افتتاحیهٔ صندوق و وام نقدی */
  const db = { version: 4, settings: { openingCash: 10000000 }, sales: [], purchases: [], expenses: [], payments: [], cheques: [], returns: [], banks: [], bankTx: [], miscIncome: [],
    loans: [{ id: 'l3', type: 'in', principal: 5000000, via: 'cash', startDate: '2026-11-05', installments: [{ no: 1, dueDate: '2026-12-05', amount: 1000000, paid: true, paidDate: '2026-12-06' }] }] };
  assert.equal(C.cashBalanceAsOf(db, '2026-11-10'), 15000000); /* دریافت وام نقدی */
  assert.equal(C.cashBalanceAsOf(db, '2026-12-10'), 14000000); /* پرداخت قسط */
  db.loans[0].installments[0].paid = false; db.loans[0].installments[0].paidDate = '';
  assert.equal(C.cashBalanceAsOf(db, '2026-12-10'), 15000000); /* قسط پرداخت‌نشده اثری ندارد */
});

test('درآمد متفرقهٔ بانکی ماندهٔ حساب بانکی را زیاد می‌کند', () => {
  const db = { version: 4, settings: { openingCash: 0 }, sales: [], purchases: [], expenses: [], payments: [], cheques: [], returns: [], banks: [{ id: 'b1', name: 'ملی', opening: 5000000 }], bankTx: [], miscIncome: [{ id: 'mi', date: '2026-11-20', cat: 'کمیسیون', amount: 300000, pay: 'bank', bankId: 'b1' }], loans: [] };
  assert.equal(C.bankBalanceAsOf(db, 'b1'), 5300000);
  assert.equal(C.cashBalanceAsOf(db, '2026-12-01'), 0); /* به صندوق نرفته */
  assert.equal(C.profitLoss(db, '2026-11-01', '2026-11-30').misc, 300000);
});

/* ---------- ۲۶ب. پشتیبان رمزنگاری‌شده (G-03 پایه — AES-GCM) ---------- */
test('G-03: رمزنگاری و بازگشت پشتیبان با گذرواژه درست رفت‌وبرگشت کامل دارد', async () => {
  const data = JSON.stringify({ hello: 'دادهٔ فارسی 🔒', sales: [1, 2, 3] });
  const blob = await C.encBackup(data, 'رمز عبور عجیب ۱۲۳');
  assert.ok(blob.startsWith('eyJ2Ijox')); /* پاکت JSON */
  const back = await C.decBackup(blob, 'رمز عبور عجیب ۱۲۳');
  assert.equal(back, data);
});
test('G-03: گذرواژهٔ غلط باز نمی‌کند و فایل دستکاری‌شده خطا می‌دهد', async () => {
  const blob = await C.encBackup('{"a":1}', 'درست');
  await assert.rejects(() => C.decBackup(blob, 'غلط'), /|/);
  const env = JSON.parse(C.unb64(blob));
  env.ct = env.ct.slice(0, -2) + 'zz'; /* دستکاری متن رمز */
  await assert.rejects(() => C.decBackup(C.b64(JSON.stringify(env)), 'درست'));
  await assert.rejects(() => C.decBackup(C.b64('این اصلا JSON نیست'), 'هرچه'));
});
test('G-03: هر بار salt و iv تازه — دو فایل از یک داده یکسان متفاوت‌اند', async () => {
  const a = await C.encBackup('x', 'p');
  const b = await C.encBackup('x', 'p');
  assert.notEqual(a, b);
});

/* ---------- ۲۶ت. پارسر پیامک بانکی (G-01) ---------- */
test('G-01: واریز تومانی با نام بانک و کارت', () => {
  const p = C.parseBankSms('واریز 2,500,000 تومان از بانک ملت به کارت 6037****1234');
  assert.ok(p && p.dir === 'in' && p.amount === 2500000 && p.bank === 'ملت' && p.card === '1234', JSON.stringify(p));
});
test('G-01: برداشت ریالی تبدیل به تومان می‌شود', () => {
  const p = C.parseBankSms('برداشت 900000 ریال از بانک ملت، کارت 5859****5678');
  assert.ok(p && p.dir === 'out' && p.amount === 90000 && p.rial === true, JSON.stringify(p));
});
test('G-01: خرید با ارقام فارسی و کارت به کارت', () => {
  const p1 = C.parseBankSms('خرید ۵۰۰۰۰۰ تومان از فروشگاه، بانک صادرات کارت 4567**8901');
  assert.ok(p1 && p1.dir === 'out' && p1.amount === 500000 && p1.card === '8901', JSON.stringify(p1));
  const p2 = C.parseBankSms('انتقال کارت به کارت مبلغ:1,200,000 تومان بانک تجارت');
  assert.ok(p2 && p2.dir === 'out' && p2.amount === 1200000 && p2.bank === 'تجارت', JSON.stringify(p2));
});
test('G-01: کارمزد و سود سپرده', () => {
  const fee = C.parseBankSms('کارمزد مبلغ 5,500 ریال بانک ملی');
  assert.ok(fee && fee.dir === 'fee' && fee.amount === 550, JSON.stringify(fee));
  const so = C.parseBankSms('سود سپرده 180,000 تومان بانک پاسارگاد');
  assert.ok(so && so.dir === 'in' && so.amount === 180000, JSON.stringify(so));
});
test('G-01: پیامک غیر مالی و بدون جهت/مبلغ کنار گذاشته می‌شود', () => {
  assert.equal(C.parseBankSms('سلام فردا میای؟'), null);
  assert.equal(C.parseBankSms('موجودی شما کم است لطفا شارژ کنید'), null);
  assert.equal(C.parseBankSms('واریز به حساب شما انجام شد'), null); /* بدون مبلغ */
  assert.equal(C.parseBankSms('پرداخت مبلغ 500 تومان'), null); /* مبلغ زیر ۱۰۰۰ */
});
test('G-01: hash سندها یکتا و ضدتکرار', () => {
  const a = { bank: 'ملت', date: '2026-11-27', amount: 100, dir: 'in', card: '1234' };
  assert.equal(C.smsHash(a), 'ملت|2026-11-27|100|in|1234');
});

/* ---------- ۲۷. جمع‌بندی سازگاری: بازکردن JSON پشتیبان قدیمی در نسخهٔ جدید ---------- */
test('خروجی JSON نسخهٔ جدید shape نسخهٔ قدیمی را نگه می‌دارد', () => {
  const db = fixture();
  const m = C.migrateX(db);
  const j = JSON.parse(JSON.stringify(m));
  ['products', 'sales', 'purchases', 'expenses', 'payments', 'cheques', 'returns', 'banks', 'bankTx', 'parties'].forEach(k => {
    assert.ok(Array.isArray(j[k]), k + ' آرایه است');
  });
  assert.equal(typeof j.settings.shopName, 'string');
  assert.equal(j.sales[1].total, 598000);
});

/* ---------- ۲۸. ویرایش وام و ماندهٔ وام از قبل (E-01) ---------- */
test('E-01: علامت‌گذاری اقساط پرداخت‌شدهٔ از قبل ماندهٔ وام را درست می‌کند', () => {
  const sch = C.loanSchedule({ principal: 12000000, n: 12, rate: 0, fee: 0, mode: 'simple', start: '2026-05-01' });
  const l = { id: 'lx', type: 'in', principal: 12000000, installments: sch.installments };
  assert.equal(C.loanRemaining(l), sch.totalPayable); /* قبل از ثبت، کل جدول باز است */
  const paid5 = C.sum(sch.installments.slice(0, 5).map(i => i.amount));
  C.loanApplyPaidCount(l.installments, 5);
  assert.equal(C.loanStatus(l).paidCount, 5);
  assert.equal(C.loanRemaining(l), sch.totalPayable - paid5);
  assert.ok(l.installments[4].paid && l.installments[4].paidDate);
  assert.ok(!l.installments[5].paid);
  /* برگشت: کسر تعداد پرداخت‌شده‌ها مانده را کامل برمی‌گرداند */
  C.loanApplyPaidCount(l.installments, 0);
  assert.equal(C.loanRemaining(l), sch.totalPayable);
  /* clamp: تعداد بیشتر از طول جدول خطا نمی‌دهد */
  C.loanApplyPaidCount(l.installments, 99);
  assert.equal(C.loanStatus(l).paidCount, 12);
});
test('E-01: ویرایش با جدول دستی — مبلغ/سررسید/وضعیت و شماره‌گذاری از نو', () => {
  const l = fixture().loans.find(x => x.id === 'l1');
  C.loanApplyEdits(l, { installments: [
    { dueDate: '2026-12-05', amount: 1500000, paid: true, paidDate: '2026-12-05' },
    { dueDate: '2027-01-05', amount: 2500000, paid: false },
    { dueDate: '2027-02-05', amount: -100, paid: false } /* مبلغ منفی → صفر */
  ] });
  assert.equal(l.installments.length, 3);
  assert.equal(l.installments[0].no, 1);
  assert.equal(l.installments[2].no, 3);
  assert.equal(l.installments[0].paid, true);
  assert.equal(l.installments[0].paidDate, '2026-12-05');
  assert.equal(l.installments[2].amount, 0);
  assert.equal(C.loanRemaining(l), 2500000);
});
test('E-01: تغییر پارامترهای جدول آن را بازسازی و وضعیت پرداخت اقساط را حفظ می‌کند', () => {
  const sch = C.loanSchedule({ principal: 20000000, n: 10, rate: 0, fee: 0, mode: 'simple', start: '2026-01-01' });
  const l = { id: 'ly', type: 'in', principal: 20000000, fee: 0, rate: 0, mode: 'simple', startDate: '2026-01-01', installments: sch.installments };
  C.loanApplyPaidCount(l.installments, 3);
  C.loanApplyEdits(l, { n: 6, principal: 18000000 });
  assert.equal(l.installments.length, 6);
  assert.equal(l.installments.filter(i => i.paid).length, 3); /* ۳ قسط پرداخت‌شده حفظ شد */
  assert.equal(l.principal, 18000000);
  assert.equal(l.installments[0].amount, 3000000); /* ۱۸م/۶ */
  assert.ok(!l.installments[3].paid); /* فقط سه قسط اول پرداخت‌شده است */
  /* بدون تغییر واقعی، جدول دست نمی‌خورد */
  const before = JSON.parse(JSON.stringify(l.installments));
  C.loanApplyEdits(l, { party: 'فقط متن' });
  assert.deepEqual(l.installments, before);
});
test('E-01: ویرایش اطلاعات متنی و وصل وجوه بدون دست‌زدن به جدول', () => {
  const l = fixture().loans.find(x => x.id === 'l2');
  const instBefore = JSON.parse(JSON.stringify(l.installments));
  C.loanApplyEdits(l, { party: 'بانک ملی', note: 'وام قدیمی سال قبل', via: 'bank', bankId: 'b1', type: 'in' });
  assert.equal(l.party, 'بانک ملی');
  assert.equal(l.note, 'وام قدیمی سال قبل');
  assert.equal(l.via, 'bank');
  assert.equal(l.bankId, 'b1');
  assert.equal(l.type, 'in');
  assert.deepEqual(l.installments, instBefore);
});
test('E-01: ماندهٔ وام از قبل در ترازنامه درست می‌نشیند', () => {
  const dbx = fixture();
  const sch = C.loanSchedule({ principal: 24000000, n: 24, rate: 0, fee: 0, mode: 'simple', start: '2025-11-01' });
  const l = { id: 'lz', type: 'in', principal: 24000000, via: 'bank', bankId: 'b1', startDate: '2025-11-01', installments: sch.installments };
  C.loanApplyPaidCount(l.installments, 10);
  dbx.loans.push(l);
  const rem = C.loanRemaining(l);
  assert.ok(rem > 0 && rem < sch.totalPayable);
  const bs = C.balanceSheet(dbx, '9999-12-31');
  const l1rem = C.loanRemaining(dbx.loans.find(x => x.id === 'l1'));
  assert.equal(bs.liabilities.loans, rem + l1rem); /* وام l1 فیکسچر هم حساب می‌شود */
  assert.equal(bs.balanced, true);
  /* بعد از ویرایش به ۱۵ قسط پرداخت‌شده، بدهی ترازنامه کم می‌شود */
  C.loanApplyEdits(l, { n: 24, installments: l.installments.map(i => ({ dueDate: i.dueDate, amount: i.amount, paid: l.installments.indexOf(i) < 15 })) });
  const bs2 = C.balanceSheet(dbx, '9999-12-31');
  assert.ok(bs2.liabilities.loans < bs.liabilities.loans);
});

/* ---------- F-01 — اصلاح ترازنامه و سود و زیان ---------- */
test('F-01: ترازنامه — طلب طرف‌حساب دارایی است و سرمایه = سرمایه اولیه + سود دوره', () => {
  const db = {
    settings: { openingCash: 10000000 },
    products: [],
    sales: [{ id: 's1', no: 1, date: '2026-11-01', items: [{ pid: 'p1', qty: 1, price: 6000000, cost: 4000000 }], total: 6000000, customer: 'مشتری الف', type: 'credit' }],
    purchases: [{ id: 'pu1', no: 1, date: '2026-11-01', items: [{ pid: 'p1', qty: 1, price: 4000000, cost: 4000000 }], total: 4000000, pay: 'cash' }],
    expenses: [{ id: 'e1', date: '2026-11-02', cat: 'اجاره', amount: 1000000, pay: 'cash' }],
    returns: [], payments: [], cheques: [], bankTx: [], banks: [], miscIncome: [], loans: [],
    openings: {}, stockOpenings: {}, stockAdjust: []
  };
  const bs = C.balanceSheet(db, null);
  assert.equal(bs.assets.cash, 5000000);            /* 10m − خرید نقدی 4m − هزینه 1m */
  assert.equal(bs.assets.receivables, 6000000);     /* طلب از «مشتری الف» — قبلاً اصلاً حساب نمی‌شد */
  assert.equal(bs.liabilities.total, 0);
  assert.equal(bs.equity, 11000000);
  const pl = C.profitLoss(db, '2026-11-01', '2026-11-30');
  assert.equal(pl.net, 1000000);                    /* فروش 6m − بهای 4m − هزینه 1m */
  assert.equal(bs.equity, db.settings.openingCash + pl.net); /* هویت حسابداری */
});

test('F-01: ماندهٔ وام به تاریخ ترازنامه — اقساط بعد از آن تاریخ کسر نمی‌شوند', () => {
  const db = fixture();
  /* l1: هیچ قسطی پرداخت نشده → همیشه 4m */
  assert.equal(C.loanRemainingAsOf(db.loans[0], '2026-11-15'), 4000000);
  /* l2: قسط اول 2m در 2026-11-11 پرداخت شده */
  assert.equal(C.loanRemainingAsOf(db.loans[1], '2026-11-05'), 6000000); /* قبل از پرداخت */
  assert.equal(C.loanRemainingAsOf(db.loans[1], null), 4000000);         /* وضع فعلی */
  const bsPast = C.balanceSheet(db, '2026-11-15'); /* بعد از شروع l2 و پرداخت قسط اولش */
  assert.equal(bsPast.liabilities.loans, 4000000);
  assert.equal(bsPast.assets.loansGiven, 4000000);
  const bsBefore = C.balanceSheet(db, '2026-11-05'); /* l2 هنوز شروع نشده → در دارایی نیست */
  assert.equal(bsBefore.assets.loansGiven, 0);
});

test('F-01: سود فروش اقساطی — بخش کارمزد + جریمهٔ قسط پرداخت‌شده', () => {
  const l = { type: 'out', mode: 'advanced', principal: 2000000, installments: [
    { no: 1, amount: 1100000, principal: 1000000, fee: 100000, paid: true, paidDate: '2026-11-10', penaltyPaid: 50000 },
    { no: 2, amount: 1100000, principal: 1000000, fee: 100000, paid: false }
  ] };
  assert.equal(C.loanFeePart(l, l.installments[0]), 100000);
  const pl = C.profitLoss({ loans: [l], bankTx: [], sales: [], purchases: [], expenses: [], returns: [], miscIncome: [] }, '2026-11-01', '2026-11-30');
  assert.equal(pl.loanIncome, 150000); /* کارمزد 100k + جریمه 50k — اصل قسط درآمد نیست */
  assert.equal(pl.byCat['کارمزد و جریمهٔ اقساط وام'], undefined); /* وام داده‌شده هزینه ندارد */
});

/* ---------- K-01 — قفل فعال‌سازی ---------- */
function hdMock() {
  return { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
}
test('K-01: کد دستگاه پایدار و با قالب درست ساخته می‌شود', () => {
  const mock = hdMock();
  const dev = C.hdDeviceCode(mock);
  assert.match(dev, /^[23456789ABCDEFGHJKMNPQRTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRTUVWXYZ]{4}$/);
  assert.equal(C.hdDeviceCode(mock), dev); /* بعد از ذخیره پایدار است */
  mock.setItem('hd_dev', 'ABCD-EFGH-JKMN');
  assert.equal(C.hdDeviceCode(mock), 'ABCD-EFGH-JKMN'); /* مقدار ذخیره‌شده برگردانده می‌شود */
});

test('K-01: کد فعال‌سازی — درست/غلط، نرمال‌سازی و بررسی وضعیت', () => {
  const mock = hdMock();
  const dev = 'ABCD-EFGH-JKMN';
  mock.setItem('hd_dev', dev);
  const code = C.hdActivationFor(dev);
  assert.match(code.replace(/-/g, ''), /^[23456789ABCDEFGHJKMNPQRTUVWXYZ]{16}$/);
  assert.match(code, /^[23456789ABCDEFGHJKMNPQRTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRTUVWXYZ]{4}$/);
  assert.ok(C.hdCheckActivation(code, dev));
  assert.ok(C.hdCheckActivation(code.toLowerCase(), dev));                     /* حروف کوچک */
  assert.ok(C.hdCheckActivation(code.replace(/-/g, ' '), dev));                /* بدون خط تیره */
  assert.equal(C.hdCheckActivation('2222-2222-2222-2222', dev), false);        /* کد غلط */
  assert.equal(C.hdCheckActivation(code, 'ZZZZ-ZZZZ-ZZZZ'), false);            /* دستگاه دیگر */
  /* برای همان دستگاه دو بار یکسان (قطعی) */
  assert.equal(C.hdActivationFor(dev), C.hdActivationFor(dev));
  assert.notEqual(C.hdActivationFor(dev), C.hdActivationFor('WXYZ-WXYZ-WXYZ')); /* دستگاه دیگر کد دیگر */
});

test('K-01: فعال‌سازی جدا از db است — بکاپ بین گوشی‌ها منتقل نمی‌شود', () => {
  const phone1 = hdMock();
  phone1.setItem('hd_dev', 'ABCD-EFGH-JKMN');
  const code = C.hdActivationFor('ABCD-EFGH-JKMN');
  assert.ok(C.hdActivate(code, phone1));
  assert.ok(C.hdIsActive(phone1));
  /* «بکاپ» کد فعال‌سازی را به گوشی دیگری ببرند — گوشی دوم کد دستگاه خودش را دارد */
  const phone2 = hdMock();
  phone2.setItem('hd_dev', 'WXYZ-WXYZ-WXYZ');
  phone2.setItem('hd_act', phone1.getItem('hd_act')); /* همان رکورد کپی شد */
  assert.equal(C.hdIsActive(phone2), false); /* چون کد دستگاهش فرق دارد → قفل */
  /* گوشی دوم فقط با کد مخصوص خودش باز می‌شود */
  assert.ok(C.hdActivate(C.hdActivationFor('WXYZ-WXYZ-WXYZ'), phone2));
  assert.ok(C.hdIsActive(phone2));
  /* فعال‌سازی مالک */
  const owner = hdMock();
  assert.ok(C.hdOwnerUnlock('2580'));
  assert.equal(C.hdOwnerUnlock('2581'), false);
  assert.ok(C.hdOwnerUnlock('۲۵۸۰')); /* ارقام فارسی هم پذیرفته می‌شود */
  assert.ok(C.hdOwnerActivate(owner));
  assert.ok(C.hdIsActive(owner));
});
