package app.sara.health;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/**
 * A medicine nobody confirmed after both rings: one text to the person's family, and one more when it is confirmed
 * after all. The page decides who gets it and writes the words ("escalate": name, phone, text, back, what), and only
 * after the person switched it on. Every step is shown in a quiet notification and told to the page.
 * What went out is kept per dose, apart from the reminder's own state: a dose that was marked, taken back or booked
 * again never brings a second text. Saved before the text goes out, so a crash can lose a text but not repeat one.
 */
final class FamilyText {
    private static final String TAG = "SaraFamily";
    private static final long LATE_MS = 2 * 3600_000L;  // phone was off: no text about a medicine of hours ago
    private static final long TAKE_BACK_MS = 60_000L;  // a tap by mistake can be undone before the family hears "confirmed"
    private static final long KEEP_MS = 3 * 86400_000L;
    private static final Object LOCK = new Object();

    private FamilyText() {}

    /** Both rings went unanswered. "_rang" on each item: when they were; "_due": when the family is to be told. */
    static void missed(Context c, List<JSONObject> doses, long now) {
        List<JSONObject> tell = new ArrayList<>();
        synchronized (LOCK) {
            JSONObject told = Store.familyTexts(c);
            for (JSONObject o : doses) {
                JSONObject who = who(o, "text");
                if (who == null || told.has(o.optString("id")) || now - o.optLong("_due") > LATE_MS) continue;
                Events.put(told, o.optString("id"), Events.obj("at", now, "to", mark(who), "state", "handed"));
                tell.add(o);
            }
            if (!tell.isEmpty()) save(c, told, now);
        }
        for (JSONObject o : doses) {
            JSONObject e = Reminders.doseEvent(o, "missed", now);
            Events.put(e, "rang", o.opt("_rang"));
            if (tell.contains(o)) {
                Events.put(e, "to", who(o, "text").optString("name"));
                Events.put(e, "text", "handed");
            }
            Events.emit(c, e);
        }
        send(c, tell, "text");
    }

    /** Doses marked as taken ("_takenAt"): whoever got the first text is told once. Returns when to look again. */
    static long confirmed(Context c, List<JSONObject> taken, long now) {
        List<JSONObject> tell = new ArrayList<>();
        synchronized (LOCK) {
            JSONObject told = Store.familyTexts(c);
            long due = 0;
            for (JSONObject o : taken) {
                JSONObject t = told.optJSONObject(o.optString("id"));
                JSONObject who = who(o, "back");
                long at = o.optLong("_takenAt");
                if (t == null || who == null || t.optBoolean("back") || "failed".equals(t.optString("state"))
                        || !mark(who).equals(t.optString("to")) || now - at > LATE_MS) continue;
                tell.add(o);
                due = Math.max(due, at + TAKE_BACK_MS);  // two marked one after the other: one text
            }
            if (tell.isEmpty()) return Long.MAX_VALUE;
            if (due > now) return due;
            for (JSONObject o : tell) Events.put(told.optJSONObject(o.optString("id")), "back", true);
            save(c, told, now);
        }
        send(c, tell, "back");
        return Long.MAX_VALUE;
    }

    private static void send(Context c, List<JSONObject> doses, String words) {
        if (doses.isEmpty()) return;
        JSONObject who = who(doses.get(0), words);
        JSONArray ids = new JSONArray();
        List<String> what = new ArrayList<>();
        for (JSONObject o : doses) {
            ids.put(o.optString("id"));
            what.add(who(o, words).optString("what"));
        }
        String all = String.join(", ", what);
        JSONObject e = Events.obj("type", "doseText", "ids", ids, "back", "back".equals(words), "name", who.optString("name"),
                "what", all, "lang", doses.get(0).optString("lang", "en"));
        show(c, e, "handed");
        Log.i(TAG, words + " for " + doses.size() + " dose(s)");
        Sms.send(c, who.optString("phone"), who.optString(words).replace("{what}", all), e, true);
    }

    /** From Sms: the phone network took the text, or why not. That it arrived, or was read, nobody here knows. */
    static void result(Context c, JSONObject e) {
        String state = !e.optBoolean("ok") ? "failed" : "test".equals(e.optString("reason")) ? "test" : "sent";
        JSONArray ids = e.optJSONArray("ids");
        if (!e.optBoolean("back")) {
            synchronized (LOCK) {
                JSONObject told = Store.familyTexts(c);
                for (int i = 0; i < ids.length(); i++) {
                    JSONObject t = told.optJSONObject(ids.optString(i));
                    if (t == null) continue;
                    if ("failed".equals(t.optString("state"))) return;  // one part of a long text failed: the others change nothing
                    Events.put(t, "state", state);
                }
                save(c, told, System.currentTimeMillis());
            }
        }
        show(c, e, state);
        Events.emit(c, Events.obj("type", "doseText", "ids", ids, "back", e.optBoolean("back"), "state", state,
                "reason", e.optString("reason"), "at", e.optLong("at")));
    }

