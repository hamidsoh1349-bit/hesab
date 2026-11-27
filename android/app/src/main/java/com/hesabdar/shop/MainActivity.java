package com.hesabdar.shop;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.DownloadManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.app.ActivityCompat;
import androidx.core.content.FileProvider;
import androidx.core.hardware.fingerprint.FingerprintManagerCompat;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    private WebView wv;
    /* نشانی نسخهٔ جدید در حالت انتظار: اگر کاربر برای «اجازهٔ نصب» به تنظیمات رفت،
       با برگشتن به برنامه دانلود به‌صورت خودکار ادامه می‌یابد و لازم نیست دوباره دکمه را بزند */
    private String pendingInstallUrl;
    /* لغو اسکن اثر انگشت هنگام خروج صفحه (فاز ۶ — پل بومی) */
    private CancellationSignal bioSignal;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        wv = new WebView(this);
        WebSettings st = wv.getSettings();
        st.setJavaScriptEnabled(true);       // موتور برنامه
        st.setDomStorageEnabled(true);       // ذخیرهٔ داده‌ها در localStorage
        st.setAllowFileAccess(true);
        // زوم فونت سیستم اندروید را خنثی می‌کند؛ در غیر این صورت متن‌ها بزرگ شده و
        // پنجره‌ها و جدول‌ها از عرض صفحه بیرون می‌زنند (مشکل سرریز در کل برنامه)
        st.setTextZoom(100);
        wv.setWebViewClient(new WebViewClient());
        // پل ارتباطی: صفحهٔ وب از طریق window.HesabAndroid با اپ اندروید گفت‌وگو می‌کند
        wv.addJavascriptInterface(new Bridge(), "HesabAndroid");
        wv.loadUrl("file:///android_asset/index.html");
        setContentView(wv);
    }

    private class Bridge {
        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    finish();
                }
            });
        }

        /* چاپ و PDF در WebView کار نمی‌کنند؛ برنامهٔ وب برگه را به‌صورت PDF (base64) می‌سازد
           و اینجا در حافظهٔ موقت ذخیره و با برنامهٔ نمایش PDF دستگاه باز می‌شود تا از همان‌جا
           چاپ یا ذخیره شود */
        @JavascriptInterface
        public void savePdf(String b64, String name) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        byte[] data = Base64.decode(b64, Base64.DEFAULT);
                        File dir = new File(getCacheDir(), "pdf");
                        if (!dir.exists()) dir.mkdirs();
                        String safe = name == null ? "hesabdar" : name.replaceAll("[\\\\/:*?\"<>|]", "-");
                        File f = new File(dir, safe + ".pdf");
                        FileOutputStream fo = new FileOutputStream(f);
                        fo.write(data);
                        fo.close();
                        Uri uri = FileProvider.getUriForFile(MainActivity.this,
                                getPackageName() + ".fileprovider", f);
                        try {
                            Intent i = new Intent(Intent.ACTION_VIEW);
                            i.setDataAndType(uri, "application/pdf");
                            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            startActivity(i);
                            Toast.makeText(MainActivity.this,
                                    "برگهٔ چاپ آماده شد ✅ از برنامهٔ نمایش PDF چاپ کنید", Toast.LENGTH_LONG).show();
                        } catch (Exception e) {
                            Intent s = new Intent(Intent.ACTION_SEND);
                            s.setType("application/pdf");
                            s.putExtra(Intent.EXTRA_STREAM, uri);
                            s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            startActivity(Intent.createChooser(s, "ارسال برگهٔ چاپ"));
                        }
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "ساخت برگهٔ چاپ ممکن نشد", Toast.LENGTH_LONG).show();
                    }
                }
            });
        }

        /* خروجی تصویر JPG گزارش‌ها: فایل در حافظهٔ موقت ذخیره و پنجرهٔ اشتراک‌گذاری
           اندروید باز می‌شود (ارسال با واتساپ/تلگرام/ایمیل یا ذخیره در گالری) */
        @JavascriptInterface
        public void shareImage(String b64, String name) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        byte[] data = Base64.decode(b64, Base64.DEFAULT);
                        File dir = new File(getCacheDir(), "img");
                        if (!dir.exists()) dir.mkdirs();
                        String safe = name == null ? "hesabdar" : name.replaceAll("[\\\\/:*?\"<>|]", "-");
                        File f = new File(dir, safe + ".jpg");
                        FileOutputStream fo = new FileOutputStream(f);
                        fo.write(data);
                        fo.close();
                        Uri uri = FileProvider.getUriForFile(MainActivity.this,
                                getPackageName() + ".fileprovider", f);
                        Intent s = new Intent(Intent.ACTION_SEND);
                        s.setType("image/jpeg");
                        s.putExtra(Intent.EXTRA_STREAM, uri);
                        s.putExtra(Intent.EXTRA_TEXT, safe);
                        s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(s, "اشتراک‌گذاری تصویر گزارش"));
                        Toast.makeText(MainActivity.this,
                                "تصویر گزارش آماده شد ✅ از پنجرهٔ بازشده ارسال یا ذخیره کنید", Toast.LENGTH_LONG).show();
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "ساخت تصویر ممکن نشد", Toast.LENGTH_LONG).show();
                    }
                }
            });
        }

        /* به‌روزرسانی برنامه: دانلود APK نسخهٔ جدید از مخزن با DownloadManager
           و باز کردن صفحهٔ نصب اندروید. اگر اجازهٔ نصب داده نشده باشد، ابتدا
           تنظیمات «نصب برنامه‌های ناشناس» باز می‌شود و با برگشتن، دانلود خودکار ادامه می‌یابد */
        @JavascriptInterface
        public void installUpdate(String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (android.os.Build.VERSION.SDK_INT >= 26 &&
                                !getPackageManager().canRequestPackageInstalls()) {
                            pendingInstallUrl = url;
                            try {
                                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                        Uri.parse("package:" + getPackageName()));
                                startActivity(s);
                                Toast.makeText(MainActivity.this,
                                        "در پنجرهٔ بازشده اجازهٔ نصب را بدهید و برگردید؛ دانلود خودکار ادامه می‌یابد ✅",
                                        Toast.LENGTH_LONG).show();
                            } catch (Exception e2) {
                                Toast.makeText(MainActivity.this, "اجازهٔ نصب برنامه فعال نیست", Toast.LENGTH_LONG).show();
                            }
                            return;
                        }
                        pendingInstallUrl = null;
                        startDownload(url);
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "شروع دانلود ممکن نشد", Toast.LENGTH_LONG).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public void openUrl(String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "باز کردن پیوند ممکن نشد", Toast.LENGTH_LONG).show();
                    }
                }
            });
        }

        /* فاز ۶ — قفل برنامه با اثر انگشت (A-01): نتیجه به‌صورت callback به صفحه برگردانده می‌شود.
           صفحه هنگام درخواست، تابع پیام را در window.HESAB_FS._bioUi و تابع نتیجه را در
           window.HESAB_FS._bioCb می‌گذارد (docs/android-bridge.md) */
        @JavascriptInterface
        public void biometricAuth() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        FingerprintManagerCompat fpm = FingerprintManagerCompat.from(MainActivity.this);
                        if (!fpm.isHardwareDetected()) {
                            bioMsg("سنسور اثر انگشت روی این دستگاه نیست — با PIN وارد شوید");
                            bioResult(false);
                            return;
                        }
                        if (!fpm.hasEnrolledFingerprints()) {
                            bioMsg("اول در تنظیمات اندروید اثر انگشت ثبت کنید");
                            bioResult(false);
                            return;
                        }
                        bioMsg("انگشت را روی سنسور بگذارید…");
                        bioSignal = new CancellationSignal();
                        fpm.authenticate(null, 0, bioSignal,
                                new FingerprintManagerCompat.AuthenticationCallback() {
                                    @Override
                                    public void onAuthenticationError(int errMsgId, CharSequence errString) {
                                        bioMsg(errString != null ? errString.toString() : "اسکن لغو شد");
                                        bioResult(false);
                                    }

                                    @Override
                                    public void onAuthenticationHelp(int helpMsgId, CharSequence helpString) {
                                        bioMsg(helpString != null ? helpString.toString() : "دوباره تلاش کنید");
                                    }

                                    @Override
                                    public void onAuthenticationFailed() {
                                        bioMsg("انگشت شناخته نشد؛ دوباره تلاش کنید");
                                    }

                                    @Override
                                    public void onAuthenticationSucceeded(FingerprintManagerCompat.AuthenticationResult result) {
                                        bioMsg("");
                                        bioResult(true);
                                    }
                                }, null);
                    } catch (Exception e) {
                        bioResult(false);
                    }
                }
            });
        }

        /* فاز ۶ — یادآور روزانهٔ چک و قسط (D-03): فهرست سررسیدها از صفحه می‌آید، ذخیره و
           هشدار روزانهٔ ساعت ۸ صبح تنظیم می‌شود؛ بررسی در ReminderReceiver انجام می‌گیرد */
        @JavascriptInterface
        public void scheduleReminders(String json) {
            getSharedPreferences("hesabdar", MODE_PRIVATE)
                    .edit().putString("reminders", json == null ? "" : json).apply();
            if (android.os.Build.VERSION.SDK_INT >= 33) {
                ActivityCompat.requestPermissions(MainActivity.this,
                        new String[]{"android.permission.POST_NOTIFICATIONS"}, 1001);
            }
            AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, 0,
                    new Intent(MainActivity.this, ReminderReceiver.class),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            java.util.Calendar cal = java.util.Calendar.getInstance();
            cal.set(java.util.Calendar.HOUR_OF_DAY, 8);
            cal.set(java.util.Calendar.MINUTE, 0);
            cal.set(java.util.Calendar.SECOND, 0);
            cal.set(java.util.Calendar.MILLISECOND, 0);
            if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
                cal.add(java.util.Calendar.DAY_OF_YEAR, 1);
            }
            am.setInexactRepeating(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), AlarmManager.INTERVAL_DAY, pi);
        }

        private void bioMsg(final String msg) {
            wv.evaluateJavascript("window.HESAB_FS&&HESAB_FS._bioUi&&HESAB_FS._bioUi(" + jsQuote(msg) + ")", null);
        }

        private void bioResult(final boolean ok) {
            wv.evaluateJavascript("window.HESAB_FS&&HESAB_FS._bioCb&&HESAB_FS._bioCb(" + ok + ")", null);
        }

        /* G-01 — شناسایی پیامک‌های بانکی (نسخهٔ ۱.۴.۰): فقط با زدن دکمهٔ «شناسایی» از سوی کاربر
           و پس از دادن مجوز READ_SMS، آخرین پیامک‌های صندوق ورودی که کلیدواژهٔ مالی دارند
           خوانده می‌شوند؛ پردازش کامل روی دستگاه و بدون هیچ ارسالی به اینترنت انجام می‌شود. */
        private boolean pendingSmsScan = false;

        @JavascriptInterface
        public void scanBankSms() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (checkSelfPermission("android.permission.READ_SMS")
                            != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                        pendingSmsScan = true;
                        ActivityCompat.requestPermissions(MainActivity.this,
                                new String[]{"android.permission.READ_SMS"}, 2101);
                        return;
                    }
                    doSmsScan();
                }
            });
        }

        /* خواندن صندوق ورودی (۲۵۰ پیامک آخر)، فیلتر کلیدواژه‌های مالی و ارسال فهرست خام به صفحه */
        void doSmsScan() {
            final org.json.JSONArray out = new org.json.JSONArray();
            new Thread(new Runnable() {
                @Override
                public void run() {
                    Cursor c = null;
                    try {
                        c = getContentResolver().query(Uri.parse("content://sms/inbox"),
                                new String[]{"body", "date", "address"}, null, null, "date DESC");
                        String[] keys = {"واریز", "برداشت", "خرید", "انتقال", "موجودی", "کارمزد", "سود", "شارژ", "قسط", "پرداخت"};
                        int n = 0;
                        if (c != null) {
                            int ib = c.getColumnIndexOrThrow("body");
                            int idt = c.getColumnIndexOrThrow("date");
                            int ia = c.getColumnIndexOrThrow("address");
                            while (c.moveToNext() && n < 250) {
                                String body = c.getString(ib);
                                if (body == null) continue;
                                boolean hit = false;
                                for (String k : keys) if (body.contains(k)) { hit = true; break; }
                                if (!hit) continue;
                                JSONObject o = new JSONObject();
                                o.put("t", body);
                                o.put("d", c.getLong(idt));
                                o.put("b", c.getString(ia) == null ? "" : c.getString(ia));
                                out.put(o);
                                n++;
                            }
                        }
                    } catch (Exception e) {
                        // بدون دسترسی یا خطای فراهم‌کننده: فهرست خالی برمی‌گردد
                    } finally {
                        if (c != null) c.close();
                    }
                    final String json = out.toString();
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            wv.evaluateJavascript(
                                    "window.HESAB_FS&&HESAB_FS._smsRows&&HESAB_FS._smsRows(JSON.parse(" + jsQuote(json) + "))",
                                    null);
                        }
                    });
                }
            }).start();
        }

        /* بررسی نسخهٔ جدید به‌صورت بومی (خارج از WebView و بدون محدودیت CORS):
           اول api.github.com و اگر در دسترس نبود، فایل version.json در مخزن */
        @JavascriptInterface
        public void checkUpdateNative() {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String result = "";
                    String[] urls = {
                        "https://api.github.com/repos/hamidsoh1349-bit/hesab-releases/releases/latest",
                        "https://raw.githubusercontent.com/hamidsoh1349-bit/hesab-releases/main/version.json"
                    };
                    for (String u : urls) {
                        HttpURLConnection c = null;
                        try {
                            c = (HttpURLConnection) new URL(u).openConnection();
                            c.setConnectTimeout(8000);
                            c.setReadTimeout(10000);
                            c.setRequestProperty("User-Agent", "hesabdar-app");
                            if (c.getResponseCode() == 200) {
                                BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
                                StringBuilder sb = new StringBuilder();
                                String line;
                                while ((line = r.readLine()) != null) sb.append(line);
                                r.close();
                                if (sb.length() > 2) { result = sb.toString(); break; }
                            }
                        } catch (Exception e) {
                            // تلاش با نشانی بعدی
                        } finally {
                            if (c != null) c.disconnect();
                        }
                    }
                    final String res = result;
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            wv.evaluateJavascript("window.__updResult&&window.__updResult(" + jsQuote(res) + ")", null);
                        }
                    });
                }
            }).start();
        }
    }

    /* شروع دانلود نسخهٔ جدید با DownloadManager همراه با گزارش پیشرفت به صفحه (نوار پیشرفت زنده) */
    void startDownload(String url) {
        try {
            DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
            /* حذف فایل ناقص دانلود قبلی — مهم‌ترین عامل خطای «مشکل در تجزیهٔ بسته» هنگام نصب */
            File old = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "hesabdar-update.apk");
            if (old.exists()) old.delete();
            DownloadManager.Request rq = new DownloadManager.Request(Uri.parse(url));
            rq.setTitle("hesabdar-update.apk");
            rq.setDescription("نسخهٔ جدید حسابدار فروشگاه");
            rq.setMimeType("application/vnd.android.package-archive");
            rq.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            rq.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, "hesabdar-update.apk");
            final long id = dm.enqueue(rq);
            Toast.makeText(this, "دانلود نسخهٔ جدید شروع شد…", Toast.LENGTH_SHORT).show();
            new Thread(new Runnable() {
                @Override
                public void run() {
                    int lastPct = -1;
                    boolean ok = false;
                    int failReason = -1;
                    for (int n = 0; n < 1200; n++) {
                        try { Thread.sleep(600); } catch (InterruptedException e) { break; }
                        Cursor c = dm.query(new DownloadManager.Query().setFilterById(id));
                        int st = -1, reason = -1, pct = -1;
                        if (c != null) {
                            if (c.moveToFirst()) {
                                st = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                                reason = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                                long dl = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                                long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                                if (total > 0) pct = (int) (dl * 100 / total);
                            }
                            c.close();
                        }
                        if (st == DownloadManager.STATUS_SUCCESSFUL) { ok = true; break; }
                        if (st == DownloadManager.STATUS_FAILED) { failReason = reason; break; }
                        if (pct >= 0 && pct != lastPct) {
                            lastPct = pct;
                            final int p = pct;
                            runOnUiThread(new Runnable() {
                                @Override
                                public void run() {
                                    wv.evaluateJavascript("window.__dlProgress&&window.__dlProgress(" + p + ")", null);
                                }
                            });
                        }
                    }
                    final boolean done = ok;
                    final int fr = failReason;
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            wv.evaluateJavascript("window.__dlDone&&window.__dlDone(" + done + ")", null);
                            if (done) openApk();
                            else Toast.makeText(MainActivity.this,
                                    "دانلود کامل نشد (" + failReasonFa(fr) + ") — اینترنت را بررسی و دوباره تلاش کنید",
                                    Toast.LENGTH_LONG).show();
                        }
                    });
                }
            }).start();
        } catch (Exception e) {
            Toast.makeText(this, "شروع دانلود ممکن نشد", Toast.LENGTH_LONG).show();
        }
    }

    /* ترجمهٔ دلیل شکست DownloadManager به فارسی برای پیام کاربر */
    static String failReasonFa(int r) {
        if (r == DownloadManager.ERROR_INSUFFICIENT_SPACE) return "فضای حافظهٔ دستگاه کم است";
        if (r == DownloadManager.ERROR_HTTP_DATA_ERROR) return "ارتباط با سرور قطع شد";
        if (r == DownloadManager.ERROR_UNHANDLED_HTTP_CODE) return "خطای سرور (گیت‌هاب)";
        if (r == DownloadManager.ERROR_DEVICE_NOT_FOUND) return "حافظهٔ دستگاه در دسترس نیست";
        if (r == DownloadManager.ERROR_FILE_ALREADY_EXISTS) return "فایلی با همین نام وجود دارد";
        if (r == DownloadManager.ERROR_UNKNOWN) return "دلیل نامشخص";
        return "خطای شبکه";
    }

    /* باز کردن APK دانلودشده برای نصب (از طریق FileProvider) */
    void openApk() {
        try {
            File f = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "hesabdar-update.apk");
            if (!f.exists() || f.length() < 100000) {
                Toast.makeText(this, "فایل نصبی دانلود نشده است", Toast.LENGTH_LONG).show();
                return;
            }
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(i);
            Toast.makeText(this, "برای نصب نسخهٔ جدید، «نصب» را بزنید ✅", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "نصب شروع نشد — فایل دانلودشده را از نوتیفیکیشن دانلود باز کنید", Toast.LENGTH_LONG).show();
        }
    }

    /* تبدیل رشته به ثابت جاوااسکریپتی امن برای evaluateJavascript */
    static String jsQuote(String s) {
        if (s == null) s = "";
        StringBuilder b = new StringBuilder("\"");
        for (char ch : s.toCharArray()) {
            if (ch == '"' || ch == '\\') b.append('\\').append(ch);
            else if (ch == '\n') b.append("\\n");
            else if (ch == '\r') b.append("\\r");
            else if (ch == '\t') b.append("\\t");
            else if (ch == '<') b.append("\\u003c");
            else if (ch < 32) b.append(String.format("\\u%04x", (int) ch));
            else b.append(ch);
        }
        return b.append('"').toString();
    }

    @Override
    protected void onPause() {
        super.onPause();
        /* اگر کاربر در حالت قفل، صفحه را ترک کند اسکن اثر انگشت لغو می‌شود */
        if (bioSignal != null) {
            try { bioSignal.cancel(); } catch (Exception ignored) {}
            bioSignal = null;
        }
    }

    /* نتیجهٔ مجوزها: اگر کاربر اجازهٔ خواندن پیامک داد، اسکن خودش ادامه می‌یابد */
    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == 2101 && pendingSmsScan) {
            pendingSmsScan = false;
            if (res != null && res.length > 0 && res[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) {
                doSmsScan();
            } else {
                Toast.makeText(this,
                        "اجازهٔ خواندن پیامک داده نشد — می‌توانید متن پیامک‌ها را دستی در بخش «پیامک بانکی» بچسبانید",
                        Toast.LENGTH_LONG).show();
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        /* ادامهٔ خودکار دانلود پس از دادن «اجازهٔ نصب» در تنظیمات — بدون زدن دوبارهٔ دکمه */
        if (pendingInstallUrl != null) {
            boolean allowed = android.os.Build.VERSION.SDK_INT < 26;
            if (!allowed) {
                try { allowed = getPackageManager().canRequestPackageInstalls(); } catch (Exception e) { allowed = false; }
            }
            if (allowed) {
                final String u = pendingInstallUrl;
                pendingInstallUrl = null;
                try { wv.evaluateJavascript("window.__dlStart&&window.__dlStart()", null); } catch (Exception ignored) {}
                startDownload(u);
            }
        }
    }

    @Override
    public void onBackPressed() {
        // دکمهٔ برگشت گوشی: اول پنجرهٔ باز/تقویم/منوی کشویی بسته می‌شود، بعد پشتهٔ صفحات؛
        // در صفحهٔ خانه خروج فقط با دو بار زدن پشت سر هم انجام می‌شود
        wv.evaluateJavascript("window.androidBack?window.androidBack():window.appGoBack?window.appGoBack():null", null);
    }
}
