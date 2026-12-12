package android.content;
import android.net.Uri;
import java.util.*;
public class Intent {
    public static final String ACTION_BOOT_COMPLETED = "boot", ACTION_MY_PACKAGE_REPLACED = "replaced", ACTION_TIME_CHANGED = "time", ACTION_TIMEZONE_CHANGED = "zone";
    public static final int FLAG_ACTIVITY_NEW_TASK = 1, FLAG_ACTIVITY_SINGLE_TOP = 2;
    private String action; private final Map<String, Object> extras = new HashMap<>();
    public Intent(Context c, Class<?> k) {}
    public Intent(String action) { this.action = action; }
    public Intent(Intent o) { action = o.action; extras.putAll(o.extras); }
    public Intent setAction(String a) { action = a; return this; }
    public String getAction() { return action; }
    public Intent setData(Uri u) { return this; }
    public Intent addFlags(int f) { return this; }
    public Intent putExtra(String k, String v) { extras.put(k, v); return this; }
    public String getStringExtra(String k) { return (String) extras.get(k); }
    public Intent putExtra(String k, int v) { extras.put(k, v); return this; }
    public int getIntExtra(String k, int d) { Object v = extras.get(k); return v == null ? d : (Integer) v; }
    public Intent putExtra(String k, byte[] v) { extras.put(k, v); return this; }
    public byte[] getByteArrayExtra(String k) { return (byte[]) extras.get(k); }
}
