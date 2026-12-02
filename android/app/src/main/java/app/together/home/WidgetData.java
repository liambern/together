package app.together.home;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Stores what the widgets show, and can refresh it straight from Supabase. */
final class WidgetData {
    private static final String PREFS = "together_widget";

    private WidgetData() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void save(Context c, String url, String key, String couple, String snapshot) {
        prefs(c).edit()
            .putString("url", url)
            .putString("key", key)
            .putString("couple", couple)
            .putString("snapshot", snapshot)
            .apply();
    }

    static JSONObject snapshot(Context c) {
        try {
            return new JSONObject(prefs(c).getString("snapshot", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static boolean hasSnapshot(Context c) {
        return prefs(c).contains("snapshot");
    }

    /** Fetches the latest data from the server. Must run off the main thread. */
    static boolean refreshFromServer(Context c) {
        SharedPreferences p = prefs(c);
        String url = p.getString("url", "");
        String key = p.getString("key", "");
        String couple = p.getString("couple", "");
        if (url.isEmpty() || key.isEmpty() || couple.isEmpty()) return false;
        HttpURLConnection con = null;
        try {
            String q = url + "/rest/v1/entries?select=kind,data,created_at"
                + "&kind=in.(together,shift,grocery,settings)"
                + "&couple=eq." + URLEncoder.encode(couple, "UTF-8");
            con = (HttpURLConnection) new URL(q).openConnection();
            con.setConnectTimeout(8000);
            con.setReadTimeout(8000);
            con.setRequestProperty("apikey", key);
            if (key.startsWith("eyJ")) con.setRequestProperty("Authorization", "Bearer " + key);
            con.setRequestProperty("x-couple", couple);
            con.setRequestProperty("Accept", "application/json");
            if (con.getResponseCode() != 200) return false;
            JSONArray rows = new JSONArray(readAll(con.getInputStream()));
            p.edit().putString("snapshot", build(rows).toString()).apply();
            return true;
        } catch (Exception e) {
            return false;
        } finally {
            if (con != null) con.disconnect();
        }
    }

    private static String readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toString(StandardCharsets.UTF_8.name());
    }

    /** Same shape as buildSnapshot() in src/lib/native.js. */
    private static JSONObject build(JSONArray rows) throws Exception {
        String today = LocalDate.now().toString();
        String until = LocalDate.now().plusDays(30).toString();
        String workerName = "Diana";
        String settingsCreated = null;
        List<JSONObject> together = new ArrayList<>();
        List<JSONObject> shifts = new ArrayList<>();
        List<String[]> groceries = new ArrayList<>();

        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.getJSONObject(i);
            String kind = row.optString("kind");
            JSONObject d = row.optJSONObject("data");
            if (d == null) continue;
            String date = d.optString("date", "");
            switch (kind) {
                case "settings": {
                    String created = row.optString("created_at", "");
                    if (settingsCreated == null || created.compareTo(settingsCreated) < 0) {
                        settingsCreated = created;
                        String w = d.optString("workerName", "");
                        if (!w.isEmpty()) workerName = w;
                    }
                    break;
                }
                case "together":
                    if (date.compareTo(today) >= 0) {
                        together.add(new JSONObject().put("date", date).put("status", d.optString("status", "locked")));
                    }
                    break;
                case "shift":
                    if (date.compareTo(today) >= 0 && date.compareTo(until) <= 0) {
                        shifts.add(new JSONObject()
                            .put("date", date)
                            .put("label", d.optString("label", ""))
                            .put("emoji", d.optString("emoji", ""))
                            .put("start", d.optString("start", ""))
                            .put("end", d.optString("end", "")));
                    }
                    break;
                case "grocery":
                    if (!d.optBoolean("done") && !d.optBoolean("archived")) {
                        groceries.add(new String[] { row.optString("created_at", ""), d.optString("name", "") });
                    }
                    break;
                default:
                    break;
            }
        }
        Collections.sort(together, (a, b) -> a.optString("date").compareTo(b.optString("date")));
        Collections.sort(shifts, (a, b) -> a.optString("date").compareTo(b.optString("date")));
        Collections.sort(groceries, (a, b) -> a[0].compareTo(b[0]));

        JSONArray t = new JSONArray();
        for (int i = 0; i < together.size() && i < 30; i++) t.put(together.get(i));
        JSONArray s = new JSONArray();
        for (JSONObject o : shifts) s.put(o);
        JSONArray g = new JSONArray();
        for (String[] o : groceries) g.put(o[1]);
        return new JSONObject().put("workerName", workerName).put("together", t).put("shifts", s).put("groceries", g);
    }
}
