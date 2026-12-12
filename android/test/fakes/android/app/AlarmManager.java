package android.app;
public class AlarmManager {
    public static final int RTC_WAKEUP = 0;
    /** The one alarm Sara keeps: when the phone wakes her next. 0 = none. */
    public long next;
    public static class AlarmClockInfo { final long at; public AlarmClockInfo(long at, PendingIntent show) { this.at = at; } }
    public void cancel(PendingIntent p) { next = 0; }
    public void setAlarmClock(AlarmClockInfo i, PendingIntent p) { next = i.at; }
    public void setExactAndAllowWhileIdle(int type, long at, PendingIntent p) { next = at; }
    public void setAndAllowWhileIdle(int type, long at, PendingIntent p) { next = at; }
}
