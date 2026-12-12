package android.app;
import android.content.Context;
import android.graphics.drawable.Icon;
public class Notification {
    public static final String CATEGORY_REMINDER = "reminder", CATEGORY_ALARM = "alarm", CATEGORY_STATUS = "status";
    public static final int VISIBILITY_PUBLIC = 1, VISIBILITY_PRIVATE = 0;
    public String channel, title, text;
    public static class Style {}
    public static class BigTextStyle extends Style { public BigTextStyle bigText(CharSequence s) { return this; } }
    public static class Action {
        public static class Builder { public Builder(Icon i, CharSequence t, PendingIntent p) {} public Action build() { return new Action(); } }
    }
    public static class Builder {
        private final Notification n = new Notification();
        public Builder(Context c, String channel) { n.channel = channel; }
        public Builder setSmallIcon(int i) { return this; }
        public Builder setColor(int c) { return this; }
        public Builder setContentTitle(CharSequence s) { n.title = "" + s; return this; }
        public Builder setContentText(CharSequence s) { n.text = "" + s; return this; }
        public Builder setStyle(Style s) { return this; }
        public Builder setCategory(String s) { return this; }
        public Builder setWhen(long w) { return this; }
        public Builder setShowWhen(boolean b) { return this; }
        public Builder setContentIntent(PendingIntent p) { return this; }
        public Builder setFullScreenIntent(PendingIntent p, boolean b) { return this; }
        public Builder setDeleteIntent(PendingIntent p) { return this; }
        public Builder setOngoing(boolean b) { return this; }
        public Builder setOnlyAlertOnce(boolean b) { return this; }
        public Builder setAutoCancel(boolean b) { return this; }
        public Builder setVisibility(int v) { return this; }
        public Builder setPublicVersion(Notification p) { return this; }
        public Builder addAction(Action a) { return this; }
        public Notification build() { return n; }
    }
}
