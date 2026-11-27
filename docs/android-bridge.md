# پل اندروید برای ویژگی‌های بومی (A-01 / D-03 / F-05)

نسخهٔ ۱.۱.0 وب‌اپ، سه متد جدید روی پل `window.HesabAndroid` را (در صورت وجود) صدا می‌زند.
اگر متد در پوستهٔ اندروید موجود نباشد، تماس بی‌صدا رد می‌شود و برنامه به حالت وب برمی‌گردد — یعنی
**افزودن این متدها به `MainActivity.java` اختیاری و بدون شکستن نسخهٔ فعلی است**.

## ۱) متدهای مورد انتظار

| متد | امضا | کاربرد | کد وب فراخوان |
|---|---|---|---|
| `biometricAuth` | `@JavascriptInterface public void biometricAuth(boolean ok)` — به‌صورت callback: `biometricAuth(String cb)` و اجرای `ok(bool)` | قفل PIN + اثر انگشت (A-01) | `app.features.js → renderLock` |
| `scheduleReminders` | `@JavascriptInterface public void scheduleReminders(String json)` | یادآور چک/قسط با AlarmManager یا WorkManager (D-03) | `app.features.js → pushNativeReminders` (بعد از هر save) |
| `shareText` | `@JavascriptInterface public void shareText(String text)` | ارسال متن یادآوری بدهی (D-05) | اختیاری؛ فعلاً واتساپ/اس‌ام‌اس با لینک انجام می‌شود |

## ۲) الگوی پیاده‌سازی (مبنای کد فعلی MainActivity.java)

```java
/* اثر انگشت/بایومتریک — نتیجه به جاوااسکریپت برمی‌گردد */
@JavascriptInterface
public void biometricAuth(final String cb) {
    runOnUiThread(() -> {
        BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle("ورود به حسابدار")
                .setNegativeButtonText("انصراف")
                .build();
        BiometricPrompt prompt = new BiometricPrompt(MainActivity.this,
                ContextCompat.getMainExecutor(MainActivity.this),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                        webView.evaluateJavascript("window.HESAB_FS && HESAB_FS._bioCb && HESAB_FS._bioCb(true)", null);
                    }
                    @Override public void onAuthenticationError(int c, CharSequence e) {
                        webView.evaluateJavascript("window.HESAB_FS && HESAB_FS._bioCb && HESAB_FS._bioCb(false)", null);
                    }
                });
        prompt.authenticate(info);
    });
}

/* یادآور روزانهٔ چک/قسط — فهرست JSON از وب می‌آید؛ با AlarmManager ساعت ۸ صبح چک کنید */
@JavascriptInterface
public void scheduleReminders(String json) {
    getSharedPreferences("hesabdar", MODE_PRIVATE)
            .edit().putString("reminders", json).apply();
    // زمان‌بندی WorkManager: PeriodicWorkRequest روزانه با کلاس ReminderWorker
    // در ReminderWorker: خواندن همین preference، مقایسهٔ due با امروز، Notification ارسال کنید
}
```

نکتهٔ پیاده‌سازی در سمت وب: `renderLock` هنگام نمایش دکمهٔ اثر انگشت، تابع تأیید را در
`window.HESAB_FS._bioCb` می‌گذارد؛ پوسته باید همان را با نتیجهٔ true/false صدا بزند (دکمهٔ اثر انگشت فقط وقتی `biometricAuth` در پل باشد نمایش داده می‌شود).

## ۳) مجوزهای لازم (AndroidManifest)

```xml
<uses-permission android:name="android.permission.USE_BIOMETRIC" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
```

- `USE_BIOMETRIC` و `POST_NOTIFICATIONS` هر دو «مجوز نرم» هستند و موضع حریم خصوصی برنامه
  (بدون اینترنت، بدون خواندن پیامک) حفظ می‌شود.
- اگر متدها اضافه نشوند: قفل فقط با PIN کار می‌کند و یادآورها به‌صورت داخل‌برنامه‌ای
  (بنر آمار + اعلان PWA در مرورگر) می‌مانند — هیچ خطایی رخ نمی‌دهد.
