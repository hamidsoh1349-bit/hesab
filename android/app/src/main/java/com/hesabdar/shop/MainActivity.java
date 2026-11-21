package com.hesabdar.shop;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;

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
    }

    @Override
    public void onBackPressed() {
        // دکمهٔ برگشت گوشی = کلید «برگشت» داخل برنامه (پشتهٔ صفحات)؛
        // در داشبورد و بدون تاریخچه، اپ بسته می‌شود
        wv.evaluateJavascript("window.appGoBack?window.appGoBack():null", null);
    }
}
