package app.sara.health;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.net.Uri;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;

import org.json.JSONObject;

/** The ringing alarm, over the lock screen too: the time, what it is for, and two big buttons. Colours of app/src/styles.css. */
public class RingActivity extends Activity {
    private static final int STAGE = 0xFF06142F;
    private static final int STAGE_LOW = 0xFF10264C;
    private static final int INK = 0xFFFFFFFF;
    private static final int INK_2 = 0xFFCFD7F2;
    private static final int GO = 0xFFFFB08E;
    private static final int ON_GO = 0xFF2C0E06;

    @SuppressLint("StaticFieldLeak")  // cleared in onDestroy
    private static RingActivity current;

    static Intent intent(Context c, String key) {
        return new Intent(c, RingActivity.class)
                .setData(Uri.parse("sara://ring/" + Uri.encode(key))).putExtra("key", key)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
    }

    /** Main thread only. */
    static void close() {
        if (current != null) current.finish();
    }

    @Override
    @SuppressWarnings("deprecation")  // the window flags do the same on every Android version since 8
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        current = this;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        show(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        show(intent);
    }

    @SuppressWarnings("deprecation")  // getSystemWindowInset*: one call for every Android version
    private void show(Intent intent) {
        String key = intent.getStringExtra("key");
        JSONObject o = key == null ? null : Reminders.item(this, key);
        if (o == null) {
            finish();
            return;
        }
        boolean te = o.optString("lang", "en").startsWith("te");

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] {STAGE, STAGE_LOW}));
        root.setOnApplyWindowInsetsListener((v, in) -> {
            v.setPadding(dp(24), in.getSystemWindowInsetTop() + dp(24), dp(24), in.getSystemWindowInsetBottom() + dp(28));
            return in;
        });

        root.addView(new View(this), new LinearLayout.LayoutParams(0, 0, 1));
        TextClock clock = new TextClock(this);
        clock.setFormat12Hour("h:mm");
        clock.setFormat24Hour("H:mm");
        clock.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 96);  // dp: with the largest font it would not fit
        clock.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        clock.setTextColor(INK);
        clock.setGravity(Gravity.CENTER);
        root.addView(clock);
        TextView what = new TextView(this);
        what.setText(o.optString("title", "Sara"));
        what.setTextSize(30);
        what.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        what.setTextColor(INK);
        what.setGravity(Gravity.CENTER);
        what.setMaxLines(4);
        what.setEllipsize(TextUtils.TruncateAt.END);
        root.addView(what, row(LinearLayout.LayoutParams.WRAP_CONTENT, 12));
        TextView who = new TextView(this);
        who.setText(o.optString("body", ""));
        who.setTextSize(18);
        who.setTextColor(INK_2);
        who.setGravity(Gravity.CENTER);
        root.addView(who, row(LinearLayout.LayoutParams.WRAP_CONTENT, 10));
        root.addView(new View(this), new LinearLayout.LayoutParams(0, 0, 1));

        Button done = button(Reminders.doneLabel(o), 26, GO, ON_GO);
        done.setOnClickListener(v -> {
            Reminders.taken(this, key);
            finish();
        });
        root.addView(done, row(dp(92), 24));
        Button snooze = button(te ? "10 నిమిషాల తర్వాత" : "Snooze 10 min", 21, 0x1FFFFFFF, INK);
        snooze.setOnClickListener(v -> {
            Reminders.snooze(this, key);
            finish();
        });
        root.addView(snooze, row(dp(76), 14));
        setContentView(root);

        // It may jump in front of someone who is just tapping in Sara: that tap must not stop the alarm.
        done.setEnabled(false);
        snooze.setEnabled(false);
        root.postDelayed(() -> {
            done.setEnabled(true);
            snooze.setEnabled(true);
        }, 600);
    }

    private Button button(String label, int sp, int fill, int ink) {
        Button b = new Button(this, null, 0);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(sp);
        b.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        b.setTextColor(ink);
        b.setGravity(Gravity.CENTER);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(fill);
        shape.setCornerRadius(dp(28));
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(Color.argb(60, 255, 255, 255)), shape, null));
        return b;
    }

    private LinearLayout.LayoutParams row(int height, int topDp) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, height);
        p.topMargin = dp(topDp);
        return p;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    /** Back would leave it ringing without its buttons. */
    @Override
    @SuppressWarnings("deprecation")
    @SuppressLint("MissingSuperCall")
    public void onBackPressed() {
    }

    @Override
    protected void onDestroy() {
        if (current == this) current = null;
        super.onDestroy();
    }
}
