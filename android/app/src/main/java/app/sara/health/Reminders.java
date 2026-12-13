package app.sara.health;

import android.app.AlarmManager;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Reminders, run by Android itself so they work with the app closed and after a restart.
 *
 * The page sends the whole list with syncReminders (it replaces everything). One exact alarm is kept: the next
 * moment anything is due. When it fires, everything due is handled and the alarm is set again:
 *   - at "at": high-priority notification + the "spoken" text read aloud (SpeakService) + live "reminder" event;
 *   - a med not marked Taken is notified (and read) once more "againMin" (10) minutes after it rang;
 *   - Snooze 10 min: notified and read again 10 minutes after the tap; for a med the count starts again with that ring;
 *   - "reminder" (one the person asked for) rings like a med, on the alarm volume, with Done and Snooze; it is not repeated or missed;
 *     with "alarm": true it rings until one of the two is tapped (RingService, RingActivity);
 *   - "missedMin" (45) minutes after the first ring, and never before the second one: a med still not Taken is recorded
 *     as missed (dose event) and, only if "escalate" is set, the family gets one text (FamilyText);
 *   - "taken" is not a reminder: a dose the person marked after that text, so the family can be told that too.
 * State per occurrence is keyed by id + at, so a reused id on a new day is a new reminder. An occurrence that is
 * left out of a later syncReminders is finished: its notification, repeat and escalation are cancelled.
 */
final class Reminders {
    static final String ACTION_TICK = "app.sara.health.REMINDER_TICK";
    static final String ACTION_TAKEN = "app.sara.health.REMINDER_TAKEN";
    static final String ACTION_SNOOZE = "app.sara.health.REMINDER_SNOOZE";
    static final String CH_MEDS = "sara_meds";
    static final String CH_GENERAL = "sara_general";
    static final String CH_OWN = "sara_own";
    static final String CH_ALARM = "sara_alarm";
    static final String CH_VOICE = "sara_voice";
    static final String CH_FAMILY = "sara_family";
    static final int ACCENT = 0xFFD9603A;

    private static final String TAG = "SaraReminders";
    private static final long MIN = 60_000L;
    private static final int AGAIN_MIN = 10, MISSED_MIN = 45;  // only for a list saved by an older Sara: the page sends the times (app/src/core/missed.ts)
    private static final long SNOOZE_MS = 10 * MIN;
    private static final long LATE_LIMIT_MS = 60 * MIN;  // phone was off: older reminders are not rung late
    private static final long EARLY_MS = 5000;  // an alarm may fire a moment early
    private static final long SPEAK_DELAY_MS = 1500;  // let the notification chime finish first
    private static final int MAX_ITEMS = 500;
    private static final String K_AT = "_at";
    private static final String K_KEY = "_key";
    private static final Object LOCK = new Object();

    private Reminders() {}

    // ---------- from the page ----------

    /** Replaces all reminders. false if the JSON is not an array. */
    static boolean sync(Context c, String json) {
        JSONArray in;
        try {
            in = new JSONArray(json == null ? "" : json);
        } catch (JSONException e) {
            return false;
        }
        JSONArray clean = new JSONArray();
        Set<String> keys = new HashSet<>();
        int skipped = 0;
        for (int i = 0; i < in.length() && clean.length() < MAX_ITEMS; i++) {
            JSONObject o = in.optJSONObject(i);
            String id = o == null ? "" : o.optString("id", "").trim();
            long at = o == null ? 0 : o.optLong("at", 0);  // epoch milliseconds
            if (id.isEmpty() || at <= 0) {
                skipped++;
                continue;
            }
            String key = id + "@" + at;
            if (!keys.add(key)) continue;
            Events.put(o, K_AT, at);
            Events.put(o, K_KEY, key);
            clean.put(o);
        }
        if (skipped > 0) Log.w(TAG, skipped + " reminder(s) without id or a readable time were skipped");
        synchronized (LOCK) {
            JSONObject state = Store.reminderState(c);
            List<String> gone = new ArrayList<>();
            for (Iterator<String> it = state.keys(); it.hasNext(); ) {
                String k = it.next();
                if (!keys.contains(k)) gone.add(k);
            }
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            for (String k : gone) {
                state.remove(k);
                nm.cancel(notificationId(k));
                RingService.stop(k);
            }
            Store.setRemindersPayload(c, clean.toString());
            Store.setReminderState(c, state);
        }
        run(c);
        return true;
    }

