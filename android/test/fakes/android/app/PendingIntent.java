package android.app;
import android.content.Context;
import android.content.Intent;
public class PendingIntent {
    public static final int FLAG_IMMUTABLE = 1, FLAG_UPDATE_CURRENT = 2, FLAG_MUTABLE = 4;
    public Intent intent;
    private static PendingIntent of(Intent i) { PendingIntent p = new PendingIntent(); p.intent = i; return p; }
    public static PendingIntent getActivity(Context c, int id, Intent i, int flags) { return of(i); }
    public static PendingIntent getBroadcast(Context c, int id, Intent i, int flags) { return of(i); }
}
