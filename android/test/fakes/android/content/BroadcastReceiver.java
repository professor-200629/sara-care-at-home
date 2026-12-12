package android.content;
public abstract class BroadcastReceiver {
    public int code;
    public final int getResultCode() { return code; }
    public abstract void onReceive(Context c, Intent i);
}
