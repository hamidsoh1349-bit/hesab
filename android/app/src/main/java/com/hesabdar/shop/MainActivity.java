package com.hesabdar.shop;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    private WebView wv;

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
           تنظیمات «نصب برنامه‌های ناشناس» باز می‌شود */
        @JavascriptInterface
        public void installUpdate(String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (android.os.Build.VERSION.SDK_INT >= 26 &&
                                !getPackageManager().canRequestPackageInstalls()) {
                            try {
                                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                        Uri.parse("package:" + getPackageName()));
                                startActivity(s);
                                Toast.makeText(MainActivity.this,
                                        "اول «اجازهٔ نصب برنامه‌های ناشناس» را برای این برنامه فعال کنید و دوباره دکمهٔ به‌روزرسانی را بزنید",
                                        Toast.LENGTH_LONG).show();
                            } catch (Exception e2) {
                                Toast.makeText(MainActivity.this, "اجازهٔ نصب برنامه فعال نیست", Toast.LENGTH_LONG).show();
                            }
                            return;
                        }
                        DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                        DownloadManager.Request rq = new DownloadManager.Request(Uri.parse(url));
                        rq.setTitle("hesabdar-update.apk");
                        rq.setMimeType("application/vnd.android.package-archive");
                        rq.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                        rq.setDestinationInExternalFilesDir(MainActivity.this,
                                Environment.DIRECTORY_DOWNLOADS, "hesabdar-update.apk");
                        final long id = dm.enqueue(rq);
                        Toast.makeText(MainActivity.this, "دانلود نسخهٔ جدید شروع شد…", Toast.LENGTH_SHORT).show();
                        new Thread(new Runnable() {
                            @Override
                            public void run() {
                                boolean ok = false;
                                for (int n = 0; n < 1200 && !ok; n++) {
                                    try { Thread.sleep(500); } catch (InterruptedException e) { break; }
                                    Cursor c = dm.query(new DownloadManager.Query().setFilterById(id));
                                    if (c != null) {
                                        if (c.moveToFirst()) {
                                            int st = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                                            if (st == DownloadManager.STATUS_SUCCESSFUL) ok = true;
                                            else if (st == DownloadManager.STATUS_FAILED) break;
                                        }
                                        c.close();
                                    }
                                }
                                final boolean done = ok;
                                runOnUiThread(new Runnable() {
                                    @Override
                                    public void run() {
                                        if (done) openApk();
                                        else Toast.makeText(MainActivity.this,
                                                "دانلود کامل نشد — اینترنت را بررسی و دوباره تلاش کنید",
                                                Toast.LENGTH_LONG).show();
                                    }
                                });
                            }
                        }).start();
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
    public void onBackPressed() {
        // دکمهٔ برگشت گوشی = کلید «برگشت» داخل برنامه (پشتهٔ صفحات)؛
        // در داشبورد و بدون تاریخچه، اپ بسته می‌شود
        wv.evaluateJavascript("window.appGoBack?window.appGoBack():null", null);
    }
}
