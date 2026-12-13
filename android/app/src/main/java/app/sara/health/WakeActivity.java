package app.sara.health;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.os.Bundle;

/**
 * "Hey Sara" on a locked phone (WakeService): this empty screen comes up over the lock, lights the screen and asks for the
 * fingerprint or PIN at once. Only after the owner unlocks does Sara open, listening. Nothing of Sara shows over the lock.
 */
public final class WakeActivity extends Activity {
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setShowWhenLocked(true);
        setTurnScreenOn(true);
        KeyguardManager km = getSystemService(KeyguardManager.class);
        if (!km.isKeyguardLocked()) {
            open();
            return;
        }
        km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
            @Override
            public void onDismissSucceeded() {
                open();
            }

            @Override
            public void onDismissCancelled() {
                finish();
            }

            @Override
            public void onDismissError() {
                finish();
            }
        });
    }

    private void open() {
        startActivity(new Intent(this, MainActivity.class).setAction(MainActivity.ACTION_OPEN)
                .putExtra("route", "talk").putExtra("wake", "1").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