    // ---------- the alarm ----------

    /** Handle everything due now, then set the alarm for the next thing. Safe to call any time. */
    static void run(Context c) {
        synchronized (LOCK) {
            long now = System.currentTimeMillis();
            long horizon = now + EARLY_MS;
            JSONArray items = items(c);
            JSONObject state = Store.reminderState(c);
            long next = Long.MAX_VALUE;
            long nextAlarm = Long.MAX_VALUE;
            boolean changed = false;
            List<JSONObject> missed = new ArrayList<>();
            List<JSONObject> taken = new ArrayList<>();
            for (int i = 0; i < items.length(); i++) {
                JSONObject o = items.optJSONObject(i);
                if (o == null) continue;
                String key = o.optString(K_KEY);
                long at = o.optLong(K_AT);
                JSONObject s = state.optJSONObject(key);
                if (s == null) s = new JSONObject();
                boolean marked = "taken".equals(kind(o));
                if (marked || s.optBoolean("taken")) {
                    Events.put(o, "_takenAt", marked ? at : s.optLong("takenAt"));
                    taken.add(o);
                    continue;
                }

                if (!s.optBoolean("fired")) {
                    if (at > horizon) {
                        next = Math.min(next, at);
                        if (isAlarm(o)) nextAlarm = Math.min(nextAlarm, at);
                        continue;
                    }
                    Events.put(s, "fired", true);
                    Events.put(s, "firedAt", now);
                    if (now - at > LATE_LIMIT_MS) Events.put(s, "stale", true);
                    Events.put(state, key, s);
                    changed = true;
                    if (s.optBoolean("stale")) continue;
                    fire(c, o, false);
                }
                if (!rings(o) || s.optBoolean("stale")) continue;

                long snoozeUntil = s.optLong("snoozeUntil", 0);
                if (snoozeUntil > 0) {
                    if (snoozeUntil <= horizon) {
                        Events.put(s, "snoozeUntil", 0);
                        Events.put(s, "firedAt", now);  // a snooze is an answer: two rings again before the family is told
                        Events.put(s, "repeated", false);
                        Events.put(state, key, s);
                        changed = true;
                        fire(c, o, true);
                    } else {
                        next = Math.min(next, snoozeUntil);
                        if (isAlarm(o)) nextAlarm = Math.min(nextAlarm, snoozeUntil);
                    }
                }
                if (isMed(o) && !s.optBoolean("repeated") && s.optLong("snoozeUntil", 0) == 0) {
                    long repeatAt = s.optLong("firedAt", at) + againMs(o);
                    if (repeatAt <= horizon) {
                        Events.put(s, "repeated", true);
                        Events.put(s, "againAt", now);
                        Events.put(state, key, s);
                        changed = true;
                        fire(c, o, true);
                    } else {
                        next = Math.min(next, repeatAt);
                    }
                }

                if (isMed(o) && s.optBoolean("repeated") && s.optLong("snoozeUntil", 0) == 0 && !s.optBoolean("missed")) {
                    long firedAt = s.optLong("firedAt", at);
                    long againAt = s.optLong("againAt", firedAt + againMs(o));
                    long deadline = againAt + missedMs(o) - againMs(o);  // from when it really rang: a late second ring still gets its full wait
                    if (deadline <= horizon) {
                        Events.put(s, "missed", true);
                        Events.put(s, "missedAt", now);
                        Events.put(state, key, s);
                        changed = true;
                        Events.put(o, "_rang", new JSONArray().put(firedAt).put(againAt));
                        Events.put(o, "_due", deadline);
                        missed.add(o);
                    } else {
                        next = Math.min(next, deadline);
                    }
                }
            }
            if (changed) Store.setReminderState(c, state);  // saved before any text goes out, so it is never sent twice
            FamilyText.missed(c, missed, now);
            next = Math.min(next, FamilyText.confirmed(c, taken, now));
            schedule(c, next, next == nextAlarm, now);
        }
    }