    // ---------- the quiet notification ----------

    private static void show(Context c, JSONObject e, String state) {
        boolean te = e.optString("lang").startsWith("te");
        String n = e.optString("name");
        String title, then;
        switch (state) {
            case "handed":
                title = te ? n + " కి మెసేజ్" : "Text for " + n;
                then = te ? n + " కి పంపాల్సిన మెసేజ్ ఫోన్‌కి ఇచ్చాను." : "I gave a text for " + n + " to the phone.";
                break;
            case "sent":
                title = te ? n + " కి మెసేజ్ పంపాను" : "Text sent to " + n;
                then = te ? n + " కి ఒక మెసేజ్‌తో చెప్పాను." : "I told " + n + " with one text.";
                break;
            case "test":
                title = te ? "టెస్ట్: మెసేజ్ పంపలేదు" : "TEST: no text was sent";
                then = te ? n + " కి ఈ ఒక్క మెసేజ్ వెళ్ళేది." : "This would be one text for " + n + ".";
                break;
            default:
                title = te ? n + " కి మెసేజ్ వెళ్ళలేదు" : "Text to " + n + " not sent";
                then = (te ? n + " కి చెప్పలేకపోయాను: " : "I could not tell " + n + ": ") + why(e.optString("reason"), te) + ".";
        }
        String text = (e.optBoolean("back") ? te ? "ఇప్పుడు గుర్తు పెట్టారు: " : "Confirmed now: " : te ? "ఇంకా గుర్తు పెట్టలేదు: " : "Not confirmed yet: ")
                + e.optString("what") + ". " + then;
        int id = Reminders.notificationId("family:" + e.optJSONArray("ids").optString(0));  // the next step takes the place of the last
        Intent open = new Intent(c, MainActivity.class).setAction(MainActivity.ACTION_OPEN).setData(Uri.parse("sara://family/" + id))
                .putExtra("route", "meds").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Reminders.ensureChannels(c);
        Notification closed = new Notification.Builder(c, Reminders.CH_FAMILY).setSmallIcon(R.drawable.ic_stat_sara).setColor(Reminders.ACCENT)
                .setContentTitle("Sara").build();  // a locked phone tells nobody about the medicine
        c.getSystemService(NotificationManager.class).notify(id, new Notification.Builder(c, Reminders.CH_FAMILY)
                .setSmallIcon(R.drawable.ic_stat_sara)
                .setColor(Reminders.ACCENT)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_STATUS)
                .setContentIntent(PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setPublicVersion(closed)
                .build());
    }

    private static String why(String reason, boolean te) {
        switch (reason) {
            case "no_permission": return te ? "సారాకు మెసేజ్ పంపే అనుమతి లేదు" : "Sara is not allowed to send texts";
            case "no_service": case "radio_off": return te ? "ఫోన్‌కి సిగ్నల్ లేదు" : "the phone has no signal";
            case "bad_input": return te ? "ఫోన్ నంబర్ సరిగ్గా లేదు" : "the phone number is not right";
            default: return te ? "నెట్‌వర్క్ మెసేజ్ తీసుకోలేదు, సిమ్‌లో బ్యాలెన్స్ చూడండి" : "the network did not take it, please check the SIM's balance";
        }
    }

    // ---------- helpers ----------

    /** Who is to be told, or null: switched off, or a list saved by an older Sara, which had no switch of its own. */
    private static JSONObject who(JSONObject o, String words) {
        JSONObject e = o.optJSONObject("escalate");
        return e == null || e.optString("phone").isEmpty() || e.optString(words).isEmpty() || e.optString("what").isEmpty() ? null : e;
    }

    /** Enough to know the same number again, without keeping it here. */
    private static String mark(JSONObject who) {
        return Integer.toHexString(Sms.cleanNumber(who.optString("phone")).hashCode());
    }

    private static void save(Context c, JSONObject told, long now) {
        for (Iterator<String> it = told.keys(); it.hasNext(); ) {
            JSONObject t = told.optJSONObject(it.next());
            if (t == null || now - t.optLong("at") > KEEP_MS) it.remove();
        }
        Store.setFamilyTexts(c, told);
    }
}
