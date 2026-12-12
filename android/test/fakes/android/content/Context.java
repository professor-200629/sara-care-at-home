package android.content;
import android.app.*;
import android.telephony.*;
import java.io.File;
import java.util.*;
/** One phone. "disk" is what stays after a restart. */
public class Context {
    public static final int MODE_PRIVATE = 0;
    public final Map<String, String> disk = new HashMap<>();
    public final AlarmManager alarms = new AlarmManager();
    public final NotificationManager notes = new NotificationManager();
    public final SmsManager sms = new SmsManager();
    public boolean smsAllowed = true, testBuild = false;
    public Context getApplicationContext() { return this; }
    public File getFilesDir() { return new File("."); }
    public int checkSelfPermission(String p) { return smsAllowed ? 0 : -1; }
    public android.content.res.Resources getResources() { return new android.content.res.Resources(testBuild); }
    @SuppressWarnings("unchecked")
    public <T> T getSystemService(Class<T> k) {
        if (k == AlarmManager.class) return (T) alarms;
        if (k == NotificationManager.class) return (T) notes;
        if (k == SmsManager.class) return (T) sms;
        return (T) new SubscriptionManager();
    }
    public SharedPreferences getSharedPreferences(String n, int m) {
        return new SharedPreferences() {
            public String getString(String k, String d) { return disk.getOrDefault(k, d); }
            public Editor edit() {
                return new Editor() {
                    public Editor putString(String k, String v) { disk.put(k, v); return this; }
                    public boolean commit() { return true; }
                };
            }
        };
    }
}
