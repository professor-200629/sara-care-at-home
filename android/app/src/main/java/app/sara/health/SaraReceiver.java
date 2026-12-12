package app.sara.health;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The reminder alarm, the Taken / Snooze buttons and SMS sent and delivery reports. Not exported: only Sara sends to it. */
public class SaraReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        String action = intent.getAction() == null ? "" : intent.getAction();
        switch (action) {
            case Sms.ACTION_SENT:
                Sms.onSent(c, intent, getResultCode());
                break;
            case Sms.ACTION_DELIVERED:
                Sms.onDelivered(c, intent);
                break;
            case Reminders.ACTION_TAKEN:
                Reminders.taken(c, intent.getStringExtra("key"));
                break;
            case Reminders.ACTION_SNOOZE:
                Reminders.snooze(c, intent.getStringExtra("key"));
                break;
            default:
                Reminders.run(c);
        }
    }
}
