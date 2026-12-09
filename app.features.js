/* ============================================================
   حسابدار فروشگاه — لایهٔ ویژگی‌های افزوده (فاز ۰ تا ۵ برنامهٔ عملیاتی)
   بارگذاری: بعد از اسکریپت اصلی index.html؛ همهٔ تغییرات با الگوی
   wrap/extend روی توابع سراسری همین فایل اعمال می‌شود.
   منطق محاسباتی در app.core.js است (تست‌شده با node --test).
   ============================================================ */
(function () {
  'use strict';
  if (!window.HESAB_CORE) { console.error('app.core.js پیش از app.features.js لازم است'); return; }
  const C = window.HESAB_CORE;

  /* ---------- وضعیت سراسری افزونه ---------- */
  const FS = {
    views: {},            /* view → تابع رندر */
    journalPage: 120,
    jfilters: { from: '', to: '', type: 'all', party: '', min: '', max: '', q: '' },
    bsDate: '',           /* ترازنامه به تاریخ */
    plRange: { from: '', to: '' },
    toRange: { from: '', to: '' },
    orderIdx: 0,
    lockTimer: null,
    lastActivity: Date.now(),
    snapTimer: null,
    idb: null,
    wizard: null,
    cartDisc: null,       /* تخفیف کل فاکتور در حال ویرایش */
    fromOrderId: ''
  };
  window.HESAB_FS = FS;

  /* ============================================================
     R-01 — واحد پول دوگانه (تومان/ریال) + I-01 دموی راهنمای اولین اجرا
     واحد ذخیره‌سازی = واحد نمایش؛ سوییچ از تنظیمات/ویزارد با تبدیل یک‌جای داده‌ها
     (C.convertDbCurrency در app.core.js — تست‌شده در tests/currency.test.mjs).
     ============================================================ */
  const CUR_KEY = () => {
    /* واحد ویزارد فقط وقتی معتبر است که پنجرهٔ ویزارد واقعاً باز باشد —
       وگرنه هر FS.wizard رهاشده، سوییچ تنظیمات را بی‌صدا غیرفعال می‌کرد */
    const wd = document.getElementById('x-wizard');
    if (FS.wizard && FS.wizard.currency && wd && wd.className === 'show') return FS.wizard.currency;
    return db && db.settings && db.settings.currency === 'rial' ? 'rial' : 'toman';
  };
  const CUR = () => CUR_KEY() === 'rial' ? 'ریال' : 'تومان';

  function switchCurrency(t) {
    if (CUR_KEY() === t) return;
    const lbl = C.CUR_LABEL[t] || t;
    ask('همهٔ مبالغ ذخیره‌شده به «' + lbl + '» تبدیل شود؟ (ضریب ' + (t === 'rial' ? '×۱۰' : '÷۱۰') + ') — پیش از تغییر، یک پشتیبان خودکار در همین دستگاه گرفته می‌شود.', () => {
      try { localStorage.setItem('hesabdar_pre_curr_' + Date.now(), JSON.stringify(db)); } catch (e) {}
      const r = C.convertDbCurrency(db, t);
      db.smsSeen = []; /* هش پیامک‌های پردازش‌شده به واحد قبلی حساس است — از نو قابل شناسایی می‌شوند */
      save(); renderAll(); showView('settings');
      toast('واحد پول به ' + lbl + ' تبدیل شد ✅ (' + faDig(r.changed) + ' مقدار)');
    });
  }

  /* ---------- I-01 — دموی راهنمای متحرک (قبل از ورود؛ از «تنظیمات» هم قابل اجرا) ---------- */
  const INTRO_SLIDES = [
    { icon: '🧾', title: 'ثبت فروش در چند ثانیه', text: 'فاکتور بزنید، نسیه بفروشید، تخفیف بدهید — همه‌چیز آفلاین و بدون اینترنت.',
      html: '<div class="xi-paper"><span class="xi-ln" style="--i:0"></span><span class="xi-ln" style="--i:1"></span><span class="xi-ln w60" style="--i:2"></span><span class="xi-ln" style="--i:3"></span><span class="xi-ln tot" style="--i:4"></span></div><span class="xi-float">🧾</span>' },
    { icon: '📦', title: 'کالا و انبار هوشمند', text: 'موجودی با هر فروش خودکار کم و زیاد می‌شود؛ کالای رو به اتمام هشدار می‌دهد.',
      html: '<div class="xi-bars"><span class="xi-bar" style="--h:62%;--i:0"></span><span class="xi-bar" style="--h:38%;--i:1"></span><span class="xi-bar" style="--h:80%;--i:2"></span><span class="xi-bar" style="--h:52%;--i:3"></span></div><span class="xi-float">📦</span>' },
    { icon: '💳', title: 'وام و اقساط، بدون فراموشی', text: 'جدول اقساط هر وام را بسازید؛ قسط معوق، جریمه و مانده را خودش حساب می‌کند.',
      html: '<div class="xi-inst"><div class="xi-row" style="--i:0"><span class="xi-chk">✓</span><span class="xi-ln w70"></span></div><div class="xi-row" style="--i:1"><span class="xi-chk">✓</span><span class="xi-ln w50"></span></div><div class="xi-row" style="--i:2"><span class="xi-chk nxt">۳</span><span class="xi-ln w80"></span></div></div>' },
    { icon: '📊', title: 'گزارش و ترازنامهٔ زنده', text: 'سود و زیان، ترازنامه و گردش طرف‌حساب‌ها — همه با تقویم شمسی و چاپ مرتب.',
      html: '<div class="xi-pie"></div><div class="xi-mini"><span class="xi-bar" style="--h:70%;--i:0"></span><span class="xi-bar" style="--h:45%;--i:1"></span><span class="xi-bar" style="--h:88%;--i:2"></span></div><span class="xi-float">📈</span>' },
    { icon: '💱', title: 'تومان یا ریال؟ انتخاب با شماست', text: 'واحد پول را در تنظیمات عوض کنید؛ همهٔ مبالغ یک‌جا و خودکار تبدیل می‌شوند.',
      html: '<div class="xi-cur"><span class="xi-chip">تومان</span><span class="xi-swap">⇄</span><span class="xi-chip r">ریال</span></div><span class="xi-float">💱</span>' },
    { icon: '🔐', title: 'داده‌ها فقط روی همین دستگاه', text: 'پشتیبان‌گیری خودکار + فایل رمزنگاری‌شده؛ هیچ داده‌ای به اینترنت نمی‌رود.',
      html: '<div class="xi-shield"><span class="xi-lock">🔒</span><span class="xi-ring"></span></div>' }
  ];
  function showIntroDemo(onDone) {
    const done = () => { const d = $('#x-intro'); if (d) d.remove(); (onDone || (() => {}))(); };
    let d = $('#x-intro');
    if (!d) { d = document.createElement('div'); d.id = 'x-intro'; document.body.appendChild(d); }
    let idx = 0;
    const render = () => {
      const s = INTRO_SLIDES[idx];
      d.innerHTML = '<div class="xi-card"><div class="xi-art">' + s.html + '</div>'
        + '<h2>' + s.icon + ' ' + s.title + '</h2><p>' + s.text + '</p>'
        + '<div class="xi-dots">' + INTRO_SLIDES.map((_, i) => '<button class="xi-dot' + (i === idx ? ' on' : '') + '" data-i="' + i + '" aria-label="اسلاید ' + faDig(i + 1) + '"></button>').join('') + '</div>'
        + '<div class="xi-actions"><button class="btn xi-skip">رد کردن</button><button class="btn primary xi-next">' + (idx === INTRO_SLIDES.length - 1 ? 'شروع برنامه ✓' : 'بعدی ›') + '</button></div></div>';
      d.querySelector('.xi-next').addEventListener('click', () => { if (idx < INTRO_SLIDES.length - 1) { idx++; render(); } else done(); });
      d.querySelector('.xi-skip').addEventListener('click', done);
      d.querySelectorAll('.xi-dot').forEach(b => b.addEventListener('click', () => { idx = +b.dataset.i; render(); }));
    };
    render();
  }

  /* ============================================================
     A-03 — لایهٔ ذخیره‌سازی: localStorage (سریع/همیشه) + IndexedDB (حجیم)
     شکل db و JSON پشتیبان عیناً حفظ می‌شود؛ ts جدا از db نگه داشته می‌شود.
     ============================================================ */
  const TS_KEY = 'hesabdar_ts_v4';
  function idbOpen() {
    return new Promise(res => {
      if (!('indexedDB' in window)) return res(null);
      try {
        const rq = indexedDB.open('hesabdar', 1);
        rq.onupgradeneeded = e => { const d = e.target.result; if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); };
        rq.onsuccess = e => res(e.target.result);
        rq.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  }
  function idbGet(key) {
    return new Promise(res => {
      if (!FS.idb) return res(null);
      try {
        const tx = FS.idb.transaction('kv', 'readonly');
        const rq = tx.objectStore('kv').get(key);
        rq.onsuccess = () => res(rq.result || null);
        rq.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  }
  function idbSet(key, val) {
    return new Promise(res => {
      if (!FS.idb) return res(false);
      try {
        const tx = FS.idb.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(val, key);
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(false);
      } catch (e) { res(false); }
    });
  }
  function idbDel(key) {
    return new Promise(res => {
      if (!FS.idb) return res(false);
      try {
        const tx = FS.idb.transaction('kv', 'readwrite');
        tx.objectStore('kv').delete(key);
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(false);
      } catch (e) { res(false); }
    });
  }
  /* فهرست snapshotهای خودکار (A-02) — در IDB با کلید snap-<ts> + فهرست snap-index */
  function snapIndexGet() { return idbGet('snap-index').then(x => Array.isArray(x) ? x : []); }
  function snapIndexSet(list) { return idbSet('snap-index', list); }

  /* پشتیبان محلی در localStorage (وقتی IDB نیست یا برای اطمینان دوگانه) */
  const LS_SNAP = 'hesabdar_snaps';
  function lsSnapsGet() { try { return JSON.parse(localStorage.getItem(LS_SNAP)) || []; } catch (e) { return []; } }
  function lsSnapsSet(list) { try { localStorage.setItem(LS_SNAP, JSON.stringify(list)); } catch (e) {} }

  /* ---------- مهاجرت نسخهٔ ۴ (همهٔ خوشه‌ها) ---------- */
  const _migrate = window.migrate;
  window.migrate = function () { _migrate(); C.migrateX(db); };

  /* ---------- wrap save: لاگ تغییر + IDB + پشتیبان خودکار + پل یادآور ---------- */
  const _save = window.save;
  window.save = function () {
    /* لاگ تغییر فیلد (A-04) — پیش از نوشتن، با نسخهٔ قبلی مقایسه می‌کنیم */
    try {
      const prevJson = localStorage.getItem('hesabdar_shop_v1');
      if (prevJson) {
        const prev = JSON.parse(prevJson);
        const log = C.diffChangeLog(prev, db, new Date().toISOString());
        if (log.length) {
          db.changeLog = (db.changeLog || []).concat(log).slice(-500);
        }
      }
    } catch (e) {}
    _save();
    try { localStorage.setItem(TS_KEY, String(Date.now())); } catch (e) {}
    /* نوشتن غیرهمگام در IndexedDB */
    clearTimeout(FS._idbT);
    FS._idbT = setTimeout(() => { idbSet('db', { ts: Date.now(), data: JSON.parse(JSON.stringify(db)) }); }, 600);
    /* پشتیبان خودکار دوره‌ای (A-02) — حداکثر هر ۶ ساعت + بلافاصله بعد از رویدادهای مهم */
    scheduleAutoSnap();
    /* پل یادآور بومی (D-03) — اگر پوستهٔ اندروید متد را داشت */
    pushNativeReminders();
  };
  function scheduleAutoSnap(force) {
    clearTimeout(FS.snapTimer);
    FS.snapTimer = setTimeout(() => {
      if (!db.settings.autoBackup && !force) return;
      const now = Date.now();
      if (!force && now - (+db.settings.lastAutoSnapTs || 0) < 6 * 3600e3) return;
      takeSnapshot(force ? 'manual' : 'auto');
    }, force ? 10 : 8000);
  }
  function takeSnapshot(kind) {
    const ts = Date.now();
    const data = JSON.parse(JSON.stringify(db));
    const rec = { ts, kind: kind || 'auto', size: JSON.stringify(data).length, docs: (db.sales.length + db.purchases.length + db.expenses.length + db.payments.length + db.cheques.length), data };
    snapIndexGet().then(list => {
      list = C.rotateSnaps(list.map(x => ({ ts: x.ts, kind: x.kind, size: x.size, docs: x.docs })), db.settings.snapKeep);
      const keepTs = new Set(list.map(x => x.ts)); keepTs.add(ts);
      return snapIndexSet(list.filter(x => keepTs.has(x.ts) || x.ts === ts).map(x => ({ ts: x.ts, kind: x.kind, size: x.size, docs: x.docs }))).then(() => idbSet('snap-' + ts, rec));
    });
    /* نسخهٔ اطمینان در localStorage — فقط فهرست کوتاه بدون دادهٔ کامل اگر جا نشد */
    try { localStorage.setItem('hesabdar_snap_' + ts, JSON.stringify({ ts, kind: rec.kind, docs: rec.docs, data })); } catch (e) {}
    const keep = [ts].concat(lsSnapsGet().map(x => x.ts)).slice(0, db.settings.snapKeep);
    lsSnapsSet(keep.map(t => ({ ts: t })));
    Object.keys(localStorage).filter(k => k.indexOf('hesabdar_snap_') === 0).forEach(k => {
      const t = +k.replace('hesabdar_snap_', '');
      if (!keep.includes(t)) localStorage.removeItem(k);
    });
    if (kind === 'auto') db.settings.lastAutoSnapTs = ts;
    if (kind === 'manual') { db.settings.lastAutoSnapTs = ts; toast('نسخهٔ پشتیبان فوری ساخته شد ✅'); }
  }
  async function restoreSnapshot(ts) {
    const rec = await idbGet('snap-' + ts) || (() => { try { return JSON.parse(localStorage.getItem('hesabdar_snap_' + ts)); } catch (e) { return null; } })();
    if (!rec || !rec.data) return toast('این نسخه در دسترس نیست', 'err');
    ask('این نسخه جایگزین دادهٔ فعلی شود؟ ' + rec.docs + ' سند در این نسخه ثبت است.', () => {
      db = rec.data; window.migrate(); applyPrefs(); save(); showView('dashboard');
      toast('بازیابی نسخهٔ ' + faDig(new Date(ts).toLocaleDateString('fa-IR')) + ' انجام شد ✅');
    });
  }

  /* بوت: اگر نسخهٔ IDB جدیدتر است، همان را بار کن (A-03) */
  idbOpen().then(async store => {
    FS.idb = store;
    if (!store) return;
    const rec = await idbGet('db');
    const lsTs = +localStorage.getItem(TS_KEY) || 0;
    if (rec && rec.data && rec.ts > lsTs) {
      try {
        db = rec.data;
        window.migrate();
        applyPrefs();
        renderAll();
        updateNavActive();
      } catch (e) { /* دادهٔ خراب IDB — همان localStorage می‌ماند */ }
    }
  });

  /* ============================================================
     A-04 — سطل زباله: حذف نرم با انتقال به db.trash و بازگردانی
     همهٔ دکمه‌های del-* قبل از اجرای حذف سخت، رهگیری می‌شوند.
     ============================================================ */
  function ensureTrash() {
    db.trash = db.trash && typeof db.trash === 'object' ? db.trash : {};
    ['sales', 'purchases', 'expenses', 'payments', 'cheques', 'returns', 'products'].forEach(k => { if (!Array.isArray(db.trash[k])) db.trash[k] = []; });
  }
  const DEL_TARGET = { 'del-sale': ['sales', 'sale'], 'del-purchase': ['purchases', 'purchase'], 'del-expense': ['expenses', 'expense'], 'del-payment': ['payments', 'payment'], 'del-product': ['products', 'product'] };
  function softDelete(arrKey, id) {
    ensureTrash();
    const arr = db[arrKey] || [];
    const i = arr.findIndex(x => x.id === id);
    if (i < 0) return false;
    const doc = arr[i];
    /* چک متصلِ در جریانِ هزینه/خرید هم به سطل می‌رود تا با بازگردانی سازگار بماند */
    if (doc.chequeId) {
      const cq = (db.cheques || []).find(c => c.id === doc.chequeId);
      if (cq && cq.status === 'open') {
        ensureTrash();
        cq.deletedAt = new Date().toISOString();
        db.trash.cheques.push(cq);
        db.cheques = db.cheques.filter(c => c.id !== cq.id);
      }
    }
    doc.deletedAt = new Date().toISOString();
    db.trash[arrKey].push(doc);
    arr.splice(i, 1);
    return true;
  }
  function restoreTrash(type, id) {
    ensureTrash();
    const map = { sale: 'sales', purchase: 'purchases', expense: 'expenses', payment: 'payments', cheque: 'cheques', return: 'returns', product: 'products' };
    const arrKey = map[type];
    const bin = db.trash[arrKey] || [];
    const i = bin.findIndex(x => x.id === id);
    if (i < 0) return;
    const doc = bin[i];
    delete doc.deletedAt;
    bin.splice(i, 1);
    /* چک متصلِ همراه هم برمی‌گردد */
    if (doc.chequeId) {
      const cqIdx = (db.trash.cheques || []).findIndex(c => c.id === doc.chequeId);
      if (cqIdx >= 0) {
        const cq = db.trash.cheques[cqIdx];
        delete cq.deletedAt;
        db.trash.cheques.splice(cqIdx, 1);
        db.cheques.push(cq);
      }
    }
    (db[arrKey] || []).push(doc);
  }
  function purgeTrash(type, id) {
    ensureTrash();
    const map = { sale: 'sales', purchase: 'purchases', expense: 'expenses', payment: 'payments', cheque: 'cheques', return: 'returns', product: 'products' };
    db.trash[map[type]] = (db.trash[map[type]] || []).filter(x => x.id !== id);
  }
  /* رهگیری حذف‌ها در فاز capture — قبل از listener اصلی */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    const tgt = DEL_TARGET[act];
    if (tgt) {
      e.stopPropagation();
      e.preventDefault();
      const id = t.dataset.id;
      const label = t.dataset.label || 'این سند';
      ask(label + ' به «سطل زباله» منتقل شود؟ از همهٔ جمع‌ها و گزارش‌ها خارج می‌شود و قابل بازگردانی است.', () => {
        softDelete(tgt[0], id);
        save(); renderAll();
        toast('به سطل زباله منتقل شد 🗑 (بازگردانی از تنظیمات ← سطل زباله)');
      });
      return;
    }
    /* ویرایش سندهای دورهٔ بسته ممنوع (B-01) */
    if (/^edit-/.test(act) && (db.fiscalYears || []).some(f => f.closed)) {
      const id = t.dataset.id;
      const doc = docByIdAny(id);
      if (doc && C.isClosedDate(doc.date, db.fiscalYears)) {
        e.stopPropagation(); e.preventDefault();
        toast('این سند در دورهٔ مالی بسته است و قابل ویرایش نیست', 'err');
      }
    }
  }, true);
  function docByIdAny(id) {
    const arrs = [db.sales, db.purchases, db.expenses, db.payments, db.cheques, db.returns || []];
    for (const a of arrs) { const x = (a || []).find(v => v.id === id); if (x) return x; }
    return null;
  }
  /* جلوگیری از ثبت/ویرایش با تاریخ در دورهٔ بسته (B-01) — رهگیری submit */
  const FY_FORM_DATES = { 'frm-sale': 'sl-date', 'frm-purchase': 'pu-date', 'frm-expense': 'ex-date', 'frm-payment': 'pm-date', 'frm-cheque': null, 'frm-banktx': 'bx-date', 'frm-return2': 'rt-date', 'frm-settle': 'st-date' };
  document.addEventListener('submit', e => {
    const f = e.target;
    const inp = FY_FORM_DATES[f.id] ? $(('#' + FY_FORM_DATES[f.id])) : null;
    if (f.id === 'frm-cheque' && $('#sc-due')) { /* ثبت چک جدید تاریخ امروز دارد */
      if (C.isClosedDate(today(), db.fiscalYears)) return fyBlock(e);
      return;
    }
    if (!inp) return;
    const iso = inp.dataset.iso || today();
    if (C.isClosedDate(iso, db.fiscalYears)) fyBlock(e);
  }, true);
  function fyBlock(e) {
    e.stopPropagation(); e.preventDefault();
    toast('تاریخ سند در دورهٔ مالی بسته است؛ دورهٔ فعال را بررسی کنید', 'err');
  }

  /* ============================================================
     A-01 — قفل برنامه با PIN و اثر انگشت
     PIN نمک‌دار با SHA-256 ذخیره می‌شود (هرگز متن خام). بازیابی با سوال امنیتی.
     ============================================================ */
  function ensureLockDom() {
    if ($('#x-lock')) return;
    const d = document.createElement('div');
    d.id = 'x-lock';
    document.body.appendChild(d);
  }
  function lockNow() {
    if (!db.settings.pinRec) return;
    ensureLockDom();
    FS.locked = true;
    renderLock();
  }
  function renderLock(msg) {
    const d = $('#x-lock'); if (!d) return;
    d.className = 'show';
    const bio = window.HesabAndroid && window.HesabAndroid.biometricAuth ? '<button class="btn" id="x-bio" style="width:100%;margin-top:10px">🖐 ورود با اثر انگشت</button>' : '';
    d.innerHTML = '<div class="xlock-card"><div class="xlock-ic">🔒</div><h2>' + esc(db.settings.shopName || 'حسابدار') + '</h2>'
      + '<p class="muted small">برای ورود، PIN را وارد کنید</p>'
      + '<div class="xlock-dots" id="x-dots"></div>'
      + (msg ? '<p class="small minus">' + esc(msg) + '</p>' : '<p class="small minus" id="x-err"></p>')
      + '<div class="xlock-pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'del'].map(k =>
        k === '' ? '<span></span>' : '<button class="xlk" data-k="' + k + '">' + (k === 'del' ? '⌫' : faDig(k)) + '</button>').join('') + '</div>'
      + bio
      + '<button class="btn sm" id="x-forgot" style="margin-top:14px">PIN را فراموش کردم</button></div>';
    FS._pinBuf = '';
    paintDots();
    if (window.HesabAndroid) {
      /* پیام‌های زندهٔ پل بومی (فاز ۶): «انگشت را روی سنسور بگذارید…» و نتیجهٔ اسکن */
      FS._bioUi = m => { const e = $('#x-err'); if (e) e.textContent = m || ''; };
    }
    $$('#x-lock .xlk').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'del') FS._pinBuf = FS._pinBuf.slice(0, -1);
      else if (FS._pinBuf.length < 8) FS._pinBuf += k;
      paintDots();
      if (FS._pinBuf.length >= 4 && k !== 'del') tryUnlock();
    });
    const bioBtn = $('#x-bio');
    if (bioBtn) bioBtn.onclick = () => {
      /* پوستهٔ اندروید نتیجه را با window.HESAB_FS._bioCb(true/false) برمی‌گرداند (docs/android-bridge.md) */
      FS._bioCb = ok => { if (ok) unlock(); else { const e = $('#x-err'); if (e) e.textContent = 'اثر انگشت تأیید نشد'; } };
      try { window.HesabAndroid.biometricAuth(); } catch (e) { const x = $('#x-err'); if (x) x.textContent = 'اثر انگشت در این نسخه در دسترس نیست'; }
    };
    $('#x-forgot').onclick = forgotPin;
  }
  function paintDots() {
    const d = $('#x-dots'); if (!d) return;
    d.innerHTML = [0, 1, 2, 3].map(i => '<i class="' + (i < FS._pinBuf.length ? 'on' : '') + '"></i>').join('');
  }
  function tryUnlock() {
    if (C.pinCheck(FS._pinBuf, db.settings.pinRec)) unlock();
    else { FS._pinBuf = ''; paintDots(); const e = $('#x-err'); if (e) e.textContent = 'PIN درست نیست؛ دوباره تلاش کنید'; }
  }
  function unlock() {
    FS.locked = false;
    FS.lastActivity = Date.now();
    const d = $('#x-lock'); if (d) { d.className = ''; d.innerHTML = ''; }
  }
  function forgotPin() {
    const rec = db.settings.pinRec;
    if (!rec || !db.settings.pinQRec || !db.settings.pinQRec.answerHash) {
      return ask('سوال امنیتی تنظیم نشده است. برای بازگشت دسترسی باید داده‌ها با «پشتیبان» در دستگاه دیگر بازیابی شود. الان پشتیبان‌گیری خودکار فعال است.', unlock);
    }
    openModal('<h3 class="mtitle">بازیابی با سوال امنیتی</h3><form id="frm-forgot">'
      + '<p class="muted small">' + esc(db.settings.pinQRec.question) + '</p>'
      + '<label>پاسخ</label><input type="text" id="fg-ans" autocomplete="off">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">بررسی</button></div></form>');
    $('#frm-forgot').onsubmit = ev => {
      ev.preventDefault();
      const a = $('#fg-ans').value.trim().toLowerCase();
      if (C.sha256hex((db.settings.pinQRec.salt || '') + ':' + a) === db.settings.pinQRec.answerHash) {
        db.settings.pinRec = null; save(); closeModal(); unlock();
        toast('قفل برداشته شد — از تنظیمات دوباره PIN بگذارید');
      } else toast('پاسخ درست نیست', 'err');
    };
  }
  function armIdleLock() {
    clearInterval(FS.lockTimer);
    FS.lockTimer = setInterval(() => {
      if (!db.settings.pinRec || FS.locked) return;
      const mins = +db.settings.lockMins || 0;
      if (mins > 0 && Date.now() - FS.lastActivity > mins * 60000) lockNow();
    }, 15000);
  }
  ['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { FS.lastActivity = Date.now(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') FS._hiddenAt = Date.now();
    else if (FS._hiddenAt && +db.settings.lockMins > 0 && Date.now() - FS._hiddenAt > (+db.settings.lockMins) * 60000) lockNow();
  });

  /* ============================================================
     E-01 — ویزارد راه‌اندازی اولیه (فقط یک‌بار، بدون دادهٔ دمو)
     ============================================================ */
  function maybeWizard() {
    if (db.settings.wizardDone) return;
    /* دمو اولین اجرا هم به حساب می‌آید — کاربر می‌تواند «شروع تازه» را انتخاب کند */
    const looksDemo = db.settings.shopName === 'فروشگاه نمونه';
    const hasData = db.products.length || db.sales.length || db.purchases.length;
    if (hasData && !looksDemo) { db.settings.wizardDone = true; db.settings.introSeen = true; try { localStorage.setItem('hesabdar_intro_done', '1'); } catch (e) {} save(); return; } /* کاربر واقعی قدیمی — مزاحم نشو */
    /* I-01: اولین اجرا پس از نصب — معرفی و راهنمای متحرک قبل از ورود به برنامه؛
       پرچم localStorage مستقل از دیتابیس تا با هر شکل seed/بازیابی پشتیبان هم درست کار کند */
    if (!db.settings.introSeen && !localStorage.getItem('hesabdar_intro_done')) {
      db.settings.introSeen = true;
      try { localStorage.setItem('hesabdar_intro_done', '1'); } catch (e) {}
      save();
      showIntroDemo(startWizard);
      return;
    }
    startWizard();
  }
  function startWizard() {
    FS.wizard = { step: 0, name: db.settings.shopName === 'فروشگاه نمونه' ? 'فروشگاه من' : (db.settings.shopName || 'فروشگاه من'), cash: db.settings.openingCash || 0, products: [], fresh: false, currency: db.settings.currency === 'rial' ? 'rial' : 'toman' };
    ensureWizardDom();
    renderWizard();
  }
  function ensureWizardDom() {
    if ($('#x-wizard')) return;
    const d = document.createElement('div'); d.id = 'x-wizard'; document.body.appendChild(d);
  }
  function renderWizard() {
    const w = FS.wizard, d = $('#x-wizard'); if (!w || !d) return;
    d.className = 'show';
    const steps = ['فروشگاه', 'صندوق', 'کالاها', 'پشتیبان'];
    let body = '';
    if (w.step === 0) body = '<label>نام فروشگاه</label><input type="text" id="wz-name" value="' + esc(w.name) + '"><p class="muted small">این نام روی فاکتورها و سربرگ چاپ می‌آید.</p>'
      + '<label style="margin-top:12px">واحد پول برنامه</label><div class="seg">'
      + [['toman', 'تومان'], ['rial', 'ریال']].map(o => '<label class="segopt' + (w.currency === o[0] ? ' on' : '') + '"><input type="radio" name="wz-curr" value="' + o[0] + '"' + (w.currency === o[0] ? ' checked' : '') + '>' + o[1] + '</label>').join('') + '</div>'
      + '<p class="muted small">همهٔ مبالغ با همین واحد ذخیره و نمایش داده می‌شوند؛ بعداً از «تنظیمات» با تبدیل یک‌جای داده‌ها قابل تغییر است.</p>';
    if (w.step === 1) body = '<label>موجودی اولیهٔ صندوق (' + CUR() + ')</label><input data-money id="wz-cash" value="' + (+w.cash || 0).toLocaleString('en-US') + '"><p class="muted small">پول نقدی که همین حالا در صندوق دارید؛ بعداً هم از «دریافت و پرداخت» قابل اصلاح است.</p>';
    if (w.step === 2) body = '<p class="muted small">سه کالای اول را ثبت کنید (می‌توانید خالی بگذارید و بعداً از بخش «کالاها» اضافه کنید):</p>'
      + [0, 1, 2].map(i => '<div class="frow3"><input type="text" id="wz-pn' + i + '" placeholder="نام کالا"><input data-money id="wz-pb' + i + '" placeholder="خرید"><input data-money id="wz-ps' + i + '" placeholder="فروش"></div>').join('');
    if (w.step === 3) body = '<p>✅ آماده‌اید!</p><p class="muted small">پشتیبان‌گیری خودکار فعال است؛ اما هر هفته از تنظیمات یک «فایل پشتیبان» هم بگیرید. داده‌ها فقط روی همین دستگاه می‌ماند.</p>'
      + '<label>شروع داده</label><div class="seg">'
      + '<label class="segopt' + (!w.fresh ? ' on' : '') + '"><input type="radio" name="wz-fresh" value="keep"' + (!w.fresh ? ' checked' : '') + '>ادامه با دادهٔ نمونه</label>'
      + '<label class="segopt' + (w.fresh ? ' on' : '') + '"><input type="radio" name="wz-fresh" value="fresh"' + (w.fresh ? ' checked' : '') + '>شروع تازه (حذف دادهٔ نمونه)</label></div>'
      + '<div class="frow2"><div><label>قفل PIN</label><input type="text" id="wz-pin" inputmode="numeric" maxlength="6" placeholder="اختیاری — ۴ تا ۶ رقم"></div></div>';
    d.innerHTML = '<div class="xwiz-card"><div class="xwiz-steps">' + steps.map((s, i) => '<span class="' + (i === w.step ? 'on' : i < w.step ? 'done' : '') + '">' + faDig(i + 1) + '. ' + s + '</span>').join('') + '</div>'
      + '<h2>' + (w.step === 0 ? 'سلام! 🌟' : steps[w.step]) + '</h2>' + body
      + '<div class="factions"><button class="btn" id="wz-skip">' + (w.step === 3 ? 'شروع می‌کنم' : 'رد کردن این مرحله') + '</button><button class="btn primary" id="wz-next">' + (w.step === 3 ? 'پایان و شروع' : 'بعدی ›') + '</button></div></div>';
    bindMoneyInputs(d);
    d.querySelectorAll('input[name="wz-curr"]').forEach(r => r.addEventListener('change', () => {
      /* مقدار تایپ‌شدهٔ گام فعلی قبل از رندر مجدد حفظ شود */
      if (w.step === 0 && $('#wz-name')) w.name = $('#wz-name').value.trim() || w.name;
      if (w.step === 1 && $('#wz-cash')) w.cash = parseMoney($('#wz-cash'));
      w.currency = r.value;
      renderWizard();
    }));
    const go = () => {
      if (w.step === 0) w.name = $('#wz-name').value.trim() || w.name;
      if (w.step === 1) w.cash = parseMoney($('#wz-cash'));
      const fo = document.querySelector('input[name="wz-fresh"]:checked');
      if (fo) w.fresh = fo.value === 'fresh';
      if (w.step === 2) {
        [0, 1, 2].forEach(i => {
          const n = $('#wz-pn' + i).value.trim(), b = parseMoney($('#wz-pb' + i)), s2 = parseMoney($('#wz-ps' + i));
          if (n && b > 0 && s2 > 0) w.products.push({ id: uid(), name: n, buy: b, sell: s2, stock: 0, unit: 'عدد', min: 0, cat: '', barcode: '', packQty: 0 });
        });
      }
      if (w.step === 3) {
        const freshOpt = document.querySelector('input[name="wz-fresh"]:checked');
        const pin = toEn($('#wz-pin').value).replace(/\D/g, '');
        if (freshOpt && freshOpt.value === 'fresh') { db = EMPTY(); window.migrate(); }
        if (pin.length >= 4) {
          db.settings.pinRec = C.pinSet(pin);
          db.settings.pinQRec = { question: 'نام فروشگاه شماست؟', salt: 'wz', answerHash: C.sha256hex('wz:' + (w.name || 'فروشگاه').trim().toLowerCase()) };
        }
        db.settings.shopName = w.name;
        db.settings.openingCash = +w.cash || 0;
        db.settings.currency = w.currency === 'rial' ? 'rial' : 'toman';
        db.products = w.products.concat(db.products);
        db.settings.wizardDone = true;
        save(); closeModal(); d.className = ''; d.innerHTML = ''; FS.wizard = null;
        applyPrefs(); showView('dashboard');
        toast('راه‌اندازی کامل شد ✅ به فروشگاه شما خوش آمدید');
        return;
      }
      w.step++; renderWizard();
    };
    $('#wz-next').onclick = go;
    $('#wz-skip').onclick = () => {
      if (w.step === 3) { db.settings.wizardDone = true; save(); d.className = ''; d.innerHTML = ''; FS.wizard = null; renderAll(); }
      else { w.step++; renderWizard(); }
    };
    if (w.step === 3) { /* گزینهٔ ادامه با دادهٔ دمو برای کاربرانی که می‌خواهند ببینند */
      const s = $('#wz-skip'); if (s) s.textContent = 'رد کردن';
    }
  }

  /* ---------- K-01 — دروازهٔ قفل فعال‌سازی ---------- */
  function hdGate() {
    try { if (C.hdIsActive()) return true; } catch (e) {}
    hdRenderLock();
    return false;
  }
  window.hdCopyText = t => {
    try { navigator.clipboard.writeText(t); return; } catch (e) {}
    try { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } catch (e) {}
  };
  function hdRenderLock() {
    const d = document.createElement('div');
    d.id = 'hd-lock';
    const dev = C.hdDeviceCode();
    d.innerHTML = '<div class="hl-card">'
      + '<div class="hl-ic">🔐</div><h2>حسابدار فروشگاه</h2>'
      + '<p class="muted">برنامهٔ این گوشی هنوز فعال نشده است. کد دستگاه را برای فروشگاه بفرستید و کد فعال‌سازی را اینجا وارد کنید.</p>'
      + '<div class="hl-dev"><span>کد دستگاه:</span><b>' + dev + '</b><button class="btn" id="hl-copy">کپی</button></div>'
      + '<input type="text" id="hl-code" placeholder="کد فعال‌سازی — مثلاً XXXX-XXXX-XXXX-XXXX" autocomplete="off">'
      + '<button class="btn primary" id="hl-go">✅ فعال‌سازی</button>'
      + '<div class="hl-owner"><a href="#" id="hl-own">🔑 این گوشی مالِ فروشگاه است (ورود مالک)</a></div>'
      + '<div id="hl-ownbox" style="display:none"><input type="password" id="hl-pass" placeholder="گذرواژهٔ مالک" autocomplete="off"><button class="btn" id="hl-own-go">ورود مالک</button></div>'
      + '<div id="hl-keygen" style="display:none"></div>'
      + '<p class="muted small">کد فعال‌سازی فقط از طرف فروشگاه صادر می‌شود و برای هر گوشی جداگانه لازم است — این‌طوری برنامه بدون اطلاع شما به کسی واگذار نمی‌شود.</p>'
      + '</div>';
    document.body.appendChild(d);
    document.body.classList.add('hd-locked');
    const cb = d.querySelector('#hl-copy');
    cb.onclick = () => { window.hdCopyText(dev); cb.textContent = 'کپی شد ✓'; setTimeout(() => { cb.textContent = 'کپی'; }, 1500); };
    d.querySelector('#hl-go').onclick = () => {
      const v = d.querySelector('#hl-code').value;
      if (!v.trim()) return toast('اول کد فعال‌سازی را وارد کنید', 'err');
      if (C.hdActivate(v)) { toast('برنامه فعال شد ✅ — خوش آمدید'); setTimeout(() => location.reload(), 600); }
      else toast('کد فعال‌سازی نادرست است — کد دستگاه را برای فروشگاه بفرستید', 'err');
    };
    d.querySelector('#hl-own').onclick = e => { e.preventDefault(); d.querySelector('#hl-ownbox').style.display = 'block'; d.querySelector('#hl-pass').focus(); };
    d.querySelector('#hl-own-go').onclick = () => {
      if (!C.hdOwnerUnlock(d.querySelector('#hl-pass').value)) return toast('گذرواژهٔ مالک درست نیست', 'err');
      if (!C.hdIsActive()) {
        C.hdOwnerActivate();
        toast('این گوشی به‌عنوان مالک فعال شد ✅');
      }
      hdKeygenShow(d);
    };
  }
  function hdKeygenShow(d) {
    const kg = d.querySelector('#hl-keygen');
    kg.style.display = 'block';
    kg.innerHTML = '<h3>🔑 کلیدساز کد فعال‌سازی</h3>'
      + '<p class="muted small">کد دستگاهی که مشتری در صفحهٔ قفلِ گوشیِ خود می‌بیند را وارد کنید؛ کد فعال‌سازی همان گوشی اینجا ساخته می‌شود. هر گوشی فقط با کدِ مخصوصِ خودش باز می‌شود.</p>'
      + '<input type="text" id="hl-kdev" placeholder="کد دستگاه مشتری — مثلاً ABCD-EFGH-KLMN" autocomplete="off">'
      + '<button class="btn primary" id="hl-kgo">ساخت کد فعال‌سازی</button>'
      + '<div id="hl-kout" style="display:none"><p class="muted small">کد فعال‌سازی برای این دستگاه:</p><div class="hl-dev"><b id="hl-kcode"></b><button class="btn" id="hl-kcopy">کپی</button></div></div>'
      + '<p class="muted small">کد فعال‌سازی همین گوشی (برای یادداشت): <b>' + C.hdActivationFor(C.hdDeviceCode()) + '</b></p>'
      + '<button class="btn" id="hl-cont">✅ ادامه (بارگذاری دوباره)</button>';
    kg.querySelector('#hl-kgo').onclick = () => {
      const dv = C.hdNorm(kg.querySelector('#hl-kdev').value);
      if (dv.length < 12) return toast('کد دستگاه را کامل وارد کنید (۱۲ نویسه)', 'err');
      kg.querySelector('#hl-kout').style.display = 'block';
      kg.querySelector('#hl-kcode').textContent = C.hdActivationFor(dv);
    };
    kg.querySelector('#hl-kcopy').onclick = () => window.hdCopyText(kg.querySelector('#hl-kcode').textContent);
    kg.querySelector('#hl-cont').onclick = () => location.reload();
  }
  /* کلیدساز از «تنظیمات» هم در دسترس است (پس از فعال‌سازی) */
  window.hdOpenKeygen = () => {
    openModal('<h3 class="mtitle">🔑 کلیدساز کد فعال‌سازی</h3><p class="muted small">برای امنیت، اول گذرواژهٔ مالک را وارد کنید.</p>'
      + '<input type="password" id="hd-own-pass" placeholder="گذرواژهٔ مالک" autocomplete="off">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary" id="hd-own-go">ورود</button></div>');
    $('#hd-own-go').onclick = () => {
      if (!C.hdOwnerUnlock($('#hd-own-pass').value)) return toast('گذرواژهٔ مالک درست نیست', 'err');
      openModal('<h3 class="mtitle">🔑 کلیدساز کد فعال‌سازی</h3>'
        + '<p class="muted small">کد دستگاه مشتری را وارد کنید (از صفحهٔ قفل گوشی او). هر گوشی فقط با کدِ مخصوصِ خودش فعال می‌شود.</p>'
        + '<input type="text" id="hd-kdev" placeholder="کد دستگاه مشتری — مثل ABCD-EFGH-KLMN" autocomplete="off">'
        + '<button class="btn primary" id="hd-kgo">ساخت کد فعال‌سازی</button>'
        + '<div id="hd-kout" style="display:none;margin-top:12px"><div class="psum"><span>کد فعال‌سازی <b id="hd-kdev-show"></b></span><b id="hd-kcode"></b></div>'
        + '<button class="btn" id="hd-kcopy">📋 کپی کد فعال‌سازی</button></div>');
      $('#hd-kgo').onclick = () => {
        const dv = C.hdNorm($('#hd-kdev').value);
        if (dv.length < 12) return toast('کد دستگاه را کامل وارد کنید (۱۲ نویسه)', 'err');
        $('#hd-kout').style.display = 'block';
        $('#hd-kdev-show').textContent = dv;
        $('#hd-kcode').textContent = C.hdActivationFor(dv);
      };
      $('#hd-kcopy').onclick = () => { window.hdCopyText($('#hd-kcode').textContent); toast('کپی شد ✅'); };
    };
  };

  /* ---------- init بخش ۱ (بعد از تعریف‌ها فراخوانی می‌شود) ---------- */
  window.addEventListener('DOMContentLoaded', () => {
    if (!hdGate()) return;     /* K-01 — اگر فعال نیست، فقط صفحهٔ قفل نشان داده می‌شود */
    window.migrate();          /* مهاجرت v4 روی دیتای فعلی */
    ensureTrash();
    armIdleLock();
    if (db.settings.pinRec) lockNow();
    setTimeout(maybeWizard, 300);
    setTimeout(bootReminders, 1200);
  });

  /* ============================================================
     ساخت sectionهای نما و ثبت در ناوبری
     ============================================================ */
  const FS_VIEWS = [
    ['journal', '📔 دفتر روزنامه'], ['balsheet', '⚖️ ترازنامه'], ['pl', '💹 سود و زیان'], ['banksms', '📨 پیامک بانکی'],
    ['turnover', '🔄 گردش کالا'], ['loans', '💳 اقساط و وام‌ها'], ['budgets', '🎯 بودجه'],
    ['orders', '📋 سفارش‌ها'], ['tags', '🏷 برچسب‌ها'], ['warehouse', '🏬 انبارها'],
    ['trash', '🗑 سطل زباله'], ['help', '📖 راهنما']
  ];
  function ensureViews() {
    const proto = $('#view-dashboard');
    if (!proto) return;
    const parent = proto.parentNode;
    FS_VIEWS.forEach(([v]) => {
      if ($('#view-' + v)) return;
      const s = document.createElement('section');
      s.id = 'view-' + v; s.className = 'view hidden';
      parent.appendChild(s);
      FS.views[v] = () => { renderAllBase(); FS_RENDER[v](); };
    });
  }
  /* رندر پایه: reconcile + save مثل کد اصلی، بدون dispatch خودش */
  function renderAllBase() { reconcile(); save(); }
  const _renderAll = window.renderAll;
  window.renderAll = function () {
    if (FS.views[view] && FS_RENDER[view]) { renderAllBase(); FS_RENDER[view](); return; }
    _renderAll();
  };

  /* ابزار مشترک رندر */
  const xcard = (t, v, sub, ic) => '<div class="card"><div class="ic">' + ic + '</div><div class="t">' + t + '</div><div class="v">' + v + '</div>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>';
  function fySelect(id, val) {
    const fys = (db.fiscalYears || []);
    if (!fys.length) return '';
    return '<select id="' + id + '" title="دورهٔ مالی"><option value="">همهٔ دوره‌ها</option>' + fys.map(f => '<option value="' + f.id + '"' + (val === f.id ? ' selected' : '') + '>' + esc(f.name) + (f.closed ? ' (بسته)' : '') + '</option>').join('') + '</select>';
  }
  function rangeBar(from, to, idp) {
    return '<div class="frow3"><div>' + jdateInput(idp + '-from', from, 'از تاریخ') + '</div><div>' + jdateInput(idp + '-to', to, 'تا تاریخ') + '</div>'
      + '<div class="self-end"><button class="btn" data-act="x-rerender">📌 اعمال</button></div></div>';
  }
  function pheadHtml(title, sub) {
    const p = db.settings.profile || {};
    return '<div class="phead"><div><b>' + esc(db.settings.shopName || '') + '</b><small>' + esc(title) + (sub ? ' — ' + esc(sub) : '') + '</small></div>'
      + '<div style="text-align:left"><small>' + (p.phone ? '📞 ' + esc(p.phone) + '<br>' : '') + (p.address ? esc(p.address) : '') + (p.economic ? '<br>کد اقتصادی: ' + esc(p.economic) : '') + '</small></div></div>';
  }
  function printSection(title, sub, inner, fname, sumHtml) {
    $('#printArea').innerHTML = pheadHtml(title, sub) + '<div class="psec">' + esc(title) + '</div>' + inner + (sumHtml || '');
    appPrint(fname);
  }
  function tbl(headers, rows) {
    return '<div class="table-wrap"><table class="tbl"><thead><tr>' + headers.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>'
      + (rows.length ? rows.join('') : '<tr><td colspan="' + headers.length + '">' + empty('داده‌ای برای نمایش نیست') + '</td></tr>') + '</tbody></table></div>';
  }
  const badge = (cls, txt) => '<span class="badge ' + cls + '">' + txt + '</span>';

  /* ============================================================
     B-04 — دفتر روزنامه
     ============================================================ */
  const JOURNAL_TYPES = [['all', 'همه'], ['sale', 'فروش'], ['purchase', 'خرید'], ['expense', 'هزینه'], ['receipt', 'دریافت'], ['payment', 'پرداخت'], ['cheque', 'چک'], ['bank', 'گردش بانک'], ['sale-return', 'برگشت فروش'], ['purchase-return', 'برگشت خرید'], ['income', 'درآمد متفرقه']];
  const KIND_FA = { sale: ['green', 'فروش'], purchase: ['blue', 'خرید'], expense: ['red', 'هزینه'], receipt: ['green', 'دریافت'], payment: ['amber', 'پرداخت'], cheque: ['gray', 'چک'], bank: ['blue', 'بانک'], 'sale-return': ['amber', 'برگشت فروش'], 'purchase-return': ['blue', 'برگشت خرید'], income: ['green', 'درآمد'] };
  function journalFiltered() {
    const f = FS.jfilters;
    return C.journalRows(db, {
      from: f.from || '', to: f.to || '',
      party: f.party || '', min: f.min ? C.csvNum(f.min) : null, max: f.max ? C.csvNum(f.max) : null,
      q: f.q || '', types: f.type === 'all' ? null : [f.type, f.type === 'receipt' ? 'payment' : f.type]
    });
  }
  function renderJournal() {
    const el = $('#view-journal'); if (!el) return;
    const f = FS.jfilters;
    const rows = journalFiltered();
    const shown = rows.slice(0, FS.journalPage);
    const inSum = C.sum(rows.filter(r => r.dir === 'in').map(r => r.amount));
    const outSum = C.sum(rows.filter(r => r.dir === 'out').map(r => r.amount));
    el.innerHTML = '<div class="viewhead"><h2>📔 دفتر روزنامه</h2><div class="hactions">'
      + '<button class="btn" data-act="x-journal-csv">⬇ CSV</button><button class="btn" data-act="x-journal-print">🖨 چاپ</button><button class="btn" data-act="x-journal-pdf">⬇ PDF</button></div></div>'
      + '<div class="panel"><div class="frow2"><div><label>از تاریخ</label>' + jdateInput('jf-from', f.from, 'از تاریخ').replace('<input', '<input data-act="x-jf" ') + '</div>'
      + '<div><label>تا تاریخ</label>' + jdateInput('jf-to', f.to, 'تا تاریخ') + '</div></div>'
      + '<div class="frow3"><div><label>نوع</label><select id="jf-type">' + JOURNAL_TYPES.map(t => '<option value="' + t[0] + '"' + (f.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select></div>'
      + '<div><label>طرف حساب</label><input type="text" id="jf-party" value="' + esc(f.party) + '" list="parties-list" placeholder="همه"></div>' + partiesDatalist()
      + '<div><label>متن جستجو</label><input type="text" id="jf-q" value="' + esc(f.q) + '" placeholder="شرح، نام کالا، شماره…"></div></div>'
      + '<div class="frow3"><div><label>مبلغ حداقل</label><input data-money id="jf-min" value="' + esc(f.min) + '"></div>'
      + '<div><label>مبلغ حداکثر</label><input data-money id="jf-max" value="' + esc(f.max) + '"></div><div class="self-end"><button class="btn primary" data-act="x-journal-apply">اعمال فیلتر</button></div></div></div>'
      + '<div class="cards">' + xcard('ورودی بازه', tom(inSum), fmt(rows.filter(r => r.dir === 'in').length) + ' ردیف', '⬇️')
      + xcard('خروجی بازه', tom(outSum), fmt(rows.filter(r => r.dir === 'out').length) + ' ردیف', '⬆️') + '</div>'
      + '<div class="table-wrap"><table class="tbl"><thead><tr><th>تاریخ</th><th>نوع</th><th>شرح</th><th>طرف حساب</th><th>جهت</th><th>مبلغ (' + CUR() + ')</th></tr></thead><tbody>'
      + (shown.length ? shown.map(r => '<tr><td class="nowrap">' + faDate(r.date) + '</td><td>' + badge(KIND_FA[r.type] ? KIND_FA[r.type][0] : 'gray', KIND_FA[r.type] ? KIND_FA[r.type][1] : r.type) + '</td><td>' + esc(r.label) + '</td><td>' + esc(r.party || '—') + '</td><td>' + (r.dir === 'in' ? badge('green', 'ورود') : badge('red', 'خروج')) + '</td><td class="nowrap ' + (r.dir === 'in' ? 'plus' : 'minus') + '">' + fmt(r.amount) + '</td></tr>').join('')
        : '<tr><td colspan="6">' + empty('سندی در این فیلتر نیست') + '</td></tr>')
      + '</tbody></table></div>'
      + (rows.length > shown.length ? '<div style="text-align:center;margin:10px"><button class="btn" data-act="x-journal-more">نمایش ۱۲۰ ردیف بیشتر (' + faDig(rows.length - shown.length) + ' باقی)</button></div>' : '')
      + '<div class="sumline">جمع ورود: <b class="plus">' + money(inSum) + '</b> — جمع خروج: <b class="minus">' + money(outSum) + '</b> — تفاضل: <b>' + money(inSum - outSum) + '</b></div>';
    bindMoneyInputs(el);
  }
  function journalCsv() {
    const rows = journalFiltered();
    const csv = C.toCSV(['تاریخ', 'نوع', 'شرح', 'طرف حساب', 'جهت', 'مبلغ'], rows.map(r => [jFmt(r.date), KIND_FA[r.type] ? KIND_FA[r.type][1] : r.type, r.label, r.party || '', r.dir === 'in' ? 'ورود' : 'خروج', r.amount]), db.settings.csvSep);
    downloadFile('دفتر-روزنامه-' + today() + '.csv', csv, 'text/csv;charset=utf-8');
    toast('خروجی CSV ساخته شد ✅');
  }
  function journalPrint() {
    const rows = journalFiltered();
    printSection('دفتر روزنامه', 'بازه: ' + (FS.jfilters.from ? jFmt(FS.jfilters.from) : 'ابتدا') + ' تا ' + (FS.jfilters.to ? jFmt(FS.jfilters.to) : 'امروز'),
      '<table class="ptbl"><thead><tr><th>تاریخ</th><th>نوع</th><th>شرح</th><th>طرف حساب</th><th>مبلغ</th></tr></thead><tbody>'
      + rows.slice(0, 400).map(r => '<tr><td class="num">' + jFmt(r.date) + '</td><td>' + (KIND_FA[r.type] ? KIND_FA[r.type][1] : r.type) + '</td><td>' + esc(r.label) + '</td><td>' + esc(r.party || '') + '</td><td class="num">' + fmt(r.amount) + '</td></tr>').join('')
      + '</tbody></table>', 'دفتر-روزنامه');
  }

  /* ============================================================
     B-02 — ترازنامه
     ============================================================ */
  function renderBalsheet() {
    const el = $('#view-balsheet'); if (!el) return;
    const asOf = FS.bsDate || today();
    const bs = C.balanceSheet(db, asOf);
    const A = bs.assets, L = bs.liabilities;
    const row = (l, v, cls) => '<tr><td>' + l + '</td><td class="nowrap ' + (cls || '') + '">' + fmt(v) + '</td></tr>';
    el.innerHTML = '<div class="viewhead"><h2>⚖️ ترازنامه</h2><div class="hactions">'
      + '<button class="btn" data-act="x-bs-print">🖨 چاپ</button><button class="btn" data-act="x-bs-pdf">⬇ PDF</button><button class="btn" data-act="x-bs-jpg">🖼 JPG</button></div></div>'
      + '<div class="panel">' + jdateInput('bs-date', asOf, 'وضعیت به تاریخ (مانده در این لحزه)') + '</div>'
      + '<div class="grid2"><div class="panel"><h3>دارایی‌ها</h3><div class="table-wrap"><table class="tbl"><tbody>'
      + row('💵 صندوق', A.cash, 'plus') + row('🏦 بانک‌ها (' + fmt(db.banks.length) + ' حساب)', A.banks, 'plus')
      + row('📦 موجودی انبار (به قیمت خرید)', A.inventory, 'plus') + row('📝 چک‌های دریافتی در جریان', A.inCheques, 'plus') + row('🤝 طلب از طرف‌حساب‌ها', A.receivables || 0, 'plus')
      + row('💳 اقساط باقی‌ماندهٔ فروش‌های اقساطی', A.loansGiven || 0, 'plus')
      + '<tr><td><b>جمع دارایی</b></td><td class="nowrap"><b>' + fmt(A.total) + '</b></td></tr>'
      + '</tbody></table></div></div>'
      + '<div class="panel"><h3>بدهی‌ها</h3><div class="table-wrap"><table class="tbl"><tbody>'
      + row('🤝 بدهی به طرف حساب‌ها', L.partyDebt, 'minus') + row('📝 چک‌های صادرهٔ پاس‌نشده', L.outCheques, 'minus')
      + row('💳 ماندهٔ وام‌های گرفته‌شده', L.loans, 'minus')
      + '<tr><td><b>جمع بدهی</b></td><td class="nowrap"><b>' + fmt(L.total) + '</b></td></tr>'
      + '</tbody></table></div></div></div>'
      + '<div class="panel"><div class="psum" style="display:flex;justify-content:space-between"><span><b>سرمایهٔ خالص = دارایی − بدهی</b></span><b class="' + (bs.equity >= 0 ? 'plus' : 'minus') + '">' + money(bs.equity) + '</b></div>'
      + '<p class="muted small">موجودی انبار «به تاریخ» بر مبنای کاردکس رویدادمحور محاسبه می‌شود (C-04). اگر کالایی افتتاحیه/هم‌ترازسازی نشده باشد، اختلاف جزئی طبیعی است.</p></div>';
  }
  function bsPrint() {
    const asOf = FS.bsDate || today();
    const bs = C.balanceSheet(db, asOf);
    const A = bs.assets, L = bs.liabilities;
    const t = '<table class="ptbl"><thead><tr><th>دارایی‌ها</th><th class="num">مبلغ</th></tr></thead><tbody>'
      + [['صندوق', A.cash], ['بانک‌ها', A.banks], ['موجودی انبار', A.inventory], ['چک‌های در جریان', A.inCheques], ['طلب از طرف‌حساب‌ها', A.receivables || 0], ['اقساط باقی‌مانده', A.loansGiven || 0]].map(x => '<tr><td>' + x[0] + '</td><td class="num">' + fmt(x[1]) + '</td></tr>').join('')
      + '</tbody></table><table class="ptbl"><thead><tr><th>بدهی‌ها</th><th class="num">مبلغ</th></tr></thead><tbody>'
      + [['طرف حساب‌ها', L.partyDebt], ['چک‌های صادره', L.outCheques], ['وام‌ها', L.loans]].map(x => '<tr><td>' + x[0] + '</td><td class="num">' + fmt(x[1]) + '</td></tr>').join('')
      + '</tbody></table>';
    printSection('ترازنامه', 'به تاریخ ' + faDate(asOf), t, 'ترازنامه', '<div class="psum"><span>سرمایهٔ خالص</span><b>' + fmt(bs.equity) + ' ' + CUR() + '</b></div>');
  }

  /* ============================================================
     B-03 — سود و زیان + درآمد متفرقه
     ============================================================ */
  function renderPl() {
    const el = $('#view-pl'); if (!el) return;
    const from = FS.plRange.from || C.addJalMonths(today(), -1), to = FS.plRange.to || today();
    const pl = C.profitLoss(db, from, to);
    const catRows = Object.entries(pl.byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => '<tr><td>' + esc(c) + '</td><td class="nowrap minus">' + fmt(v) + '</td></tr>');
    const incomes = (db.miscIncome || []).slice().sort((a, b) => a.date < b.date ? 1 : -1);
    el.innerHTML = '<div class="viewhead"><h2>💹 سود و زیان دوره</h2><div class="hactions"><button class="btn" data-act="x-pl-print">🖨 چاپ</button><button class="btn" data-act="x-pl-pdf">⬇ PDF</button></div></div>'
      + '<div class="panel">' + rangeBar(from, to, 'pl') + '</div>'
      + '<div class="cards">' + xcard('فروش خالص', tom(pl.revenue - pl.returnsAmt), fmt(pl.count) + ' فاکتور', '🧾')
      + xcard('سود ناخالص', tom(pl.gross), 'فروش − بهای تمام‌شده', '📈')
      + xcard('درآمد متفرقه', tom(pl.misc), 'کمیسیون، سود بانکی و…', '✨')
      + xcard('سود خالص دوره', tom(pl.net), 'حاشیه: ' + faDig(pl.margin) + '٪', pl.net >= 0 ? '💚' : '⚠️') + '</div>'
      + '<div class="grid2"><div class="panel"><h3>صورت سود و زیان</h3><div class="table-wrap"><table class="tbl"><tbody>'
      + '<tr><td>فروش</td><td class="nowrap">' + fmt(pl.revenue) + '</td></tr>'
      + '<tr><td>− برگشت از فروش</td><td class="nowrap minus">' + fmt(pl.returnsAmt) + '</td></tr>'
      + '<tr><td>− بهای تمام‌شدهٔ کالای فروش‌رفته</td><td class="nowrap minus">' + fmt(pl.cogs) + '</td></tr>'
      + '<tr><td><b>= سود ناخالص</b></td><td class="nowrap"><b>' + fmt(pl.gross) + '</b></td></tr>'
      + '<tr><td>+ درآمدهای متفرقه</td><td class="nowrap plus">' + fmt(pl.misc) + '</td></tr>'
      + (pl.loanIncome ? '<tr><td>+ سود فروش اقساطی و جریمهٔ دریافتی</td><td class="nowrap plus">' + fmt(pl.loanIncome) + '</td></tr>' : '')
      + '<tr><td>− جمع هزینه‌ها</td><td class="nowrap minus">' + fmt(pl.expenses) + '</td></tr>'
      + '<tr><td><b>= سود (زیان) خالص</b></td><td class="nowrap"><b class="' + (pl.net >= 0 ? 'plus' : 'minus') + '">' + fmt(pl.net) + '</b></td></tr>'
      + '</tbody></table></div></div>'
      + '<div class="panel"><h3>هزینه‌ها به تفکیک سرفصل</h3>' + tbl(['سرفصل', 'مبلغ (' + CUR() + ')'], catRows.length ? catRows : ['<tr><td colspan="2">' + empty('هزینه‌ای در این بازه نیست') + '</td></tr>']) + '</div></div>'
      + '<div class="panel"><h3>درآمدهای متفرقه</h3><div class="hactions"><button class="btn primary" data-act="x-income-new">＋ ثبت درآمد متفرقه</button></div>'
      + tbl(['تاریخ', 'سرفصل', 'طرف حساب', 'نحوهٔ دریافت', 'مبلغ', ''],
        incomes.map(m => '<tr><td class="nowrap">' + faDate(m.date) + '</td><td>' + esc(m.cat) + '</td><td>' + esc(m.party || '—') + '</td><td>' + (PAY_LABEL[m.pay] || 'نقدی') + '</td><td class="nowrap plus">' + fmt(m.amount) + '</td><td><button class="ibtn" data-act="x-income-del" data-id="' + m.id + '">🗑</button></td></tr>'))
      + '<p class="muted small">سود بانکی گردش‌های بانکی با نوع «سود» خودکار همین‌جا محاسبه می‌شود.</p></div>';
    bindMoneyInputs(el);
  }
  function plPrint() {
    const from = FS.plRange.from || C.addJalMonths(today(), -1), to = FS.plRange.to || today();
    const pl = C.profitLoss(db, from, to);
    const t = '<table class="ptbl"><tbody>'
      + [['فروش', pl.revenue], ['برگشت از فروش', -pl.returnsAmt], ['بهای تمام‌شده', -pl.cogs], ['سود ناخالص', pl.gross], ['درآمدهای متفرقه', pl.misc]]
        .concat(pl.loanIncome ? [['سود فروش اقساطی و جریمه', pl.loanIncome]] : [])
        .concat([['هزینه‌ها', -pl.expenses]])
        .map(x => '<tr><td>' + x[0] + '</td><td class="num">' + fmt(x[1]) + '</td></tr>').join('')
      + '</tbody></table>';
    printSection('صورت سود و زیان', 'از ' + faDate(from) + ' تا ' + faDate(to), t, 'سود-و-زیان', '<div class="psum"><span>سود خالص دوره</span><b>' + fmt(pl.net) + ' ' + CUR() + ' (' + faDig(pl.margin) + '٪ فروش)</b></div>');
  }
  function incomeModal() {
    openModal('<h3 class="mtitle">✨ ثبت درآمد متفرقه</h3><form id="frm-income">'
      + '<div class="frow2"><div><label>سرفصل درآمد</label><select id="mi-cat">' + db.cats.income.map(c => '<option>' + esc(c) + '</option>').join('') + '</select></div>'
      + '<div><label>مبلغ (' + CUR() + ')</label><input data-money id="mi-amount" placeholder="مثلاً 500,000"></div></div>'
      + '<div class="frow2"><div>' + jdateInput('mi-date', today(), 'تاریخ') + '</div>'
      + '<div><label>طرف حساب (اختیاری)</label><input type="text" id="mi-party" list="parties-list">' + partiesDatalist() + '</div></div>'
      + '<label>نحوهٔ دریافت</label><div class="seg"><label class="segopt on"><input type="radio" name="mi-pay" value="cash" checked>نقدی (صندوق)</label><label class="segopt"><input type="radio" name="mi-pay" value="bank">بانک</label><label class="segopt"><input type="radio" name="mi-pay" value="none">ثبت دفتری بدون وجه</label></div>'
      + '<div id="mi-bankrow" style="display:none"><label>حساب بانکی</label><select id="mi-bank">' + (db.banks || []).map(b => '<option value="' + b.id + '">' + esc(b.name) + '</option>').join('') + '</select></div>'
      + '<label>توضیح</label><input type="text" id="mi-note">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ثبت درآمد</button></div></form>');
    bindMoneyInputs($('#modalBody'));
    $('#modalBody').addEventListener('change', e => { if (e.target.name === 'mi-pay') { const r = $('#mi-bankrow'); if (r) r.style.display = e.target.value === 'bank' ? '' : 'none'; } });
  }
  function submitIncome() {
    const amount = parseMoney($('#mi-amount'));
    if (amount <= 0) return toast('مبلغ را درست وارد کنید', 'err');
    const pay = document.querySelector('input[name="mi-pay"]:checked').value;
    if (pay === 'bank' && !(db.banks || []).length) return toast('اول از بخش «بانک‌ها» یک حساب بانکی ثبت کنید', 'err');
    db.miscIncome.push({ id: uid(), date: $('#mi-date').dataset.iso || today(), cat: $('#mi-cat').value, amount, party: $('#mi-party').value.trim(), pay, bankId: pay === 'bank' ? ($('#mi-bank') || {}).value || '' : '', note: $('#mi-note').value.trim() });
    save(); closeModal(); renderAll();
    toast('درآمد متفرقه ثبت شد ✅');
  }

  /* ============================================================
     C-04 + F-03 — کاردکس و گردش کالا
     ============================================================ */
  function renderTurnover() {
    const el = $('#view-turnover'); if (!el) return;
    const from = FS.toRange.from || C.addJalMonths(today(), -1), to = FS.toRange.to || today();
    const rep = C.turnoverReport(db, from, to).sort((a, b) => b.margin - a.margin);
    const stagnant = rep.filter(r => r.stagnant);
    el.innerHTML = '<div class="viewhead"><h2>🔄 گردش کالا</h2><div class="hactions"><button class="btn" data-act="x-to-csv">⬇ CSV</button><button class="btn" data-act="x-to-print">🖨 چاپ</button></div></div>'
      + '<div class="panel">' + rangeBar(from, to, 'to') + '</div>'
      + tbl(['کالا', 'افتتاحیه', 'ورود', 'خروج', 'ماندهٔ کاردکس', 'موجودی ثبت‌شده', 'فروش (واحد)', 'حاشیهٔ سود', 'وضعیت'],
        rep.map(r => {
          const diff = (+r.stock || 0) - r.balance;
          return '<tr><td>' + esc(r.name) + '</td><td class="nowrap">' + fmt(r.opening) + '</td><td class="nowrap plus">' + fmt(r.inQty) + '</td><td class="nowrap minus">' + fmt(r.outQty) + '</td>'
            + '<td class="nowrap"><b>' + fmt(r.balance) + '</b></td><td class="nowrap">' + fmt(r.stock) + (diff ? ' <span class="badge red">اختلاف ' + fmt(diff) + '</span>' : badge('green', '✓')) + '</td>'
            + '<td class="nowrap">' + fmt(r.soldQty) + ' ' + esc(r.unit) + '</td><td class="nowrap profit">' + fmt(r.margin) + '</td>'
            + '<td>' + (r.stagnant ? badge('amber', 'راکد') : badge('green', 'فعال')) + '</td></tr>';
        }))
      + '<div class="panel"><h3>کالاهای راکد (' + faDig(stagnant.length) + ')</h3><p class="muted small">در این بازه هیچ فروشی نداشته‌اند — برای کمپین تخفیف یا حذف از سبد مناسب‌اند.</p>'
      + (stagnant.length ? '<div class="list">' + stagnant.map(r => '<div class="tx"><span>📦 ' + esc(r.name) + '</span><b>' + fmt(r.balance) + ' ' + esc(r.unit) + '</b></div>').join('') + '</div>' : empty('همهٔ کالاها در این بازه فروش داشته‌اند ✅')) + '</div>';
    bindMoneyInputs(el);
  }
  function toPrint() {
    const from = FS.toRange.from || C.addJalMonths(today(), -1), to = FS.toRange.to || today();
    const rep = C.turnoverReport(db, from, to);
    const t = '<table class="ptbl"><thead><tr><th>کالا</th><th class="num">افتتاحیه</th><th class="num">ورود</th><th class="num">خروج</th><th class="num">مانده</th><th class="num">حاشیهٔ سود</th></tr></thead><tbody>'
      + rep.map(r => '<tr><td>' + esc(r.name) + '</td><td class="num">' + fmt(r.opening) + '</td><td class="num">' + fmt(r.inQty) + '</td><td class="num">' + fmt(r.outQty) + '</td><td class="num">' + fmt(r.balance) + '</td><td class="num">' + fmt(r.margin) + '</td></tr>').join('')
      + '</tbody></table>';
    printSection('گزارش گردش کالا', 'از ' + faDate(from) + ' تا ' + faDate(to), t, 'گردش-کالا');
  }
  /* کاردکس یک کالا — مودال */
  function kardexModal(pid, from, to) {
    const p = db.products.find(x => x.id === pid); if (!p) return;
    FS._kdPid = pid;
    from = from || ''; to = to || '';
    const k = C.kardex(db, pid, { from, to });
    const open = (db.stockOpenings || {})[pid];
    openModal('<h3 class="mtitle">📦 کاردکس «' + esc(p.name) + '»</h3>'
      + '<div class="frow2"><div>' + jdateInput('kd-from', from, 'از تاریخ') + '</div><div>' + jdateInput('kd-to', to, 'تا تاریخ') + '</div></div>'
      + '<div class="frow3"><div><button class="btn" data-act="x-kd-open">⚖️ افتتاحیهٔ موجودی</button></div><div><button class="btn" data-act="x-kd-adjust">🔧 اصلاح موجودی</button></div>'
      + '<div class="self-end"><button class="btn" data-act="x-kd-align">🧮 هم‌ترازسازی با شمارش (' + fmt(p.stock) + ')</button></div></div>'
      + '<p class="muted small">افتتاحیهٔ فعلی: ' + (open ? fmt(open.qty) + ' عدد (به تاریخ ' + faDate(open.date) + ')' : 'ثبت نشده') + ' — ماندهٔ کاردکس: <b>' + fmt(k.balance) + '</b> — ثبت‌شده: <b>' + fmt(p.stock) + '</b></p>'
      + '<div id="kd-box">' + kardexTable(pid, k) + '</div>');
  }
  function kardexTable(pid, k) {
    return tbl(['تاریخ', 'نوع', 'شرح', 'ورود', 'خروج', 'مانده'],
      k.rows.map(r => '<tr><td class="nowrap">' + faDate(r.date) + '</td><td>' + badge(r.kind === 'in' || r.kind === 'adj-in' ? 'green' : r.kind === 'out' || r.kind === 'adj-out' ? 'red' : 'blue', ({ in: 'ورود', out: 'خروج', 'adj-in': 'اصلاح+', 'adj-out': 'اصلاح−' })[r.kind] || r.kind) + '</td>'
        + '<td class="items">' + esc(r.label) + '</td><td class="nowrap plus">' + (r.inQty ? fmt(r.inQty) : '') + '</td><td class="nowrap minus">' + (r.outQty ? fmt(r.outQty) : '') + '</td><td class="nowrap"><b>' + fmt(r.bal) + '</b></td></tr>'))
      + '<div class="sumline">افتتاحیه: ' + fmt(k.opening) + ' — جمع ورود: <b class="plus">' + fmt(k.totIn) + '</b> — جمع خروج: <b class="minus">' + fmt(k.totOut) + '</b> — مانده: <b>' + fmt(k.balance) + '</b></div>';
  }
  function adjustModal(pid) {
    const p = db.products.find(x => x.id === pid); if (!p) return;
    FS._kdPid = pid;
    openModal('<h3 class="mtitle">🔧 اصلاح موجودی — ' + esc(p.name) + '</h3><form id="frm-adjust">'
      + '<p class="muted small">موجودی کاردکس: ' + fmt(C.kardex(db, pid).balance) + ' — موجودی ثبت‌شده: ' + fmt(p.stock) + '</p>'
      + '<label>تغییر (مثبت = افزایش، منفی = کاهش)</label><input type="number" id="ad-qty" placeholder="مثلاً -3">'
      + '<label>دلیل</label><select id="ad-reason"><option>شمارش انبار</option><option>شکست و ضایعات</option><option>هدیه و نمونه</option><option>اصلاح ثبت اشتباه</option><option>سرقت/مفقودی</option></select>'
      + jdateInput('ad-date', today(), 'تاریخ')
      + '<label>توضیح</label><input type="text" id="ad-note">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ثبت اصلاح</button></div></form>');
  }
  function submitAdjust(pid) {
    const q = Math.floor(+toEn($('#ad-qty').value) || 0);
    if (!q) return toast('تغییر موجودی را وارد کنید (مثلاً -3 یا +5)', 'err');
    db.stockAdjust.push({ id: uid(), pid, qty: q, date: $('#ad-date').dataset.iso || today(), reason: $('#ad-reason').value, note: $('#ad-note').value.trim() });
    const p = db.products.find(x => x.id === pid);
    if (p) p.stock = Math.max(0, (+p.stock || 0) + q);
    save(); closeModal(); renderAll();
    toast('اصلاح موجودی ثبت شد ✅');
  }
  function openingModal(pid) {
    const p = db.products.find(x => x.id === pid); if (!p) return;
    const open = (db.stockOpenings || {})[pid];
    openModal('<h3 class="mtitle">⚖️ افتتاحیهٔ موجودی — ' + esc(p.name) + '</h3><form id="frm-opening">'
      + '<p class="muted small">موجودی اولیهٔ این کالا پیش از شروع ثبت در برنامه (در هر دورهٔ مالی فقط یک‌بار).</p>'
      + '<div class="frow2"><div><label>تعداد افتتاحیه</label><input type="number" id="op-qty" value="' + (open ? open.qty : 0) + '"></div>'
      + '<div>' + jdateInput('op-date', open ? open.date : today(), 'تاریخ') + '</div></div>'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ذخیرهٔ افتتاحیه</button></div></form>');
    $('#frm-opening').onsubmit = ev => {
      ev.preventDefault();
      db.stockOpenings = db.stockOpenings || {};
      db.stockOpenings[pid] = { qty: Math.floor(+toEn($('#op-qty').value) || 0), date: $('#op-date').dataset.iso || today() };
      save(); closeModal(); renderAll(); toast('افتتاحیهٔ موجودی ذخیره شد ✅');
    };
  }

  /* ============================================================
     D-01 — وام و اقساط (و F-01 گزارش)
     ============================================================ */
  function renderLoans() {
    const el = $('#view-loans'); if (!el) return;
    const loans = (db.loans || []).slice().sort((a, b) => (b.startDate || '') < (a.startDate || '') ? -1 : 1);
    const st = loans.map(l => ({ l, s: C.loanStatus(l) }));
    const inRem = C.sum(st.filter(x => x.l.type === 'in').map(x => x.s.remaining));
    const outRem = C.sum(st.filter(x => x.l.type === 'out').map(x => x.s.remaining));
    const overdue = st.filter(x => x.s.overdue > 0);
    el.innerHTML = '<div class="viewhead"><h2>💳 اقساط و وام‌ها</h2><div class="hactions"><button class="btn primary" data-act="x-loan-new">＋ وام / فروش اقساطی جدید</button></div></div>'
      + '<div class="cards">' + xcard('وام‌های گرفته‌شده', tom(inRem), 'ماندهٔ باقیماندهٔ پرداخت', '📥')
      + xcard('اقساط باقی‌ماندهٔ ما', tom(outRem), 'فروش اقساطی/وام داده‌شده', '📤')
      + xcard('اقساط معوق', fmt(C.sum(overdue.map(x => x.s.overdue))) + ' قسط', overdue.length ? 'نیاز به پیگیری ⚠️' : 'معوق ندارید ✅', '⏰') + '</div>'
      + (loans.length ? loans.map(l => loanCard(l)).join('') : '<div class="panel">' + empty('وام یا فروش اقساطی ثبت نشده است') + '</div>');
  }
  function loanCard(l) {
    const s = C.loanStatus(l);
    const pct = s.n ? Math.round(s.paidCount / s.n * 100) : 0;
    const party = l.party || (l.type === 'in' ? 'وام‌دهنده' : 'مشتری اقساطی');
    const rate = db.settings.penaltyRate || 0;
    return '<div class="panel"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center"><h3 style="margin:0;min-width:0;word-break:break-word">' + (l.type === 'in' ? '📥 وام از ' : '📤 اقساط به ') + esc(party) + '</h3>'
      + '<div class="card-actions"><button class="btn sm" data-act="x-loan-pay" data-id="' + l.id + '">💵 پرداخت قسط</button>'
      + '<button class="btn sm" data-act="x-loan-edit" data-id="' + l.id + '">✏️ ویرایش</button>'
      + '<button class="btn sm" data-act="x-loan-settle-all" data-id="' + l.id + '">✅ تسویهٔ کامل</button>'
      + '<button class="btn sm" data-act="x-loan-print" data-id="' + l.id + '">🖨 جدول اقساط</button>'
      + '<button class="ibtn" data-act="x-loan-del" data-id="' + l.id + '">🗑</button></div></div>'
      + '<div class="cards" style="margin-top:10px">' + xcard('اصل', tom(l.principal), 'دریافت در ' + faDate(l.startDate) + (l.via === 'bank' ? ' از بانک' : ' نقدی'), '💰')
      + xcard('مانده', tom(s.remaining), faDig(s.paidCount) + ' از ' + faDig(s.n) + ' قسط پرداخت شده (' + faDig(pct) + '٪)', '📉')
      + xcard('قسط بعدی', s.nextDue ? faDate(s.nextDue) : '—', s.overdue ? badge('red', fmt(s.overdue) + ' قسط معوق') : badge('green', 'به‌روز'), '📅') + '</div>'
      + '<div class="progress"><i style="width:' + pct + '%"></i></div>'
      + tbl(['#', 'سررسید', 'مبلغ', 'وضعیت', 'جریمه', 'عملیات'],
        (l.installments || []).map(i => {
          const pen = C.penaltyOf(i, rate);
          return '<tr><td>' + faDig(i.no) + '</td><td class="nowrap">' + faDate(i.dueDate) + '</td><td class="nowrap">' + fmt(i.amount) + '</td>'
            + '<td>' + (i.paid ? badge('green', 'پرداخت‌شده ' + faDate(i.paidDate)) : i.dueDate < today() ? badge('red', 'معوق') : badge('amber', 'در جریان')) + '</td>'
            + '<td class="nowrap minus">' + (pen ? fmt(pen) : '—') + '</td>'
            + '<td class="nowrap">' + (i.paid ? '' : '<button class="btn sm primary" data-act="x-inst-pay" data-id="' + l.id + '" data-no="' + i.no + '">پرداخت</button>') + '</td></tr>';
        }))
      + '</div>';
  }
  /* مودال ثبت وام جدید یا ویرایش وام موجود (E-01) — editId اختیاری */
  function loanModal(editId) {
    const banks = db.banks || [];
    const l = editId ? (db.loans || []).find(x => x.id === editId) : null;
    const via = l ? (l.via === 'bank' ? 'bank' : 'cash') : 'cash';
    const mode = l ? (l.mode === 'advanced' ? 'advanced' : 'simple') : 'simple';
    const typeIn = !l || l.type === 'in';
    openModal('<h3 class="mtitle">' + (l ? '✏️ ویرایش وام / فروش اقساطی' : '💳 وام / فروش اقساطی جدید') + '</h3><form id="frm-loan"' + (l ? ' data-edit="' + l.id + '"' : '') + '>'
      + '<label>نوع</label><div class="seg"><label class="segopt' + (typeIn ? ' on' : '') + '"><input type="radio" name="ln-type" value="in"' + (typeIn ? ' checked' : '') + '>وام می‌گیرم (تسهیلات)</label><label class="segopt' + (typeIn ? '' : ' on') + '"><input type="radio" name="ln-type" value="out"' + (typeIn ? '' : ' checked') + '>فروش اقساطی به مشتری</label></div>'
      + '<label>طرف حساب (وام‌دهنده/مشتری)</label><input type="text" id="ln-party" list="parties-list" value="' + esc(l ? (l.party || '') : '') + '" placeholder="مثلاً بانک ملی یا آقای رضایی">' + partiesDatalist()
      + '<div class="frow2"><div><label>مبلغ اصل (' + CUR() + ')</label><input data-money id="ln-principal" value="' + (l ? fmt(l.principal) : '') + '" placeholder="مثلاً 20,000,000"></div>'
      + '<div>' + jdateInput('ln-start', l ? (l.startDate || today()) : today(), 'تاریخ دریافت/فروش') + '</div></div>'
      + '<div class="frow3"><div><label>تعداد اقساط</label><input type="number" id="ln-n" min="1" value="' + (l ? (l.installments || []).length : 12) + '"></div>'
      + '<div><label>کارمزد هر قسط (' + CUR() + ')</label><input data-money id="ln-fee" value="' + (l ? fmt(l.fee || 0) : '0') + '"></div>'
      + '<div><label>نرخ سالانه ٪</label><input type="number" id="ln-rate" value="' + (l ? (l.rate || 0) : 0) + '" step="0.1"></div></div>'
      + '<label>نوع جدول</label><div class="seg"><label class="segopt' + (mode === 'simple' ? ' on' : '') + '"><input type="radio" name="ln-mode" value="simple"' + (mode === 'simple' ? ' checked' : '') + '>ساده (اقساط مساوی)</label><label class="segopt' + (mode === 'advanced' ? ' on' : '') + '"><input type="radio" name="ln-mode" value="advanced"' + (mode === 'advanced' ? ' checked' : '') + '>پیشرفته (اصل مساوی + کارمزد روی مانده)</label></div>'
      + '<label>وصل وجوه</label><div class="seg"><label class="segopt' + (via === 'cash' ? ' on' : '') + '"><input type="radio" name="ln-via" value="cash"' + (via === 'cash' ? ' checked' : '') + '>صندوق</label><label class="segopt' + (via === 'bank' ? ' on' : '') + '"><input type="radio" name="ln-via" value="bank"' + (via === 'bank' ? ' checked' : '') + '>بانک</label></div>'
      + '<div id="ln-bankrow" style="display:' + (via === 'bank' ? '' : 'none') + '"><label>حساب بانکی</label><select id="ln-bank">' + banks.map(b => '<option value="' + b.id + '"' + (l && l.bankId === b.id ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('') + '</select></div>'
      + (l
        ? '<div class="frow2"><div><label>یادداشت</label><input type="text" id="ln-note" value="' + esc(l.note || '') + '" placeholder="اختیاری"></div></div>'
          + '<div id="ln-instedit">' + loanInstEditor(l.installments || []) + '</div>'
          + '<p class="muted small">با تغییر اصل/تعداد/کارمزد/نرخ/نوع جدول، جدول اقساط دوباره ساخته می‌شود و ' + faDig((l.installments || []).filter(i => i.paid).length) + ' قسط پرداخت‌شدهٔ اول به‌صورت پرداخت‌شده حفظ می‌شود. مبلغ، سررسید و وضعیت هر قسط را می‌توانید مستقیم در جدول اصلاح کنید.</p>'
        : '<div class="frow2"><div><label>اقساط پرداخت‌شدهٔ از قبل (ماندهٔ وام از قبل)</label><input type="number" id="ln-paidn" min="0" value="0"></div>'
          + '<div><label>یادداشت</label><input type="text" id="ln-note" placeholder="اختیاری"></div></div>'
          + '<p class="muted small">این وام قبلاً گرفته‌اید و چند قسطش پرداخت شده؟ تعدادش را وارد کنید تا «ماندهٔ وام» در ترازنامه و گزارش‌ها درست محاسبه شود.</p>')
      + '<div id="ln-preview"></div>'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">' + (l ? 'ذخیرهٔ تغییرات' : 'ثبت وام') + '</button></div></form>');
    bindMoneyInputs($('#modalBody'));
    $('#frm-loan').addEventListener('change', e => {
      if (e.target.name === 'ln-via') $('#ln-bankrow').style.display = e.target.value === 'bank' ? '' : 'none';
      const scheduleChanged = ['ln-principal', 'ln-n', 'ln-fee', 'ln-rate'].includes(e.target.id) || e.target.name === 'ln-mode';
      if (l && scheduleChanged) {
        const paidCnt = (l.installments || []).filter(i => i.paid).length;
        const n = Math.max(1, Math.floor(+toEn($('#ln-n').value) || 1));
        const sch = C.loanSchedule({ principal: parseMoney($('#ln-principal')), n, fee: parseMoney($('#ln-fee')), rate: +toEn($('#ln-rate').value) || 0, mode: document.querySelector('input[name="ln-mode"]:checked').value, start: $('#ln-start').dataset.iso || l.startDate });
        C.loanApplyPaidCount(sch.installments, Math.min(paidCnt, n));
        $('#ln-instedit').innerHTML = loanInstEditor(sch.installments);
        bindMoneyInputs($('#ln-instedit'));
      }
      if (scheduleChanged || e.target.id === 'ln-paidn') loanPreview();
    });
    loanPreview();
  }
  /* جدول ویرایش اقساط داخل مودال — مبلغ/سررسید/وضعیت هر قسط قابل اصلاح است */
  function loanInstEditor(inst) {
    return '<label>جدول اقساط — مبلغ، سررسید و وضعیت هر قسط قابل ویرایش است</label>'
      + tbl(['#', 'سررسید', 'مبلغ (' + CUR() + ')', 'پرداخت شده'],
        inst.map((i, ix) => '<tr><td>' + faDig(ix + 1) + '</td>'
          + '<td><input type="text" class="jdate le-due" data-iso="' + (i.dueDate || '') + '" value="' + jFmt(i.dueDate || '') + '" style="max-width:125px" readonly placeholder="—"></td>'
          + '<td><input data-money class="le-amt" value="' + fmt(i.amount || 0) + '" style="max-width:135px"></td>'
          + '<td><input type="checkbox" class="le-paid"' + (i.paid ? ' checked' : '') + '></td></tr>'));
  }
  function loanPreview() {
    const P = parseMoney($('#ln-principal')), n = Math.max(1, Math.floor(+toEn($('#ln-n').value) || 1));
    const paidn = Math.max(0, Math.floor(+toEn(($('#ln-paidn') || {}).value || '0') || 0));
    const s = C.loanSchedule({ principal: P, n, fee: parseMoney($('#ln-fee')), rate: +toEn($('#ln-rate').value) || 0, mode: document.querySelector('input[name="ln-mode"]:checked').value, start: today() });
    const k = Math.min(paidn, n);
    const rem = Math.max(0, s.totalPayable - C.sum(s.installments.slice(0, k).map(i => i.amount)));
    $('#ln-preview').innerHTML = '<p class="muted small">پیش‌نمایش: ' + faDig(n) + ' قسط — هر قسط حدود <b>' + money(s.installments[0].amount) + '</b> — جمع کل قابل پرداخت <b>' + money(s.totalPayable) + '</b>'
      + (k ? ' — ماندهٔ فعلی وام: <b>' + money(rem) + '</b>' : '') + '</p>';
  }
  function submitLoan() {
    const f = $('#frm-loan');
    const l0 = f && f.dataset.edit ? (db.loans || []).find(x => x.id === f.dataset.edit) : null;
    const principal = parseMoney($('#ln-principal'));
    if (principal <= 0) return toast('مبلغ اصل را درست وارد کنید', 'err');
    const n = Math.max(1, Math.floor(+toEn($('#ln-n').value) || 1));
    const fee = parseMoney($('#ln-fee'));
    const rate = +toEn($('#ln-rate').value) || 0;
    const mode = document.querySelector('input[name="ln-mode"]:checked').value;
    const via = document.querySelector('input[name="ln-via"]:checked').value;
    const patch = {
      principal, n, fee, rate, mode,
      type: document.querySelector('input[name="ln-type"]:checked').value,
      startDate: $('#ln-start').dataset.iso || today(),
      party: $('#ln-party').value.trim(),
      via,
      bankId: via === 'bank' ? ($('#ln-bank') || {}).value || '' : '',
      note: (($('#ln-note') || {}).value || '').trim()
    };
    if (l0) {
      /* جدول دستی مودال ویرایش — منبع حقیقت همان جدول است */
      const rows = document.querySelectorAll('#ln-instedit tbody tr');
      patch.installments = Array.from(rows).map((tr, ix) => {
        const due = tr.querySelector('.le-due'), amt = tr.querySelector('.le-amt'), paid = tr.querySelector('.le-paid');
        return { no: ix + 1, dueDate: due ? (due.dataset.iso || '') : '', amount: amt ? parseMoney(amt) : 0, paid: !!(paid && paid.checked) };
      });
      C.loanApplyEdits(l0, patch);
      save(); closeModal(); renderAll();
      toast('وام ویرایش شد ✅ — ماندهٔ جدید: ' + money(C.loanRemaining(l0)));
    } else {
      const paidn = Math.max(0, Math.floor(+toEn(($('#ln-paidn') || {}).value || '0') || 0));
      const sch = C.loanSchedule({ principal, n, fee, rate, mode, start: patch.startDate });
      C.loanApplyPaidCount(sch.installments, paidn);
      db.loans.push({
        id: uid(), type: patch.type,
        principal, fee, rate, mode,
        startDate: patch.startDate, via, bankId: patch.bankId,
        party: patch.party, note: patch.note, installments: sch.installments
      });
      save(); closeModal(); renderAll();
      toast('وام با ' + faDig(n) + ' قسط ثبت شد ✅' + (paidn ? ' — ' + faDig(Math.min(paidn, n)) + ' قسط قبلی پرداخت‌شده ثبت شد' : ''));
    }
  }
  function payInstallment(loanId, no) {
    const l = (db.loans || []).find(x => x.id === loanId); if (!l) return;
    const i = (l.installments || []).find(x => x.no === +no); if (!i || i.paid) return;
    const rate = db.settings.penaltyRate || 0;
    const pen = C.penaltyOf(i, rate);
    const doPay = withPen => {
      i.paid = true; i.paidDate = today();
      if (withPen && pen > 0) i.penaltyPaid = pen;
      save(); closeModal(); renderAll();
      toast('قسط ' + faDig(i.no) + ' پرداخت شد ✅' + (withPen && pen ? ' (با جریمهٔ ' + money(pen) + ')' : ''));
    };
    if (pen > 0) {
      openModal('<h3 class="mtitle">⏰ پرداخت قسط معوق</h3><p>این قسط ' + faDate(i.dueDate) + ' سررسید بوده است.</p>'
        + '<div class="psum" style="display:flex;justify-content:space-between"><span>جریمهٔ دیرکرد (' + faDig(rate) + '٪ روزانه)</span><b class="minus">' + money(pen) + '</b></div>'
        + '<div class="row" style="margin-top:12px"><button class="btn" data-act="close-modal">انصراف</button><button class="btn" id="p-no">بدون جریمه</button><button class="btn primary" id="p-yes">پرداخت با جریمه</button></div>');
      $('#p-yes').onclick = () => doPay(true);
      $('#p-no').onclick = () => doPay(false);
    } else {
      doPay(false);
    }
  }
  function settleAll(loanId) {
    const l = (db.loans || []).find(x => x.id === loanId); if (!l) return;
    const rem = C.loanRemaining(l);
    if (!rem) return toast('این وام قبلاً تسویه شده است');
    ask('ماندهٔ ' + money(rem) + ' با پرداخت امروز تسویه شود؟ همهٔ اقساط باقی‌مانده پرداخت‌شده می‌شوند.', () => {
      (l.installments || []).forEach(i => { if (!i.paid) { i.paid = true; i.paidDate = today(); } });
      save(); closeModal(); renderAll();
      toast('وام کامل تسویه شد ✅');
    });
  }
  function loanPrint(loanId) {
    const l = (db.loans || []).find(x => x.id === loanId); if (!l) return;
    const s = C.loanStatus(l);
    const t = '<table class="ptbl"><thead><tr><th class="num">#</th><th>سررسید</th><th class="num">مبلغ (' + CUR() + ')</th><th>وضعیت</th></tr></thead><tbody>'
      + (l.installments || []).map(i => '<tr><td class="num">' + faDig(i.no) + '</td><td>' + faDate(i.dueDate) + '</td><td class="num">' + fmt(i.amount) + '</td><td>' + (i.paid ? 'پرداخت‌شده ' + faDate(i.paidDate) : 'در جریان') + '</td></tr>').join('')
      + '</tbody></table>';
    printSection('جدول اقساط', (l.type === 'in' ? 'وام از ' : 'فروش اقساطی به ') + (l.party || '—') + ' — اصل ' + fmt(l.principal), t, 'اقساط', '<div class="psum"><span>ماندهٔ باقیمانده</span><b>' + fmt(s.remaining) + ' ' + CUR() + '</b></div>');
  }

  /* ============================================================
     D-02 — بودجه (و F-02 گزارش)
     ============================================================ */
  function renderBudgets() {
    const el = $('#view-budgets'); if (!el) return;
    const months = C.budgetMonthsUsed(db.budgets || [], db.expenses || []);
    const mk = FS.budgetMonth || months[0] || C.jalaliKey(today());
    const usage = C.budgetUsage(db.budgets || [], db.expenses || [], mk);
    const jy = mk.split('-')[0], jm = mk.split('-')[1];
    el.innerHTML = '<div class="viewhead"><h2>🎯 بودجهٔ هزینه‌ها</h2><div class="hactions"><button class="btn primary" data-act="x-budget-new">＋ بودجهٔ جدید</button><button class="btn" data-act="x-budget-print">🖨 چاپ گزارش</button></div></div>'
      + '<div class="panel"><label>ماه</label><select id="bg-month">' + months.map(m => '<option value="' + m + '"' + (m === mk ? ' selected' : '') + '>' + JMONTHS[(+m.split('-')[1] || 1) - 1] + ' ' + faDig(m.split('-')[0]) + '</option>').join('') + '</select></div>'
      + tbl(['سرفصل', 'سقف بودجه', 'مصرف', 'مانده', 'مصرف %', 'وضعیت'],
        usage.map(b => '<tr><td>' + esc(b.cat) + '</td><td class="nowrap">' + fmt(b.amount) + '</td><td class="nowrap minus">' + fmt(b.used) + '</td>'
          + '<td class="nowrap ' + (b.left < 0 ? 'minus' : 'plus') + '">' + fmt(b.left) + '</td>'
          + '<td class="nowrap"><div class="progress"><i style="width:' + Math.min(100, b.pct) + '%"></i></div><small>' + faDig(b.pct) + '٪</small></td>'
          + '<td>' + (b.over ? badge('red', 'رد از سقف') : b.pct >= 90 ? badge('amber', 'نزدیک سقف') : badge('green', 'سالم')) + '</td></tr>'))
      + '<p class="muted small">بودجه فقط هشدار است؛ ثبت هزینه را قفل نمی‌کند. سقف هر سرفصل در هر ماه شمسی جداگانه است.</p>'
      + '<input type="hidden" id="bg-cur" value="' + mk + '">';
    bindMoneyInputs(el);
  }
  function budgetModal() {
    const mk = FS.budgetMonth || C.jalaliKey(today());
    openModal('<h3 class="mtitle">🎯 بودجهٔ جدید</h3><form id="frm-budget">'
      + '<label>سرفصل هزینه</label><select id="bg-cat">' + db.cats.expense.map(c => '<option>' + esc(c) + '</option>').join('') + '</select>'
      + '<div class="frow2"><div><label>سقف ماهانه (' + CUR() + ')</label><input data-money id="bg-amount" placeholder="مثلاً 3,000,000"></div>'
      + '<div><label>ماه شمسی (مثال: ' + mk + ')</label><input type="text" id="bg-month" value="' + mk + '" placeholder="1405-08"></div></div>'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ثبت بودجه</button></div></form>');
    bindMoneyInputs($('#modalBody'));
  }
  function submitBudget() {
    const amount = parseMoney($('#bg-amount'));
    const mk = toEn($('#bg-month').value).trim();
    if (amount <= 0) return toast('سقف بودجه را درست وارد کنید', 'err');
    if (!/^\d{4}-\d{2}$/.test(mk)) return toast('ماه به شکل 1405-08 بنویسید', 'err');
    db.budgets.push({ id: uid(), cat: $('#bg-cat').value, amount, month: mk });
    save(); closeModal(); renderAll(); toast('بودجه ثبت شد ✅');
  }
  function budgetPrint() {
    const mk = FS.budgetMonth || C.jalaliKey(today());
    const usage = C.budgetUsage(db.budgets || [], db.expenses || [], mk);
    const t = '<table class="ptbl"><thead><tr><th>سرفصل</th><th class="num">سقف</th><th class="num">مصرف</th><th class="num">درصد</th></tr></thead><tbody>'
      + usage.map(b => '<tr><td>' + esc(b.cat) + '</td><td class="num">' + fmt(b.amount) + '</td><td class="num">' + fmt(b.used) + '</td><td class="num">' + faDig(b.pct) + '٪</td></tr>').join('')
      + '</tbody></table>';
    printSection('بودجه در برابر واقعیت', JMONTHS[(+mk.split('-')[1] || 1) - 1] + ' ' + faDig(mk.split('-')[0]), t, 'گزارش-بودجه');
  }

  /* ============================================================
     D-04 — سفارش و پیش‌فاکتور (تعهد → رویداد)
     ============================================================ */
  function renderOrders() {
    const el = $('#view-orders'); if (!el) return;
    const orders = (db.orders || []).slice().sort((a, b) => a.date < b.date ? 1 : -1);
    const open = orders.filter(o => o.status === 'open');
    el.innerHTML = '<div class="viewhead"><h2>📋 سفارش‌ها و پیش‌فاکتور</h2><div class="hactions"><button class="btn primary" data-act="x-order-new">＋ سفارش جدید</button></div></div>'
      + '<div class="cards">' + xcard('سفارش باز', fmt(open.length) + ' سفارش', 'رزرو موجودی فعال است', '📋')
      + xcard('جمع سفارش‌های باز', tom(C.sum(open.map(o => o.total))), 'در انتظار تبدیل به فروش', '⏳') + '</div>'
      + tbl(['تاریخ', 'مشتری', 'اقلام', 'جمع', 'وضعیت', 'عملیات'],
        orders.map(o => '<tr><td class="nowrap">' + faDate(o.date) + '</td><td>' + esc(o.customer || '—') + '</td><td class="items">'
          + (o.items || []).map(i => esc(i.name) + ' ×' + fmt(i.qty)).join('، ') + '</td><td class="nowrap">' + fmt(o.total) + '</td>'
          + '<td>' + (o.status === 'open' ? badge('amber', 'باز') : o.status === 'done' ? badge('green', 'تبدیل شد') : badge('gray', 'لغو')) + '</td>'
          + '<td class="nowrap">'
          + (o.status === 'open' ? '<button class="btn sm primary" data-act="x-order-convert" data-id="' + o.id + '">➡️ تبدیل به فروش</button><button class="btn sm" data-act="x-order-cancel" data-id="' + o.id + '">لغو</button>' : '')
          + '<button class="btn sm" data-act="x-order-print" data-id="' + o.id + '">🖨 پیش‌فاکتور</button><button class="ibtn" data-act="x-order-del" data-id="' + o.id + '">🗑</button></td></tr>'));
  }
  function orderModal() {
    FS.orderCart = [];
    openModal('<h3 class="mtitle">📋 سفارش جدید (پیش‌فاکتور)</h3><form id="frm-order">'
      + '<div class="frow2"><div><label>مشتری</label><input type="text" id="od-cust" list="parties-list" placeholder="نام مشتری">' + partiesDatalist() + '</div>'
      + '<div>' + jdateInput('od-date', today(), 'تاریخ سفارش') + '</div></div>'
      + '<div class="frow3"><div><label>کالا</label><select id="od-prod">' + db.products.map(p => '<option value="' + p.id + '">' + esc(p.name) + ' (در دسترس: ' + fmt(C.availableStock(db, p)) + ')</option>').join('') + '</select></div>'
      + '<div><label>تعداد</label><input type="number" id="od-qty" min="1" value="1"></div>'
      + '<div class="self-end"><button type="button" class="btn" data-act="x-order-add">افزودن ＋</button></div></div>'
      + '<div id="od-box"></div>'
      + '<label>توضیح</label><input type="text" id="od-note">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ثبت سفارش</button></div></form>');
    renderOrderCart();
  }
  function renderOrderCart() {
    const b = $('#od-box'); if (!b) return;
    const items = FS.orderCart || [];
    b.innerHTML = items.length ? '<table class="tbl"><tbody>' + items.map((i, idx) => '<tr><td>' + esc(i.name) + ' ×' + fmt(i.qty) + '</td><td class="nowrap">' + fmt(i.price * i.qty) + '</td><td><button type="button" class="ibtn" data-act="x-order-rm" data-i="' + idx + '">✕</button></td></tr>').join('') + '</tbody></table>'
      + '<div class="cart-total"><span>جمع پیش‌فاکتور</span><b>' + money(C.sum(items.map(i => i.price * i.qty))) + '</b></div>' : '<p class="muted small">هنوز کالایی اضافه نشده است.</p>';
  }
  function submitOrder() {
    const items = FS.orderCart || [];
    if (!items.length) return toast('اول کالا به سفارش اضافه کنید', 'err');
    const total = C.sum(items.map(i => i.price * i.qty));
    db.orders.push({ id: uid(), date: $('#od-date').dataset.iso || today(), customer: $('#od-cust').value.trim(), items, total, status: 'open', note: $('#od-note').value.trim() });
    save(); closeModal(); renderAll();
    toast('سفارش ثبت شد — موجودی به‌صورت «رزرو» نمایش داده می‌شود ✅');
  }
  function convertOrder(id) {
    const o = (db.orders || []).find(x => x.id === id); if (!o || o.status !== 'open') return;
    ask('سفارش ' + esc(o.customer || '') + ' به فاکتور فروش تبدیل شود؟ اقلام به سبد فروش منتقل می‌شوند.', () => {
      FS.fromOrderId = o.id;
      saleModal(null, o.items.map(it => ({ ...it })), o.customer);
    });
  }
  function orderPrint(id) {
    const o = (db.orders || []).find(x => x.id === id); if (!o) return;
    const t = '<table class="ptbl"><thead><tr><th>#</th><th>کالا</th><th class="num">تعداد</th><th class="num">قیمت واحد</th><th class="num">جمع</th></tr></thead><tbody>'
      + (o.items || []).map((i, ix) => '<tr><td class="num">' + faDig(ix + 1) + '</td><td>' + esc(i.name) + '</td><td class="num">' + fmt(i.qty) + '</td><td class="num">' + fmt(i.price) + '</td><td class="num">' + fmt(i.price * i.qty) + '</td></tr>').join('')
      + '</tbody></table>';
    printSection('پیش‌فاکتور فروش', 'مشتری: ' + (o.customer || '—') + ' — ' + faDate(o.date), t, 'پیش-فاکتور', '<div class="psum"><span>جمع کل</span><b>' + fmt(o.total) + ' ' + CUR() + '</b></div><div class="psign"><span>امضای فروشنده</span><span>امضای مشتری</span></div>');
  }

  /* ============================================================
     E-05 — برچسب‌ها و گزارش برچسب
     ============================================================ */
  function renderTags() {
    const el = $('#view-tags'); if (!el) return;
    const rep = C.tagReport(db);
    el.innerHTML = '<div class="viewhead"><h2>🏷 برچسب‌ها</h2><div class="hactions"><button class="btn" data-act="x-tags-print">🖨 چاپ</button></div></div>'
      + '<div class="panel"><p class="muted small">برچسب را در فرم فروش/هزینه/دریافت‌وپرداخت انتخاب کنید (مثلاً «نوروز ۱۴۰۵» یا «شعبهٔ ۲») تا جمع و روندش اینجا بیاید. مدیریت برچسب‌ها در تنظیمات است.</p></div>'
      + tbl(['برچسب', 'تعداد سند', 'آخرین استفاده', 'جمع مبلغ (' + CUR() + ')'],
        rep.map(r => '<tr><td>' + badge('blue', esc(r.tag)) + '</td><td>' + faDig(r.count) + '</td><td class="nowrap">' + faDate(r.last) + '</td><td class="nowrap"><b>' + fmt(r.total) + '</b></td></tr>'))
      + '<div class="sumline">جمع همهٔ برچسب‌ها با دفتر روزنامه هم‌جمع است (فیلتر نوع).</div>';
  }
  function tagChipsHtml(selected) {
    const sel = selected || [];
    return '<label>برچسب‌ها</label><div class="chips" id="x-tags-chips">'
      + (db.tags || []).map(t => '<button type="button" class="chip' + (sel.includes(t.name) ? ' on' : '') + '" data-tag="' + esc(t.name) + '" style="' + (sel.includes(t.name) && t.color ? 'background:' + t.color : '') + '">' + esc(t.name) + '</button>').join(' ')
      + ((db.tags || []).length ? '' : '<span class="muted small">برچسبی ثبت نشده — از تنظیمات اضافه کنید</span>') + '</div>';
  }
  function wireTagChips(root) {
    root.querySelectorAll('#x-tags-chips .chip').forEach(b => b.onclick = () => b.classList.toggle('on'));
  }
  function readTagChips() {
    return $$('#x-tags-chips .chip.on').map(b => b.dataset.tag);
  }

  /* ============================================================
     C-05 — انبارها و انتقال
     ============================================================ */
  function renderWarehouse() {
    const el = $('#view-warehouse'); if (!el) return;
    const wh = db.warehouses || [];
    const ws = C.warehouseStock(db);
    el.innerHTML = '<div class="viewhead"><h2>🏬 انبارها</h2><div class="hactions"><button class="btn primary" data-act="x-wh-new">＋ انبار جدید</button><button class="btn" data-act="x-transfer-new">🔄 انتقال کالا</button></div></div>'
      + '<div class="panel"><p class="muted small">همهٔ موجودی پیش‌فرض در انبار نخست است؛ انتقال‌ها بین انبارها جابه‌جا می‌کنند و جمع کل ثابت می‌ماند.</p></div>'
      + tbl(['انبار', 'موجودی کل (همهٔ کالاها)', 'نقش'],
        wh.map((w, i) => '<tr><td>' + esc(w.name) + '</td><td class="nowrap">' + (i === 0 ? fmt(C.sum(db.products.map(p => +p.stock || 0)) - ws.movedOut) + ' <span class="muted small">(پیش‌فرض)</span>' : fmt(ws.list[i] ? ws.list[i].stock || 0 : 0)) + '</td>'
          + '<td>' + (i === 0 ? badge('blue', 'اصلی') : '') + ' <button class="ibtn" data-act="x-wh-del" data-id="' + w.id + '">🗑</button></td></tr>'))
      + '<div class="panel"><h3>انتقال‌های اخیر</h3>' + tbl(['تاریخ', 'کالا', 'تعداد', 'از', 'به'],
        (db.transfers || []).slice(-15).reverse().map(t2 => {
          const p = db.products.find(x => x.id === t2.pid);
          const nm = w => ((db.warehouses || []).find(x => x.id === w) || {}).name || '—';
          return '<tr><td class="nowrap">' + faDate(t2.date) + '</td><td>' + esc(p ? p.name : '—') + '</td><td class="nowrap">' + fmt(t2.qty) + '</td><td>' + esc(nm(t2.fromW)) + '</td><td>' + esc(nm(t2.toW)) + '</td></tr>';
        })) + '</div>';
  }
  function whModal() {
    openModal('<h3 class="mtitle">🏬 انبار جدید</h3><form id="frm-wh"><label>نام انبار/شعبه</label><input type="text" id="wh-name" placeholder="مثلاً انبار پشتیبان">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ثبت انبار</button></div></form>');
  }
  function transferModal() {
    if ((db.warehouses || []).length < 2) return toast('برای انتقال، اول حداقل دو انبار بسازید', 'err');
    openModal('<h3 class="mtitle">🔄 انتقال کالا بین انبارها</h3><form id="frm-transfer">'
      + '<label>کالا</label><select id="tf-prod">' + db.products.map(p => '<option value="' + p.id + '">' + esc(p.name) + ' (' + fmt(p.stock) + ')</option>').join('') + '</select>'
      + '<div class="frow2"><div><label>تعداد</label><input type="number" id="tf-qty" min="1" value="1"></div>'
      + jdateInput('tf-date', today(), 'تاریخ') + '</div>'
      + '<div class="frow2"><div><label>از انبار</label><select id="tf-from">' + db.warehouses.map(w => '<option value="' + w.id + '">' + esc(w.name) + '</option>').join('') + '</select></div>'
      + '<div><label>به انبار</label><select id="tf-to">' + db.warehouses.map((w, i) => '<option value="' + w.id + '"' + (i === 1 ? ' selected' : '') + '>' + esc(w.name) + '</option>').join('') + '</select></div></div>'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ثبت انتقال</button></div></form>');
  }
  function submitTransfer() {
    const pid = $('#tf-prod').value, qty = Math.floor(+toEn($('#tf-qty').value) || 0);
    const fromW = $('#tf-from').value, toW = $('#tf-to').value;
    if (fromW === toW) return toast('مبدا و مقصد یکی است', 'err');
    if (qty <= 0) return toast('تعداد را درست وارد کنید', 'err');
    db.transfers.push({ id: uid(), pid, qty, fromW, toW, date: $('#tf-date').dataset.iso || today() });
    save(); closeModal(); renderAll();
    toast('انتقال ثبت شد — جمع کل موجودی ثابت ماند ✅');
  }

  /* ============================================================
     A-04 — نمای سطل زباله
     ============================================================ */
  function renderTrash() {
    const el = $('#view-trash'); if (!el) return;
    const list = C.trashList({ ...db, sales: db.trash && db.trash.sales || [], purchases: db.trash && db.trash.purchases || [], expenses: db.trash && db.trash.expenses || [], payments: db.trash && db.trash.payments || [], cheques: db.trash && db.trash.cheques || [], returns: db.trash && db.trash.returns || [], products: db.trash && db.trash.products || [] });
    el.innerHTML = '<div class="viewhead"><h2>🗑 سطل زباله</h2></div>'
      + '<div class="panel"><p class="muted small">سندهای حذف‌شده این‌جاست: از جمع‌ها و گزارش‌ها خارج‌اند ولی با «بازگردانی» دقیقاً به حالت قبل برمی‌گردند.</p></div>'
      + tbl(['سند', 'زمان حذف', 'عملیات'],
        list.map(x => '<tr><td>' + esc(x.name) + ' ' + badge('gray', ({ sale: 'فروش', purchase: 'خرید', expense: 'هزینه', payment: 'دریافت/پرداخت', cheque: 'چک', return: 'برگشت', product: 'کالا' })[x.type] || x.type) + '</td>'
          + '<td class="nowrap">' + faDig(new Date(x.date).toLocaleString('fa-IR')) + '</td>'
          + '<td class="nowrap"><button class="btn sm primary" data-act="x-trash-restore" data-type="' + x.type + '" data-id="' + x.id + '">↩️ بازگردانی</button>'
          + '<button class="btn sm" data-act="x-trash-purge" data-type="' + x.type + '" data-id="' + x.id + '">حذف همیشگی</button></td></tr>'))
      + '<input type="hidden" id="trash-count" value="' + list.length + '">';
  }

  /* ============================================================
     G-04 — راهنما و پرسش‌های متداول (آفلاین)
     ============================================================ */
  function renderHelp() {
    const el = $('#view-help'); if (!el) return;
    const qa = [
      ['چطور یک فروش نسیه ثبت کنم؟', 'در «ثبت فروش»، نوع را «نسیه» بزنید و نام مشتری را بنویسید؛ مانده در دفتر معین همان مشتری ثبت می‌شود. برای تسویه، از «دریافت و پرداخت» یا دکمهٔ پرداخت در ریز معین استفاده کنید.'],
      ['چک دریافتی را کجا وصول کنم؟', 'در «چک‌ها» روی چک در جریان بزنید و «ثبت وصول» را انتخاب کنید؛ با تعیین تاریخ واقعی وصول، مبلغ خودکار به صندوق اضافه می‌شود.'],
      ['موجودی انبارم با کاردکس فرق دارد، چه کنم؟', 'در کاردکس همان کالا دکمهٔ «هم‌ترازسازی با شمارش» را بزنید؛ اختلاف به‌صورت یک سند «اصلاح موجودی» با دلیل ثبت می‌شود و سابقه می‌ماند.'],
      ['پشتیبان‌گیری خودکار چطور است؟', 'هر تغییر دیتا، تا ۶ ساعت بعد یک snapshot خودکار ساخته می‌شود (آخرین ۴ نسخه). هفته‌ای یک‌بار هم «دریافت فایل پشتیبان (JSON)» را بزنید و فایل را جای امن نگه دارید.'],
      ['PIN را فراموش کردم!', 'در صفحهٔ قفل «PIN را فراموش کردم» → پاسخ سوال امنیتی. سوال هنگام گذاشتن PIN تعیین می‌شود؛ حتماً پاسخی که یادتان می‌ماند بگذارید.'],
      ['دورهٔ مالی چیست و کی ببندم؟', 'دورهٔ مالی معمولاً یک سال شمسی است. بعد از تسویه‌ها و گزارش سالانه، «بستن دوره» مانده‌ها را به دورهٔ بعد منتقل می‌کند و ثبت/ویرایش در دورهٔ بسته قفل می‌شود.'],
      ['خروجی اکسل/CSV کجاست؟', 'تنظیمات ← «خروجی و ورود CSV»: فروش، خرید، هزینه، گردش طرف‌حساب، چک و گردش کالا. فایل با BOM فارسی در اکسل درست باز می‌شود.'],
      ['برچسب برای چیست؟', 'برچسب مثل «نوروز ۱۴۰۵» یا «شعبهٔ ۲» روی فروش/هزینه می‌گذارید تا جمع هر برچسب در گزارش برچسب‌ها بیاید.'],
      ['لوگو و مشخصات روی چاپ؟', 'تنظیمات ← «مشخصات و سربرگ چاپ»: لوگو، تلفن، آدرس و کد اقتصادی را بگذارید؛ روی همهٔ چاپ‌ها و PDFها خودکار می‌آید.'],
      ['پیامک‌های بانکی چطور ثبت می‌شوند؟', '«گزارش‌ها ← پیامک بانکی»: دکمهٔ «شناسایی» آخرین پیامک‌های واریز/برداشت/خرید/انتقال/کارمزد را می‌خواند (فقط بار اول مجوز پیامک می‌خواهد؛ همه‌چیز روی دستگاه می‌ماند)، بعد تیک سندها را بزنید و «تبدیل به گردش بانکی». در نسخهٔ وب متن پیامک‌ها را دستی بچسبانید. پیامک‌های ریالی خودکار بر ۱۰ تقسیم می‌شوند (دکمهٔ تغییر واحد).'],
      ['داده‌هایم کجا ذخیره می‌شود؟', 'روی همین دستگاه: localStorage + IndexedDB (بدون اینترنت و بدون سرور). با حذف برنامه دادهٔ اندروید پاک می‌شود — پس پشتیبان را جدی بگیرید.']
    ];
    el.innerHTML = '<div class="viewhead"><h2>📖 راهنما و پرسش‌های متداول</h2></div>'
      + qa.map(x => '<div class="panel"><details><summary style="cursor:pointer"><b>' + x[0] + '</b></summary><p class="muted" style="margin-top:8px">' + x[1] + '</p></details></div>').join('')
      + '<div class="panel"><h3>امنیت و حریم خصوصی</h3><p class="muted small">این برنامه هیچ اجازهٔ اینترنتی ندارد؛ هیچ داده‌ای از دستگاه خارج نمی‌شود. خوانش خودکار پیامک بانکی عمداً پیاده‌سازی نشده تا دسترسی حساس READ_SMS به اپ داده نشود — گردش بانک را می‌توانید دستی سریع ثبت کنید.</p></div>';
  }

  /* ============================================================
     C-01/02/03/07 — مودال کالا: دسته، واحد، حداقل، بارکد، عمده
     ============================================================ */
  const UNITS = ['عدد', 'کیلوگرم', 'گرم', 'لیتر', 'متر', 'کارتن', 'بسته', 'شانه', 'جین'];
  function productCatOptions(sel) {
    return '<option value=""' + (!sel ? ' selected' : '') + '>بدون دسته</option>' + (db.productCats || []).map(c => '<option value="' + esc(c) + '"' + (sel === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
  }
  window.productModal = function (id) {
    const p = id ? db.products.find(x => x.id === id) : null;
    openModal('<h3 class="mtitle">' + (p ? 'ویرایش کالا' : 'کالای جدید') + '</h3><form id="frm-product">'
      + '<input type="hidden" id="pr-id" value="' + (p ? p.id : '') + '">'
      + '<label>نام کالا</label><input type="text" id="pr-name" value="' + (p ? esc(p.name) : '') + '" placeholder="مثلاً شیر پرچرب ۱ لیتری">'
      + '<div class="frow2"><div><label>دستهٔ کالا</label><select id="pr-cat">' + productCatOptions(p && p.cat) + '</select></div>'
      + '<div class="self-end"><button type="button" class="btn sm" data-act="x-pcat-add">＋ دستهٔ جدید</button></div></div>'
      + '<div class="frow2"><div><label>قیمت خرید (' + CUR() + ')</label><input data-money id="pr-buy" value="' + (p ? p.buy.toLocaleString('en-US') : '') + '"></div>'
      + '<div><label>قیمت فروش (' + CUR() + ')</label><input data-money id="pr-sell" value="' + (p ? p.sell.toLocaleString('en-US') : '') + '"></div></div>'
      + '<div class="frow2"><div><label>قیمت فروش عمده (اختیاری)</label><input data-money id="pr-wsell" value="' + (p && p.sellWholesale ? p.sellWholesale.toLocaleString('en-US') : '') + '" placeholder="برای فروش کارتنی/عمده"></div>'
      + '<div><label>حداقل موجودی (هشدار)</label><input type="number" id="pr-min" min="0" value="' + (p ? +p.min || 0 : 0) + '"></div></div>'
      + '<div class="frow2"><div><label>واحد شمارش</label><select id="pr-unit">' + UNITS.map(u => '<option' + (p && p.unit === u ? ' selected' : '') + '>' + u + '</option>').join('') + '</select></div>'
      + '<div><label>تعداد در هر کارتن/بسته</label><input type="number" id="pr-pack" min="0" value="' + (p ? +p.packQty || 0 : 0) + '"></div></div>'
      + '<label>بارکد (برای اسکن/جستجوی سریع)</label><input type="text" id="pr-barcode" value="' + (p ? esc(p.barcode || '') : '') + '" placeholder="اختیاری">'
      + '<label>موجودی انبار (' + (p ? p.unit || 'عدد' : 'واحد مبنا') + ')</label><input type="number" id="pr-stock" min="0" value="' + (p ? p.stock : 0) + '">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ذخیرهٔ کالا</button></div></form>');
    bindMoneyInputs($('#modalBody'));
  };
  window.submitProduct = function () {
    const name = $('#pr-name').value.trim(), buy = parseMoney($('#pr-buy')), sell = parseMoney($('#pr-sell'));
    const stock = Math.max(0, Math.floor(+$('#pr-stock').value || 0));
    if (!name) return toast('نام کالا را بنویسید', 'err');
    if (buy <= 0 || sell <= 0) return toast('قیمت‌ها را درست وارد کنید', 'err');
    const id = $('#pr-id').value;
    const patch = {
      name, buy, sell, stock,
      cat: $('#pr-cat').value || '',
      unit: $('#pr-unit').value || 'عدد',
      packQty: Math.max(0, Math.floor(+toEn($('#pr-pack').value) || 0)),
      min: Math.max(0, Math.floor(+toEn($('#pr-min').value) || 0)),
      barcode: $('#pr-barcode').value.trim(),
      sellWholesale: parseMoney($('#pr-wsell')),
      discountable: true
    };
    if (id) { const p = db.products.find(p2 => p2.id === id); Object.assign(p, patch); }
    else db.products.push({ id: uid(), ...patch });
    save(); closeModal(); renderAll(); toast('کالا ذخیره شد ✅');
  };
  /* نمای کالاها — با دسته، واحد، حداقل و کاردکس */
  let prodCatFilter = '';
  window.renderProducts = function () {
    const el = $('#view-products');
    const st = C.stockStatus(db.products);
    const alerts = st.zero.length + st.low.length;
    let list = db.products;
    if (prodCatFilter === '__none') list = list.filter(p => !p.cat);
    else if (prodCatFilter) list = list.filter(p => p.cat === prodCatFilter);
    el.innerHTML = '<div class="viewhead"><h2>کالاها</h2><div class="hactions"><button class="btn primary" data-act="open-product">＋ کالای جدید</button>'
      + (alerts ? '<button class="btn" data-act="x-lowstock">⚠️ هشدار موجودی (' + faDig(alerts) + ')</button>' : '')
      + '<button class="btn" data-act="x-turnover">🔄 گردش کالا</button></div></div>'
      + '<div class="ledgerhead"><select id="prod-cat-filter"><option value="">همهٔ دسته‌ها</option>'
      + (db.productCats || []).map(c => '<option value="' + esc(c) + '"' + (prodCatFilter === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('')
      + '<option value="__none"' + (prodCatFilter === '__none' ? ' selected' : '') + '>بدون دسته</option></select>'
      + '<span class="muted small">' + fmt(list.length) + ' کالا</span></div>'
      + '<div class="table-wrap"><table class="tbl"><thead><tr><th>نام کالا</th><th>دسته</th><th>قیمت خرید</th><th>قیمت فروش</th><th>عمده</th><th>حاشیه</th><th>موجودی</th><th>حداقل</th><th></th></tr></thead><tbody>'
      + (list.length ? list.map(p => {
        const mg = p.buy > 0 ? Math.round((p.sell - p.buy) / p.buy * 100) : 0;
        const min = +p.min || 0;
        const stP = +p.stock <= 0 ? badge('red', fmt(p.stock) + ' ' + (p.unit || 'عدد') + ' — تمام') : min > 0 && +p.stock < min ? badge('amber', fmt(p.stock) + ' ' + (p.unit || 'عدد') + ' — زیر حداقل') : badge('green', fmt(p.stock) + ' ' + (p.unit || 'عدد'));
        const avail = C.availableStock(db, p);
        const resTxt = avail < +p.stock ? ' <span class="muted small">(در دسترس ' + fmt(avail) + ')</span>' : '';
        return '<tr><td>' + esc(p.name) + (p.barcode ? '<br><small class="muted td-sayadi">' + esc(p.barcode) + '</small>' : '') + '</td>'
          + '<td>' + (p.cat ? badge('blue', esc(p.cat)) : '<span class="muted small">—</span>') + '</td>'
          + '<td class="nowrap">' + fmt(p.buy) + '</td><td class="nowrap">' + fmt(p.sell) + '</td>'
          + '<td class="nowrap">' + (p.sellWholesale ? fmt(p.sellWholesale) : '—') + '</td>'
          + '<td class="nowrap profit">' + fmt(mg) + '٪</td>'
          + '<td class="nowrap">' + stP + resTxt + '</td>'
          + '<td class="nowrap">' + (min ? fmt(min) + ' <span class="muted small">حداقل</span>' : '—') + '</td>'
          + '<td class="nowrap"><button class="btn sm" data-act="x-kardex" data-id="' + p.id + '">📦 کاردکس</button>'
          + '<button class="btn sm" data-act="edit-product" data-id="' + p.id + '">ویرایش</button> <button class="ibtn" data-act="del-product" data-id="' + p.id + '" title="حذف">🗑</button></td></tr>';
      }).join('') : '<tr><td colspan="9">' + empty('هنوز کالایی ثبت نشده است') + '</td></tr>')
      + '</tbody></table></div>'
      + '<div class="sumline">ارزش انبار (به قیمت خرید): <b>' + money(C.sum(db.products.map(p => p.buy * p.stock))) + '</b>'
      + ' — هشدار: <b class="minus">' + fmt(st.zero.length) + '</b> تمام‌شده، <b class="minus">' + fmt(st.low.length) + '</b> زیر حداقل</div>';
  };
  function lowStockModal() {
    const st = C.stockStatus(db.products);
    const rows = st.zero.concat(st.low);
    openModal('<h3 class="mtitle">⚠️ هشدار موجودی هوشمند</h3>'
      + '<p class="muted small">کالای تمام‌شده و زیر حداقل تعیین‌شده — با دکمهٔ «ثبت خرید» فرم خرید برای همان کالا پیش‌پر می‌شود.</p>'
      + (rows.length ? '<div class="list">' + rows.map(p => '<div class="tx"><span>📦 ' + esc(p.name) + ' — موجودی ' + fmt(p.stock) + ' ' + (p.unit || 'عدد') + (p.min ? ' (حداقل ' + fmt(p.min) + ')' : '') + '</span>'
        + '<span class="nowrap"><button class="btn sm primary" data-act="x-buy-this" data-id="' + p.id + '">ثبت خرید این کالا</button></span></div>').join('') + '</div>'
        : empty('همهٔ کالاها سالم ✅')));
  }

  /* ============================================================
     فروش پیشرفته (C-02/C-06/C-07 + E-05 برچسب + E-06 پیوست)
     ============================================================ */
  window.saleModal = function (editId, preItems, preCustomer) {
    const s = editId ? db.sales.find(x => x.id === editId) : null;
    if (s && retTotal(s.id, 'sale') > 0) return toast('این فاکتور سند برگشت دارد؛ اول برگشتش را حذف کنید بعد ویرایش کنید', 'err');
    cart = preItems ? preItems.map(it => ({ ...it })) : (s ? s.items.map(it => ({ ...it })) : []);
    FS.cartDisc = s && s.disc ? { ...s.disc } : null;
    FS.fromOrderId = preItems ? FS.fromOrderId : '';
    if (!db.products.length) { toast('اول از بخش «کالاها» چند کالا ثبت کنید', 'err'); showView('products'); return; }
    const wholesale = !!(s && s.wholesale);
    openModal('<h3 class="mtitle">' + (s ? '✎ ویرایش فاکتور فروش ' + invNoStr(s.no, db.settings.invSeries) : FS.fromOrderId ? 'ثبت فروش از سفارش' : 'ثبت فروش جدید') + '</h3><form id="frm-sale"' + (s ? ' data-edit-id="' + s.id + '"' : '') + (FS.fromOrderId ? ' data-order-id="' + FS.fromOrderId + '"' : '') + '>'
      + '<div class="frow2"><div>' + jdateInput('sl-date', s ? s.date : today(), 'تاریخ') + '</div>'
      + '<div><label>نوع فروش</label><div class="seg">'
      + '<label class="segopt' + (!s || s.type === 'cash' ? ' on' : '') + '"><input type="radio" name="sl-type" value="cash"' + (!s || s.type === 'cash' ? ' checked' : '') + '>نقدی</label>'
      + '<label class="segopt' + (s && s.type === 'credit' ? ' on' : '') + '"><input type="radio" name="sl-type" value="credit"' + (s && s.type === 'credit' ? ' checked' : '') + '>نسیه</label></div></div></div>'
      + '<label>نام مشتری / طرف حساب (اختیاری — برای فروش نسیه الزامی)</label><input type="text" id="sl-cust" value="' + (s ? esc(s.customer) : esc(preCustomer || '')) + '" list="parties-list" placeholder="مثلاً آقای رضایی">'
      + partiesDatalist()
      + '<div class="frow2"><div><label>نوع قیمت</label><div class="seg">'
      + '<label class="segopt' + (!wholesale ? ' on' : '') + '"><input type="radio" name="sl-price" value="retail"' + (!wholesale ? ' checked' : '') + '>خرده (تکی)</label>'
      + '<label class="segopt' + (wholesale ? ' on' : '') + '"><input type="radio" name="sl-price" value="wholesale"' + (wholesale ? ' checked' : '') + '>عمده / کارتنی</label></div></div>'
      + '<div><label>تخفیف کل فاکتور</label><div class="frow2"><input data-money id="sl-disc" value="' + (FS.cartDisc && FS.cartDisc.amt ? FS.cartDisc.amt.toLocaleString('en-US') : '') + '" placeholder="مبلغ"><input type="number" id="sl-discpct" min="0" max="100" value="' + (FS.cartDisc && FS.cartDisc.pct ? FS.cartDisc.pct : '') + '" placeholder="٪"></div></div></div>'
      + '<div class="divider">افزودن کالا (بارکد یا انتخاب)</div>'
      + '<input type="text" id="sl-barcode" placeholder="⌨️ اسکن/تایپ بارکد یا بخشی از نام کالا و Enter">'
      + '<div class="frow3"><div><label>کالا</label><select id="sl-prod">' + db.products.map(p => '<option value="' + p.id + '">' + esc(p.name) + ' (موجودی ' + fmt(C.availableStock(db, p)) + (p.unit && p.unit !== 'عدد' ? ' ' + esc(p.unit) : ' عدد') + ')</option>').join('') + '</select></div>'
      + '<div><label>واحد فروش</label><select id="sl-unit"><option value="1">واحد مبنا (' + (db.products[0].unit || 'عدد') + ')</option>'
      + (db.products[0].packQty > 0 ? '<option value="' + db.products[0].packQty + '">' + esc(db.products[0].unit === 'عدد' ? 'کارتن/بسته' : db.products[0].unit) + ' ' + faDig(db.products[0].packQty) + 'تایی</option>' : '') + '</select></div>'
      + '<div><label>تعداد</label><input type="number" id="sl-qty" min="1" value="1"></div>'
      + '<div><label>قیمت واحد (' + CUR() + ')</label><input data-money id="sl-price" value="' + db.products[0].sell.toLocaleString('en-US') + '"></div>'
      + '<div class="self-end"><button type="button" class="btn" data-act="cart-add">افزودن ＋</button></div></div>'
      + tagChipsHtml(s ? s.tags : [])
      + '<div class="frow2"><div><label>📎 پیوست (فیش/چک/قرارداد)</label><input type="file" id="sl-files" accept="image/*" multiple></div></div>'
      + '<div id="sl-filebox"></div>'
      + '<div id="cartBox">' + cartHtml() + '</div>'
      + (s ? '<p class="muted small">در ذخیرهٔ ویرایش، موجودی نسخهٔ قبلی به انبار برمی‌گردد و نسخهٔ جدید اعمال می‌شود.</p>' : '')
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">' + (s ? 'ذخیرهٔ تغییرات' : 'ثبت فروش') + '</button></div></form>');
    bindMoneyInputs($('#modalBody'));
    $('#sl-prod').addEventListener('change', () => { fillPrice(); syncSaleUnit(); });
    const pb = document.querySelector('input[name="sl-price"]:checked');
    if (pb) syncSalePrice(pb.value);
    $$('#modalBody input[name="sl-price"]').forEach(r => r.addEventListener('change', () => syncSalePrice(r.value)));
    wireTagChips($('#modalBody'));
    $('#sl-barcode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); barcodeAdd(); } });
    $('#sl-files').addEventListener('change', e => {
      [...e.target.files].slice(0, 3).forEach(f => compressImage(f, url => {
        if (!FS.modalFiles) FS.modalFiles = [];
        FS.modalFiles.push({ name: f.name, dataUrl: url, size: Math.round(url.length * 0.75) });
        renderFileBox();
      }));
    });
    FS.modalFiles = s && s.files ? s.files.map(f => ({ ...f })) : [];
    renderFileBox();
  };
  function syncSaleUnit() {
    const p = db.products.find(x => x.id === ($('#sl-prod') || {}).value);
    const sel = $('#sl-unit'); if (!p || !sel) return;
    sel.innerHTML = '<option value="1">واحد مبنا (' + esc(p.unit || 'عدد') + ')</option>'
      + (p.packQty > 0 ? '<option value="' + p.packQty + '">' + esc(p.unit === 'عدد' ? 'کارتن/بسته' : p.unit) + ' ' + faDig(p.packQty) + 'تایی</option>' : '');
  }
  function syncSalePrice(mode) {
    const p = db.products.find(x => x.id === ($('#sl-prod') || {}).value);
    if (p && $('#sl-price')) $('#sl-price').value = (mode === 'wholesale' && p.sellWholesale ? p.sellWholesale : p.sell).toLocaleString('en-US');
  }
  function barcodeAdd() {
    const q = toEn($('#sl-barcode').value).trim().toLowerCase();
    if (!q) return;
    let p = db.products.find(x => x.barcode && toEn(x.barcode).trim() === q);
    if (!p) p = db.products.find(x => x.name.toLowerCase().includes(q));
    if (!p) return toast('کالایی با این بارکد/نام پیدا نشد', 'err');
    const mode = document.querySelector('input[name="sl-price"]:checked').value;
    const uSel = $('#sl-unit');
    cart.push({
      pid: p.id, name: p.name, qty: 1, price: mode === 'wholesale' && p.sellWholesale ? p.sellWholesale : p.sell, cost: p.buy,
      uScale: p.packQty > 0 ? +p.packQty : 1, uName: p.unit || 'عدد',
      discAmt: 0, discPct: 0
    });
    $('#sl-barcode').value = '';
    if (uSel && p.packQty > 0) uSel.value = String(p.packQty);
    renderCart();
    toast('«' + p.name + '» به فاکتور اضافه شد');
  }
  /* جدول سبد با تخفیف ردیفی */
  window.cartHtml = function () {
    if (!cart.length) return '<p class="muted small">هنوز کالایی اضافه نشده است.</p>';
    const t = C.saleTotals(cart, FS.cartDisc);
    return '<table class="tbl"><thead><tr><th>کالا</th><th>تعداد</th><th>قیمت واحد</th><th>تخفیف ردیف</th><th>جمع</th><th></th></tr></thead><tbody>'
      + cart.map((c, i) => {
        const base = c.price * c.qty;
        const d = Math.min(base, (+c.discAmt || 0) + (c.discPct ? base * (+c.discPct) / 100 : 0));
        const uTxt = c.uScale > 1 ? ' <span class="muted small">(' + fmt(c.qty * c.uScale) + ' ' + esc(c.uName || 'عدد') + ')</span>' : '';
        return '<tr><td>' + esc(c.name) + uTxt + '</td><td>' + fmt(c.qty) + '</td><td class="nowrap">' + fmt(c.price) + '</td>'
          + '<td class="nowrap"><input type="number" id="cd-' + i + '" style="width:64px" min="0" value="' + (+c.discAmt || 0) + '" title="تخفیف مبلغی"> <input type="number" id="cp-' + i + '" style="width:56px" min="0" max="100" value="' + (+c.discPct || 0) + '" title="تخفیف درصدی">٪</td>'
          + '<td class="nowrap">' + fmt(base - d) + '</td><td><button type="button" class="ibtn" data-act="cart-del" data-i="' + i + '">✕</button></td></tr>';
      }).join('')
      + '</tbody></table><div class="cart-total"><span>جمع فاکتور'
      + (t.lineDisc ? ' (تخفیف ردیفی ' + fmt(t.lineDisc) + ')' : '') + (t.invDisc ? ' (تخفیف کلی ' + fmt(t.invDisc) + ')' : '') + '</span><b>' + money(t.net) + '</b></div>'
      + '<div class="sumline">سود لحظه‌ای فاکتور: <b class="profit">' + money(instProfit()) + '</b></div>';
  };
  function instProfit() {
    const t = C.saleTotals(cart, FS.cartDisc);
    const cost = C.sum(cart.map(c => (+c.cost || 0) * C.toBaseQty(c.qty, c.uScale)));
    return t.net - cost;
  }
  window.renderCart = function () { const b = $('#cartBox'); if (b) b.innerHTML = cartHtml(); };
  window.cartAdd = function () {
    const p = db.products.find(x => x.id === ($('#sl-prod') || {}).value);
    if (!p) return toast('اول از بخش «کالاها» کالا ثبت کنید', 'err');
    const qty = Math.floor(+toEn(($('#sl-qty') || {}).value) || 0), price = parseMoney($('#sl-price'));
    const uScale = +toEn(($('#sl-unit') || {}).value) || 1;
    if (qty < 1) return toast('تعداد را درست وارد کنید', 'err');
    if (price <= 0) return toast('قیمت واحد را درست وارد کنید', 'err');
    const mode = document.querySelector('input[name="sl-price"]:checked');
    const baseQty = C.toBaseQty(qty, uScale);
    const inCart = C.sum(cart.filter(c => c.pid === p.id).map(c => C.toBaseQty(c.qty, c.uScale)));
    if (baseQty + inCart > C.availableStock(db, p)) return toast('موجودی در دسترس «' + p.name + '» فقط ' + fmt(C.availableStock(db, p)) + ' ' + (p.unit || 'عدد') + ' است' + (C.openOrderQty(db, p.id) ? ' (شامل رزرو سفارش‌های باز)' : ''), 'err');
    cart.push({
      pid: p.id, name: p.name, qty, price, cost: p.buy,
      uScale, uName: p.unit || 'عدد',
      discAmt: 0, discPct: 0
    });
    const q = $('#sl-qty'); if (q) q.value = 1;
    renderCart();
  };
  function renderFileBox() {
    const b = $('#sl-filebox'); if (!b) return;
    b.innerHTML = (FS.modalFiles || []).length ? '<div class="list">' + FS.modalFiles.map((f, i) => '<div class="tx"><span>🖼 ' + esc(f.name) + ' <small class="muted">(' + fmt(f.size / 1024) + 'KB)</small></span><span class="nowrap"><button class="btn sm" data-act="x-file-view" data-i="' + i + '">مشاهده</button><button class="ibtn" data-act="x-file-del" data-i="' + i + '">✕</button></span></div>').join('') + '</div>' : '';
  }
  function compressImage(file, cb) {
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 900;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        cb(cv.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => toast('عکس خوانده نشد', 'err');
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  }
  /* ثبت فروش — نسخهٔ کامل با واحد/تخفیف/برچسب/پیوست/سفارش */
  window.submitSale = function () {
    const editId = ($('#frm-sale') || {}).dataset ? $('#frm-sale').dataset.editId || '' : '';
    const orderId = $('#frm-sale').dataset.orderId || '';
    const s0 = editId ? db.sales.find(x => x.id === editId) : null;
    if (!cart.length) return toast('اول کالا به فاکتور اضافه کنید', 'err');
    /* خواندن تخفیف ردیفی از جدول */
    cart.forEach((c, i) => {
      const dEl = $('#cd-' + i), pEl = $('#cp-' + i);
      if (dEl) c.discAmt = +toEn(dEl.value) || 0;
      if (pEl) c.discPct = Math.min(100, +toEn(pEl.value) || 0);
    });
    const type = document.querySelector('input[name="sl-type"]:checked').value;
    const cust = ($('#sl-cust') || {}).value ? $('#sl-cust').value.trim() : '';
    if (type === 'credit' && !cust) return toast('برای فروش نسیه، نام مشتری لازم است', 'err');
    /* برگرداندن اثر نسخهٔ قبلی روی انبار (+baseQty) */
    if (s0) s0.items.forEach(it => { const p = db.products.find(p2 => p2.id === it.pid); if (p) p.stock += C.toBaseQty(it.qty, it.uScale); });
    let lack = '';
    for (const it of cart) {
      const p = db.products.find(p2 => p2.id === it.pid);
      if (p && C.toBaseQty(it.qty, it.uScale) > C.availableStock(db, p) + (s0 ? C.sum(s0.items.filter(x => x.pid === it.pid).map(x => C.toBaseQty(x.qty, x.uScale))) : 0)) { lack = p.name; break; }
    }
    if (lack) {
      if (s0) s0.items.forEach(it => { const p = db.products.find(p2 => p2.id === it.pid); if (p) p.stock -= C.toBaseQty(it.qty, it.uScale); });
      return toast('موجودی «' + lack + '» کافی نیست', 'err');
    }
    const items = cart.map(it => ({ ...it }));
    const discAmt = parseMoney($('#sl-disc'));
    const discPct = +toEn(($('#sl-discpct') || {}).value) || 0;
    const disc = discAmt > 0 ? { amt: discAmt } : discPct > 0 ? { pct: discPct } : null;
    const total = C.saleTotals(items, disc).net;
    const wholesale = document.querySelector('input[name="sl-price"]:checked').value === 'wholesale';
    const tags = readTagChips();
    const files = (FS.modalFiles || []).slice(0, 5);
    const date = ($('#sl-date') || {}).dataset ? ($('#sl-date').dataset.iso || today()) : today();
    if (s0) {
      Object.assign(s0, {
        date, items, total, customer: cust, type,
        settled: type === 'cash' ? true : (s0.type === 'credit' ? s0.settled : false),
        disc, wholesale, tags, files
      });
      cart.forEach(it => { const p = db.products.find(p2 => p2.id === it.pid); if (p) p.stock = Math.max(0, p.stock - C.toBaseQty(it.qty, it.uScale)); });
      save(); closeModal(); renderAll();
      toast('فاکتور فروش ' + invNoStr(s0.no, db.settings.invSeries) + ' ویرایش شد ✅' + (cust ? ' (معین حساب ' + esc(cust) + ' به‌روز شد)' : ''));
    } else {
      const doc = {
        id: uid(), no: ++db.settings.invSeq, date, items, total, customer: cust, type,
        settled: type === 'cash', disc, wholesale, tags, files
      };
      if (orderId) { doc.orderId = orderId; const o = (db.orders || []).find(x => x.id === orderId); if (o) o.status = 'done'; }
      db.sales.push(doc);
      cart.forEach(it => { const p = db.products.find(p2 => p2.id === it.pid); if (p) p.stock = Math.max(0, p.stock - C.toBaseQty(it.qty, it.uScale)); });
      save(); closeModal(); renderAll();
      toast('فاکتور فروش شماره ' + invNoStr(db.settings.invSeq, db.settings.invSeries) + ' ثبت شد ✅' + (cust ? ' (در معین حساب ' + esc(cust) + ' ثبت شد)' : '') + (FS.fromOrderId ? ' — سفارش بسته شد' : ''));
      FS.fromOrderId = '';
    }
    FS.cartDisc = null; FS.modalFiles = null;
  };

  /* ============================================================
     B-05 + E-05 + E-06 + E-08 + B-06 — فرم هزینه: سرفصل آزاد، برچسب،
     پیوست، قالب، حالت چندردیفی
     ============================================================ */
  const _expenseModal = window.expenseModal;
  window.expenseModal = function (editId, prefill) {
    const e0 = editId ? db.expenses.find(x => x.id === editId) : null;
    const pf = prefill || {};
    const cq0 = e0 && e0.chequeId ? db.cheques.find(x => x.id === e0.chequeId) : null;
    _expenseModal(editId);
    /* جایگزینی select دسته با سرفصل‌های آزاد + افزودن سریع */
    const catSel = $('#ex-cat');
    if (catSel) {
      const cur = e0 ? e0.cat : (pf.cat || '');
      const all = [...new Set([...(db.cats.expense || []), cur].filter(Boolean))];
      catSel.innerHTML = all.map(c => '<option' + (c === cur ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '<option value="__new">＋ دستهٔ جدید…</option>';
      catSel.addEventListener('change', () => {
        if (catSel.value !== '__new') return;
        catSel.insertAdjacentHTML('beforebegin', '<div id="ex-newcat-row"><label>نام دستهٔ جدید</label><div class="frow2"><input type="text" id="ex-newcat"><button type="button" class="btn" data-act="x-excat-add">افزودن</button></div></div>');
        catSel.value = db.cats.expense[db.cats.expense.length - 1] || '';
      });
    }
    if (pf.amount && $('#ex-amount')) $('#ex-amount').value = (+pf.amount).toLocaleString('en-US');
    if (pf.note && $('#ex-note')) $('#ex-note').value = pf.note;
    if (pf.party && $('#ex-party')) $('#ex-party').value = pf.party;
    /* قالب‌ها + برچسب + پیوست + چندردیفی */
    const tmpl = db.templates || [];
    const mBody = $('#modalBody');
    if (!e0 && tmpl.length) {
      mBody.insertAdjacentHTML('afterbegin', '<div class="panel" style="padding:8px 10px"><b class="small">⚡ ثبت سریع از قالب:</b> '
        + tmpl.slice(-6).reverse().map(t => '<button type="button" class="btn sm" data-act="x-tpl-use" data-id="' + t.id + '">' + esc(t.cat) + ' — ' + fmt(t.amount) + '</button>').join(' ') + '</div>');
    }
    mBody.insertAdjacentHTML('beforeend', tagChipsHtml(e0 ? e0.tags : []) + '<label>📎 پیوست عکس (فیش/قبض)</label><input type="file" id="ex-files" accept="image/*" multiple><div id="ex-filebox"></div>'
      + '<button type="button" class="btn sm" data-act="x-tpl-save">💾 ذخیرهٔ این به‌عنوان قالب</button>'
      + (!e0 ? '<label><input type="checkbox" id="ex-multi"> حالت چندردیفی (یک سند با چند سرفصل/مبلغ)</label><div id="ex-multirows"></div>' : ''));
    wireTagChips(mBody);
    FS.modalFiles = e0 && e0.files ? e0.files.map(f => ({ ...f })) : [];
    const fb = $('#ex-files');
    if (fb) fb.addEventListener('change', e => {
      [...e.target.files].slice(0, 3).forEach(f => compressImage(f, url => {
        FS.modalFiles.push({ name: f.name, dataUrl: url, size: Math.round(url.length * 0.75) });
        renderExFileBox();
      }));
    });
    renderExFileBox();
    const multi = $('#ex-multi');
    if (multi) multi.addEventListener('change', () => { FS.multiRows = multi.checked ? [{}] : null; renderMultiRows(); });
    FS.multiRows = null;
  };
  function renderExFileBox() {
    const b = $('#ex-filebox'); if (!b) return;
    b.innerHTML = (FS.modalFiles || []).map((f, i) => '<div class="tx"><span>🖼 ' + esc(f.name) + '</span><span><button class="btn sm" data-act="x-file-view" data-i="' + i + '">مشاهده</button><button class="ibtn" data-act="x-file-del" data-i="' + i + '">✕</button></span></div>').join('');
  }
  function renderMultiRows() {
    const box = $('#ex-multirows'); if (!box) return;
    box.innerHTML = (FS.multiRows || []).map((r, i) => '<div class="frow3"><select id="mr-cat-' + i + '">' + (db.cats.expense || []).map(c => '<option' + (r.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>'
      + '<input data-money id="mr-amt-' + i + '" placeholder="مبلغ" value="' + (r.amount ? (+r.amount).toLocaleString('en-US') : '') + '">'
      + '<input type="text" id="mr-note-' + i + '" placeholder="توضیح" value="' + esc(r.note || '') + '"></div>').join('')
      + '<button type="button" class="btn sm" data-act="x-mr-add">＋ ردیف</button>';
    bindMoneyInputs(box);
  }
  const _submitExpense = window.submitExpense;
  window.submitExpense = function () {
    const multi = $('#ex-multi') && $('#ex-multi').checked;
    if (!multi) {
      const editId = ($('#frm-expense') || {}).dataset ? $('#frm-expense').dataset.editId || '' : '';
      const nBefore = db.expenses.length;
      const tags = readTagChips(), files = (FS.modalFiles || []).slice(0, 5);
      _submitExpense();
      const e = editId ? db.expenses.find(x => x.id === editId) : (db.expenses.length > nBefore ? db.expenses[db.expenses.length - 1] : null);
      if (e) {
        if (tags.length) e.tags = tags; else if (e.tags) delete e.tags;
        if (files.length) e.files = files; else if (e.files) delete e.files;
        save();
        checkBudgetWarn(e.date);
      }
      return;
    }
    const rows = (FS.multiRows || []).map((r, i) => ({
      cat: ($('#mr-cat-' + i) || {}).value || r.cat || 'متفرقه',
      amount: parseMoney($('#mr-amt-' + i)),
      note: ($('#mr-note-' + i) || {}).value || ''
    })).filter(r => r.amount > 0);
    if (!rows.length) return toast('حداقل یک ردیف با مبلغ درست وارد کنید', 'err');
    const pay = document.querySelector('input[name="ex-pay"]:checked').value;
    const party = ($('#ex-party') || {}).value ? $('#ex-party').value.trim() : '';
    if (pay !== 'cash' && !party) return toast('برای هزینهٔ ' + PAY_LABEL[pay] + '، نام طرف حساب لازم است', 'err');
    const id = uid(); const edate = ($('#ex-date') || {}).dataset ? ($('#ex-date').dataset.iso || today()) : today();
    let chequeId = '';
    if (pay === 'cheque') {
      chequeId = uid();
      db.cheques.push({ id: chequeId, dir: 'out', name: party, no: ($('#cq-no') || {}).value || '', bank: ($('#cq-bank') || {}).value || '', amount: C.sum(rows.map(r => r.amount)), date: edate, due: ($('#cq-due') || {}).dataset ? ($('#cq-due').dataset.iso || today()) : today(), status: 'open', ref: 'expense:' + id, note: '' });
    }
    db.expenses.push({
      id, date: edate, cat: 'چندردیفی', amount: C.sum(rows.map(r => r.amount)), note: ($('#ex-note') || {}).value || '', party, pay, chequeId,
      lines: rows, tags: readTagChips(), files: (FS.modalFiles || []).slice(0, 5)
    });
    save(); closeModal(); renderAll();
    toast('سند چندردیفی با ' + faDig(rows.length) + ' ردیف ثبت شد ✅');
    checkBudgetWarn(edate);
  };
  function checkBudgetWarn(date) {
    const mk = C.jalaliKey(date);
    const e = db.expenses[db.expenses.length - 1];
    if (!e) return;
    const cats = e.lines && e.lines.length ? e.lines.map(l => l.cat) : [e.cat];
    cats.forEach(c => {
      C.budgetUsage(db.budgets || [], db.expenses || [], mk).filter(b => b.cat === c).forEach(b => {
        if (b.pct >= 90) toast('⚠️ بودجهٔ «' + c + '» این ماه ' + faDig(b.pct) + '٪ مصرف شده', 'err');
      });
    });
  }
  /* قالب‌های هزینه (E-08) */
  function saveTemplateFromModal() {
    const cat = ($('#ex-cat') || {}).value;
    const amount = $('#ex-amount') ? parseMoney($('#ex-amount')) : 0;
    if (!cat || amount <= 0) return toast('اول سرفصل و مبلغ را وارد کنید', 'err');
    db.templates.push({ id: uid(), cat, amount, note: ($('#ex-note') || {}).value || '', party: ($('#ex-party') || {}).value || '' });
    save(); toast('قالب ذخیره شد — دفعهٔ بعد با یک لمس ثبت می‌کنید ✅');
  }

  /* برچسب روی دریافت/پرداخت (E-05) */
  const _paymentModal = window.paymentModal;
  window.paymentModal = function (dir, name, editId) {
    const p0 = editId ? db.payments.find(x => x.id === editId) : null;
    _paymentModal(dir, name, editId);
    const mb = $('#modalBody');
    mb.insertAdjacentHTML('beforeend', tagChipsHtml(p0 ? p0.tags : []));
    wireTagChips(mb);
  };
  const _submitPayment = window.submitPayment;
  window.submitPayment = function () {
    const editId = $('#frm-payment').dataset.editId || '';
    const before = db.payments.length;
    _submitPayment();
    const after = db.payments.length;
    const p = editId ? db.payments.find(x => x.id === editId) : (after > before ? db.payments[db.payments.length - 1] : null);
    if (p) { p.tags = readTagChips(); save(); }
  };

  /* معین چندردیفی: ردیف‌های سند خطی جدا نمایش داده شوند (B-06) */
  const _ledgerOf = window.ledgerOf;
  window.ledgerOf = function (name) {
    const res = _ledgerOf(name);
    const multi = (db.expenses || []).filter(e => e.party === name && e.lines && e.lines.length);
    if (!multi.length) return res;
    const rows = res.rows.filter(r => {
      const e = multi.find(x => x.id === r.ref);
      return !(e && r.kind === 'expense');
    });
    multi.forEach(e => e.lines.forEach(l => {
      if (l.cat !== undefined) {
        rows.push({ date: e.date, kind: 'expense', label: 'هزینهٔ ' + l.cat + (l.note ? ' — ' + l.note : '') + ' (ردیف سند چندگانه)', ref: e.id, debit: 0, credit: +l.amount || 0 });
        if (e.pay === 'cash') rows.push({ date: e.date, kind: 'payment', label: 'پرداخت نقدی هزینهٔ ' + l.cat, ref: e.id, debit: +l.amount || 0, credit: 0 });
      }
    }));
    rows.sort((a, b) => (a.date || '') < (b.date || '') ? -1 : (a.date || '') > (b.date || '') ? 1 : 0);
    const debit = C.sum(rows.map(r => r.debit)), credit = C.sum(rows.map(r => r.credit));
    return { rows, debit, credit, balance: debit - credit };
  };

  /* ============================================================
     B-05 — مدیریت سرفصل‌ها (تنظیمات) + C-01 دستهٔ کالا
     ============================================================ */
  function catsPanelHtml() {
    const ex = db.cats.expense || [], inc = db.cats.income || [], pc = db.productCats || [], tg = db.tags || [];
    return '<div class="panel" id="panel-cats"><h3>🗂 سرفصل‌ها، دسته‌ها و برچسب‌ها</h3>'
      + '<div class="frow2"><div><label>سرفصل‌های هزینه</label><div class="chips">' + ex.map(c => '<span class="chip">' + esc(c) + '<button type="button" class="ibtn" data-act="x-cat-del" data-kind="expense" data-name="' + esc(c) + '" title="حذف اگر بلااستفاده">✕</button></span>').join('') + '</div>'
      + '<div class="frow2"><input type="text" id="cat-exp-new" placeholder="سرفصل هزینهٔ جدید"><button class="btn" data-act="x-cat-add" data-kind="expense">افزودن</button></div></div>'
      + '<div><label>سرفصل‌های درآمد</label><div class="chips">' + inc.map(c => '<span class="chip">' + esc(c) + '</span>').join('') + '</div>'
      + '<div class="frow2"><input type="text" id="cat-inc-new" placeholder="سرفصل درآمد جدید"><button class="btn" data-act="x-cat-add" data-kind="income">افزودن</button></div></div></div>'
      + '<div class="frow2"><div><label>دسته‌های کالا</label><div class="chips">' + pc.map(c => '<span class="chip">' + esc(c) + '</span>').join('') + '</div><div class="frow2"><input type="text" id="cat-prod-new" placeholder="دستهٔ کالای جدید"><button class="btn" data-act="x-cat-add" data-kind="product">افزودن</button></div></div>'
      + '<div><label>برچسب‌ها (نام — رنگ)</label><div class="chips">' + tg.map(t => '<span class="chip" style="border-color:' + esc(t.color || '#3b82f6') + '">' + esc(t.name) + '<button type="button" class="ibtn" data-act="x-tag-del" data-name="' + esc(t.name) + '">✕</button></span>').join('') + '</div>'
      + '<div class="frow2"><input type="text" id="cat-tag-new" placeholder="برچسب جدید"><button class="btn" data-act="x-cat-add" data-kind="tag">افزودن</button></div></div></div>'
      + '<div class="frow2"><div><label>ادغام دو سرفصل هزینه (انتقال اسناد)</label><div class="frow3"><select id="cat-merge-from">' + ex.map(c => '<option>' + esc(c) + '</option>').join('') + '</select>'
      + '<select id="cat-merge-to">' + ex.map(c => '<option>' + esc(c) + '</option>').join('') + '</select>'
      + '<button class="btn" data-act="x-cat-merge">ادغام</button></div></div></div></div>';
  }
  function addCat(kind, name) {
    name = (name || '').trim();
    if (!name) return toast('نام را بنویسید', 'err');
    if (kind === 'expense') { if (!db.cats.expense.includes(name)) db.cats.expense.push(name); }
    if (kind === 'income') { if (!db.cats.income.includes(name)) db.cats.income.push(name); }
    if (kind === 'product') { if (!db.productCats.includes(name)) db.productCats.push(name); }
    if (kind === 'tag') { if (!(db.tags || []).some(t => t.name === name)) db.tags.push({ id: uid(), name, color: '#3b82f6' }); }
    save(); renderSettings(); toast('«' + name + '» اضافه شد ✅');
  }

  /* ============================================================
     G-01 — پیامک‌های بانکی (معادل «پی‌بانک» پارمیس، نسخهٔ محلی و محرمانه)
     ============================================================ */
  FS.smsRows = FS.smsRows || [];
  const SMS_DIR_FA = { in: ['green', 'واریز'], out: ['red', 'برداشت'], fee: ['amber', 'کارمزد'] };
  function renderBanksms() {
    const el = $('#view-banksms'); if (!el) return;
    const rows = FS.smsRows;
    const selCnt = rows.filter(r => r.sel && !r.used).length;
    const bankOpts = db.banks.map(b => '<option value="' + b.id + '"' + (b.id === (db.settings.smsBankId || (db.banks[0] || {}).id) ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('');
    el.innerHTML = '<div class="viewhead"><h2>📨 پیامک بانکی</h2><div class="hactions"><button class="btn primary" data-act="x-sms-scan">🔎 شناسایی پیامک‌های بانکی</button></div></div>'
      + '<div class="panel"><h3>چطور کار می‌کند؟</h3>'
      + '<p class="small muted">در نسخهٔ نصبی اندروید، با زدن «شناسایی» آخرین پیامک‌های صندوق ورودی خوانده می‌شوند (فقط بار اول از شما مجوز خواندن پیامک پرسیده می‌شود) و واریزها، برداشت‌ها، خریدها، انتقال‌ها و کارمزدها با مبلغ، نام بانک و ۴ رقم کارت استخراج می‌شوند. پردازش کامل <b>روی دستگاه</b> انجام می‌شود و هیچ پیامکی به اینترنت نمی‌رود. بعد تیک سندها را بزنید و به «گردش بانکی» تبدیل کنید.</p>'
      + '<p class="small muted">پیامک‌های بی‌واحد به‌صورت: <button class="btn small" data-act="x-sms-rial">' + (db.settings.smsRial !== false ? 'ریال' : 'تومان') + '</button> درنظر گرفته می‌شوند — پیامک‌های دارای واحد (تومان/ریال) خودکار به واحد برنامه («' + CUR() + '») تبدیل می‌شوند.'
      + (db.banks.length ? ' — حساب پیش‌فرض پیامک‌های بی‌نام: <select id="sms-bank" onchange="HESAB_SMS_BANK_SAVE(this.value)" style="max-width:180px">' + bankOpts + '</select>' : ' — اول از بخش «بانک‌ها» یک حساب بانکی بسازید') + '</p></div>'
      + '<div class="panel"><h3>✂️ چسباندن دستی (نسخهٔ وب / پیامک گم‌شده)</h3>'
      + '<textarea id="sms-paste" rows="4" placeholder="هر پیامک در یک خط؛ مثلا:\nواریز 2500000 تومان از بانک ملت به کارت 6037****1234\nبرداشت 900000 ریال از بانک ملت، کارت 5859****5678"></textarea>'
      + '<div class="factions"><button class="btn primary" data-act="x-sms-paste">افزودن به فهرست</button></div></div>'
      + '<div class="panel"><h3>سندهای شناسایی‌شده (' + faDig(rows.filter(r => !r.used).length) + ' جدید از ' + faDig(rows.length) + ')</h3>'
      + (rows.length ? '<div class="hactions" style="margin-bottom:8px"><button class="btn primary" data-act="x-sms-convert">✔ تبدیل انتخاب‌شده‌ها به گردش بانکی' + (selCnt ? ' (' + faDig(selCnt) + ')' : '') + '</button><button class="btn" data-act="x-sms-clear">🗑 پاک کردن فهرست</button></div>'
        + '<div class="table-wrap"><table class="tbl"><thead><tr><th></th><th>تاریخ</th><th>بانک</th><th>نوع</th><th>مبلغ</th><th>کارت</th><th>پیامک</th><th>وضعیت</th></tr></thead><tbody>'
        + rows.map((r, i) => '<tr' + (r.used ? ' style="opacity:.55"' : '') + '><td><input type="checkbox" data-sms-check="' + i + '"' + (r.sel ? ' checked' : '') + (r.used ? ' disabled' : '') + '></td>'
          + '<td class="nowrap">' + faDate(r.date) + '</td><td>' + esc(r.bank || 'نامشخص') + '</td>'
          + '<td><span class="badge ' + SMS_DIR_FA[r.dir][0] + '">' + SMS_DIR_FA[r.dir][1] + '</span></td>'
          + '<td class="nowrap">' + fmt(r.amount) + '</td><td class="nowrap">' + (r.card ? faDig(r.card) : '—') + '</td>'
          + '<td class="small muted" style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(r.t) + '">' + esc(r.t.slice(0, 48)) + '</td>'
          + '<td>' + (r.used ? '<span class="badge gray">تبدیل‌شده</span>' : '<span class="badge blue">جدید</span>') + '</td></tr>').join('')
        + '</tbody></table></div>'
        : empty('هنوز پیامک بانکی شناسایی نشده — دکمهٔ «شناسایی» را بزنید یا متن پیامک‌ها را بچسبانید'))
      + '</div>';
  }
  /* ورود پیامک‌های خام (از پل اندروید یا چسباندن دستی) → پارس محلی → فهرست */
  function ingestSms(rawArr) {
    db.settings.smsRial = db.settings.smsRial !== false;
    const seen = new Set(db.smsSeen || []);
    const inList = new Set(FS.smsRows.map(r => r.h));
    let added = 0;
    rawArr.forEach(x => {
      const p = C.parseBankSms(x.t, { rialDefault: db.settings.smsRial, target: CUR_KEY() });
      if (!p) return;
      const date = x.d ? C.isoOf(new Date(+x.d || Date.now())) : C.todayISO();
      const h = [p.bank, date, p.amount, p.dir, p.card].join('|');
      if (seen.has(h) || inList.has(h)) return;
      inList.add(h);
      FS.smsRows.unshift({ h, date, bank: p.bank, dir: p.dir, amount: p.amount, card: p.card, t: String(x.t).slice(0, 200), b: x.b || '', used: false, sel: true });
      added++;
    });
    if (FS.smsRows.length > 400) FS.smsRows.length = 400;
    if (view === 'banksms') renderBanksms();
    return added;
  }
  /* ذخیرهٔ حساب پیش‌فرض پیامک‌های بی‌نام (از onchange سلکت) */
  window.HESAB_SMS_BANK_SAVE = v => { db.settings.smsBankId = v; save(); };
  /* callback از پل بومی اندروید */
  FS._smsRows = arr => { try { const n = ingestSms(Array.isArray(arr) ? arr : []); toast(n ? faDig(n) + ' پیامک بانکی شناسایی شد ✅' : 'پیامک بانکی جدیدی پیدا نشد'); } catch (e) { toast('خطا در پردازش پیامک‌ها', 'err'); } };
  /* تیک سندها (واگذار‌شده — بدون رندر مجدد) */
  document.addEventListener('click', e => {
    const cb = e.target.closest('[data-sms-check]');
    if (!cb) return;
    const r = FS.smsRows[+cb.dataset.smsCheck];
    if (!r || r.used) return;
    r.sel = cb.checked;
    const b = document.querySelector('[data-act="x-sms-convert"]');
    const n = FS.smsRows.filter(x => x.sel && !x.used).length;
    if (b) b.textContent = '✔ تبدیل انتخاب‌شده‌ها به گردش بانکی' + (n ? ' (' + faDig(n) + ')' : '');
  });
  /* تبدیل سندهای انتخاب‌شده به گردش بانکی واقعی */
  function convertSmsRows() {
    const sel = FS.smsRows.filter(r => r.sel && !r.used);
    if (!sel.length) return toast('سندی انتخاب نشده', 'err');
    if (!db.banks.length) return toast('اول از بخش «بانک‌ها» یک حساب بانکی بسازید', 'err');
    const defaultBank = $('#sms-bank') ? $('#sms-bank').value : (db.settings.smsBankId || (db.banks[0] || {}).id);
    let n = 0;
    sel.forEach(r => {
      let bank = null;
      if (r.bank) bank = db.banks.find(b => (b.name || '').indexOf(r.bank) >= 0 || r.bank.indexOf(b.name || '') >= 0) || null;
      const bankId = bank ? bank.id : defaultBank;
      db.bankTx = db.bankTx || [];
      db.bankTx.push({ id: uid(), date: r.date, bankId, amount: r.amount, kind: r.dir === 'fee' ? 'fee' : r.dir,
        note: 'پیامک بانکی' + (r.bank ? ' — ' + r.bank : '') + (r.card ? ' — کارت ' + faDig(r.card) : '') + (r.dir === 'fee' ? ' — کارمزد' : '') });
      r.used = true; r.sel = false; n++;
      (db.smsSeen = db.smsSeen || []).push(r.h);
    });
    if (db.smsSeen.length > 800) db.smsSeen = db.smsSeen.slice(-800);
    save(); renderAll();
    toast(faDig(n) + ' سند به گردش بانکی اضافه شد ✅');
  }

  /* ============================================================
     ابزار مشترک: دانلود فایل، CSV، پیوست، چاپ با سربرگ
     ============================================================ */
  function downloadFile(name, content, mime) {
    const blob = new Blob([content], { type: mime || 'application/octet-stream' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }
  function fileViewModal(i) {
    const f = (FS.modalFiles || [])[i]; if (!f) return;
    openModal('<h3 class="mtitle">🖼 ' + esc(f.name) + '</h3><img src="' + f.dataUrl + '" style="max-width:100%;height:auto;border-radius:8px"><div class="factions"><button class="btn" data-act="close-modal">بستن</button></div>');
  }
  /* E-07 — سربرگ لوگودار روی همهٔ چاپ‌ها */
  const _appPrint = window.appPrint;
  window.appPrint = function (fname) {
    injectPrintHeader();
    _appPrint(fname);
  };
  const _pdfExport = window.pdfExport;
  window.pdfExport = function (fname) {
    injectPrintHeader();
    _pdfExport(fname);
  };
  const _imgExport = window.imgExport;
  window.imgExport = function (fname) {
    injectPrintHeader();
    _imgExport(fname);
  };
  function injectPrintHeader() {
    const p = db.settings.profile || {};
    const pa = $('#printArea'); if (!pa) return;
    const head = pa.querySelector('.phead');
    if (!head) return;
    if (p.logo && !head.querySelector('img')) {
      head.insertAdjacentHTML('afterbegin', '<img src="' + p.logo + '" style="width:54px;height:54px;object-fit:contain;border-radius:8px">');
    }
    if ((p.phone || p.address) && !head.dataset.contact) {
      const div = head.querySelector('div[style*="text-align:left"]');
      if (div) {
        div.dataset.contact = '1';
        const lines = [];
        if (p.phone) lines.push('📞 ' + p.phone);
        if (p.address) lines.push(p.address);
        if (p.economic) lines.push('کد اقتصادی: ' + p.economic);
        const sm = div.querySelector('small');
        if (sm) sm.innerHTML = sm.innerHTML + (sm.innerHTML ? '<br>' : '') + lines.join('<br>');
      }
    }
  }

  /* ============================================================
     A-05 — خروجی و ورود CSV
     ============================================================ */
  function csvExport(kind) {
    const sep = db.settings.csvSep || ',';
    let csv = '', name = '';
    if (kind === 'sales') {
      csv = C.toCSV(['شماره', 'تاریخ', 'مشتری', 'نوع', 'اقلام', 'مبلغ', 'تخفیف', 'سود', 'برچسب‌ها'],
        db.sales.map(s => [invNoStr(s.no, db.settings.invSeries), jFmt(s.date), s.customer || 'نقدی', s.type === 'cash' ? 'نقدی' : 'نسیه',
          s.items.map(i => i.name + '×' + i.qty).join(' | '), s.total, s.disc ? (s.disc.amt || (s.disc.pct + '%')) : 0,
          saleProfit(s) - retProfitLoss(s.id), (s.tags || []).join(' | ')]), sep);
      name = 'فاکتورهای-فروش';
    }
    if (kind === 'purchases') {
      csv = C.toCSV(['شماره', 'تاریخ', 'تأمین‌کننده', 'اقلام', 'نحوهٔ پرداخت', 'مبلغ'],
        db.purchases.map(p => [invNoStr(p.no, db.settings.purSeries), jFmt(p.date), p.supplier, p.items.map(i => i.name + '×' + i.qty).join(' | '), PAY_LABEL[p.pay] || p.pay, p.total]), sep);
      name = 'فاکتورهای-خرید';
    }
    if (kind === 'expenses') {
      csv = C.toCSV(['تاریخ', 'سرفصل', 'مبلغ', 'طرف حساب', 'نحوهٔ پرداخت', 'توضیح', 'برچسب‌ها'],
        db.expenses.map(e => [jFmt(e.date), e.cat, e.amount, e.party || '', PAY_LABEL[e.pay] || '', e.note || '', (e.tags || []).join(' | ')]), sep);
      name = 'هزینه‌ها';
    }
    if (kind === 'parties') {
      csv = C.toCSV(['طرف حساب', 'جمع بدهکار', 'جمع بستانکار', 'مانده', 'وضعیت'],
        allParties().map(n => { const l = ledgerOf(n); return [n, l.debit, l.credit, l.balance, l.balance > 0 ? 'به ما بدهکار' : l.balance < 0 ? 'ما بدهکاریم' : 'تسویه']; }), sep);
      name = 'گردش-طرف-حساب‌ها';
    }
    if (kind === 'cheques') {
      csv = C.toCSV(['نوع', 'طرف حساب', 'بانک', 'شماره', 'صیادی', 'تاریخ ثبت', 'سررسید', 'وضعیت', 'مبلغ'],
        db.cheques.map(c => [c.dir === 'in' ? 'دریافتی' : 'صادره', c.name, c.bank || '', c.no || '', c.sayadi || '', jFmt(c.date), jFmt(c.due), c.status, c.amount]), sep);
      name = 'دفتر-چک';
    }
    if (kind === 'products') {
      csv = C.toCSV(['نام', 'دسته', 'خرید', 'فروش', 'عمده', 'واحد', 'در بسته', 'حداقل', 'بارکد', 'موجودی'],
        db.products.map(p => [p.name, p.cat || '', p.buy, p.sell, p.sellWholesale || 0, p.unit || 'عدد', p.packQty || 0, p.min || 0, p.barcode || '', p.stock]), sep);
      name = 'کالاها';
    }
    downloadFile(name + '-' + today() + '.csv', csv, 'text/csv;charset=utf-8');
    db.settings.lastCsvExport = today();
    toast('خروجی CSV ساخته شد ✅ (در اکسل فارسی درست باز می‌شود)');
  }
  function csvImportModal(kind) {
    openModal('<h3 class="mtitle">⬆️ ورود CSV — ' + (kind === 'products' ? 'کالاها' : 'طرف حساب‌ها') + '</h3>'
      + '<p class="muted small">ستون‌ها: ' + (kind === 'products' ? 'نام، دسته، قیمت خرید، قیمت فروش، موجودی، واحد، حداقل، بارکد' : 'نام، عنوان، تلفن، آدرس') + ' — <button class="btn sm" data-act="x-csv-tpl" data-kind="' + kind + '">دریافت قالب نمونه</button></p>'
      + '<input type="file" id="csv-file" accept=".csv,text/csv">'
      + '<div id="csv-result"></div>'
      + '<div class="factions"><button class="btn" data-act="close-modal">انصراف</button><button class="btn primary" id="csv-go" disabled>ورود داده‌ها</button></div>');
    let parsed = null;
    $('#csv-file').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const sep = (rd.result.split('\n')[0].match(/;/g) || []).length > (rd.result.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
        parsed = C.csvParse(rd.result, sep).slice(1); /* هدر */
        const errs = [];
        const rows = parsed.map((r, ix) => {
          const name = (r[0] || '').trim();
          if (!name) { errs.push('سطر ' + faDig(ix + 2) + ': بدون نام'); return null; }
          if (kind === 'products') {
            const buy = C.csvNum(r[2]), sell = C.csvNum(r[3]);
            if (buy <= 0 || sell <= 0) { errs.push('سطر ' + faDig(ix + 2) + ' («' + name + '»): قیمت نامعتبر'); return null; }
            return { name, cat: (r[1] || '').trim(), buy, sell, stock: C.csvNum(r[4]), unit: (r[5] || 'عدد').trim(), min: C.csvNum(r[6]), barcode: (r[7] || '').trim() };
          }
          return { name, title: (r[1] || '').trim(), phone: (r[2] || '').trim(), address: (r[3] || '').trim() };
        }).filter(Boolean);
        parsed = { rows, errs };
        $('#csv-result').innerHTML = '<p>✔️ ' + faDig(rows.length) + ' سطر معتبر — ❌ ' + faDig(errs.length) + ' سطر خطا</p>'
          + (errs.length ? '<div class="list" style="max-height:150px;overflow:auto">' + errs.map(x => '<div class="tx minus"><span>' + esc(x) + '</span></div>').join('') + '</div>' : '');
        $('#csv-go').disabled = !rows.length;
      };
      rd.readAsText(f, 'utf-8');
    });
    $('#csv-go').onclick = () => {
      if (!parsed) return;
      let n = 0;
      parsed.rows.forEach(r => {
        if (kind === 'products') {
          db.products.push({ id: uid(), name: r.name, buy: r.buy, sell: r.sell, stock: r.stock, cat: r.cat, unit: r.unit || 'عدد', packQty: 0, min: r.min, barcode: r.barcode, sellWholesale: 0, discountable: true });
          if (r.cat && !db.productCats.includes(r.cat)) db.productCats.push(r.cat);
        } else {
          if (!db.parties.some(p => p.name === r.name)) db.parties.push({ id: uid(), name: r.name, title: r.title, phone: r.phone, address: r.address });
        }
        n++;
      });
      save(); closeModal(); renderAll();
      toast(faDig(n) + ' ردیف با موفقیت وارد شد ✅');
    };
  }

  /* ============================================================
     B-01 — دورهٔ مالی (پنل تنظیمات)
     ============================================================ */
  function fiscalPanelHtml() {
    const fys = db.fiscalYears || [];
    const cur = C.fyOf(today(), fys);
    return '<div class="panel" id="panel-fiscal"><h3>📅 دورهٔ مالی</h3>'
      + (fys.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>دوره</th><th>از</th><th>تا</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>'
        + fys.map(f => '<tr><td>' + esc(f.name) + '</td><td class="nowrap">' + faDate(f.start) + '</td><td class="nowrap">' + faDate(f.end) + '</td>'
          + '<td>' + (f.closed ? badge('gray', 'بسته') : badge('green', 'فعال')) + '</td>'
          + '<td class="nowrap">' + (!f.closed ? '<button class="btn sm" data-act="x-fy-close" data-id="' + f.id + '">🔒 بستن دوره و انتقال مانده</button>' : '') + '</td></tr>').join('')
        + '</tbody></table></div>' : '<p class="muted small">دورهٔ مالی تعریف نشده — برای حسابداری حرفه‌ای (انتقال مانده و قفل دوره) دورهٔ جاری را بسازید.</p>')
      + '<div style="margin-top:10px"><button class="btn primary" data-act="x-fy-new">＋ ساخت دورهٔ مالی جاری (' + faDig((C.isoToJal(today()) || {}).jy || '') + ')</button></div>'
      + (cur ? '<p class="muted small">دورهٔ فعال: ' + esc(cur.name) + ' — ثبت سند با تاریخ بیرون از دورهٔ بسته مجاز نیست.</p>' : '')
      + '</div>';
  }
  function fyNew() {
    const j = C.isoToJal(today());
    if (!j) return;
    const start = C.jalToIso(j.jy, 1, 1), end = C.jalToIso(j.jy, 12, C.jalMonthLen(j.jy, 12));
    if ((db.fiscalYears || []).some(f => f.start === start)) return toast('دورهٔ این سال از قبل تعریف شده است', 'err');
    db.fiscalYears.push({ id: uid(), name: 'سال ' + faDig(j.jy), start, end, closed: false });
    save(); renderSettings(); toast('دورهٔ مالی ' + faDig(j.jy) + ' ساخته شد ✅');
  }
  function fyClose(id) {
    const f = (db.fiscalYears || []).find(x => x.id === id); if (!f || f.closed) return;
    const snap = C.closingSnapshot(db, f);
    ask('دورهٔ «' + f.name + '» بسته شود؟ بعد از بستن، هیچ ثبت/ویرایشی در بازهٔ آن ممکن نیست و ماندهٔ طرف‌حساب‌ها و صندوق به دورهٔ بعد منتقل می‌شود.', () => {
      f.closed = true; f.closing = snap;
      /* ساخت دورهٔ بعد اگر نیست */
      const j = C.isoToJal(f.end);
      const njy = (j ? j.jy : 1405) + 1;
      let next = db.fiscalYears.find(x => x.start === C.jalToIso(njy, 1, 1));
      if (!next) {
        next = { id: uid(), name: 'سال ' + faDig(njy), start: C.jalToIso(njy, 1, 1), end: C.jalToIso(njy, 12, C.jalMonthLen(njy, 12)), closed: false, opening: snap };
        db.fiscalYears.push(next);
      } else next.opening = snap;
      takeSnapshot('manual'); /* پشتیبان قبل از رویداد مهم (A-02) */
      save(); renderSettings(); renderAll();
      toast('دوره بسته شد؛ سند افتتاحیهٔ دورهٔ بعد با ماندهٔ همان روز ساخته شد ✅');
    });
  }

  /* ============================================================
     A-02 — مدیریت پشتیبان‌ها + A-01 — پنل امنیت + E-07 پروفایل + E-03 تم
     ============================================================ */
  function settingsExtraPanels() {
    const el = $('#view-settings'); if (!el) return;
    const p = db.settings.profile || {};
    const pinOn = !!db.settings.pinRec;
    el.insertAdjacentHTML('beforeend',
      '<div class="panel" id="panel-currency"><h3>💱 واحد پول</h3>'
      + '<div class="seg">'
      + '<label class="segopt' + (CUR_KEY() === 'toman' ? ' on' : '') + '"><input type="radio" name="x-curr" value="toman"' + (CUR_KEY() === 'toman' ? ' checked' : '') + '>تومان</label>'
      + '<label class="segopt' + (CUR_KEY() === 'rial' ? ' on' : '') + '"><input type="radio" name="x-curr" value="rial"' + (CUR_KEY() === 'rial' ? ' checked' : '') + '>ریال</label></div>'
      + '<p class="muted small" style="margin-top:8px">همهٔ مبالغ با این واحد نمایش و ذخیره می‌شوند. با تغییر واحد، داده‌های فعلی یک‌جا تبدیل می‌شوند (پشتیبان خودکار). مثال: ' + fmt(25000) + ' ' + CUR() + '</p></div>'
      + '<div class="panel"><h3>🔐 امنیت</h3>'
      + '<p class="muted small" style="margin-top:0">' + (pinOn ? 'قفل PIN فعال است (قفل خودکار پس از ' + faDig(db.settings.lockMins) + ' دقیقه بی‌کاری).' : 'برنامه الان بدون قفل است؛ برای دادهٔ مالی، PIN بگذارید.') + '</p>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-act="x-pin-set">' + (pinOn ? 'تغییر/حذف PIN' : 'فعال‌سازی PIN') + '</button>'
      + '<button class="btn" data-act="x-lock-now">🔒 قفل کردن الان</button></div></div>'
      + '<div class="panel"><h3>💾 مدیریت نسخه‌های پشتیبان</h3>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-act="export">⬇️ دریافت فایل پشتیبان (JSON)</button>'
      + '<button class="btn" data-act="import">⬆️ بازیابی از فایل</button>'
      + '<button class="btn" data-act="x-snap-now">📸 نسخهٔ فوری</button>'
      + '<button class="btn" data-act="x-snap-list">♻️ بازیابی نسخهٔ خودکار</button></div>'
      + '<div class="divider">رمزنگاری‌شده (G-03) — برای ایمیل/حافظهٔ ابری امن</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" data-act="x-enc-export">🔐 دریافت پشتیبان رمزنگاری‌شده</button>'
      + '<button class="btn" data-act="x-enc-import">🔓 بازیابی پشتیبان رمزنگاری‌شده</button></div>'
      + '<p class="muted small" style="margin-top:8px">حجم فعلی داده: <b>' + fmt(JSON.stringify(db).length / 1024) + 'KB</b> — پشتیبان خودکار هر ۶ ساعت + بعد از رویدادهای مهم (بستن دوره، بازیابی) — ' + faDig(db.settings.snapKeep) + ' نسخهٔ آخر نگه داشته می‌شود. فایل رمزنگاری‌شده با AES-GCM و گذرواژهٔ خودتان قفل می‌شود؛ گذرواژه را فراموش نکنید — بازگشتی برای آن نیست.</p></div>'
      + catsPanelHtml()
      + fiscalPanelHtml()
      + '<div class="panel"><h3>🖨 مشخصات و سربرگ چاپ (E-07)</h3>'
      + '<form id="frm-profile"><div class="frow2"><div><label>تلفن</label><input type="text" id="pf-phone" value="' + esc(p.phone || '') + '"></div>'
      + '<div><label>کد اقتصادی (اختیاری)</label><input type="text" id="pf-eco" value="' + esc(p.economic || '') + '"></div></div>'
      + '<label>آدرس</label><input type="text" id="pf-addr" value="' + esc(p.address || '') + '">'
      + '<label>لوگو (روی همهٔ چاپ‌ها می‌آید)</label><input type="file" id="pf-logo" accept="image/*">'
      + (p.logo ? '<div style="margin:8px 0"><img src="' + p.logo + '" style="width:64px;border-radius:8px"> <button type="button" class="btn sm" data-act="x-logo-del">حذف لوگو</button></div>' : '')
      + '<label>قالب یادآوری بدهی (D-05)</label><input type="text" id="pf-smstpl" value="' + esc(db.settings.smsTpl || '') + '">'
      + '<div class="frow2"><div><label>جریمهٔ دیرکرد اقساط — درصد روزانه</label><input type="number" id="pf-penalty" step="0.05" min="0" value="' + (db.settings.penaltyRate || 0) + '"></div>'
      + '<div><label>قفل خودکار پس از (دقیقه — ۰=خاموش)</label><input type="number" id="pf-lockmin" min="0" value="' + (db.settings.lockMins || 0) + '"></div></div>'
      + '<div style="margin-top:10px"><button class="btn primary">ذخیرهٔ مشخصات و سربرگ</button></div></form></div>'
      + '<div class="panel"><h3>🎨 ظاهر (تم)</h3><div class="seg">'
      + [['dark', 'تیره'], ['light', 'روشن'], ['system', 'سیستم']].map(o => '<label class="segopt' + ((db.settings.theme || 'dark') === o[0] ? ' on' : '') + '"><input type="radio" name="x-theme" value="' + o[0] + '"' + ((db.settings.theme || 'dark') === o[0] ? ' checked' : '') + '>' + o[1] + '</label>').join('') + '</div>'
      + '<p class="muted small" style="margin-top:8px">چاپ همیشه روی زمینهٔ روشن انجام می‌شود.</p></div>'
      + '<div class="panel"><h3>⬇️/⬆️ خروجی و ورود CSV (A-05)</h3>'
      + '<div class="frow2"><div><label>جداکنندهٔ CSV</label><select id="csv-sep"><option value=","' + ((db.settings.csvSep || ',') === ',' ? ' selected' : '') + '>کاما (,)</option><option value=";"' + ((db.settings.csvSep || ',') === ';' ? ' selected' : '') + '>نقطه‌ویرگول (;)</option></select></div></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'
      + '<button class="btn" data-act="x-csv" data-kind="sales">📊 فروش</button>'
      + '<button class="btn" data-act="x-csv" data-kind="purchases">🛍 خرید</button>'
      + '<button class="btn" data-act="x-csv" data-kind="expenses">💸 هزینه</button>'
      + '<button class="btn" data-act="x-csv" data-kind="parties">🤝 گردش طرف‌حساب</button>'
      + '<button class="btn" data-act="x-csv" data-kind="cheques">📝 چک</button>'
      + '<button class="btn" data-act="x-csv" data-kind="products">📦 کالاها</button></div>'
      + '<div class="divider">ورود دسته‌ای</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="x-csvimp" data-kind="products">⬆️ ورود کالاها از CSV</button>'
      + '<button class="btn" data-act="x-csvimp" data-kind="parties">⬆️ ورود طرف‌حساب‌ها از CSV</button></div>'
      + '<p class="muted small" style="margin-top:8px">خروجی با BOM فارسی است؛ مبالغ هزارگان‌دار هم درست تفسیر می‌شوند. ورود با گزارش خطای سطرها انجام می‌شود.</p></div>'
      + '<div class="panel"><h3>🔔 یادآورها (D-03)</h3>'
      + '<label><input type="checkbox" id="x-remind-toggle"' + (db.settings.remindNotify ? ' checked' : '') + '> اعلان یادآور چک و قسط (در مرورگر با اجازهٔ شما)</label>'
      + '<p class="muted small">در نسخهٔ نصبی اندروید، یادآورها با پل بومی زمان‌بندی می‌شوند. خلاصهٔ یادآورها در «آمار» هم می‌آید.</p></div>'
      + '<div class="panel"><h3>🗑 سطل زباله</h3><button class="btn" data-act="x-open-trash">مشاهده و بازگردانی سندهای حذف‌شده</button></div>'
      + '<div class="panel"><h3>📖 راهنما</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="x-open-help">راهنما و پرسش‌های متداول</button><button class="btn" data-act="x-intro-replay">🎬 دموی راهنمای برنامه</button></div></div>'
      + '<div class="panel"><h3>🧩 چیدمان منو (E-02)</h3><p class="muted small" style="margin-top:0">آیتم‌های منوی کنار را می‌توانید پنهان کنید؛ از منوی کشویی همیشه در دسترس‌اند.</p>'
      + navPrefsHtml() + '</div>'
      + '<div class="panel"><h3>🔑 فعال‌سازی دستگاه‌ها (K-01)</h3>'
      + '<p class="muted small" style="margin-top:0">هر گوشی برای اجرای برنامه به یک «کد فعال‌سازی» جداگانه نیاز دارد که فقط با کلیدسازِ شما ساخته می‌شود — کد دستگاه مشتری را بگیرید، کد فعال‌سازی را بسازید و بفرستید. فعال‌سازی با بکاپ/بازیابی هم به گوشی دیگر منتقل نمی‌شود.</p>'
      + '<button class="btn" data-act="x-hd-keygen">🔑 کلیدساز کد فعال‌سازی</button></div>');
    /* فرم پروفایل */
    $('#frm-profile').addEventListener('submit', e => {
      e.preventDefault();
      db.settings.profile = {
        phone: $('#pf-phone').value.trim(), address: $('#pf-addr').value.trim(), economic: $('#pf-eco').value.trim(),
        logo: (db.settings.profile || {}).logo || ''
      };
      db.settings.smsTpl = $('#pf-smstpl').value.trim() || db.settings.smsTpl;
      db.settings.penaltyRate = +toEn($('#pf-penalty').value) || 0;
      db.settings.lockMins = Math.max(0, Math.floor(+toEn($('#pf-lockmin').value) || 0));
      save(); toast('مشخصات و سربرگ چاپ ذخیره شد ✅');
    });
    $('#pf-logo').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      compressImage(f, url => {
        const small = document.createElement('canvas');
        const img = new Image();
        img.onload = () => {
          small.width = 128; small.height = Math.round(128 * img.height / img.width);
          small.getContext('2d').drawImage(img, 0, 0, small.width, small.height);
          db.settings.profile = db.settings.profile || {};
          db.settings.profile.logo = small.toDataURL('image/png');
          save(); renderSettings(); toast('لوگو ذخیره شد ✅');
        };
        img.src = url;
      });
    });
    $('#x-remind-toggle').addEventListener('change', e => {
      db.settings.remindNotify = e.target.checked;
      if (e.target.checked && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
      save(); toast(e.target.checked ? 'یادآورها فعال شد' : 'یادآورها خاموش شد');
    });
    /* تم */
    $$('#view-settings input[name="x-theme"]').forEach(r => r.addEventListener('change', () => {
      db.settings.theme = r.value; applyTheme(); save(); toast('تم تغییر کرد');
    }));
    /* واحد پول (R-01) — تغییر با تبدیل یک‌جای داده‌ها */
    $$('#view-settings input[name="x-curr"]').forEach(r => r.addEventListener('change', () => switchCurrency(r.value)));
    const sep = $('#csv-sep');
    if (sep) sep.addEventListener('change', () => { db.settings.csvSep = sep.value; save(); });
  }
  function applyTheme() {
    const t = db.settings.theme || 'dark';
    document.body.classList.toggle('theme-light', t === 'light' || (t === 'system' && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches));
  }
  /* E-02 — پنهان/نمایان آیتم‌های منوی کنار */
  function navPrefsHtml() {
    const hidden = db.settings.navHidden || [];
    const views = [...new Set($$('#sidebar [data-view]').map(b => b.dataset.view))];
    const label = { dashboard: 'خانه', sales: 'ثبت فروش', purchases: 'ثبت خرید', retsales: 'برگشت فروش', retpurchases: 'برگشت خرید', expenses: 'هزینه', products: 'کالاها', parties: 'طرف حساب‌ها', finance: 'دریافت و پرداخت', banks: 'بانک‌ها', bankledger: 'دفتر معین بانک', cheques: 'چک‌ها', settings: 'تنظیمات', stats: 'آمار' };
    return '<div class="chips">' + views.map(v => '<label class="chip"><input type="checkbox" data-navview="' + v + '"' + (hidden.includes(v) ? '' : ' checked') + '> ' + esc(label[v] || v) + '</label>').join(' ') + '</div>'
      + '<button class="btn sm" data-act="x-nav-reset">بازنشانی پیش‌فرض</button>';
  }
  function applyNavPrefs() {
    const hidden = db.settings.navHidden || [];
    $$('#sidebar [data-view]').forEach(b => { b.style.display = hidden.includes(b.dataset.view) ? 'none' : ''; });
  }
  document.addEventListener('change', e => {
    const v = e.target.dataset && e.target.dataset.navview;
    if (!v) return;
    const hidden = db.settings.navHidden || [];
    const i = hidden.indexOf(v);
    if (e.target.checked && i >= 0) hidden.splice(i, 1);
    if (!e.target.checked && i < 0) hidden.push(v);
    db.settings.navHidden = hidden;
    save(); applyNavPrefs();
  });
  const _applyPrefs = window.applyPrefs;
  window.applyPrefs = function () { _applyPrefs(); applyTheme(); };

  function pinSetModal() {
    const pinOn = !!db.settings.pinRec;
    if (pinOn) {
      ask('PIN فعلی حذف شود؟ (قفل برنامه برداشته می‌شود)', () => { db.settings.pinRec = null; save(); renderSettings(); toast('PIN حذف شد'); });
      return;
    }
    openModal('<h3 class="mtitle">🔐 فعال‌سازی PIN</h3><form id="frm-pin">'
      + '<label>PIN (۴ تا ۶ رقم)</label><input type="text" id="pin1" inputmode="numeric" maxlength="6">'
      + '<label>تکرار PIN</label><input type="text" id="pin2" inputmode="numeric" maxlength="6">'
      + '<label>سوال امنیتی (برای بازیابی PIN فراموش‌شده)</label><input type="text" id="pin-q" value="نام فروشگاه شماست؟">'
      + '<label>پاسخ</label><input type="text" id="pin-a" placeholder="پاسخی که یادتان می‌ماند">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">فعال‌سازی</button></div></form>');
    $('#frm-pin').onsubmit = ev => {
      ev.preventDefault();
      const p1 = toEn($('#pin1').value).replace(/\D/g, ''), p2 = toEn($('#pin2').value).replace(/\D/g, '');
      const q = $('#pin-q').value.trim(), a = $('#pin-a').value.trim();
      if (p1.length < 4 || p1.length > 6) return toast('PIN باید ۴ تا ۶ رقم باشد', 'err');
      if (p1 !== p2) return toast('تکرار PIN یکی نیست', 'err');
      if (!q || !a) return toast('سوال و پاسخ امنیتی برای بازیابی لازم است', 'err');
      db.settings.pinRec = C.pinSet(p1);
      db.settings.pinQRec = { question: q, salt: 'rec', answerHash: C.sha256hex('rec:' + a.toLowerCase()) };
      save(); closeModal(); renderSettings();
      toast('قفل PIN فعال شد ✅ (بعد از ' + faDig(db.settings.lockMins) + ' دقیقه بی‌کاری قفل می‌شود)');
    };
  }
  /* مدیریت پشتیبان‌ها */
  function snapListModal() {
    snapIndexGet().then(list => {
      const ls = lsSnapsGet();
      const merged = [...new Set([...(list || []).map(x => x.ts), ...ls.map(x => x.ts)])].sort((a, b) => b - a);
      const rows = merged.map(ts => {
        const meta = (list || []).find(x => x.ts === ts) || ls.find(x => x.ts === ts) || {};
        return '<tr><td class="nowrap">' + faDig(new Date(ts).toLocaleString('fa-IR')) + '</td><td>' + badge(meta.kind === 'manual' ? 'green' : 'blue', meta.kind === 'manual' ? 'دستی' : 'خودکار') + '</td>'
          + '<td class="nowrap">' + fmt(meta.docs || 0) + ' سند</td><td class="nowrap">' + fmt(Math.round((meta.size || 0) / 1024)) + 'KB</td>'
          + '<td class="nowrap"><button class="btn sm primary" data-act="x-snap-restore" data-ts="' + ts + '">بازیابی</button>'
          + '<button class="btn sm" data-act="x-snap-dl" data-ts="' + ts + '">دانلود</button>'
          + '<button class="ibtn" data-act="x-snap-del" data-ts="' + ts + '">🗑</button></td></tr>';
      });
      openModal('<h3 class="mtitle">♻️ نسخه‌های پشتیبان خودکار</h3>' + tbl(['زمان', 'نوع', 'حجم داده', 'اندازه', 'عملیات'], rows)
        + '<p class="muted small">بازیابی با تأیید دومرحله‌ای انجام می‌شود و دادهٔ فعلی جایگزین می‌گردد.</p>'
        + '<div class="factions"><button class="btn" data-act="close-modal">بستن</button></div>');
    });
  }

  /* پشتیبان رمزنگاری‌شده (فاز ۷ — پایهٔ G-03): AES-GCM با گذرواژهٔ کاربر */
  function encExportModal() {
    openModal('<h3 class="mtitle">🔐 پشتیبان رمزنگاری‌شده</h3><form id="frm-enc">'
      + '<p class="muted small">کل داده با AES-GCM ۲۵۶ و گذرواژهٔ شما قفل می‌شود؛ فایل را می‌توانید در ایمیل یا حافظهٔ ابری نگه دارید. گذرواژه را جای امنی یادداشت کنید — هیچ راه بازیابی دیگری نیست.</p>'
      + '<label>گذرواژه (حداقل ۸ نویسه)</label><input type="text" id="enc-p1" autocomplete="new-password">'
      + '<label>تکرار گذرواژه</label><input type="text" id="enc-p2" autocomplete="new-password">'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">ساخت فایل رمزنگاری‌شده</button></div></form>');
    $('#frm-enc').onsubmit = ev => {
      ev.preventDefault();
      const p1 = $('#enc-p1').value, p2 = $('#enc-p2').value;
      if (p1.length < 8) return toast('گذرواژه باید حداقل ۸ نویسه باشد', 'err');
      if (p1 !== p2) return toast('تکرار گذرواژه یکی نیست', 'err');
      toast('در حال رمزنگاری…');
      C.encBackup(JSON.stringify(db), p1).then(blob => {
        db.settings.lastManualBackupTs = Date.now(); save();
        downloadFile('hesabdar-encrypted-' + today() + '.hesabenc', blob, 'text/plain;charset=utf-8');
        closeModal();
        toast('فایل رمزنگاری‌شده ساخته شد ✅ فقط با گذرواژهٔ شما باز می‌شود');
      }).catch(e => toast('رمزنگاری ممکن نشد: ' + (e.message || ''), 'err'));
    };
  }
  function encImportModal() {
    openModal('<h3 class="mtitle">🔓 بازیابی پشتیبان رمزنگاری‌شده</h3><form id="frm-encimp">'
      + '<label>فایل .hesabenc</label><input type="file" id="enc-file" accept=".hesabenc,text/plain">'
      + '<label>گذرواژهٔ همان فایل</label><input type="text" id="enc-pass" autocomplete="off">'
      + '<div id="enc-info"></div>'
      + '<div class="factions"><button type="button" class="btn" data-act="close-modal">انصراف</button><button class="btn primary">رمزگشایی و بازیابی</button></div></form>');
    let plain = null;
    $('#frm-encimp').onsubmit = ev => {
      ev.preventDefault();
      const f2 = $('#enc-file').files[0], pass = $('#enc-pass').value;
      if (!f2) return toast('اول فایل را انتخاب کنید', 'err');
      if (!pass) return toast('گذرواژه را وارد کنید', 'err');
      const rd = new FileReader();
      rd.onload = () => {
        toast('در حال رمزگشایی…');
        C.decBackup(String(rd.result), pass).then(txt => {
          plain = JSON.parse(txt);
          const counts = 'فروش: ' + fmt((plain.sales || []).length) + ' — خرید: ' + fmt((plain.purchases || []).length)
            + ' — کالا: ' + fmt((plain.products || []).length) + ' — طرف‌حساب: ' + fmt((plain.parties || []).length);
          $('#enc-info').innerHTML = '<div class="panel" style="padding:8px"><b class="small">✅ رمزگشایی موفق</b><br><span class="small muted">' + esc(counts) + '</span></div>';
          ask('این پشتیبان جایگزین دادهٔ فعلی شود؟ (' + counts + ')', () => {
            db = plain; window.migrate(); applyPrefs(); save(); showView('dashboard');
            toast('بازیابی پشتیبان رمزنگاری‌شده انجام شد ✅');
          });
        }).catch(e => toast('رمزگشایی نشد: ' + (e.message || 'گذرواژه یا فایل اشتباه است'), 'err'));
      };
      rd.readAsText(f2, 'utf-8');
    };
  }

  /* ============================================================
     D-03 — یادآورها + پل بومی + E-04 جستجوی سراسری + D-05 یادآوری بدهی
     ============================================================ */
  function bootReminders() {
    pushNativeReminders(); /* پل بومی یادآور — فهرست تازه حتی قبل از اولین ذخیره به پوسته برسد */
    const r = C.reminders(db, today(), [1, 3, 7]);
    const overdueCheq = r.cheques.filter(c => c.overdue && c.dir === 'out');
    const overdueInst = r.installments.filter(i => i.overdue);
    if (overdueCheq.length + overdueInst.length > 0) {
      toast('⚠️ ' + faDig(overdueCheq.length + overdueInst.length) + ' مورد سررسیدگذشته دارید — در آمار/چک‌ها ببینید', 'err');
    }
    /* اعلان PWA */
    if (db.settings.remindNotify && 'Notification' in window && Notification.permission === 'granted') {
      const items = r.cheques.filter(c => !c.overdue && c.days <= 3).concat(r.installments.filter(i => !i.overdue && i.days <= 3));
      if (items.length) {
        try {
          new Notification('حسابدار: ' + items.length + ' سررسید نزدیک', { body: items.slice(0, 3).map(i => i.name || ('قسط ' + i.no)).join('، ') });
        } catch (e) {}
      }
    }
  }
  function pushNativeReminders() {
    if (!(window.HesabAndroid && window.HesabAndroid.scheduleReminders)) return;
    try {
      const r = C.reminders(db, today(), [1, 3, 7]);
      window.HesabAndroid.scheduleReminders(JSON.stringify({
        cheques: r.cheques.map(c => ({ due: c.due, name: c.name, amount: c.amount, dir: c.dir, overdue: !!c.overdue })),
        installments: r.installments.map(i => ({ due: i.due, amount: i.amount, party: i.party, overdue: i.overdue, loanId: i.loanId, no: i.no }))
      }));
    } catch (e) {}
  }
  function remindersPanelHtml() {
    const r = C.reminders(db, today(), [1, 3, 7]);
    const box = (title, arr, fmtRow) => '<div class="panel"><h3>' + title + '</h3>' + (arr.length ? '<div class="list">' + arr.map(fmtRow).join('') + '</div>' : empty('موردی نیست ✅')) + '</div>';
    return box('📝 چک‌های نزدیک/معوق', r.cheques, c => '<div class="tx"><span>' + (c.dir === 'in' ? '📥 دریافت چک' : '📤 چک صادره') + ' — ' + esc(c.name) + '<small>' + faDate(c.due) + '</small></span><b class="' + (c.overdue ? 'minus' : '') + '">' + (c.overdue ? 'گذشته' : faDig(c.days) + ' روز مانده') + ' — ' + fmt(c.amount) + '</b></div>')
      + box('⏰ اقساط نزدیک/معوق', r.installments, i => '<div class="tx"><span>💳 قسط ' + faDig(i.no) + ' — ' + esc(i.party || 'وام') + '<small>' + faDate(i.due) + '</small></span><b class="' + (i.overdue ? 'minus' : '') + '">' + (i.overdue ? 'معوق — ' + fmt(i.penalty || 0) + ' جریمه' : faDig(i.days) + ' روز مانده') + ' — ' + fmt(i.amount) + '</b></div>')
      + box('🎯 بودجهٔ نزدیک به سقف', r.budgets, b => '<div class="tx"><span>' + esc(b.cat) + '</span><b class="minus">' + faDig(b.pct) + '٪ مصرف (' + fmt(b.used) + ' از ' + fmt(b.amount) + ')</b></div>');
  }
  /* wrap آمارها: یادآورها + هشدار پشتیبان + هشدار موجودی هوشمند */
  const _renderStats = window.renderStats;
  window.renderStats = function () {
    _renderStats();
    const el = $('#view-stats'); if (!el) return;
    const low = C.stockStatus(db.products);
    el.insertAdjacentHTML('beforeend', remindersPanelHtml()
      + '<div class="grid2"><div class="panel"><h3>⚠️ هشدار موجودی هوشمند (C-03)</h3>'
      + (low.zero.length + low.low.length ? '<div class="list">'
        + low.zero.map(p => '<div class="tx"><span>🔴 ' + esc(p.name) + ' — تمام شده</span><span class="nowrap"><button class="btn sm primary" data-act="x-buy-this" data-id="' + p.id + '">ثبت خرید</button></span></div>').join('')
        + low.low.map(p => '<div class="tx"><span>🟠 ' + esc(p.name) + ' — ' + fmt(p.stock) + ' از حداقل ' + fmt(p.min) + '</span><span class="nowrap"><button class="btn sm primary" data-act="x-buy-this" data-id="' + p.id + '">ثبت خرید</button></span></div>').join('')
        + '</div>' : empty('موجودی همهٔ کالاها سالم ✅')) + '</div>'
      + '<div class="panel"><h3>💾 وضعیت پشتیبان (A-02)</h3><p class="muted small">آخرین نسخهٔ خودکار: '
      + (db.settings.lastAutoSnapTs ? faDig(new Date(+db.settings.lastAutoSnapTs).toLocaleString('fa-IR')) : '—')
      + '</p><button class="btn primary" data-act="x-snap-now">📸 نسخهٔ پشتیبان فوری</button></div></div>');
  };
  /* E-04 — جستجوی سراسری */
  function searchOpen() {
    openModal('<h3 class="mtitle">🔍 جستجوی سراسری</h3>'
      + '<input type="text" id="x-search" placeholder="نام کالا، مشتری، شمارهٔ سند، شمارهٔ چک یا مبلغ…" autocomplete="off">'
      + '<div id="x-search-res" style="margin-top:12px;max-height:50vh;overflow:auto"></div>');
    $('#x-search').focus();
    $('#x-search').addEventListener('input', () => {
      const q = $('#x-search').value.trim();
      const box = $('#x-search-res');
      if (q.length < 1) { box.innerHTML = ''; return; }
      const r = C.searchAll(db, q, 8);
      const sect = (title, items, mk) => items.length ? '<div class="panel" style="padding:8px 10px"><b class="small">' + title + '</b><div class="list">' + items.map(mk).join('') + '</div></div>' : '';
      box.innerHTML = (r.products.length + r.parties.length + r.docs.length + r.cheques.length ? '' : '<p class="muted small">چیزی پیدا نشد.</p>')
        + sect('📦 کالا', r.products, i => '<div class="tx" data-act="x-search-go" data-view="products"><span>' + esc(i.name) + '<small>' + esc(i.sub) + '</small></span></div>')
        + sect('🤝 طرف حساب', r.parties, i => '<div class="tx" data-act="x-search-go" data-view="parties" data-name="' + esc(i.name) + '"><span>' + esc(i.name) + '<small>' + esc(i.sub) + '</small></span></div>')
        + sect('📄 اسناد', r.docs, i => '<div class="tx" data-act="x-search-go" data-view="' + i.view + '" data-id="' + i.id + '"><span>' + esc(i.name) + '<small>' + esc(i.sub) + '</small></span></div>')
        + sect('📝 چک', r.cheques, i => '<div class="tx" data-act="x-search-go" data-view="cheques"><span>' + esc(i.name) + '<small>' + esc(i.sub) + '</small></span></div>');
    });
  }
  /* D-05 — یادآوری بدهی در ریز معین */
  const _renderLedger = window.renderLedger;
  window.renderLedger = function () {
    _renderLedger();
    const el = $('#view-ledger'); if (!el || !ledgerName) return;
    const bal = ledgerOf(ledgerName).balance;
    if (bal <= 0) return;
    const reg = (db.parties || []).find(p => p.name === ledgerName);
    const phone = reg && reg.phone ? reg.phone.replace(/^0/, '+98') : '';
    const txt = C.debtTemplateFill(db.settings.smsTpl || '', { name: ledgerName, amount: bal, shop: db.settings.shopName || '', unit: CUR() });
    const wa = phone ? 'https://wa.me/' + phone.replace(/\+/g, '') + '?text=' + encodeURIComponent(txt) : 'https://wa.me/?text=' + encodeURIComponent(txt);
    const sms = phone ? 'sms:' + phone + '?body=' + encodeURIComponent(txt) : 'sms:?body=' + encodeURIComponent(txt);
    el.insertAdjacentHTML('beforeend', '<div class="panel"><h3>📤 یادآوری بدهی (D-05)</h3>'
      + '<p class="muted small">ماندهٔ بدهی: <b>' + money(bal) + '</b> — متن آماده با قالب تنظیمات: </p>'
      + '<div class="panel" style="padding:8px"><span class="small">' + esc(txt) + '</span></div>'
      + '<div class="frow2"><div><label>تلفن (اگر ثبت نشده)</label><input type="text" id="debt-phone" value="' + esc(phone) + '" placeholder="09xxxxxxxxx"></div></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'
      + '<button class="btn primary" data-act="x-debt-wa">💬 واتساپ</button>'
      + '<button class="btn" data-act="x-debt-sms">✉️ پیامک</button>'
      + '<button class="btn" data-act="x-debt-copy">📋 کپی متن</button></div></div>');
  };

  /* ============================================================
     رندرهای ثبت‌شده در dispatch
     ============================================================ */
  const FS_RENDER = {
    journal: renderJournal, balsheet: renderBalsheet, pl: renderPl, banksms: renderBanksms, turnover: renderTurnover,
    loans: renderLoans, budgets: renderBudgets, orders: renderOrders, tags: renderTags,
    warehouse: renderWarehouse, trash: renderTrash, help: renderHelp
  };
  /* تنظیمات: پنل‌های افزوده بعد از پنل‌های اصلی */
  const _renderSettings = window.renderSettings;
  window.renderSettings = function () {
    _renderSettings();
    settingsExtraPanels();
    applySettingsFocus(); /* R-03 — اعمال حالت تمرکز پس از رندر کامل پنل‌ها */
  };
  /* خروجی JSON دستی: زمان آخرین پشتیبان دستی + پشتیبان رویداد مهم */
  const _exportJSON = window.exportJSON;
  window.exportJSON = function () {
    const doExport = () => { db.settings.lastManualBackupTs = Date.now(); takeSnapshot('manual'); _exportJSON(); };
    /* الزام بخش ۸-۵ برنامهٔ عملیاتی: هشدار «دادهٔ بزرگ» پیش از خروجی JSON */
    const size = JSON.stringify(db).length;
    if (size > 4 * 1024 * 1024) {
      ask('حجم دادهٔ شما ' + fmt(size / 1048576) + ' مگابایت است؛ فایل پشتیبان بزرگ می‌شود و پیوست‌ها هم در آن هستند. ادامه می‌دهید؟', doExport);
      return;
    }
    doExport();
  };

  /* ---------- ناوبری: گروه‌های کشویی + نوار کناری ---------- */
  function registerNav() {
    /* گروه گزارش‌ها */
    NAV_GROUPS[2].items.push(
      { v: 'journal', l: 'دفتر روزنامه', ic: '📔' },
      { v: 'balsheet', l: 'ترازنامه', ic: '⚖️' },
      { v: 'pl', l: 'سود و زیان', ic: '💹' },
      { v: 'banksms', l: 'پیامک بانکی', ic: '📨' },
      { v: 'turnover', l: 'گردش کالا', ic: '🔄' },
      { v: 'tags', l: 'گزارش برچسب‌ها', ic: '🏷' },
      { v: 'bankledger', l: 'دفتر معین بانک', ic: '🏦' });
    /* عملیات مالی: اقساط و بودجه */
    NAV_GROUPS[1].items.push({ v: 'loans', l: 'اقساط و وام‌ها', ic: '💳' });
    NAV_GROUPS[0].items.push({ v: 'orders', l: 'سفارش‌ها', ic: '📋' });
    /* گروه جدید مدیریت */
    NAV_GROUPS.push({
      label: 'مدیریت', ic: '🗂', items: [
        { v: 'budgets', l: 'بودجه', ic: '🎯' },
        { v: 'warehouse', l: 'انبارها', ic: '🏬' },
        { v: 'trash', l: 'سطل زباله', ic: '🗑' },
        { v: 'help', l: 'راهنما', ic: '📖' }]
    });
    DRAWERS.ops.groups = [SETUP_GROUP, NAV_GROUPS[0], NAV_GROUPS[1]]; /* R-03 — عملیات اولیه در ابتدای منو */
    DRAWERS.reports.groups = [SETUP_GROUP, NAV_GROUPS[2], NAV_GROUPS[NAV_GROUPS.length - 1]];
    /* دکمهٔ جستجو در نوار بالا (E-04) */
    const tb = document.querySelector('.topbar');
    if (tb && !$('#x-searchbtn')) {
      const b = document.createElement('button');
      b.id = 'x-searchbtn'; b.className = 'backbtn'; b.title = 'جستجوی سراسری (Ctrl+K)';
      b.textContent = '🔍';
      b.onclick = searchOpen;
      tb.insertBefore(b, tb.firstChild);
    }
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchOpen(); }
    });
  }

  /* ============================================================
     dispatch رویدادهای افزونه (click / change / submit)
     ============================================================ */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    const A = {
      /* ناوبری افزوده */
      'navsub': () => { /* مال کد اصلی است ولی برای نماهای ما هم می‌آید */ },
      /* دفتر روزنامه */
      'x-journal-apply': () => {
        FS.jfilters.from = ($('#jf-from') || {}).dataset ? ($('#jf-from').dataset.iso || '') : FS.jfilters.from;
        FS.jfilters.to = ($('#jf-to') || {}).dataset ? ($('#jf-to').dataset.iso || '') : FS.jfilters.to;
        FS.jfilters.type = ($('#jf-type') || {}).value || 'all';
        FS.jfilters.party = ($('#jf-party') || {}).value || '';
        FS.jfilters.q = ($('#jf-q') || {}).value || '';
        FS.jfilters.min = ($('#jf-min') || {}).value || '';
        FS.jfilters.max = ($('#jf-max') || {}).value || '';
        FS.journalPage = 120; renderJournal();
      },
      'x-journal-more': () => { FS.journalPage += 120; renderJournal(); },
      'x-journal-csv': journalCsv,
      'x-journal-print': journalPrint,
      'x-journal-pdf': () => { journalPrint(); pdfExport('دفتر-روزنامه'); },
      /* ترازنامه */
      'x-bs-print': bsPrint,
      'x-bs-pdf': () => { bsPrint(); pdfExport('ترازنامه'); },
      'x-bs-jpg': () => { bsPrint(); imgExport('ترازنامه'); },
      /* سود و زیان */
      'x-pl-print': plPrint,
      'x-pl-pdf': () => { plPrint(); pdfExport('سود-و-زیان'); },
      'x-income-new': incomeModal,
      'x-income-del': () => { db.miscIncome = (db.miscIncome || []).filter(m => m.id !== t.dataset.id); save(); renderPl(); toast('درآمد حذف شد'); },
      /* گردش کالا */
      'x-to-print': toPrint,
      'x-to-csv': () => {
        const from = FS.toRange.from || C.addJalMonths(today(), -1), to = FS.toRange.to || today();
        const rep = C.turnoverReport(db, from, to);
        downloadFile('گردش-کالا-' + today() + '.csv', C.toCSV(['کالا', 'افتتاحیه', 'ورود', 'خروج', 'مانده', 'فروش', 'حاشیهٔ سود'], rep.map(r => [r.name, r.opening, r.inQty, r.outQty, r.balance, r.soldQty, r.margin]), db.settings.csvSep), 'text/csv;charset=utf-8');
        toast('خروجی CSV ساخته شد ✅');
      },
      'x-kardex': () => kardexModal(t.dataset.id),
      'x-kd-align': () => {
        const pid = t.dataset.pid || kardexPid();
        const res = C.alignStockOpening(db, pid);
        save();
        kardexModal(pid, ($('#kd-from') || {}).dataset ? $('#kd-from').dataset.iso : '', ($('#kd-to') || {}).dataset ? $('#kd-to').dataset.iso : '');
        toast('هم‌تراز شد ✅ (اختلاف ' + fmt(res.diff) + ' با سند اصلاح افتتاحیه ثبت شد)');
      },
      'x-kd-adjust': () => adjustModal(kardexPid()),
      'x-kd-open': () => openingModal(kardexPid()),
      'x-lowstock': lowStockModal,
      'x-buy-this': () => {
        const pid = t.dataset.id;
        closeModal(); showView('purchases');
        setTimeout(() => {
          purchaseModal();
          const sel = $('#pu-prod');
          if (sel && pid) { sel.value = pid; fillBuy(); }
        }, 60);
      },
      'x-turnover': () => showView('turnover'),
      /* وام */
      'x-loan-new': loanModal,
      'x-loan-edit': () => loanModal(t.dataset.id),
      'x-loan-pay': () => { const l = (db.loans || []).find(x => x.id === t.dataset.id); const nxt = (l.installments || []).find(i => !i.paid); if (nxt) payInstallment(l.id, nxt.no); },
      'x-inst-pay': () => payInstallment(t.dataset.id, t.dataset.no),
      'x-loan-settle-all': () => settleAll(t.dataset.id),
      'x-loan-print': () => loanPrint(t.dataset.id),
      'x-loan-del': () => {
        const l = (db.loans || []).find(x => x.id === t.dataset.id);
        const rem = l ? C.loanRemaining(l) : 0;
        ask('این وام حذف شود؟' + (rem ? ' ماندهٔ ' + money(rem) + ' دارد.' : ''), () => { db.loans = db.loans.filter(x => x.id !== t.dataset.id); save(); renderLoans(); toast('وام حذف شد'); });
      },
      /* بودجه */
      'x-budget-new': budgetModal,
      'x-budget-print': budgetPrint,
      /* سفارش */
      'x-order-new': orderModal,
      'x-order-add': () => {
        const p = db.products.find(x => x.id === ($('#od-prod') || {}).value);
        const qty = Math.floor(+toEn(($('#od-qty') || {}).value) || 0);
        if (!p || qty < 1) return toast('کالا و تعداد را درست انتخاب کنید', 'err');
        FS.orderCart.push({ pid: p.id, name: p.name, qty, price: p.sell, cost: p.buy, uScale: 1, uName: p.unit || 'عدد' });
        renderOrderCart();
      },
      'x-order-rm': () => { FS.orderCart.splice(+t.dataset.i, 1); renderOrderCart(); },
      'x-order-convert': () => convertOrder(t.dataset.id),
      'x-order-cancel': () => { const o = (db.orders || []).find(x => x.id === t.dataset.id); if (o) { o.status = 'canceled'; save(); renderOrders(); toast('سفارش لغو شد — رزرو آزاد شد'); } },
      'x-order-print': () => orderPrint(t.dataset.id),
      'x-order-del': () => ask('این سفارش حذف شود؟', () => { db.orders = db.orders.filter(x => x.id !== t.dataset.id); save(); renderOrders(); toast('سفارش حذف شد'); }),
      /* انبار */
      'x-wh-new': whModal,
      'x-wh-del': () => { db.warehouses = db.warehouses.filter(w => w.id !== t.dataset.id); save(); renderWarehouse(); toast('انبار حذف شد'); },
      'x-transfer-new': transferModal,
      /* سطل زباله */
      'x-open-trash': () => showView('trash'),
      'x-trash-restore': () => { restoreTrash(t.dataset.type, t.dataset.id); save(); renderTrash(); toast('سند بازگردانی شد ✅'); },
      'x-trash-purge': () => ask('حذف همیشگی؟ این کار برگشت‌پذیر نیست.', () => { purgeTrash(t.dataset.type, t.dataset.id); save(); renderTrash(); toast('برای همیشه حذف شد'); }),
      /* سرفصل‌ها و برچسب‌ها */
      'x-cat-add': () => {
        const kind = t.dataset.kind;
        const id = { expense: 'cat-exp-new', income: 'cat-inc-new', product: 'cat-prod-new', tag: 'cat-tag-new' }[kind];
        addCat(kind, ($('#' + id) || {}).value || '');
      },
      'x-cat-del': () => {
        const name = t.dataset.name;
        const used = db.expenses.some(e => e.cat === name || (e.lines || []).some(l => l.cat === name));
        if (used) return toast('این سرفصل در اسناد استفاده شده؛ از «ادغام» استفاده کنید', 'err');
        db.cats.expense = db.cats.expense.filter(c => c !== name); save(); renderSettings(); toast('سرفصل حذف شد');
      },
      'x-tag-del': () => { db.tags = db.tags.filter(x => x.name !== t.dataset.name); save(); renderSettings(); },
      'x-cat-merge': () => {
        const from = $('#cat-merge-from').value, to = $('#cat-merge-to').value;
        if (from === to) return toast('دو سرفصل باید متفاوت باشند', 'err');
        const n = C.mergeExpenseCats(db, from, to);
        save(); renderSettings(); renderAll();
        toast('«' + from + '» در «' + to + '» ادغام شد — ' + faDig(n) + ' سند منتقل شد ✅');
      },
      'x-excat-add': () => {
        const v = ($('#ex-newcat') || {}).value.trim();
        if (v && !db.cats.expense.includes(v)) { db.cats.expense.push(v); save(); }
        const sel = $('#ex-cat'); if (sel && v) { sel.insertAdjacentHTML('beforeend', ''); sel.value = v; }
        const row = $('#ex-newcat-row'); if (row) row.remove();
      },
      /* قالب هزینه */
      'x-tpl-use': () => {
        const tp = (db.templates || []).find(x => x.id === t.dataset.id); if (!tp) return;
        if ($('#ex-cat')) $('#ex-cat').value = tp.cat;
        if ($('#ex-amount')) $('#ex-amount').value = (+tp.amount || 0).toLocaleString('en-US');
        if ($('#ex-note')) $('#ex-note').value = tp.note || '';
        if ($('#ex-party')) $('#ex-party').value = tp.party || '';
        toast('قالب اعمال شد — دکمهٔ ثبت را بزنید');
      },
      'x-tpl-save': saveTemplateFromModal,
      /* چندردیفی */
      'x-mr-add': () => { FS.multiRows.push({}); renderMultiRows(); },
      /* برچسب/پیوست */
      'x-file-view': () => fileViewModal(+t.dataset.i),
      'x-file-del': () => { FS.modalFiles.splice(+t.dataset.i, 1); renderFileBox(); renderExFileBox(); },
      /* CSV */
      'x-csv': () => csvExport(t.dataset.kind),
      'x-csvimp': () => csvImportModal(t.dataset.kind),
      'x-csv-tpl': () => {
        const kind = t.dataset.kind;
        const csv = kind === 'products'
          ? C.toCSV(['نام', 'دسته', 'قیمت خرید', 'قیمت فروش', 'موجودی', 'واحد', 'حداقل', 'بارکد'], [['شیر کاکائو', 'نوشیدنی', '28000', '33000', '12', 'عدد', '5', '']], db.settings.csvSep)
          : C.toCSV(['نام', 'عنوان', 'تلفن', 'آدرس'], [['آقای رضایی', 'مشتری', '09123456789', '']], db.settings.csvSep);
        downloadFile('قالب-' + (kind === 'products' ? 'کالاها' : 'طرف‌حساب‌ها') + '.csv', csv, 'text/csv;charset=utf-8');
      },
      /* دورهٔ مالی */
      'x-fy-new': fyNew,
      'x-fy-close': () => fyClose(t.dataset.id),
      /* امنیت */
      'x-pin-set': pinSetModal,
      'x-lock-now': lockNow,
      /* پشتیبان */
      'x-snap-now': () => { takeSnapshot('manual'); renderStats(); },
      /* پیامک بانکی (G-01) */
      'x-sms-scan': () => {
        if (window.HesabAndroid && window.HesabAndroid.scanBankSms) {
          toast('در حال خواندن پیامک‌های بانکی…');
          window.HesabAndroid.scanBankSms();
        } else toast('در نسخهٔ وب مجوز پیامک نیست — متن پیامک‌ها را در کادر «چسباندن دستی» بگذارید', 'err');
      },
      'x-sms-paste': () => {
        const box = $('#sms-paste'); if (!box) return;
        const lines = box.value.split(/\r?\n/).map(s => s.trim()).filter(s => s.length > 6);
        if (!lines.length) return toast('اول متن پیامک‌ها را در کادر بچسبانید (هر پیامک یک خط)', 'err');
        const n = ingestSms(lines.map(t => ({ t, d: Date.now(), b: '' })));
        box.value = '';
        toast(n ? faDig(n) + ' پیامک بانکی شناسایی شد ✅' : 'پیامک مالی شناسایی نشد — فقط واریز/برداشت/خرید/انتقال/کارمزد با مبلغ', n ? '' : 'err');
      },
      'x-sms-convert': () => convertSmsRows(),
      'x-sms-clear': () => { FS.smsRows = []; renderBanksms(); toast('فهرست پاک شد'); },
      'x-sms-rial': () => {
        db.settings.smsRial = !db.settings.smsRial; save();
        toast('پیامک‌های بی‌واحد از این پس ' + (db.settings.smsRial ? 'بر حسب ریال' : 'بر حسب تومان') + ' درنظر گرفته می‌شود');
        renderBanksms();
      },
      'x-enc-export': () => encExportModal(),
      'x-enc-import': () => encImportModal(),
      'x-snap-list': snapListModal,
      'x-snap-restore': () => { closeModal(); restoreSnapshot(+t.dataset.ts); },
      'x-snap-dl': async () => {
        const rec = await idbGet('snap-' + t.dataset.ts);
        if (rec) downloadFile('hesabdar-snap-' + t.dataset.ts + '.json', JSON.stringify(rec.data, null, 2), 'application/json');
      },
      'x-snap-del': () => { idbDel('snap-' + t.dataset.ts); snapIndexGet().then(l => snapIndexSet(l.filter(x => x.ts !== +t.dataset.ts))); try { localStorage.removeItem('hesabdar_snap_' + t.dataset.ts); } catch (e) {} snapListModal(); },
      /* جستجو */
      'x-search-go': () => {
        const v = t.dataset.view;
        closeModal();
        showView(v);
        if (v === 'parties' && t.dataset.name) setTimeout(() => { const q = $('#partiesSearch'); if (q) { q.value = t.dataset.name; partiesQuery = t.dataset.name; renderPartyRows(); } }, 60);
      },
      /* یادآوری بدهی */
      'x-debt-wa': () => {
        const ph = toEn(($('#debt-phone') || {}).value || '').replace(/\D/g, '');
        const txt = C.debtTemplateFill(db.settings.smsTpl || '', { name: ledgerName, amount: ledgerOf(ledgerName).balance, shop: db.settings.shopName || '', unit: CUR() });
        const url = 'https://wa.me/' + (ph ? (ph.startsWith('0') ? '98' + ph.slice(1) : ph) : '') + '?text=' + encodeURIComponent(txt);
        if (window.HesabAndroid && window.HesabAndroid.openUrl) window.HesabAndroid.openUrl(url);
        else window.open(url, '_blank');
      },
      'x-debt-sms': () => {
        const ph = toEn(($('#debt-phone') || {}).value || '').replace(/\D/g, '');
        const txt = C.debtTemplateFill(db.settings.smsTpl || '', { name: ledgerName, amount: ledgerOf(ledgerName).balance, shop: db.settings.shopName || '', unit: CUR() });
        window.location.href = 'sms:' + ph + '?body=' + encodeURIComponent(txt);
      },
      'x-debt-copy': () => {
        const txt = C.debtTemplateFill(db.settings.smsTpl || '', { name: ledgerName, amount: ledgerOf(ledgerName).balance, shop: db.settings.shopName || '', unit: CUR() });
        if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('متن کپی شد ✅'));
        else toast('کپی ممکن نشد', 'err');
      },
      /* راهنما */
      'x-open-help': () => showView('help'),
      'x-intro-replay': () => showIntroDemo(() => {}),
      'x-hd-keygen': () => { if (window.hdOpenKeygen) window.hdOpenKeygen(); },
      'x-rerender': () => renderAll(),
      'x-logo-del': () => { db.settings.profile = db.settings.profile || {}; db.settings.profile.logo = ''; save(); renderSettings(); toast('لوگو حذف شد'); },
      'x-nav-reset': () => { db.settings.navHidden = []; save(); applyNavPrefs(); renderSettings(); toast('چیدمان به حالت پیش‌فرض برگشت'); }
    };
    if (A[act]) A[act]();
  });
  function kardexPid() {
    return FS._kdPid || (db.products[0] ? db.products[0].id : '');
  }
  /* prompt جایگزین سازگار با WebView (window.prompt در بعضی پوسته‌ها کار نمی‌کند) */
  function prompt2(msg, cb) {
    let val = null;
    const inp = document.createElement('input');
    inp.id = 'x-prompt-inp';
    openModal('<h3 class="mtitle">' + esc(msg) + '</h3><input type="text" id="x-prompt-inp"><div class="factions"><button class="btn" data-act="close-modal">انصراف</button><button class="btn primary" id="x-prompt-ok">تأیید</button></div>');
    $('#x-prompt-ok').onclick = () => { val = $('#x-prompt-inp').value.trim(); closeModal(); if (cb) cb(val); };
    return val; /* هم‌زمانی: در x-pcat-add از cb استفاده می‌کنیم */
  }
  document.addEventListener('change', e => {
    const el = e.target;
    /* فیلترها و تاریخ‌های افزوده */
    if (el.id === 'jf-from' || el.id === 'jf-to') {
      FS.jfilters[el.id === 'jf-from' ? 'from' : 'to'] = el.dataset.iso || '';
      FS.journalPage = 120; renderJournal(); const n = $('#' + el.id); if (n) n.focus();
    }
    else if (el.id === 'jf-type') { FS.jfilters.type = el.value; FS.journalPage = 120; renderJournal(); }
    else if (el.id === 'bs-date') { FS.bsDate = el.dataset.iso || today(); renderBalsheet(); }
    else if (el.id === 'pl-from') { FS.plRange.from = el.dataset.iso || ''; renderPl(); }
    else if (el.id === 'pl-to') { FS.plRange.to = el.dataset.iso || ''; renderPl(); }
    else if (el.id === 'to-from') { FS.toRange.from = el.dataset.iso || ''; renderTurnover(); }
    else if (el.id === 'to-to') { FS.toRange.to = el.dataset.iso || ''; renderTurnover(); }
    else if (el.id === 'kd-from' || el.id === 'kd-to') {
      kardexModal(kardexPid(), ($('#kd-from') || {}).dataset ? $('#kd-from').dataset.iso : '', ($('#kd-to') || {}).dataset ? $('#kd-to').dataset.iso : '');
    }
    else if (el.id === 'bg-month') { FS.budgetMonth = el.value; renderBudgets(); }
    else if (el.id === 'prod-cat-filter') { prodCatFilter = el.value; renderProducts(); }
    else if (el.id === 'sl-unit') {
      /* تغییر واحد فروش → قیمت پیشنهاد با ضریب بسته */
      const p = db.products.find(x => x.id === ($('#sl-prod') || {}).value);
      if (p) {
        const us = +toEn(el.value) || 1;
        const mode = document.querySelector('input[name="sl-price"]:checked');
        const unitPrice = mode && mode.value === 'wholesale' && p.sellWholesale ? p.sellWholesale : p.sell;
        $('#sl-price').value = (us > 1 ? unitPrice * us : unitPrice).toLocaleString('en-US');
      }
    }
    else if (el.id === 'sl-prod') { /* fillPrice اصلی هم اجرا شده */ }
  });
  /* دکمهٔ «＋ دستهٔ جدید» در مودال کالا — با نسخهٔ async */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act="x-pcat-add"]');
    if (!t) return;
    e.stopImmediatePropagation();
    prompt2('نام دستهٔ کالای جدید:', v => {
      if (!v) return;
      if (!db.productCats.includes(v)) { db.productCats.push(v); save(); }
      const sel = $('#pr-cat');
      if (sel) { sel.innerHTML = productCatOptions(v); sel.value = v; }
      toast('دستهٔ «' + v + '» اضافه شد');
    });
  }, true);
  /* ثبت فرم‌های افزوده */
  document.addEventListener('submit', e => {
    const f = e.target;
    if (f.id === 'frm-income') submitIncome();
    else if (f.id === 'frm-loan') submitLoan();
    else if (f.id === 'frm-budget') submitBudget();
    else if (f.id === 'frm-order') submitOrder();
    else if (f.id === 'frm-adjust') submitAdjust(kardexPid());
    else if (f.id === 'frm-wh') { const n = $('#wh-name').value.trim(); if (n) { db.warehouses.push({ id: uid(), name: n }); save(); closeModal(); renderWarehouse(); toast('انبار ثبت شد ✅'); } }
    else if (f.id === 'frm-transfer') submitTransfer();
  });
  /* راس‌گیری موجودی: wrap برای هشدار پشتیبان هفتگی */
  let backupWarnShown = false;
  const origShowView = window.showView;
  window.showView = function (v, opts) {
    origShowView(v, opts);
    if (v === 'dashboard' && !backupWarnShown) {
      backupWarnShown = true;
      const last = Math.max(+db.settings.lastManualBackupTs || 0, +db.settings.lastAutoSnapTs || 0);
      if (Date.now() - last > 7 * 86400e3) {
        setTimeout(() => toast('⏰ بیش از یک هفته از آخرین پشتیبان گذشته؛ از تنظیمات فایل JSON بگیرید', 'err'), 1500);
      }
    }
  };

  /* API کوچک برای تست/اشکال‌زدایی (window.HESAB_API) */
  window.HESAB_API = { applyTheme, applyNavPrefs, kardexModal, adjustModal, openingModal, loanModal, orderModal, incomeModal, searchOpen, lowStockModal, snapListModal, csvExport, csvImportModal, lockNow, tryUnlock, unlock, forgotPin, takeSnapshot, restoreSnapshot, softDelete, restoreTrash, renderLock, scheduleAutoSnap, scheduleAutoSnap, pushNativeReminders, bootReminders, fyNew, fyClose, pinSetModal, settingsExtraPanels, navPrefsHtml, budgetModal, whModal, transferModal, prompt2, fileViewModal, encExportModal, encImportModal, journalPrint, bsPrint, plPrint, toPrint, loanPrint, budgetPrint, orderPrint, journalCsv, kardexTable };

  /* ---------- شروع افزونه ---------- */
  ensureViews();
  registerNav();
  applyTheme();
  applyNavPrefs();
  /* دکمهٔ «ذخیره به‌عنوان قالب» به مودال هزینه اضافه می‌شود با دستکاری سبک: از act در submit استفاده می‌کنیم */
  document.addEventListener('DOMContentLoaded', () => {
    /* پس از رندر اولیه، دکمهٔ جستجو و پوسته آماده است */
    try { window.migrate(); } catch (e) {}
  });
})();







