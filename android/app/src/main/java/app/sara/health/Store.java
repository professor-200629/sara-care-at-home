package app.sara.health;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * Everything the shell keeps on the phone, in the app's private storage: the event queue, the last reminder
 * payload and its state, the AI key file and the backup file. Nothing here is ever logged.
 */
@SuppressLint("ApplySharedPref")  // commit() on purpose: a queued dose/SMS event or reminder state must survive a crash
final class Store {
    private static final String TAG = "SaraStore";
    private static final String PREFS = "sara";
    private static final String KEY_EVENTS = "event_queue";
    private static final String KEY_REMINDERS = "reminders_payload";
    private static final String KEY_REMINDER_STATE = "reminder_state";
    private static final String KEY_FAMILY_TEXTS = "family_texts";
    private static final int MAX_QUEUE = 300;
    static final String AI_KEY_FILE = "ai_key.txt";
    static final String MAPS_KEY_FILE = "maps_key.txt";
    static final String BACKUP_FILE = "backup.json";
    private static final int MAX_BACKUP_CHARS = 20 * 1024 * 1024;
    private static final Object LOCK = new Object();

    private Store() {}

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    // ---------- event queue (drainEvents) ----------

    static void queueEvent(Context c, JSONObject e) {
        synchronized (LOCK) {
            JSONArray list = array(prefs(c).getString(KEY_EVENTS, "[]"));
            list.put(e);
            while (list.length() > MAX_QUEUE) list.remove(0);  // oldest first out; a stuck queue must not grow forever
            prefs(c).edit().putString(KEY_EVENTS, list.toString()).commit();
        }
    }

    /** All queued events, oldest first, then the queue is empty. */
    static String drainEvents(Context c) {
        synchronized (LOCK) {
            String all = prefs(c).getString(KEY_EVENTS, "[]");
            prefs(c).edit().putString(KEY_EVENTS, "[]").commit();
            return all;
        }
    }

    // ---------- reminders ----------

    static String remindersPayload(Context c) {
        return prefs(c).getString(KEY_REMINDERS, "[]");
    }

    static void setRemindersPayload(Context c, String json) {
        prefs(c).edit().putString(KEY_REMINDERS, json).commit();
    }

    static JSONObject reminderState(Context c) {
        try {
            return new JSONObject(prefs(c).getString(KEY_REMINDER_STATE, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static void setReminderState(Context c, JSONObject state) {
        prefs(c).edit().putString(KEY_REMINDER_STATE, state.toString()).commit();
    }

    /** Which doses the family was told about (FamilyText). No names, no numbers. */
    static JSONObject familyTexts(Context c) {
        try {
            return new JSONObject(prefs(c).getString(KEY_FAMILY_TEXTS, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static void setFamilyTexts(Context c, JSONObject told) {
        prefs(c).edit().putString(KEY_FAMILY_TEXTS, told.toString()).commit();
    }

    // ---------- keys (files/ai_key.txt, files/maps_key.txt) ----------

    static String key(Context c, String file) {
        return clean(readFile(c, file));
    }

    /** Saves the key (trimmed, BOM stripped). An empty key deletes the file. */
    static boolean setKey(Context c, String file, String key) {
        String k = clean(key);
        if (k.isEmpty()) {
            File f = new File(c.getFilesDir(), file);
            return !f.exists() || f.delete();
        }
        if (!k.matches("[A-Za-z0-9._\\-]{16,400}")) return false;
        return writeFile(c, file, k);
    }

    private static String clean(String s) {
        // A key pasted from Windows PowerShell can start with a UTF-8 byte-order mark.
        return s == null ? "" : s.replace(String.valueOf((char) 0xFEFF), "").trim();
    }

    // ---------- backup (files/backup.json) ----------

    static boolean saveBackup(Context c, String json) {
        if (json == null || json.isEmpty() || json.length() > MAX_BACKUP_CHARS) return false;
        try {
            Object v = new JSONTokener(json).nextValue();
            if (!(v instanceof JSONObject) && !(v instanceof JSONArray)) return false;
        } catch (JSONException e) {
            return false;
        }
        return writeFile(c, BACKUP_FILE, json);
    }

    static String loadBackup(Context c) {
        return readFile(c, BACKUP_FILE);
    }

    // ---------- files ----------

    /** The file's text, or "" if it does not exist. */
    static String readFile(Context c, String name) {
        File f = new File(c.getFilesDir(), name);
        if (!f.exists()) return "";
        try {
            return new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
        } catch (IOException e) {
            Log.w(TAG, "read failed: " + name);
            return "";
        }
    }

    /** Write to a temp file, then rename, so a crash never leaves half a file. */
    static boolean writeFile(Context c, String name, String content) {
        File dir = c.getFilesDir();
        File tmp = new File(dir, name + ".tmp");
        File dst = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(content.getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        } catch (IOException e) {
            Log.w(TAG, "write failed: " + name);
            return false;
        }
        return tmp.renameTo(dst);  // rename(2) replaces the old file atomically on Android
    }

    private static JSONArray array(String s) {
        try {
            return new JSONArray(s);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }
}