    /** "I took it" (a med) or "Done" (the person's own reminder) on the notification. */
    static void taken(Context c, String key) {
        if (key == null) return;
        synchronized (LOCK) {
            JSONObject state = Store.reminderState(c);
            JSONObject s = state.optJSONObject(key);
            if (s == null) s = new JSONObject();
            if (!s.optBoolean("taken")) {
                long now = System.currentTimeMillis();
                Events.put(s, "taken", true);
                Events.put(s, "takenAt", now);
                Events.put(state, key, s);
                Store.setReminderState(c, state);
                JSONObject item = find(items(c), key);
                if (item != null && isMed(item)) Events.emit(c, doseEvent(item, "taken", now));
            }
            c.getSystemService(NotificationManager.class).cancel(notificationId(key));
        }
        SpeakService.stopSpeaking();
        RingService.stop(key);
        run(c);
    }

    /** "Snooze 10 min" on the notification: ring and read again in 10 minutes. */
    static void snooze(Context c, String key) {
        if (key == null) return;
        synchronized (LOCK) {
            JSONObject state = Store.reminderState(c);
            JSONObject s = state.optJSONObject(key);
            if (s == null || s.optBoolean("taken")) return;
            long now = System.currentTimeMillis();
            Events.put(s, "snoozeUntil", now + SNOOZE_MS);
            Events.put(state, key, s);
            Store.setReminderState(c, state);
            c.getSystemService(NotificationManager.class).cancel(notificationId(key));
            JSONObject item = find(items(c), key);
            if (item != null && isMed(item)) Events.emit(c, doseEvent(item, "snoozed", now));
        }
        SpeakService.stopSpeaking();
        RingService.stop(key);
        run(c);
    }

    // ---------- ringing ----------

    private static void fire(Context c, JSONObject o, boolean again) {
        boolean alarm = isAlarm(o) && RingService.start(c, o.optString(K_KEY));
        boolean asked = !alarm && again && isMed(o) && askAloud(c, o);
        if (!alarm && !asked) ringShort(c, o);
        JSONObject e = Events.obj("type", "reminder", "id", o.optString("id"), "kind", kind(o),
                "medId", o.has("medId") ? o.opt("medId") : null, "time", time(o), "date", date(o),
                "aloud", !o.optString("spoken", "").trim().isEmpty());  // the page closes its microphone until "reminderSpoken"
        if (alarm) Events.put(e, "alarm", true);
        if (again) Events.put(e, "again", true);
        Events.emit(c, e);
        Log.i(TAG, "reminder rang" + (again ? " again" : ""));
    }

