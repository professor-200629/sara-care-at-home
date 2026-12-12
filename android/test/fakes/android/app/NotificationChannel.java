package android.app;
import android.media.AudioAttributes;
import android.net.Uri;
public class NotificationChannel {
    public final String id; public final int importance;
    public NotificationChannel(String id, CharSequence name, int importance) { this.id = id; this.importance = importance; }
    public void setDescription(String s) {}
    public void setSound(Uri u, AudioAttributes a) {}
    public void enableVibration(boolean b) {}
    public void setVibrationPattern(long[] p) {}
    public void setLockscreenVisibility(int v) {}
    public void setShowBadge(boolean b) {}
}
