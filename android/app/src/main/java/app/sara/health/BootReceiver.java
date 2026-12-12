package app.sara.health;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * After a restart, an app update, a clock or time-zone change, or the exact-alarm permission being granted:
 * set the reminder alarm again from the last syncReminders payload (Android forgets alarms on restart).
 */
public class BootReceiver extends BroadcastReceiver {
    private static final Set<String> ACTIONS = new HashSet<>(Arrays.asList(
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED, Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED, "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"));

    @Override
    public void onReceive(Context c, Intent intent) {
        if (intent == null || !ACTIONS.contains(intent.getAction())) return;
        Reminders.ensureChannels(c);
        Reminders.run(c);
    }
}
