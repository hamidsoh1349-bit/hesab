/* ============================================================
   حسابدار فروشگاه — هستهٔ منطق محاسباتی (بدون DOM)
   همهٔ محاسبات مالی/انباری/دوره‌ای اینجا و به‌صورت خالص پیاده شده
   تا در Node (تست‌های واحد) و مرورگر (اپ) یکسان اجرا شود.
   خروجی ذخیره‌سازی (shape آبجکت db و JSON پشتیبان) عیناً حفظ می‌شود.
   ============================================================ */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  root.HESAB_CORE = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const C = {};

  /* ---------- ابزار پایه ---------- */
  const sum = a => a.reduce((x, y) => x + (+y || 0), 0);
  C.sum = sum;
  const toEn = s => String(s == null ? '' : s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  C.toEn = toEn;
  const FA_DIG = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const faDig = s => String(s).replace(/\d/g, d => FA_DIG[+d]);
  C.faDig = faDig;
  const fmt = n => Math.round(+n || 0).toLocaleString('en-US');
  C.fmt = fmt;
  C.money = (n, unit) => fmt(n) + ' ' + (unit || 'تومان');
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  C.esc = esc;
  const uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  C.uid = uid;
  const num = v => { const n = +toEn(v).replace(/[^\d.-]/g, ''); return isNaN(n) ? 0 : n; };
  C.num = num;

  /* ---------- تقویم شمسی (الگوریتم تأییدشدهٔ خود اپ — عیناً از index.html) ---------- */
  const JMONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  C.JMONTHS = JMONTHS;
  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }
  function jalCal(jy, withoutLeap) {
    const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
    const bl = breaks.length, gy = jy + 621; let leapJ = -14, jp = breaks[0], jm, jump = 0, leap, leapG, march, n, i;
    if (jy < jp || jy >= breaks[bl - 1]) throw new Error('Invalid Jalaali year ' + jy);
    for (i = 1; i < bl; i += 1) { jm = breaks[i]; jump = jm - jp; if (jy < jm) break; leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm; }
    n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    march = 20 + leapJ - leapG;
    if (!withoutLeap) {
      if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
      leap = mod(mod(n + 1, 33) - 1, 4);
      if (leap === -1) leap = 4;
    }
    return { leap: leap, gy: gy, march: march };
  }
  function g2d(gy, gm, gd) {
    let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }
  function d2g(jdn) {
    let j, i, gd, gm, gy;
    j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    i = div(mod(j, 1461), 4) * 5 + 308;
    gd = div(mod(i, 153), 5) + 1;
    gm = mod(div(i, 153), 12) + 1;
    gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy: gy, gm: gm, gd: gd };
  }
  function j2d(jy, jm, jd) { const r = jalCal(jy, true); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; }
  function d2j(jdn) {
    const gy = d2g(jdn).gy; let jy = gy - 621; const r = jalCal(jy, false); const jdn1f = g2d(gy, 3, r.march); let jd, jm, k;
    k = jdn - jdn1f;
    if (k >= 0) { if (k <= 185) { jm = 1 + div(k, 31); jd = mod(k, 31) + 1; return { jy: jy, jm: jm, jd: jd }; } else k -= 186; }
    else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
    jm = 7 + div(k, 30); jd = mod(k, 30) + 1;
    return { jy: jy, jm: jm, jd: jd };
  }
  C.isoToJal = iso => {
    if (!iso) return null;
    const p = String(iso).split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return null;
    try { const r = d2j(g2d(p[0], p[1], p[2])); return { jy: r.jy, jm: r.jm, jd: r.jd }; } catch (e) { return null; }
  };
  C.jalToIso = (jy, jm, jd) => { const r = d2g(j2d(jy, jm, jd)); return r.gy + '-' + String(r.gm).padStart(2, '0') + '-' + String(r.gd).padStart(2, '0'); };
  C.jalaliKey = iso => { const j = C.isoToJal(iso); return j ? j.jy + '-' + String(j.jm).padStart(2, '0') : ''; };
  C.jalMonthLen = (jy, jm) => jm <= 6 ? 31 : jm <= 11 ? 30 : (jalCal(jy, false).leap === 0 ? 30 : 29);
  C.isJalLeap = jy => jalCal(jy, false).leap === 0;
  /* امروز/افزایش روز (ISO میلادی — همان قالب اسناد اپ) */
  const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  C.todayISO = () => isoOf(new Date());
  C.isoOf = isoOf;
  C.dayISO = n => { const d = new Date(); d.setDate(d.getDate() - (+n || 0)); return isoOf(d); };
  C.futureISO = n => C.dayISO(-(+n || 0));
  C.addDaysISO = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
  C.daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
  /* افزودن n ماه شمسی به یک تاریخ ISO (برای جدول اقساط) */
  C.addJalMonths = (iso, n) => {
    const j = C.isoToJal(iso); if (!j) return iso;
    let m = j.jm - 1 + n, y = j.jy + div(m, 12); m = mod(m, 12) + 1;
    const d = Math.min(j.jd, C.jalMonthLen(y, m));
    return C.jalToIso(y, m, d);
  };

  /* ---------- SHA-256 (قفل PIN — هم‌سان با crypto استاندارد) ----------
     پیاده‌سازی روی آرایهٔ بایت UTF-8؛ نتیجه با node:crypto و WebCrypto یکسان است. */
  function sha256bytes(bytes) {
    const K = new Uint32Array([
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const l = bytes.length;
    const withLen = new Uint8Array(((l + 8) >> 6 << 6) + 64);
    withLen.set(bytes); withLen[l] = 0x80;
    const bitLenHi = Math.floor(l / 0x20000000), bitLenLo = (l << 3) >>> 0;
    const dv = new DataView(withLen.buffer);
    dv.setUint32(withLen.length - 8, bitLenHi); dv.setUint32(withLen.length - 4, bitLenLo);
    const w = new Uint32Array(64);
    const rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < withLen.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22);
        const mj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    let out = '';
    H.forEach(x => { out += (x >>> 0).toString(16).padStart(8, '0'); });
    return out;
  }
  C.sha256hex = s => {
    const str = String(s);
    let bytes;
    if (typeof TextEncoder !== 'undefined') bytes = new TextEncoder().encode(str);
    else { bytes = new Uint8Array(str.length); for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff; }
    return sha256bytes(bytes);
  };
  const pinSalt = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  C.pinSet = pin => { const salt = pinSalt(); return { salt, hash: C.sha256hex(salt + ':' + pin) }; };
  C.pinCheck = (pin, rec) => !!rec && !!rec.salt && C.sha256hex(rec.salt + ':' + pin) === rec.hash;

  /* ---------- پیامک بانکی (G-01) — پارس کامل محلی متن پیامک ----------
     هیچ چیزی به اینترنت نمی‌رود؛ فقط متن پیامک به سندتراکنش تبدیل می‌شود.
     خروجی: {dir:'in'|'out'|'fee', amount, bank, card, rial} یا null (پیامک غیر مالی) */
  C.BANK_SMS_BANKS = ['ملت', 'ملی', 'سپه', 'صادرات', 'تجارت', 'رفاه', 'مسکن', 'کشاورزی', 'پارسیان', 'پاسارگاد', 'سامان', 'شهر', 'آینده', 'اقتصاد نوین', 'انصار', 'توسعه صادرات', 'گردشگری', 'حکمت ایرانیان', 'ایران زمین', 'خاورمیانه', 'خوزستان', 'کوثر', 'مهر ایران', 'مهر اقتصاد', 'توکا', 'دی', 'پست', 'تعهید'];
  C.parseBankSms = (body, opts) => {
    opts = opts || {};
    let t = String(body || '').replace(/\u200c/g, ' ');
    t = t.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    if (!/\d{3,}/.test(t)) return null;
    const inW = /واریز|افزایش موجودی|شارژ|سود|بازگشت|وصول|اعتبار/;
    const outW = /برداشت|خرید|پرداخت|انتقال|قسط|خرج|بدهکار/;
    const feeW = /کارمزد|جریمه/;
    if (!inW.test(t) && !outW.test(t) && !feeW.test(t)) return null;
    const m = t.match(/مبلغ\s*:?\s*([\d,،.]{3,})/) || t.match(/([\d,،.]{4,})\s*(?:تومان|ریال)/) || t.match(/(?:تومان|ریال)\s*([\d,،.]{4,})/);
    if (!m) return null;
    let amount = +(m[1].replace(/[,،\s]/g, ''));
    if (!amount || amount < 1000) return null;
    const rial = /ریال/.test(t) ? true : /تومان/.test(t) ? false : !!opts.rialDefault;
    /* واحد هدف ذخیره‌سازی (R-01): پیش‌فرض تومان؛ با opts.target:'rial' خروجی ریالی می‌شود.
       پیامک دارای واحد (تومان/ریال) به واحد هدف تبدیل می‌شود؛ بی‌واحد طبق rialDefault درنظر گرفته می‌شود. */
    const target = opts.target === 'rial' ? 'rial' : 'toman';
    if (rial && target === 'toman') amount = Math.round(amount / 10);
    else if (!rial && target === 'rial') amount = Math.round(amount * 10);
    let dir;
    if (feeW.test(t)) dir = 'fee';
    else if (inW.test(t) && !outW.test(t)) dir = 'in';
    else if (outW.test(t) && !inW.test(t)) dir = 'out';
    else dir = /واریز|شارژ|سود/.test(t) ? 'in' : 'out';
    let bank = '';
    for (const b of C.BANK_SMS_BANKS) if (t.indexOf(b) >= 0) { bank = b; break; }
    if (!bank) { const bm = t.match(/بانک\s*([\u0600-\u06FF\u200c]+)/); if (bm) bank = bm[1]; }
    /* ۴ رقم آخر کارت: نزدیک واژهٔ «کارت» آخرین گروه چهاررقمی؛ وگرنه بعد از ستاره‌ها */
    let card = '';
    const ci = t.indexOf('کارت');
    if (ci >= 0) {
      const nums = t.slice(ci, ci + 24).match(/\d{4}/g);
      if (nums) card = nums[nums.length - 1];
    } else {
      const sm = t.match(/\*{2,}\s*(\d{4})/);
      if (sm) card = sm[1];
    }
    return { dir, amount, bank, card, rial };
  };
  /* اثر انگشت یک ردیف برای جلوگیری از تبدیل تکراری */
  C.smsHash = r => [r.bank || '', r.date || '', r.amount || 0, r.dir || '', r.card || ''].join('|');

  /* ---------- پشتیبان رمزنگاری‌شده (G-03 پایه) — AES-GCM 256 با کلید مشتق‌شدهٔ PBKDF2 ----------
     WebCrypto در مرورگر و Node (crypto.subtle) یکسان است؛ فایل خروجی پایه۶۴ با پاکت
     {v,kdf,iter,salt,iv,ct} — کلید از گذرواژهٔ کاربر مشتق می‌شود و هرگز ذخیره نمی‌شود. */
  const subtle = () => (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null;
  C.hex = bytes => { let out = ''; bytes.forEach(b => out += b.toString(16).padStart(2, '0')); return out; };
  C.unhex = h => {
    const out = new Uint8Array(h.length >> 1);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  };
  C.b64 = s => {
    const b = new TextEncoder().encode(String(s));
    let str = '';
    for (let i = 0; i < b.length; i++) str += String.fromCharCode(b[i]);
    return btoa(str);
  };
  C.unb64 = s => {
    const bin = atob(String(s).trim());
    const b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(b);
  };
  C._pbkdf2Key = async (pass, salt, iter) => {
    const s = subtle();
    const base = await s.importKey('raw', new TextEncoder().encode(String(pass)), 'PBKDF2', false, ['deriveKey']);
    return s.deriveKey({ name: 'PBKDF2', salt, iterations: iter || 210000, hash: 'SHA-256' }, base,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  };
  /* خروجی: رشتهٔ پایه۶۴ فایل .hesabenc — بدون گذرواژه غیرقابل بازکردن است */
  C.encBackup = async (plain, pass) => {
    const s = subtle();
    if (!s) throw new Error('رمزنگاری در این محیط در دسترس نیست');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await C._pbkdf2Key(pass, salt, 210000);
    const ct = await s.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(String(plain)));
    return C.b64(JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA256', iter: 210000, salt: C.hex(salt), iv: C.hex(iv), ct: C.hex(new Uint8Array(ct)) }));
  };
  /* بازگشت: متن JSON اصلی — گذرواژهٔ غلط یا فایل دستکاری‌شده خطا می‌دهد (auth tag) */
  C.decBackup = async (blob, pass) => {
    const s = subtle();
    if (!s) throw new Error('رمزگشایی در این محیط در دسترس نیست');
    let env;
    try { env = JSON.parse(C.unb64(blob)); } catch (e) { throw new Error('فایل پشتیبان معتبر نیست'); }
    if (!env || env.v !== 1 || env.kdf !== 'PBKDF2-SHA256' || !env.salt || !env.iv || !env.ct) throw new Error('فرمت پشتیبان رمزنگاری‌شده شناخته نشد');
    const key = await C._pbkdf2Key(pass, C.unhex(env.salt), +env.iter || 210000);
    const pt = await s.decrypt({ name: 'AES-GCM', iv: C.unhex(env.iv) }, key, C.unhex(env.ct));
    return new TextDecoder().decode(pt);
  };

  /* ---------- CSV (A-05) — سازگار با اکسل فارسی ---------- */
  C.csvEscape = v => {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; /* ضد تزریق فرمول اکسل */
    if (/[";\n,]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  C.csvRow = (fields, sep) => fields.map(C.csvEscape).join(sep || ',') + '\r\n';
  C.csvParse = (text, sep) => {
    const s = sep || ',';
    const rows = []; let row = [], cur = '', q = false;
    let t = String(text == null ? '' : text).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (q) {
        if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === s) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => !(r.length === 1 && r[0].trim() === ''));
  };
  /* عدد فارسی/هزارگان‌دار CSV → عدد */
  C.csvNum = v => C.num(String(v == null ? '' : v).replace(/[,،\s]/g, ''));
  C.toCSV = (headers, rows, sep, bom) =>
    (bom === false ? '' : '\uFEFF') + C.csvRow(headers, sep) + rows.map(r => C.csvRow(r, sep)).join('');

  /* ---------- محاسبات فاکتور با تخفیف (C-06) ---------- */
  /* line: {price,qty,discPct?,discAmt?} — تخفیف ردیفی، سپس تخفیف کل فاکتور (مبلغی یا درصدی) */
  C.saleTotals = (items, invDisc) => {
    let gross = 0, lineDisc = 0;
    items.forEach(it => {
      const g = (+it.price || 0) * (+it.qty || 0);
      const d = Math.min(g, (+it.discAmt || 0) + (it.discPct ? g * (+it.discPct) / 100 : 0));
      gross += g; lineDisc += d;
    });
    const base = gross - lineDisc;
    let invD = 0;
    if (invDisc) {
      if (invDisc.pct) invD = base * (+invDisc.pct) / 100;
      else if (invDisc.amt) invD = +invDisc.amt;
    }
    invD = Math.min(invD, base);
    return { gross, lineDisc, invDisc: invD, net: base - invD };
  };

  /* ---------- واحد شمارش و تبدیل (C-02) ---------- */
  /* qty: تعداد در واحد فروش (کارتن/مشت…)؛ uScale: تعداد واحد مبنا در هر واحد فروش */
  C.toBaseQty = (qty, uScale) => Math.round((+qty || 0) * (+uScale || 1));
  C.toSaleLabel = (baseQty, uName, uScale) => {
    const s = +uScale || 1;
    if (s <= 1) return C.fmt(baseQty) + ' ' + (uName || 'عدد');
    const packs = Math.floor(baseQty / s), rem = baseQty % s;
    let out = C.fmt(packs) + ' ' + (uName || 'بسته');
    if (rem) out += ' و ' + C.fmt(rem) + ' عدد';
    return out;
  };

  /* ---------- کاردکس رویدادمحور (C-04 / F-03) ---------- */
  /* dbLike حداقل: {products,purchases,sales,returns,stockAdjust?} — خروجی: سطرهای ورود/خروج با ماندهٔrunning */
  C.kardex = (dbLike, pid, opts) => {
    const o = opts || {};
    const from = o.from || '', to = o.to || '';
    const rows = [];
    const push = (date, kind, label, ref, inQty, outQty) => {
      if (from && date && date < from) return;
      if (to && date && date > to) return;
      rows.push({ date, kind, label, ref, inQty, outQty });
    };
    (dbLike.purchases || []).forEach(p => p.items.forEach(it => {
      if (it.pid === pid) push(p.date, 'in', 'خرید از ' + (p.supplier || '—') + ' (فاکتور ' + (p.no || '') + ')', p.id, C.toBaseQty(it.qty, it.uScale), 0);
    }));
    (dbLike.sales || []).forEach(s => s.items.forEach(it => {
      if (it.pid === pid) push(s.date, 'out', 'فروش' + (s.customer ? ' به ' + s.customer : ' نقدی') + ' (فاکتور ' + (s.no || '') + ')', s.id, 0, C.toBaseQty(it.qty, it.uScale));
    }));
    (dbLike.returns || []).forEach(r => r.items.forEach(it => {
      if (it.pid !== pid) return;
      if (r.type === 'sale') push(r.date, 'in', 'برگشت از فروش' + (r.party ? ' — ' + r.party : ''), r.id, C.toBaseQty(it.qty, it.uScale), 0);
      else push(r.date, 'out', 'برگشت به فروشنده', r.id, 0, C.toBaseQty(it.qty, it.uScale));
    }));
    (dbLike.stockAdjust || []).forEach(a => {
      if (a.pid !== pid) return;
      const q = +a.qty || 0;
      push(a.date, q >= 0 ? 'adj-in' : 'adj-out', 'اصلاح موجودی — ' + (a.reason || 'شمارش'), a.id, q >= 0 ? q : 0, q < 0 ? -q : 0);
    });
    rows.sort((a, b) => (a.date || '') < (b.date || '') ? -1 : (a.date || '') > (b.date || '') ? 1 : 0);
    const open = (dbLike.stockOpenings || {})[pid];
    let bal = 0, before = 0;
    if (open) { bal = +open.qty || 0; before = (!from || open.date <= from) ? bal : 0; }
    let opening = open && (!from || open.date <= from) ? +open.qty || 0 : 0;
    rows.forEach(r => { bal += r.inQty - r.outQty; r.bal = bal; });
    const totIn = sum(rows.map(r => r.inQty)), totOut = sum(rows.map(r => r.outQty));
    return { rows, opening, totIn, totOut, balance: opening + totIn - totOut };
  };
  /* موجودی رویدادمحور در نقطهٔ زمانی T (برای ترازنامه به تاریخ گذشته) */
  C.stockAsOf = (dbLike, pid, asOf) => {
    const k = C.kardex(dbLike, pid, { to: asOf });
    return k.balance;
  };
  /* هم‌ترازسازی: افتتاحیه را طوری تنظیم می‌کند که ماندهٔ کاردکس با عدد ثبت‌شدهٔ stock برابر شود */
  C.alignStockOpening = (dbLike, pid) => {
    const p = (dbLike.products || []).find(x => x.id === pid); if (!p) return null;
    const k = C.kardex(dbLike, pid, {});
    const diff = (+p.stock || 0) - k.balance;
    dbLike.stockOpenings = dbLike.stockOpenings || {};
    const prev = dbLike.stockOpenings[pid] || { date: '2000-01-01', qty: 0 };
    const rec = { date: prev.date, qty: (+prev.qty || 0) + diff };
    dbLike.stockOpenings[pid] = rec;
    return { before: k.balance, after: k.balance + diff, diff, opening: rec };
  };

  /* ---------- وضعیت موجودی هوشمند (C-03) ---------- */
  C.stockStatus = products => {
    const zero = [], low = [], ok = [];
    (products || []).forEach(p => {
      const min = +p.min || 0;
      if (+p.stock <= 0) zero.push(p);
      else if (min > 0 && +p.stock < min) low.push(p);
      else ok.push(p);
    });
    return { zero, low, ok };
  };

  /* ---------- دورهٔ مالی (B-01) ---------- */
  /* fy: {id,name,start,end,closed} — تاریخ ISO داخل بازهٔ [start,end] */
  C.fyOf = (date, fiscalYears) => (fiscalYears || []).find(f => date >= f.start && date <= f.end) || null;
  C.isClosedDate = (date, fiscalYears) => { const f = C.fyOf(date, fiscalYears); return !!(f && f.closed); };
  /* ماندهٔ پایانی دوره = ماندهٔ افتتاحیهٔ دورهٔ بعد */
  C.closingSnapshot = (dbLike, fy) => {
    const end = fy.end;
    const cash = C.cashBalanceAsOf(dbLike, end);
    const banks = {};
    (dbLike.banks || []).forEach(b => { banks[b.id] = C.bankBalanceAsOf(dbLike, b.id, end); });
    const parties = {};
    const names = C.allParties(dbLike);
    names.forEach(n => { const b = C.partyBalanceAsOf(dbLike, n, end); if (b !== 0) parties[n] = b; });
    return { date: end, cash, banks, parties };
  };
  C.allParties = dbLike => {
    const s = new Set();
    ['sales:customer', 'purchases:supplier', 'expenses:party', 'payments:name', 'cheques:name'].forEach(k => {
      const [arr, f] = k.split(':');
      (dbLike[arr] || []).forEach(x => { if (x[f]) s.add(x[f]); });
    });
    Object.keys(dbLike.openings || {}).forEach(n => s.add(n));
    return [...s];
  };

  /* ---------- صندوق/بانک/طرف‌حساب به تاریخ T (پایهٔ ترازنامه و انتقال دوره) ---------- */
  C.cashBalanceAsOf = (dbLike, asOf) => {
    const t = asOf || '9999-12-31';
    const le = d => !d || d <= t;
    let b = +(dbLike.settings || {}).openingCash || 0;
    (dbLike.sales || []).forEach(s => { if (s.type === 'cash' && le(s.date)) b += +s.total || 0; });
    (dbLike.payments || []).forEach(p => { if (le(p.date)) b += p.dir === 'in' ? (+p.amount || 0) : -(+p.amount || 0); });
    (dbLike.purchases || []).forEach(p => { if (p.pay === 'cash' && le(p.date)) b -= +p.total || 0; });
    (dbLike.expenses || []).forEach(e => { if (e.pay === 'cash' && le(e.date)) b -= +e.amount || 0; });
    (dbLike.cheques || []).forEach(c => {
      if (c.dir === 'in' && c.status === 'cleared' && le(c.clearDate || c.due)) b += +c.amount || 0;
      if (c.dir === 'out' && c.status === 'passed' && le(c.clearDate || c.due)) b -= +c.amount || 0;
    });
    (dbLike.returns || []).forEach(r => {
      const ref = r.type === 'sale' ? (dbLike.sales || []).find(s => s.id === r.refId) : (dbLike.purchases || []).find(p => p.id === r.refId);
      const cashish = r.type === 'sale' ? ref && ref.type === 'cash' : ref && ref.pay === 'cash';
      if (cashish && le(r.date)) b += r.type === 'sale' ? -(+r.total || 0) : (+r.total || 0);
    });
    (dbLike.bankTx || []).forEach(x => {
      if (le(x.date)) {
        if (x.kind === 'to-cash') b += +x.amount || 0;
        if (x.kind === 'from-cash') b -= +x.amount || 0;
      }
    });
    (dbLike.miscIncome || []).forEach(m => { if (m.pay === 'cash' && le(m.date)) b += +m.amount || 0; });
    (dbLike.loans || []).forEach(l => {
      /* وام دریافتی (type:'in'): اصل وام هنگام شروع به صندوق/بانک اضافه شده؛ اقساط پرداختی کم می‌شود
         وام داده‌شده/فروش اقساطی (type:'out'): اصل هنگام شروع از صندوق/بانک خارج شده؛ اقساط دریافتی اضافه می‌شود */
      const viaCash = l.via !== 'bank';
      if (l.startDate && le(l.startDate)) {
        if (l.type === 'in' && viaCash) b += +l.principal || 0;
        if (l.type === 'out' && viaCash) b -= +l.principal || 0;
      }
      (l.installments || []).forEach(i => {
        if (!i.paid || !i.paidDate || !le(i.paidDate)) return;
        if (l.type === 'in') b -= (+i.amount || 0) + (+i.penaltyPaid || 0);
        else b += (+i.amount || 0) + (+i.penaltyPaid || 0);
      });
    });
    return b;
  };
  C.bankBalanceAsOf = (dbLike, bankId, asOf) => {
    const t = asOf || '9999-12-31';
    const b = (dbLike.banks || []).find(x => x.id === bankId); if (!b) return 0;
    let s = +b.opening || 0;
    (dbLike.bankTx || []).forEach(x => {
      if (x.bankId !== bankId || (x.date || '') > t) return;
      if (x.kind === 'in' || x.kind === 'interest') s += +x.amount || 0;
      else if (x.kind === 'out' || x.kind === 'fee') s -= +x.amount || 0;
      else if (x.kind === 'transfer') { s -= +x.amount || 0; if (x.toBankId === bankId) s += +x.amount || 0; }
      else if (x.kind === 'from-cash') s += +x.amount || 0;
      else if (x.kind === 'to-cash') s -= +x.amount || 0;
    });
    (dbLike.miscIncome || []).forEach(m => { if (m.pay === 'bank' && m.bankId === bankId && (m.date || '') <= t) s += +m.amount || 0; });
    (dbLike.loans || []).forEach(l => {
      if (l.via !== 'bank' || !l.startDate || l.startDate > t) return;
      const bank = l.bankId === bankId;
      if (l.type === 'in' && bank) s += +l.principal || 0;
      if (l.type === 'out' && bank) s -= +l.principal || 0;
    });
    (dbLike.loans || []).forEach(l => {
      (l.installments || []).forEach(i => {
        if (!i.paid || !i.paidDate || (i.paidDate || '') > t) return;
        const viaBank = l.via !== 'cash';
        if (!viaBank) return;
        if (l.type === 'in' && l.bankId === bankId) s -= (+i.amount || 0) + (+i.penaltyPaid || 0);
        if (l.type === 'out' && l.bankId === bankId) s += (+i.amount || 0) + (+i.penaltyPaid || 0);
      });
    });
    return s;
  };
  /* ماندهٔ یک طرف حساب تا تاریخ T (همان قانون دفتری اپ اصلی): بدهکار>0 یعنی به ما بدهکار */
  C.partyBalanceAsOf = (dbLike, name, asOf) => {
    const t = asOf || '9999-12-31';
    const le = d => !d || d <= t;
    let dr = 0, cr = 0;
    const op = (dbLike.openings || {})[name];
    if (op) { if (op.dir === 'debtor') dr += +op.amount || 0; else cr += +op.amount || 0; }
    (dbLike.sales || []).forEach(s => {
      if (s.customer !== name || !le(s.date)) return;
      dr += +s.total || 0;
      if (s.type === 'cash') cr += +s.total || 0;
    });
    (dbLike.payments || []).forEach(p => { if (p.name !== name || !le(p.date)) return; if (p.dir === 'in') cr += +p.amount || 0; else dr += +p.amount || 0; });
    (dbLike.purchases || []).forEach(p => {
      if (p.supplier !== name || !le(p.date)) return;
      cr += +p.total || 0;
      if (p.pay === 'cash') dr += +p.total || 0;
    });
    (dbLike.returns || []).forEach(r => {
      if (r.party !== name || !le(r.date)) return;
      if (r.type === 'sale') cr += +r.total || 0; else dr += +r.total || 0;
    });
    (dbLike.expenses || []).forEach(e => {
      if (e.party !== name || !le(e.date)) return;
      cr += +e.amount || 0;
      if (e.pay === 'cash') dr += +e.amount || 0;
    });
    (dbLike.cheques || []).forEach(c => {
      if (c.name !== name || !le(c.date)) return;
      if (c.dir === 'in') { cr += +c.amount || 0; if (c.status === 'bounced') dr += +c.amount || 0; }
      else { dr += +c.amount || 0; if (c.status === 'bounced') cr += +c.amount || 0; }
    });
    return dr - cr;
  };

  /* ---------- ترازنامه (B-02) — دارایی − بدهی = سرمایه ---------- */
  C.balanceSheet = (dbLike, asOf) => {
    const t = asOf || '9999-12-31';
    const le = d => !d || d <= t;
    const cash = C.cashBalanceAsOf(dbLike, asOf);
    const banks = sum((dbLike.banks || []).map(b => C.bankBalanceAsOf(dbLike, b.id, asOf)));
    const inventory = sum((dbLike.products || []).map(p => {
      const q = asOf ? C.stockAsOf(dbLike, p.id, t) : (+p.stock || 0);
      return Math.max(0, q) * (+p.buy || 0);
    }));
    const inCheques = sum((dbLike.cheques || []).filter(c => c.dir === 'in' && c.status === 'open' && le(c.date)).map(c => +c.amount || 0));
    const assets = { cash, banks, inventory, inCheques, total: cash + banks + inventory + inCheques };
    /* F-01 — طلب از طرف‌حساب‌ها هم دارایی است؛ ماندهٔ وام‌ها به تاریخِ ترازنامه */
    let partyDebt = 0, receivables = 0;
    C.allParties(dbLike).forEach(n => { const b = C.partyBalanceAsOf(dbLike, n, asOf); if (b < 0) partyDebt += -b; else receivables += b; });
    const outCheques = sum((dbLike.cheques || []).filter(c => c.dir === 'out' && c.status === 'open' && le(c.date)).map(c => +c.amount || 0));
    const loansOwed = sum((dbLike.loans || []).filter(l => l.type === 'in' && le(l.startDate)).map(l => C.loanRemainingAsOf(l, asOf)));
    const loansGiven = sum((dbLike.loans || []).filter(l => l.type === 'out' && le(l.startDate)).map(l => C.loanRemainingAsOf(l, asOf)));
    const liabilities = { partyDebt, outCheques, loans: loansOwed, total: partyDebt + outCheques + loansOwed };
    assets.receivables = receivables;
    assets.loansGiven = loansGiven;
    assets.total += loansGiven + receivables;
    const equity = assets.total - liabilities.total;
    return { asOf: asOf || null, assets, liabilities, equity, balanced: Math.abs(assets.total - liabilities.total - equity) < 1 };
  };

  /* ---------- سود و زیان دوره (B-03) ---------- */
  /* بازهٔ [from,to]؛ درآمد متفرقه از miscIncome + کارمزد مثبت بانک */
  C.profitLoss = (dbLike, from, to) => {
    const inR = d => (!from || d >= from) && (!to || d <= to);
    const sales = (dbLike.sales || []).filter(s => inR(s.date));
    const revenue = sum(sales.map(s => +s.total || 0));
    const rets = (dbLike.returns || []).filter(r => r.type === 'sale' && inR(r.date));
    const returnsAmt = sum(rets.map(r => +r.total || 0));
    const cogs = sum(sales.flatMap(s => s.items.map(it => (+it.cost || 0) * C.toBaseQty(it.qty, it.uScale))))
      - sum(rets.flatMap(r => r.items.map(it => (+it.cost || 0) * C.toBaseQty(it.qty, it.uScale))));
    const gross = revenue - returnsAmt - cogs;
    const misc = sum((dbLike.miscIncome || []).filter(m => inR(m.date)).map(m => +m.amount || 0))
      + sum((dbLike.bankTx || []).filter(x => x.kind === 'interest' && inR(x.date)).map(x => +x.amount || 0));
    const expRows = (dbLike.expenses || []).filter(e => inR(e.date));
    const byCat = {};
    expRows.forEach(e => {
      const cats = e.lines && e.lines.length ? e.lines : [e];
      cats.forEach(l => {
        const c = l.cat || e.cat || 'متفرقه';
        byCat[c] = (byCat[c] || 0) + (+l.amount || 0);
      });
    });
    /* F-01 — کارمزد بانک هزینه است؛ سود فروش اقساطی درآمد؛ کارمزد/جریمهٔ اقساط وام هزینه */
    const bankFees = sum((dbLike.bankTx || []).filter(x => x.kind === 'fee' && inR(x.date)).map(x => +x.amount || 0));
    const lp = C.loanPnl(dbLike, from, to);
    if (bankFees) byCat['کارمزد بانک'] = (byCat['کارمزد بانک'] || 0) + bankFees;
    if (lp.expense) byCat['کارمزد و جریمهٔ اقساط وام'] = (byCat['کارمزد و جریمهٔ اقساط وام'] || 0) + lp.expense;
    const expenses = sum(Object.values(byCat));
    const net = gross + misc + lp.income - expenses;
    return { from, to, revenue, returnsAmt, cogs, gross, misc, bankFees, loanIncome: lp.income, loanExpense: lp.expense, byCat, expenses, net, margin: revenue > 0 ? Math.round(net / revenue * 100) : 0, count: sales.length };
  };

  /* ---------- قفل فعال‌سازی (K-01) — کد دستگاه و کد فعال‌سازی ---------- */
  /* الفبای خوانا: بدون 0/1/I/O/S برای جلوگیری از اشتباه تلفظ و خواندن */
  const HD_A = '23456789ABCDEFGHJKMNPQRTUVWXYZ';
  /* secret و گذرواژهٔ مالک به‌صورت کد نویسه‌ها (جلوگیری از جست‌وجوی متن ساده) */
  C._k01s = [75, 48, 49, 45, 72, 101, 115, 97, 98, 68, 97, 114, 35, 102, 114, 111, 115, 104, 103, 97, 104, 49, 52, 48, 53].map(c => String.fromCharCode(c)).join('');
  C._k01m = [50, 53, 56, 48].map(c => String.fromCharCode(c)).join('');
  C.hdFnv = s => {
    let h = 0x811c9dc5;
    s = String(s == null ? '' : s);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  };
  C.hdEnc8 = n => {
    let o = '';
    n = n >>> 0;
    for (let i = 0; i < 8; i++) { o = HD_A[n % HD_A.length] + o; n = Math.floor(n / HD_A.length); }
    return o;
  };
  C.hdNorm = s => toEn(String(s == null ? '' : s)).toUpperCase().replace(/[^A-Z0-9]/g, '');
  /* کد دستگاه این گوشی — پایدار در localStorage (خارج از db)؛ شکل XXXX-XXXX-XXXX */
  C.hdDeviceCode = ls => {
    const S = ls || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!S) return 'TEST-TEST-TEST';
    let id = null;
    try { id = S.getItem('hd_dev'); } catch (e) {}
    if (!id || !C.hdNorm(id)) {
      let buf = '';
      try {
        const u = new Uint8Array(12);
        (typeof crypto !== 'undefined' ? crypto : (typeof msCrypto !== 'undefined' ? msCrypto : null)).getRandomValues(u);
        buf = Array.from(u).map(b => HD_A[b % HD_A.length]).join('');
      } catch (e) { buf = Array.from({ length: 12 }, () => HD_A[Math.floor(Math.random() * HD_A.length)]).join(''); }
      id = buf.slice(0, 4) + '-' + buf.slice(4, 8) + '-' + buf.slice(8, 12);
      try { S.setItem('hd_dev', id); } catch (e) {}
    }
    return id;
  };
  /* کد فعال‌سازی یک کد دستگاه — ۱۶ نویسه XXXX-XXXX-XXXX-XXXX از دو دور FNV */
  C.hdActivationFor = dev => {
    const d = C.hdNorm(dev);
    const h1 = C.hdFnv(d + '|' + C._k01s);
    const h2 = C.hdFnv(C._k01s + '|' + d + String(h1));
    const raw = C.hdEnc8(h1) + C.hdEnc8(h2);
    return raw.slice(0, 4) + '-' + raw.slice(4, 8) + '-' + raw.slice(8, 12) + '-' + raw.slice(12, 16);
  };
  C.hdCheckActivation = (input, dev) => {
    const v = C.hdNorm(input);
    return v.length >= 16 && v === C.hdNorm(C.hdActivationFor(dev));
  };
  /* وضعیت فعال‌سازی — جدا از db تا بکاپ/بازیابی بین گوشی‌ها فعال‌سازی را با خود نبرد */
  C.hdIsActive = ls => {
    const S = ls || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!S) return false;
    let a = null;
    try { a = JSON.parse(S.getItem('hd_act') || 'null'); } catch (e) { a = null; }
    return !!(a && a.ok && a.dev && C.hdNorm(a.dev) === C.hdNorm(C.hdDeviceCode(ls)));
  };
  C.hdActivate = (code, ls) => {
    const S = ls || (typeof localStorage !== 'undefined' ? localStorage : null);
    const dev = C.hdDeviceCode(ls);
    if (!S || !C.hdCheckActivation(code, dev)) return false;
    try { S.setItem('hd_act', JSON.stringify({ dev, ok: true, code: C.hdNorm(code), at: new Date().toISOString() })); } catch (e) { return false; }
    return true;
  };
  /* فعال‌سازی خودِ مالک (بدون کد) — فقط با گذرواژهٔ مالک از مسیر UI */
  C.hdOwnerUnlock = input => C.hdNorm(input) === C._k01m;
  C.hdOwnerActivate = ls => {
    const S = ls || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!S) return false;
    const dev = C.hdDeviceCode(ls);
    try { S.setItem('hd_act', JSON.stringify({ dev, ok: true, code: C.hdActivationFor(dev), owner: true, at: new Date().toISOString() })); } catch (e) { return false; }
    return true;
  };

  /* ---------- دفتر روزنامه (B-04) — همهٔ رویدادها در یک جدول ---------- */
  C.journalRows = (dbLike, f) => {
    const flt = f || {};
    const rows = [];
    const ok = (d, party, amount, txt) => {
      if (flt.from && d < flt.from) return false;
      if (flt.to && d > flt.to) return false;
      if (flt.party && (party || '') !== flt.party && (party || '').indexOf(flt.party) < 0) return false;
      if (flt.min != null && !(+amount >= flt.min)) return false;
      if (flt.max != null && !(+amount <= flt.max)) return false;
      if (flt.q) { const q = toEn(flt.q).toLowerCase(); const hay = toEn((txt || '') + ' ' + (party || '')).toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    };
    (dbLike.sales || []).forEach(s => { if (ok(s.date, s.customer, s.total, 'فروش ' + (s.no || '') + ' ' + (s.items || []).map(i => i.name).join(' '))) rows.push({ date: s.date, type: 'sale', label: 'فاکتور فروش' + (s.no ? ' ' + s.no : ''), party: s.customer || 'نقدی', amount: +s.total || 0, dir: 'in', ref: s.id, kind: 'sale' }); });
    (dbLike.purchases || []).forEach(p => { if (ok(p.date, p.supplier, p.total, 'خرید ' + (p.no || '') + ' ' + (p.items || []).map(i => i.name).join(' '))) rows.push({ date: p.date, type: 'purchase', label: 'فاکتور خرید' + (p.no ? ' ' + p.no : ''), party: p.supplier || '', amount: +p.total || 0, dir: 'out', ref: p.id, kind: 'purchase' }); });
    (dbLike.expenses || []).forEach(e => { if (ok(e.date, e.party, e.amount, (e.cat || '') + ' ' + (e.note || ''))) rows.push({ date: e.date, type: 'expense', label: 'هزینه — ' + (e.cat || ''), party: e.party || '', amount: +e.amount || 0, dir: 'out', ref: e.id, kind: 'expense' }); });
    (dbLike.payments || []).forEach(p => { if (ok(p.date, p.name, p.amount, p.dir === 'in' ? 'دریافت' : 'پرداخت')) rows.push({ date: p.date, type: p.dir === 'in' ? 'receipt' : 'payment', label: p.dir === 'in' ? 'دریافت وجه' : 'پرداخت وجه', party: p.name || '', amount: +p.amount || 0, dir: p.dir, ref: p.id, kind: 'payment' }); });
    (dbLike.cheques || []).forEach(c => { if (ok(c.date, c.name, c.amount, 'چک ' + (c.no || ''))) rows.push({ date: c.date, type: 'cheque', label: (c.dir === 'in' ? 'دریافت چک' : 'صدور چک') + (c.no ? ' ' + c.no : ''), party: c.name || '', amount: +c.amount || 0, dir: c.dir, ref: c.id, kind: 'cheque' }); });
    (dbLike.bankTx || []).forEach(x => { if (ok(x.date, '', x.amount, x.note || '')) rows.push({ date: x.date, type: 'bank', label: 'گردش بانک' + (x.note ? ' — ' + x.note : ''), party: ((dbLike.banks || []).find(b => b.id === x.bankId) || {}).name || '', amount: +x.amount || 0, dir: (x.kind === 'out' || x.kind === 'fee') ? 'out' : 'in', ref: x.id, kind: 'bank' }); });
    (dbLike.returns || []).forEach(r => { if (ok(r.date, r.party, r.total, r.type === 'sale' ? 'برگشت فروش' : 'برگشت خرید')) rows.push({ date: r.date, type: r.type === 'sale' ? 'sale-return' : 'purchase-return', label: r.type === 'sale' ? 'برگشت از فروش' : 'برگشت به فروشنده', party: r.party || '', amount: +r.total || 0, dir: r.type === 'sale' ? 'out' : 'in', ref: r.id, kind: 'return' }); });
    (dbLike.miscIncome || []).forEach(m => { if (ok(m.date, m.party, m.amount, 'درآمد ' + (m.cat || ''))) rows.push({ date: m.date, type: 'income', label: 'درآمد متفرقه — ' + (m.cat || ''), party: m.party || '', amount: +m.amount || 0, dir: 'in', ref: m.id, kind: 'income' }); });
    if (flt.types && flt.types.length) { const set = new Set(flt.types); for (let i = rows.length - 1; i >= 0; i--) if (!set.has(rows[i].type)) rows.splice(i, 1); }
    rows.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    return rows;
  };

  /* ---------- وام و اقساط (D-01) ---------- */
  /* mode: 'simple' اقساط مساوی؛ 'advanced' اصل مساوی + کارمزد دوره‌ای روی مانده */
  C.loanSchedule = o => {
    const n = Math.max(1, Math.floor(+o.n || 1));
    const P = Math.max(0, +o.principal || 0);
    const fee = Math.max(0, +o.fee || 0); /* کارمزد دوره‌ای مطلق (تومان) */
    const rate = Math.max(0, +o.rate || 0); /* نرخ سود سالانه ٪ (روش ساده: توزیع مساوی) */
    const start = o.start || C.todayISO();
    const step = o.step || 1; /* هر چند شمسی ماه */
    const inst = [];
    if (o.mode === 'advanced') {
      const pr = P / n;
      let rem = P;
      for (let i = 1; i <= n; i++) {
        const f = fee + rem * rate / 100 * (step / 12);
        rem -= pr;
        inst.push({ no: i, dueDate: C.addJalMonths(start, i * step), amount: Math.round(pr + f), principal: Math.round(pr), fee: Math.round(f) });
      }
    } else {
      const total = P + P * rate / 100 * (n * step / 12) + fee * n;
      const each = Math.round(total / n);
      for (let i = 1; i <= n; i++) inst.push({ no: i, dueDate: C.addJalMonths(start, i * step), amount: each, principal: 0, fee: 0 });
    }
    return { principal: P, n, installments: inst, totalPayable: sum(inst.map(x => x.amount)) };
  };
  C.loanPaidTotal = l => sum((l.installments || []).filter(i => i.paid).map(i => (+i.amount || 0) + (+i.penaltyPaid || 0)));
  C.loanRemaining = l => Math.max(0, sum((l.installments || []).map(i => +i.amount || 0)) - sum((l.installments || []).filter(i => i.paid).map(i => +i.amount || 0)));
  /* F-01 — ماندهٔ وام به تاریخ T: اقساط پرداخت‌شدهٔ بعد از T هنوز کسر نمی‌شوند */
  C.loanRemainingAsOf = (l, asOf) => {
    const t = asOf || '9999-12-31';
    const due = sum((l.installments || []).map(i => +i.amount || 0));
    const paid = sum((l.installments || []).filter(i => i.paid && (i.paidDate || '') <= t).map(i => +i.amount || 0));
    return Math.max(0, due - paid);
  };
  /* جریمهٔ دیرکرد: درصد روزانه × روزهای تأخیر × مبلغ قسط */
  C.penaltyOf = (inst, ratePerDay, today) => {
    if (!ratePerDay || inst.paid || !inst.dueDate) return 0;
    const days = C.daysBetween(inst.dueDate, today || C.todayISO());
    return days > 0 ? Math.round((+inst.amount || 0) * (+ratePerDay) / 100 * days) : 0;
  };
  C.loanStatus = (l, today) => {
    const t = today || C.todayISO();
    const open = (l.installments || []).filter(i => !i.paid);
    const overdue = open.filter(i => i.dueDate < t);
    return { paidCount: (l.installments || []).length - open.length, n: (l.installments || []).length, remaining: C.loanRemaining(l), overdue: overdue.length, nextDue: open.length ? open[0].dueDate : null, closed: !open.length };
  };
  /* F-01 — سهم کارمزد هر قسط (سود فروش اقساطی/وام): حالت پیشرفته سهم صریح دارد؛ حالت ساده: amount − اصل/n */
  C.loanFeePart = (l, i) => {
    if (l.mode === 'advanced') return Math.max(0, +i.fee || 0);
    const n = Math.max(1, (l.installments || []).length);
    return Math.max(0, (+i.amount || 0) - (+l.principal || 0) / n);
  };
  /* F-01 — درآمد/هزینهٔ اقساط به روش نقدی: بخش کارمزد + جریمهٔ اقساطِ پرداخت‌شده در بازه
     type:'out' (فروش اقساطی/وام داده‌شده) → درآمد؛ type:'in' (تسهیلات گرفته‌شده) → هزینه */
  C.loanPnl = (dbLike, from, to) => {
    const inR = d => d && (!from || d >= from) && (!to || d <= to);
    let income = 0, expense = 0;
    (dbLike.loans || []).forEach(l => {
      (l.installments || []).forEach(i => {
        if (!i.paid || !inR(i.paidDate)) return;
        const part = C.loanFeePart(l, i) + (+i.penaltyPaid || 0);
        if (l.type === 'out') income += part; else expense += part;
      });
    });
    return { income, expense };
  };
  /* علامت‌گذاری K قسطِ اول به‌عنوان پرداخت‌شده — برای ثبت «ماندهٔ وام از قبل».
     اقساط بعد از K باز می‌شوند (paid=false) تا وضعیت همیشه با K سازگار بماند. */
  C.loanApplyPaidCount = (installments, k) => {
    const arr = installments || [];
    const n = Math.max(0, Math.min(Math.floor(+k || 0), arr.length));
    arr.forEach((i, ix) => {
      if (ix < n) { if (!i.paid) { i.paid = true; i.paidDate = i.paidDate || i.dueDate || ''; } }
      else { i.paid = false; delete i.paidDate; delete i.penaltyPaid; }
    });
    return arr;
  };
  /* ویرایش کامل وام (E-01): اطلاعات + جدول اقساط.
     - اگر patch.installments داده شود، جدول دستی مودال جایگزین می‌شود و شماره‌گذاری از نو انجام می‌گیرد.
     - در غیر این صورت اگر پارامترهای جدول (اصل/کارمزد/نرخ/نوع/شروع/تعداد) تغییر کرده باشند،
       جدول دوباره ساخته می‌شود و تعداد اقساطِ قبلاً پرداخت‌شده به‌ترتیب حفظ می‌گردد.
     - سایر فیلدها (طرف حساب، یادداشت، وصل وجوه، حساب بانکی) فقط در صورت حضور در patch تغییر می‌کنند. */
  C.loanApplyEdits = (l, patch) => {
    patch = patch || {};
    const inst = l.installments || [];
    const prevPaid = inst.filter(i => i.paid).length;
    /* اعداد معتبر پذیرفته می‌شوند؛ مقدار نامعتبر (NaN/منفی/غیرعددی) مقدار قبلی را نگه می‌دارد */
    const numPos = (v, fb) => { const x = +v; return Number.isFinite(x) && x > 0 ? x : fb; };
    const num0 = (v, fb) => { const x = +v; return Number.isFinite(x) && x >= 0 ? x : fb; };
    if (Array.isArray(patch.installments)) {
      l.installments = patch.installments.map((i, ix) => ({
        no: ix + 1,
        dueDate: i.dueDate || '',
        amount: Math.max(0, Math.round(+i.amount || 0)),
        paid: !!i.paid,
        paidDate: i.paid ? (i.paidDate || i.dueDate || '') : null
      }));
    } else {
      const mode = patch.mode || l.mode || 'simple';
      const principal = numPos('principal' in patch ? patch.principal : l.principal, Math.max(0, +l.principal || 0));
      const fee = num0('fee' in patch ? patch.fee : l.fee, Math.max(0, +l.fee || 0));
      const rate = num0('rate' in patch ? patch.rate : l.rate, Math.max(0, +l.rate || 0));
      const start = ('startDate' in patch && patch.startDate) ? patch.startDate : (l.startDate || C.todayISO());
      const n = Math.max(1, Math.floor(+(('n' in patch ? patch.n : inst.length) || 1)));
      const changed = principal !== (+l.principal || 0) || fee !== (+l.fee || 0) || rate !== (+l.rate || 0)
        || start !== (l.startDate || '') || mode !== (l.mode || 'simple') || n !== inst.length;
      if (changed) {
        const sch = C.loanSchedule({ principal, n, fee, rate, mode, start, step: l.step || 1 });
        C.loanApplyPaidCount(sch.installments, prevPaid);
        l.installments = sch.installments;
      }
    }
    if ('principal' in patch) l.principal = numPos(patch.principal, l.principal);
    if ('fee' in patch) l.fee = num0(patch.fee, l.fee);
    if ('rate' in patch) l.rate = num0(patch.rate, l.rate);
    if ('mode' in patch) l.mode = patch.mode;
    if ('type' in patch) l.type = patch.type === 'out' ? 'out' : 'in';
    if ('startDate' in patch && patch.startDate) l.startDate = patch.startDate;
    if ('party' in patch) l.party = String(patch.party || '').trim();
    if ('via' in patch) l.via = patch.via === 'bank' ? 'bank' : 'cash';
    if ('bankId' in patch) l.bankId = String(patch.bankId || '');
    if ('note' in patch) l.note = String(patch.note || '');
    return l;
  };

  /* ---------- بودجه (D-02) ---------- */
  C.budgetUsage = (budgets, expenses, monthKey) => {
    const byCat = {};
    (expenses || []).forEach(e => {
      const mk = C.jalaliKey(e.date);
      if (mk !== monthKey) return;
      const cats = e.lines && e.lines.length ? e.lines : [e];
      cats.forEach(l => { const c = l.cat || e.cat || 'متفرقه'; byCat[c] = (byCat[c] || 0) + (+l.amount || 0); });
    });
    return (budgets || []).filter(b => b.month === monthKey).map(b => {
      const used = byCat[b.cat] || 0;
      return { ...b, used, left: (+b.amount || 0) - used, pct: +b.amount ? Math.round(used / +b.amount * 100) : 0, over: used > +b.amount };
    });
  };
  C.budgetMonthsUsed = (budgets, expenses) => {
    const set = new Set();
    (budgets || []).forEach(b => set.add(b.month));
    (expenses || []).forEach(e => set.add(C.jalaliKey(e.date)));
    return [...set].sort().reverse();
  };

  /* ---------- جستجوی سراسری (E-04) ---------- */
  C.searchAll = (dbLike, q, limit) => {
    const t0 = Date.now();
    const qq = toEn(q).trim().toLowerCase();
    if (!qq) return { groups: [], ms: 0 };
    const qn = C.csvNum(qq);
    const res = { products: [], parties: [], docs: [], cheques: [] };
    const L = limit || 12;
    (dbLike.products || []).forEach(p => { if ((p.name && p.name.toLowerCase().includes(qq)) || (p.barcode && toEn(p.barcode).includes(qq))) res.products.push({ id: p.id, name: p.name, sub: 'کالا — موجودی ' + C.fmt(p.stock) }); });
    (dbLike.parties || []).forEach(p => { if (p.name && p.name.toLowerCase().includes(qq)) res.parties.push({ id: p.id, name: p.name, sub: p.phone ? 'طرف حساب — ' + p.phone : 'طرف حساب' }); });
    (dbLike.sales || []).forEach(s => { const hay = 'فروش ' + (s.no || '') + ' ' + (s.customer || '') + ' ' + (s.items || []).map(i => i.name).join(' '); if (hay.toLowerCase().includes(qq) || (qn && +s.total === qn)) res.docs.push({ id: s.id, view: 'sales', name: 'فاکتور فروش ' + (s.no || ''), sub: (s.customer || 'نقدی') + ' — ' + C.fmt(s.total) }); });
    (dbLike.purchases || []).forEach(p => { const hay = 'خرید ' + (p.no || '') + ' ' + (p.supplier || '') + ' ' + (p.items || []).map(i => i.name).join(' '); if (hay.toLowerCase().includes(qq) || (qn && +p.total === qn)) res.docs.push({ id: p.id, view: 'purchases', name: 'فاکتور خرید ' + (p.no || ''), sub: (p.supplier || '') + ' — ' + C.fmt(p.total) }); });
    (dbLike.expenses || []).forEach(e => { if (((e.cat || '') + ' ' + (e.note || '') + ' ' + (e.party || '')).toLowerCase().includes(qq) || (qn && +e.amount === qn)) res.docs.push({ id: e.id, view: 'expenses', name: 'هزینه — ' + (e.cat || ''), sub: (e.note || e.party || '') + ' — ' + C.fmt(e.amount) }); });
    (dbLike.cheques || []).forEach(c => { if ((toEn(c.no || '')).includes(qq) || (toEn(c.sayadi || '')).includes(qq) || (c.name || '').toLowerCase().includes(qq)) res.cheques.push({ id: c.id, name: 'چک ' + (c.no || '—'), sub: (c.name || '') + ' — ' + C.fmt(c.amount) }); });
    Object.keys(res).forEach(k => res[k] = res[k].slice(0, L));
    return { ...res, ms: Date.now() - t0 };
  };

  /* ---------- برچسب‌ها (E-05) ---------- */
  C.tagReport = dbLike => {
    const acc = {};
    const add = (tag, amount, date) => {
      if (!tag) return;
      acc[tag] = acc[tag] || { tag, total: 0, count: 0, last: '' };
      acc[tag].total += +amount || 0; acc[tag].count++; if (date > acc[tag].last) acc[tag].last = date;
    };
    (dbLike.sales || []).forEach(s => (s.tags || []).forEach(t => add(t, +s.total - C.saleTotals(s.items, s.disc).invDisc, s.date)));
    (dbLike.expenses || []).forEach(e => (e.tags || []).forEach(t => add(t, +e.amount || 0, e.date)));
    (dbLike.payments || []).forEach(p => (p.tags || []).forEach(t => add(t, +p.amount || 0, p.date)));
    return Object.values(acc).sort((a, b) => b.total - a.total);
  };

  /* ---------- سفارش/رزرو (D-04) ---------- */
  C.openOrderQty = (dbLike, pid) => sum((dbLike.orders || []).filter(o => o.status === 'open').flatMap(o => o.items.filter(i => i.pid === pid).map(i => C.toBaseQty(i.qty, i.uScale))));
  C.availableStock = (dbLike, p) => (+p.stock || 0) - C.openOrderQty(dbLike, p.id);

  /* ---------- سطل زباله (A-04) ---------- */
  C.trashList = dbLike => {
    const out = [];
    const scan = (arr, type) => (arr || []).forEach(x => { if (x.deletedAt) out.push({ type, id: x.id, name: C.trashLabel(type, x), date: x.deletedAt }); });
    scan(dbLike.sales, 'sale'); scan(dbLike.purchases, 'purchase'); scan(dbLike.expenses, 'expense');
    scan(dbLike.payments, 'payment'); scan(dbLike.cheques, 'cheque'); scan(dbLike.returns, 'return'); scan(dbLike.products, 'product');
    return out.sort((a, b) => a.date < b.date ? 1 : -1);
  };
  C.trashLabel = (type, x) => {
    if (type === 'sale') return 'فاکتور فروش ' + (x.no || '') + (x.customer ? ' — ' + x.customer : '');
    if (type === 'purchase') return 'فاکتور خرید ' + (x.no || '') + (x.supplier ? ' — ' + x.supplier : '');
    if (type === 'expense') return 'هزینه — ' + (x.cat || '') + ' — ' + C.fmt(x.amount);
    if (type === 'payment') return (x.dir === 'in' ? 'دریافت' : 'پرداخت') + ' — ' + (x.name || '');
    if (type === 'cheque') return 'چک ' + (x.no || '') + ' — ' + (x.name || '');
    if (type === 'return') return (x.type === 'sale' ? 'برگشت فروش' : 'برگشت خرید') + ' — ' + C.fmt(x.total);
    if (type === 'product') return 'کالا — ' + (x.name || '');
    return type;
  };
  C.trashFind = (dbLike, type, id) => {
    const map = { sale: 'sales', purchase: 'purchases', expense: 'expenses', payment: 'payments', cheque: 'cheques', return: 'returns', product: 'products' };
    return (dbLike[map[type]] || []).find(x => x.id === id) || null;
  };

  /* ---------- یادآورها (D-03) ---------- */
  C.reminders = (dbLike, today, window) => {
    const t = today || C.todayISO();
    const win = window || [1, 3, 7];
    const out = { cheques: [], installments: [], budgets: [] };
    (dbLike.cheques || []).filter(c => c.status === 'open').forEach(c => {
      const d = C.daysBetween(t, c.dueDate || c.due);
      if (d >= 0 && win.includes(d)) out.cheques.push({ id: c.id, name: c.name, amount: +c.amount || 0, due: c.due, days: d, dir: c.dir });
      else if (d < 0 && d >= -30) out.cheques.push({ id: c.id, name: c.name, amount: +c.amount || 0, due: c.due, days: d, dir: c.dir, overdue: true });
    });
    const rate = ((dbLike.settings || {}).penaltyRate || 0);
    (dbLike.loans || []).forEach(l => (l.installments || []).forEach(i => {
      if (i.paid) return;
      const d = C.daysBetween(t, i.dueDate);
      if ((d >= 0 && win.includes(d)) || d < 0) out.installments.push({ loanId: l.id, no: i.no, amount: +i.amount || 0, due: i.dueDate, days: d, party: l.party || '', overdue: d < 0, penalty: C.penaltyOf(i, rate, t) });
    }));
    const mk = C.jalaliKey(t);
    C.budgetUsage(dbLike.budgets || [], dbLike.expenses || [], mk).forEach(b => { if (b.pct >= 90) out.budgets.push({ cat: b.cat, pct: b.pct, used: b.used, amount: +b.amount || 0 }); });
    return out;
  };

  /* ---------- قالب یادآوری بدهی (D-05) ---------- */
  C.debtTemplateFill = (tpl, vars) => String(tpl || '')
    .replace('{name}', vars.name || '')
    .replace('{amount}', C.fmt(vars.amount || 0))
    .replace('{unit}', vars.unit || 'تومان')
    .replace('{dueDate}', vars.dueDate || '')
    .replace('{shop}', vars.shop || '');

  /* ---------- مهاجرت اسکیما v3→v4 (همهٔ خوشه‌ها) — سازگاری کامل با پشتیبان قدیمی ---------- */
  C.DEFAULT_CATS = ['اجاره', 'قبوض آب و برق و گاز', 'حقوق کارگر', 'حمل و نقل', 'تعمیرات', 'خرید لوازم', 'متفرقه'];
  C.DEFAULT_INCOME_CATS = ['کمیسیون فروش', 'اجارهٔ املاک', 'سود بانکی', 'سایر درآمدها'];
  /* ---------- واحد پول دوگانه (R-01): تبدیل یک‌جای همهٔ مبالغ تومان ↔ ریال ----------
     واحد ذخیره‌سازی = واحد نمایش. هنگام سوییچ، همهٔ فیلدهای پولی با ضریب ۱۰ (→ریال) یا
     ۰٫۱ (→تومان) تبدیل می‌شوند؛ فیلدهای درصدی/تعدادی (rate، discPct، qty، stock، سکانس‌ها)
     دست‌نخورده می‌مانند. اگر db قبلاً در واحد هدف باشد کاری نمی‌کند (idempotent). */
  C.CUR_LABEL = { toman: 'تومان', rial: 'ریال' };
  C.convertDbCurrency = (dbLike, target) => {
    const t = target === 'rial' ? 'rial' : 'toman';
    const cur = (dbLike.settings && dbLike.settings.currency) || 'toman';
    const res = { changed: 0, currency: t, from: cur };
    if (cur === t) return res;
    /* ×۱۰: گرد به ریالِ صحیح؛ ÷۱۰: تقسیم دقیق — ضرب در ۰٫۱ خطای ممیز شناور می‌گذارد (12345×0.1≈1234.5000000001) */
    const m = v => {
      const x = +v;
      if (!Number.isFinite(x)) return v;
      res.changed++;
      return t === 'rial' ? Math.round(x * 10) : x / 10;
    };
    const obj = (o, keys) => { if (o && typeof o === 'object') keys.forEach(k => { if (k in o) o[k] = m(o[k]); }); };
    dbLike.settings = dbLike.settings || {};
    obj(dbLike.settings, ['openingCash']);
    (dbLike.products || []).forEach(p => obj(p, ['buy', 'sell', 'sellWholesale']));
    (dbLike.sales || []).forEach(s => { obj(s, ['total']); (s.items || []).forEach(it => obj(it, ['price', 'cost'])); });
    (dbLike.purchases || []).forEach(p => { obj(p, ['total']); (p.items || []).forEach(it => obj(it, ['price', 'cost'])); });
    (dbLike.returns || []).forEach(r => { obj(r, ['total']); (r.items || []).forEach(it => obj(it, ['price', 'cost'])); });
    (dbLike.expenses || []).forEach(e => { obj(e, ['amount']); (e.lines || []).forEach(l => obj(l, ['amount'])); });
    (dbLike.miscIncome || []).forEach(x => obj(x, ['amount']));
    (dbLike.incomes || []).forEach(x => obj(x, ['amount']));
    (dbLike.payments || []).forEach(x => obj(x, ['amount']));
    (dbLike.cheques || []).forEach(c => obj(c, ['amount']));
    (dbLike.banks || []).forEach(b => obj(b, ['opening']));
    (dbLike.bankTx || []).forEach(x => obj(x, ['amount']));
    (dbLike.loans || []).forEach(l => { obj(l, ['principal', 'fee']); (l.installments || []).forEach(i => obj(i, ['amount', 'penaltyPaid'])); });
    (dbLike.budgets || []).forEach(b => obj(b, ['amount']));
    (dbLike.orders || []).forEach(o => (o.items || []).forEach(it => obj(it, ['price', 'cost'])));
    const op = dbLike.openings || {};
    Object.keys(op).forEach(k => obj(op[k], ['amount']));
    dbLike.settings.currency = t;
    return res;
  };

  C.migrateX = d => {
    if (!d || typeof d !== 'object') return d;
    const S = d.settings = d.settings || {};
    /* خوشهٔ A — امنیت و پشتیبان */
    S.pinRec = S.pinRec || null;              /* {hash,salt,question,answerHash} */
    S.lockMins = S.lockMins == null ? 5 : +S.lockMins || 0;
    S.autoBackup = S.autoBackup == null ? true : !!S.autoBackup;
    S.lastAutoSnapTs = S.lastAutoSnapTs || 0;
    S.lastManualBackupTs = S.lastManualBackupTs || 0;
    S.csvSep = S.csvSep || ',';
    S.snapKeep = S.snapKeep || 4;
    /* واحد پول (R-01): دیتای قدیمی تومان است؛ فقط پرچم نرمال می‌شود — تبدیل داده فقط با اکشن کاربر */
    S.currency = S.currency === 'rial' ? 'rial' : 'toman';
    /* خوشهٔ B — دورهٔ مالی و سرفصل‌ها */
    d.fiscalYears = Array.isArray(d.fiscalYears) ? d.fiscalYears : [];
    S.activeFY = S.activeFY || '';
    d.cats = d.cats && typeof d.cats === 'object' ? d.cats : { expense: C.DEFAULT_CATS.slice(), income: C.DEFAULT_INCOME_CATS.slice() };
    d.cats.expense = Array.isArray(d.cats.expense) && d.cats.expense.length ? d.cats.expense : C.DEFAULT_CATS.slice();
    d.cats.income = Array.isArray(d.cats.income) && d.cats.income.length ? d.cats.income : C.DEFAULT_INCOME_CATS.slice();
    d.incomes = Array.isArray(d.incomes) ? d.incomes : []; /* درآمد متفرقه */
    /* خوشهٔ C — کالا و انبار */
    d.productCats = Array.isArray(d.productCats) ? d.productCats : [];
    (d.products || []).forEach(p => {
      p.cat = p.cat || '';
      p.unit = p.unit || 'عدد';
      p.packQty = +p.packQty || 0;
      p.min = +p.min || 0;
      p.barcode = p.barcode || '';
      p.sellWholesale = +p.sellWholesale || 0;
      p.discountable = p.discountable !== false;
    });
    d.stockAdjust = Array.isArray(d.stockAdjust) ? d.stockAdjust : [];
    d.stockOpenings = d.stockOpenings && typeof d.stockOpenings === 'object' ? d.stockOpenings : {};
    d.warehouses = Array.isArray(d.warehouses) ? d.warehouses : [];
    d.transfers = Array.isArray(d.transfers) ? d.transfers : [];
    /* خوشهٔ D — تعهدات */
    d.loans = Array.isArray(d.loans) ? d.loans : [];
    S.penaltyRate = S.penaltyRate == null ? 0 : +S.penaltyRate || 0;
    d.budgets = Array.isArray(d.budgets) ? d.budgets : [];
    d.orders = Array.isArray(d.orders) ? d.orders : [];
    S.smsTpl = S.smsTpl || '{name} گرامی؛ ماندهٔ حساب شما {amount} {unit} است. — {shop}';
    S.remindNotify = S.remindNotify == null ? true : !!S.remindNotify;
    /* خوشهٔ E — تجربه */
    S.theme = S.theme || 'dark';
    S.navOrder = Array.isArray(S.navOrder) ? S.navOrder : [];
    S.navHidden = Array.isArray(S.navHidden) ? S.navHidden : [];
    d.tags = Array.isArray(d.tags) ? d.tags : [];
    d.templates = Array.isArray(d.templates) ? d.templates : [];
    S.profile = S.profile && typeof S.profile === 'object' ? S.profile : { phone: '', address: '', economic: '', logo: '' };
    if (!d.settings.wizardDone) S.wizardDone = false;
    /* خوشهٔ A-04 — سطل زباله و لاگ تغییر */
    d.changeLog = Array.isArray(d.changeLog) ? d.changeLog : [];
    if (Array.isArray(d.version)) d.version = 4;
    d.version = Math.max(+d.version || 0, 4);
    return d;
  };

  /* ---------- لاگ تغییرات (A-04) — diff عمیق اسناد بین دو نسخهٔ db ---------- */
  C.ENTITY_MAP = { sales: 'sale', purchases: 'purchase', expenses: 'expense', payments: 'payment', cheques: 'cheque', products: 'product', returns: 'return', loans: 'loan', orders: 'order' };
  C.diffChangeLog = (oldDb, newDb, ts) => {
    const log = [];
    Object.keys(C.ENTITY_MAP).forEach(k => {
      const a = oldDb && Array.isArray(oldDb[k]) ? oldDb[k] : [];
      const b = Array.isArray(newDb[k]) ? newDb[k] : [];
      const idx = {}; a.forEach(x => { if (x && x.id) idx[x.id] = x; });
      b.forEach(x => {
        if (!x || !x.id) return;
        const prev = idx[x.id];
        if (!prev) return;
        Object.keys(x).forEach(f => {
          const ov = prev[f], nv = x[f];
          const os = JSON.stringify(ov), ns = JSON.stringify(nv);
          if (os !== ns && f !== 'settled') log.push({ ts, entity: C.ENTITY_MAP[k], id: x.id, field: f, from: os === undefined ? '' : String(JSON.parse(os)).slice(0, 60), to: ns === undefined ? '' : String(JSON.parse(ns)).slice(0, 60) });
        });
      });
    });
    return log.slice(0, 40);
  };

  /* ---------- ادغام سرفصل هزینه (B-05) — انتقال اسناد از cat قدیمی به جدید ---------- */
  C.mergeExpenseCats = (dbLike, fromCat, toCat) => {
    dbLike.cats = dbLike.cats || { expense: C.DEFAULT_CATS.slice(), income: C.DEFAULT_INCOME_CATS.slice() };
    let n = 0;
    (dbLike.expenses || []).forEach(e => {
      if (e.cat === fromCat) { e.cat = toCat; n++; }
      (e.lines || []).forEach(l => { if (l.cat === fromCat) { l.cat = toCat; n++; } });
    });
    (dbLike.budgets || []).forEach(b => { if (b.cat === fromCat) { b.cat = toCat; n++; } });
    (dbLike.templates || []).forEach(t => { if (t.cat === fromCat) { t.cat = toCat; n++; } });
    const list = (dbLike.cats && dbLike.cats.expense || []).filter(c => c !== fromCat);
    if (!list.includes(toCat)) list.push(toCat);
    dbLike.cats.expense = list;
    return n;
  };

  /* ---------- چرخش snapshotهای پشتیبان خودکار (A-02) ---------- */
  C.rotateSnaps = (list, keep) => {
    const k = Math.max(1, +keep || 4);
    const sorted = [...list].sort((a, b) => a.ts < b.ts ? 1 : -1);
    return sorted.slice(0, k);
  };

  /* ---------- گزارش گردش کالا (F-03) ---------- */
  C.turnoverReport = (dbLike, from, to) => {
    const inR = d => (!from || d >= from) && (!to || d <= to);
    return (dbLike.products || []).map(p => {
      const k = C.kardex(dbLike, p.id, { from, to });
      let soldQty = 0, soldCost = 0, soldRev = 0;
      (dbLike.sales || []).filter(s => inR(s.date)).forEach(s => s.items.forEach(i => {
        if (i.pid !== p.id) return;
        const bq = C.toBaseQty(i.qty, i.uScale);
        soldQty += bq;
        soldCost += (+i.cost || 0) * bq;
        const disc = (+i.discAmt || 0) + (i.discPct ? (+i.price || 0) * (+i.qty || 0) * (+i.discPct) / 100 : 0);
        soldRev += Math.max(0, (+i.price || 0) * (+i.qty || 0) - disc);
      }));
      /* برگشت فروش در بازه: هم تعداد به ورود می‌رود (در کاردکس هست) و هم سودش از حاشیه کم می‌شود */
      (dbLike.returns || []).filter(r => r.type === 'sale' && inR(r.date)).forEach(r => r.items.forEach(i => {
        if (i.pid !== p.id) return;
        const bq = C.toBaseQty(i.qty, i.uScale);
        soldCost -= (+i.cost || 0) * bq;
        soldRev -= (+i.price || 0) * bq;
      }));
      return { pid: p.id, name: p.name, unit: p.unit || 'عدد', opening: k.opening, inQty: k.totIn, outQty: k.totOut, balance: k.balance, stock: +p.stock || 0, soldQty, soldRev, soldCost, margin: soldRev - soldCost, stagnant: soldQty === 0 };
    });
  };

  /* ---------- انتقال بین انبارها (C-05) ----------
     همهٔ موجودی پیش‌فرض در انبار نخست است؛ انتقال‌ها بین انبارها جابه‌جا می‌کنند. */
  C.warehouseStock = (dbLike, asOf) => {
    const wh = dbLike.warehouses || [];
    const t = asOf || '9999-12-31';
    const acc = {};
    wh.forEach((w, i) => { acc[w.id] = i === 0 ? null : 0; }); /* انبار اول بعداً به‌صورت باقی‌مانده محاسبه می‌شود */
    let movedOut = 0;
    (dbLike.transfers || []).filter(tr => tr.date <= t).forEach(tr => {
      if (tr.fromW === tr.toW) return;
      if (!(tr.toW in acc)) acc[tr.toW] = 0;
      if (acc[tr.fromW] === null) { movedOut += +tr.qty || 0; }
      else acc[tr.fromW] -= +tr.qty || 0;
      acc[tr.toW] += +tr.qty || 0;
    });
    const out = wh.map((w, i) => ({
      id: w.id, name: w.name,
      stock: i === 0 ? null : acc[w.id]
    }));
    return { list: out, movedOut };
  };

  return C;
});
