package com.hesabdar.shop;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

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
        // پل ارتباطی: صفحهٔ وب از طریق window.HesabAndroid می‌تواند اپ را ببندد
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
    }

    @Override
    public void onBackPressed() {
        // دکمهٔ برگشت گوشی = کلید «برگشت» داخل برنامه (پشتهٔ صفحات)؛
        // در داشبورد و بدون تاریخچه، اپ بسته می‌شود
        wv.evaluateJavascript("window.appGoBack?window.appGoBack():null", null);
    }
}
