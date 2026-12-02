package app.together.home;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Draws both home-screen widgets from the stored snapshot. */
final class WidgetRenderer {
    static final String ACTION_MIDNIGHT = "app.together.home.MIDNIGHT";

    private WidgetRenderer() {}

    static void renderAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        JSONObject snap = WidgetData.snapshot(c);
        boolean ready = WidgetData.hasSnapshot(c);

        int[] us = m.getAppWidgetIds(new ComponentName(c, UsWidgetProvider.class));
        if (us.length > 0) m.updateAppWidget(us, usViews(c, snap, ready));

        int[] groc = m.getAppWidgetIds(new ComponentName(c, GroceryWidgetProvider.class));
        if (groc.length > 0) m.updateAppWidget(groc, groceryViews(c, snap, ready));

        if (us.length > 0 || groc.length > 0) scheduleMidnight(c);
    }

    // ------------------------------------------------------------------ "Us" widget
    private static RemoteViews usViews(Context c, JSONObject snap, boolean ready) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_us);
        v.setOnClickPendingIntent(R.id.widget_root, openApp(c, "/together", 1));
        if (!ready) {
            v.setTextViewText(R.id.us_big, "Open Together");
            v.setTextViewText(R.id.us_sub, "to connect this widget");
            v.setTextViewText(R.id.us_today, "");
            v.setTextViewText(R.id.us_tomorrow, "");
            return v;
        }
        LocalDate today = LocalDate.now();
        String worker = snap.optString("workerName", "Diana");

        JSONArray together = snap.optJSONArray("together");
        JSONObject next = null;
        if (together != null) {
            for (int i = 0; i < together.length(); i++) {
                JSONObject t = together.optJSONObject(i);
                if (t != null && !parse(t.optString("date")).isBefore(today)) {
                    next = t;
                    break;
                }
            }
        }
        if (next == null) {
            v.setTextViewText(R.id.us_big, "Pick a day 💗");
            v.setTextViewText(R.id.us_sub, "Nothing locked in yet");
        } else {
            LocalDate d = parse(next.optString("date"));
            long n = ChronoUnit.DAYS.between(today, d);
            boolean maybe = "maybe".equals(next.optString("status"));
            v.setTextViewText(R.id.us_big, n == 0 ? "Today! 💗" : relDay(d, n));
            String sub = n > 1 ? "in " + n + " days · " : "";
            v.setTextViewText(R.id.us_sub, sub + (maybe ? "💭 maybe" : "🔒 locked"));
        }
        v.setTextViewText(R.id.us_today, worker + " today: " + shiftText(snap, today));
        v.setTextViewText(R.id.us_tomorrow, "Tomorrow: " + shiftText(snap, today.plusDays(1)));
        return v;
    }

    private static String shiftText(JSONObject snap, LocalDate day) {
        JSONArray shifts = snap.optJSONArray("shifts");
        String key = day.toString();
        if (shifts != null) {
            for (int i = 0; i < shifts.length(); i++) {
                JSONObject s = shifts.optJSONObject(i);
                if (s != null && key.equals(s.optString("date"))) {
                    String start = s.optString("start"), end = s.optString("end");
                    String times = !start.isEmpty() && !end.isEmpty() ? " " + start + "–" + end : "";
                    return (s.optString("emoji") + " " + s.optString("label")).trim() + times;
                }
            }
        }
        return "—";
    }

    // ------------------------------------------------------------------ groceries widget
    private static RemoteViews groceryViews(Context c, JSONObject snap, boolean ready) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_groceries);
        v.setOnClickPendingIntent(R.id.widget_root, openApp(c, "/groceries", 2));
        JSONArray g = snap.optJSONArray("groceries");
        int count = g == null ? 0 : g.length();
        v.setTextViewText(R.id.groc_title, count > 0 ? "🛒 Groceries · " + count : "🛒 Groceries");
        if (!ready) {
            v.setTextViewText(R.id.groc_list, "Open Together to connect");
        } else if (count == 0) {
            v.setTextViewText(R.id.groc_list, "All done ✨");
        } else {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < count; i++) {
                if (i > 0) sb.append('\n');
                sb.append("•  ").append(g.optString(i));
            }
            v.setTextViewText(R.id.groc_list, sb.toString());
        }
        return v;
    }

    // ------------------------------------------------------------------ helpers
    private static LocalDate parse(String s) {
        try {
            return LocalDate.parse(s);
        } catch (Exception e) {
            return LocalDate.MIN;
        }
    }

    private static String relDay(LocalDate d, long n) {
        if (n == 1) return "Tomorrow";
        if (n > 1 && n < 7) return d.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH);
        return d.format(DateTimeFormatter.ofPattern("EEE d MMM", Locale.ENGLISH));
    }

    private static PendingIntent openApp(Context c, String route, int requestCode) {
        Intent i = new Intent(c, MainActivity.class);
        i.putExtra("route", route);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Redraw just after midnight so "Tomorrow" becomes "Today". */
    private static void scheduleMidnight(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(c, UsWidgetProvider.class).setAction(ACTION_MIDNIGHT);
        PendingIntent pi = PendingIntent.getBroadcast(c, 10, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long at = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 60_000;
        am.set(AlarmManager.RTC, at, pi);
    }
}
