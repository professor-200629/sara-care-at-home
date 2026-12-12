package app.sara.health;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.PowerManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** The bridge's permission names, mapped to Android permissions, and their current state. */
final class Perms {
    private Perms() {}

    static String[] android(String name) {
        switch (name == null ? "" : name) {
            case "mic": return new String[] {Manifest.permission.RECORD_AUDIO};
            case "notifications":
                return Build.VERSION.SDK_INT >= 33 ? new String[] {Manifest.permission.POST_NOTIFICATIONS} : new String[0];
            // CALL_PHONE and READ_PHONE_STATE are one "Phone" dialog; the second lets Sara see when a call ends.
            case "calls": return new String[] {Manifest.permission.CALL_PHONE, Manifest.permission.READ_PHONE_STATE};
            case "sms": return new String[] {Manifest.permission.SEND_SMS};
            case "location":
                return new String[] {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION};
            case "callLog": return new String[] {Manifest.permission.READ_CALL_LOG};
            default: return new String[0];  // exactAlarm and battery are settings pages: use openSettings
        }
    }

    /** Android permissions behind the names in the JSON array that are not granted yet. */
    static String[] missing(Context c, String json) {
        List<String> out = new ArrayList<>();
        JSONArray names;
        try {
            names = new JSONArray(json == null ? "[]" : json);
        } catch (org.json.JSONException e) {
            return new String[0];
        }
        for (int i = 0; i < names.length(); i++) {
            for (String p : android(names.optString(i))) {
                if (!granted(c, p) && !out.contains(p)) out.add(p);
            }
        }
        return out.toArray(new String[0]);
    }

    static boolean granted(Context c, String p) {
        return c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED;
    }

    static JSONObject state(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        boolean notify = nm != null && nm.areNotificationsEnabled()
                && (Build.VERSION.SDK_INT < 33 || granted(c, Manifest.permission.POST_NOTIFICATIONS));
        PowerManager pm = c.getSystemService(PowerManager.class);
        return Events.obj(
                "mic", granted(c, Manifest.permission.RECORD_AUDIO),
                "notifications", notify,
                "calls", granted(c, Manifest.permission.CALL_PHONE),
                "sms", granted(c, Manifest.permission.SEND_SMS),
                "location", Locator.allowed(c),
                "callLog", granted(c, Manifest.permission.READ_CALL_LOG),
                "exactAlarm", canExact(c),
                "battery", pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName()));
    }

    static boolean canExact(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }
}
