package android.app;
import java.util.*;
public class NotificationManager {
    public static final int IMPORTANCE_LOW = 2, IMPORTANCE_HIGH = 4;
    public final Map<Integer, Notification> shown = new LinkedHashMap<>();
    public final Map<String, NotificationChannel> channels = new HashMap<>();
    public NotificationChannel getNotificationChannel(String id) { return channels.get(id); }
    public void createNotificationChannel(NotificationChannel c) { channels.put(c.id, c); }
    public void notify(int id, Notification n) { shown.put(id, n); }
    public void cancel(int id) { shown.remove(id); }
}
