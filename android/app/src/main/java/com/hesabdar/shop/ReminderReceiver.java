package com.hesabdar.shop;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.core.app.NotificationCompat;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Iterator;
import java.util.Locale;

/* یادآور روزانهٔ چک و قسط (D-03): برنامهٔ وب بعد از هر ذخیره، فهرست تازهٔ سررسیدها را با
   window.HesabAndroid.scheduleReminders(json) به پل می‌فرستد و MainActivity آن را در
   SharedPreferences نگه می‌دارد و هشدار روزانهٔ ساعت ۸ صبح را تنظیم می‌کند. این گیرنده هر روز
   همان فهرست را بررسی می‌کند: سررسیدهای ۳ روز آینده و معوق‌ها در یک اعلان خلاصه می‌شوند.
   اگر برنامه چند روز باز نشود، فهرست آخرین باز است؛ باز کردن برنامه فهرست را تازه می‌کند. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("hesabdar", Context.MODE_PRIVATE);
            String json = sp.getString("reminders", "");
            if (json == null || json.isEmpty()) return;
            JSONObject o = new JSONObject(json);
            int near = 0, over = 0;
            long today = startOfDay(System.currentTimeMillis());
            Iterator<String> keys = o.keys();
            while (keys.hasNext()) {
                org.json.JSONArray arr = o.optJSONArray(keys.next());
                if (arr == null) continue;
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject it = arr.optJSONObject(i);
                    if (it == null) continue;
                    if (it.optBoolean("overdue", false)) { over++; continue; }
                    long due = parseDate(it.optString("due", ""));
                    if (due == 0) continue;
                    long days = (startOfDay(due) - today) / 86400000L;
                    if (days >= 0 && days <= 3) near++;
                }
            }
            if (near + over == 0) return;
            String ch = "hesabdar-reminders";
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (android.os.Build.VERSION.SDK_INT >= 26) {
                NotificationChannel c = new NotificationChannel(ch, "یادآور چک و قسط",
                        NotificationManager.IMPORTANCE_DEFAULT);
                c.setDescription("سررسید نزدیک چک‌ها و اقساط");
                nm.createNotificationChannel(c);
            }
            PendingIntent pi = PendingIntent.getActivity(ctx, 0,
                    new Intent(ctx, MainActivity.class),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            StringBuilder text = new StringBuilder();
            if (over > 0) text.append(over).append(" سررسید معوق ");
            if (near > 0) text.append(near).append(" سررسید نزدیک (تا ۳ روز)");
            NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, ch)
                    .setSmallIcon(android.R.drawable.ic_dialog_alert)
                    .setContentTitle("حسابدار فروشگاه ⏰")
                    .setContentText(text + " — برنامه را باز کنید")
                    .setStyle(new NotificationCompat.BigTextStyle()
                            .bigText(text + " — برنامه را باز کنید و از بخش «آمار» یا «چک‌ها» پیگیری کنید"))
                    .setAutoCancel(true)
                    .setContentIntent(pi);
            nm.notify(1001, b.build());
        } catch (Exception ignored) {
        }
    }

    /* ابتدای روز محلی برای شمارش روزها */
    static long startOfDay(long t) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(t);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    /* تبدیل تاریخ ISO (yyyy-MM-dd) به میلی‌ثانیه — ۰ یعنی تاریخ نامعتبر */
    static long parseDate(String iso) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            f.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            java.util.Date d = f.parse(iso);
            return d == null ? 0 : d.getTime();
        } catch (Exception e) {
            return 0;
        }
    }
}