    /**
     * A medicine's second ring (Balu, 13 Dec: "by voice only"): the big screen asks "did you take your ...?" aloud and listens
     * (RingActivity "ask"); "yes" ticks the dose, "no" asks again in 10 minutes. Android opens a screen by itself only on a
     * locked or dark phone, or over Sara herself: false otherwise, and the old ring with its spoken words stays.
     */
    private static boolean askAloud(Context c, JSONObject o) {
        if (o.optString("ask", "").trim().isEmpty()) return false;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        boolean locked = !c.getSystemService(PowerManager.class).isInteractive()
                || c.getSystemService(KeyguardManager.class).isKeyguardLocked();
        boolean front = MainActivity.inFront;
        if (!front && (!locked || (Build.VERSION.SDK_INT >= 34 && !nm.canUseFullScreenIntent()))) return false;
        String key = o.optString(K_KEY);
        Intent ask = RingActivity.intent(c, key).putExtra("ask", true);
        PendingIntent screen = PendingIntent.getActivity(c, notificationId(key), ask,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        try {
            ensureChannels(c);
            nm.notify(notificationId(key), builder(c, o, CH_MEDS).setContentIntent(screen).setFullScreenIntent(screen, true).build());
            if (front) c.startActivity(ask);
            return true;
        } catch (RuntimeException e) {
            Log.w(TAG, "question not shown: " + e.getClass().getSimpleName());
            return false;
        }
    }

    /** The notification with its chime, then the words once. */
    static void ringShort(Context c, JSONObject o) {
        try {
            post(c, o);
        } catch (RuntimeException e) {
            Log.w(TAG, "notification not shown: " + e.getClass().getSimpleName());
        }
        String spoken = o.optString("spoken", "").trim();
        if (!spoken.isEmpty()) {
            SpeakService.speak(c, spoken, o.optString("lang", "en"),
                    rings(o) ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION, SPEAK_DELAY_MS);
        }
    }

    static void post(Context c, JSONObject o) {
        ensureChannels(c);
        c.getSystemService(NotificationManager.class)
                .notify(notificationId(o.optString(K_KEY)), builder(c, o, isMed(o) ? CH_MEDS : rings(o) ? CH_OWN : CH_GENERAL).build());
    }

    /** What RingService shows while it rings: opens the big screen by itself when the phone is locked. */
    static Notification alarmNotification(Context c, JSONObject o) {
        String key = o.optString(K_KEY);
        PendingIntent screen = PendingIntent.getActivity(c, notificationId(key), RingActivity.intent(c, key),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        // On a phone that is being used Samsung shows only this line, without the buttons: a tap opens the big screen.
        String tap = o.optString("lang", "en").startsWith("te") ? "ఆపడానికి ఇక్కడ నొక్కండి" : "Tap here to stop it";
        return builder(c, o, CH_ALARM)
                .setContentText(tap)
                .setStyle(new Notification.BigTextStyle().bigText(tap))
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)  // Sara says it aloud anyway, and the buttons must show on a locked phone
                .setContentIntent(screen)
                .setFullScreenIntent(screen, true)
                .setDeleteIntent(action(c, ACTION_TAKEN, key, notificationId(key)))  // swiped away: it must not ring on without buttons
                .setOngoing(true)
                .build();
    }

    static String doneLabel(JSONObject o) {
        boolean te = o.optString("lang", "en").toLowerCase(Locale.ROOT).startsWith("te");
        return isMed(o) ? (te ? "వేసుకున్నాను" : "I took it") : isAlarm(o) ? (te ? "ఆపు" : "Done") : te ? "అయింది" : "Done";
    }

    private static Notification.Builder builder(Context c, JSONObject o, String channel) {
        String key = o.optString(K_KEY);
        int nid = notificationId(key);
        boolean te = o.optString("lang", "en").toLowerCase(Locale.ROOT).startsWith("te");
        String title = o.optString("title", "").trim();
        if (title.isEmpty()) title = "Sara";
        String body = o.optString("body", "").trim();

        Intent open = new Intent(c, MainActivity.class)
                .setAction(MainActivity.ACTION_OPEN)
                .setData(Uri.parse("sara://open/" + Uri.encode(key)))
                .putExtra("route", route(o))
                .putExtra("id", o.optString("id"))
                .putExtra("kind", kind(o))
                .putExtra("time", time(o))
                .putExtra("date", date(o))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (o.has("medId")) open.putExtra("medId", o.optString("medId"));
        PendingIntent content = PendingIntent.getActivity(c, nid, open,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        Notification publicVersion = new Notification.Builder(c, channel)
                .setSmallIcon(R.drawable.ic_stat_sara)
                .setColor(ACCENT)
                .setContentTitle("Sara")
                .setContentText(te ? "రిమైండర్" : "Reminder")
                .build();
        Notification.Builder b = new Notification.Builder(c, channel)
                .setSmallIcon(R.drawable.ic_stat_sara)
                .setColor(ACCENT)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setWhen(o.optLong(K_AT))
                .setShowWhen(true)
                .setContentIntent(content)
                .setAutoCancel(!rings(o))
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setPublicVersion(publicVersion);
        if (rings(o)) {
            Icon icon = Icon.createWithResource(c, R.drawable.ic_stat_sara);
            String snoozeLabel = te ? "10 నిమిషాల తర్వాత" : "Snooze 10 min";
            b.addAction(new Notification.Action.Builder(icon, doneLabel(o), action(c, ACTION_TAKEN, key, nid)).build());
            b.addAction(new Notification.Action.Builder(icon, snoozeLabel, action(c, ACTION_SNOOZE, key, nid)).build());
        }
        return b;
    }

    private static PendingIntent action(Context c, String action, String key, int nid) {
        Intent i = new Intent(c, SaraReceiver.class).setAction(action)
                .setData(Uri.parse("sara://reminder/" + Uri.encode(key)))
                .putExtra("key", key);
        return PendingIntent.getBroadcast(c, nid, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void ensureChannels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        ringing(nm, CH_MEDS, "Medicine reminders", "Medicine times. Rings on the alarm volume, then Sara reads the reminder aloud.");
        ringing(nm, CH_OWN, "Your reminders", "What you asked Sara to remind you of. Rings on the alarm volume, then Sara reads it aloud.");
        if (nm.getNotificationChannel(CH_ALARM) == null) {
            NotificationChannel ch = new NotificationChannel(CH_ALARM, "Alarms", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Alarms you asked Sara for. They ring until you tap Done or Snooze.");
            ch.setSound(null, null);  // RingService plays the tune
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_GENERAL) == null) {
            NotificationChannel ch = new NotificationChannel(CH_GENERAL, "Reminders and updates", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Appointments, water, check-ins and other updates from Sara.");
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_FAMILY) == null) {
            NotificationChannel ch = new NotificationChannel(CH_FAMILY, "Texts to your family", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shown without a sound when Sara texts your family about a medicine that is not confirmed.");
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_VOICE) == null) {
            NotificationChannel ch = new NotificationChannel(CH_VOICE, "Reading reminders aloud", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shown for a few seconds while Sara reads a reminder aloud.");
            ch.setSound(null, null);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
    }

    /** A channel heard like an alarm, also with the ringer on silent. */
    private static void ringing(NotificationManager nm, String id, String name, String description) {
        if (nm.getNotificationChannel(id) != null) return;
        NotificationChannel ch = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(description);
        // The short notification chime, played as an alarm. A long alarm tune would drown out Sara reading the
        // reminder aloud right after it.
        ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION), new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build());
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[] {0, 700, 300, 700});
        ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        nm.createNotificationChannel(ch);
    }

    // ---------- scheduling ----------

    private static void schedule(Context c, long next, boolean alarm, long now) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent tick = PendingIntent.getBroadcast(c, 1,
                new Intent(c, SaraReceiver.class).setAction(ACTION_TICK),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (next == Long.MAX_VALUE) {
            am.cancel(tick);
            return;
        }
        long when = Math.max(next, now + 1000);
        try {
            if (alarm && Perms.canExact(c)) {  // a real alarm clock: never held back by a sleeping phone, and Android shows it as the next alarm
                am.setAlarmClock(new AlarmManager.AlarmClockInfo(when, PendingIntent.getActivity(c, 2,
                        new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)), tick);
            } else if (Perms.canExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, tick);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, tick);  // may be a few minutes late
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, tick);
        }
    }

    // ---------- helpers ----------

    private static JSONArray items(Context c) {
        try {
            return new JSONArray(Store.remindersPayload(c));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static JSONObject item(Context c, String key) {
        return find(items(c), key);
    }

    private static JSONObject find(JSONArray items, String key) {
        for (int i = 0; i < items.length(); i++) {
            JSONObject o = items.optJSONObject(i);
            if (o != null && key.equals(o.optString(K_KEY))) return o;
        }
        return null;
    }

    static JSONObject doseEvent(JSONObject o, String status, long at) {
        return Events.obj("type", "dose", "id", o.optString("id"), "medId", o.has("medId") ? o.opt("medId") : null,
                "date", date(o), "time", time(o), "status", status, "at", at);
    }

    private static boolean isMed(JSONObject o) {
        return "med".equals(kind(o));
    }

    /** Heard like an alarm, with buttons: medicines, and what the person asked to be reminded of. */
    private static boolean rings(JSONObject o) {
        return isMed(o) || "reminder".equals(kind(o));
    }

    /** Rings until it is stopped. */
    private static boolean isAlarm(JSONObject o) {
        return o.optBoolean("alarm") && "reminder".equals(kind(o));
    }

    private static String kind(JSONObject o) {
        String k = o.optString("kind", "").trim();
        if (!k.isEmpty()) return k;
        return o.has("medId") ? "med" : "general";  // kind is required by the contract; guess safely if missing
    }

    private static String route(JSONObject o) {
        switch (kind(o)) {
            case "med": return "meds";
            case "appointment": case "reminder": return "appointments";
            case "water": return "nutrition";
            case "checkin": return "checkin";
            case "advice": return "plan";
            default: return "home";
        }
    }

    private static long againMs(JSONObject o) {
        return Math.max(1, o.optInt("againMin", AGAIN_MIN)) * MIN;
    }

    private static long missedMs(JSONObject o) {
        return Math.max(againMs(o) + MIN, o.optInt("missedMin", MISSED_MIN) * MIN);
    }

    private static String date(JSONObject o) {
        String d = o.optString("date", "").trim();
        return d.isEmpty() ? new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(o.optLong(K_AT))) : d;
    }

    private static String time(JSONObject o) {
        String t = o.optString("time", "").trim();
        return t.isEmpty() ? new SimpleDateFormat("HH:mm", Locale.US).format(new Date(o.optLong(K_AT))) : t;
    }

    static int notificationId(String key) {
        return 2000 + (key.hashCode() & 0x0fffffff);
    }
}
