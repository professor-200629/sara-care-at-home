package app.sara.health;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.net.Uri;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.List;


/**
 * The ringing alarm, over the lock screen too: the time, what it is for, and two big buttons. Colours of app/src/styles.css.
 * With "ask" (a medicine's second ring, Reminders.askAloud) Sara also asks aloud whether it was taken and listens:
 * "yes" ticks the dose, "no" asks again in 10 minutes, nothing heard twice leaves the notification with its buttons.
 */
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
        boolean ask = intent.getBooleanExtra("ask", false) && !o.optString("ask", "").trim().isEmpty();
        status = null;
        if (ask) {
            status = new TextView(this);
            status.setTextSize(22);
            status.setTextColor(GO);
            status.setGravity(Gravity.CENTER);
            root.addView(status, row(LinearLayout.LayoutParams.WRAP_CONTENT, 22));
        }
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
        if (ask) startAsk(key, o, te);
    }

    // ---------- "Did you take it?" by voice ----------

    private TextView status;
    private Tts tts;
    private SpeechRecognizer rec;
    private String askKey;
    private boolean askTe;
    private int tries;
    private boolean asking;

    private void startAsk(String key, JSONObject o, boolean te) {
        askKey = key;
        askTe = te;
        tries = 0;
        asking = true;
        if (tts == null) tts = new Tts(this, e -> {
            String st = e.optString("state");
            if (!"done".equals(st) && !"error".equals(st)) return;
            String id = e.optString("id");
            if ("ask".equals(id)) listen();
            else if ("bye".equals(id)) finish();
        });
        say(o.optString("ask"), "ask");
    }

    private void say(String text, String id) {
        if (status != null) status.setText(askTe ? "సారా మాట్లాడుతోంది…" : "Sara is speaking…");
        tts.speak(text, askTe ? "te" : "en", id, 0.95f, AudioAttributes.USAGE_ALARM, true);
    }

    private void listen() {
        if (isFinishing() || !asking) return;
        if (!SpeechRecognizer.isRecognitionAvailable(this)
                || checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            stopAsking();
            return;
        }
        if (rec == null) {
            rec = SpeechRecognizer.createSpeechRecognizer(this);
            rec.setRecognitionListener(new RecognitionListener() {
                @Override public void onResults(Bundle b) { heard(b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)); }
                @Override public void onError(int error) {
                    Log.i("SaraAsk", "recognizer error " + error);  // a code only: what was heard is never logged
                    heard(null);
                }
                @Override public void onReadyForSpeech(Bundle b) { Log.i("SaraAsk", "ready"); }
                @Override public void onBeginningOfSpeech() { Log.i("SaraAsk", "speech began"); }
                @Override public void onRmsChanged(float v) { }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onPartialResults(Bundle b) { }
                @Override public void onEvent(int t, Bundle b) { }
            });
        }
        if (status != null) status.setText(askTe ? "వింటున్నాను… అవును లేదా లేదు" : "Listening… say yes or no");
        rec.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, askTe ? "te-IN" : "en-IN")
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5));
    }

    private void heard(List<String> said) {
        if (!asking || isFinishing()) return;
        int a = YesNo.answer(said);
        Log.i("SaraAsk", "answer " + a + " from " + (said == null ? 0 : said.size()) + " guesses, try " + tries);
        if (a > 0) {
            asking = false;
            Reminders.taken(this, askKey);
            say(askTe ? "ధన్యవాదాలు. వేసుకున్నట్టు గుర్తు పెట్టాను." : "Thank you. I have marked it as taken.", "bye");
        } else if (a < 0) {
            asking = false;
            Reminders.snooze(this, askKey);
            say(askTe ? "సరే. దయచేసి ఇప్పుడే వేసుకోండి. పది నిమిషాల తర్వాత మళ్ళీ అడుగుతాను."
                    : "Okay. Please take it now. I will ask you again in 10 minutes.", "bye");
        } else if (++tries < 2) {
            say(askTe ? "క్షమించండి, వినిపించలేదు. వేసుకున్నారా? అవును లేదా లేదు అని చెప్పండి."
                    : "Sorry, I didn't catch that. Did you take it? Please say yes or no.", "ask");
        } else {
            stopAsking();
        }
    }

    /** Nobody answered: the notification keeps its two buttons, and the 45-minute check still runs. */
    private void stopAsking() {
        asking = false;
        finish();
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

    // While this screen is in front the microphone is its own: "Hey Sara" with Sara closed waits (WakeService).
    @Override
    protected void onResume() {
        super.onResume();
        WakeService.hold(this, "ring", true);
    }

    @Override
    protected void onPause() {
        WakeService.hold(this, "ring", false);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (current == this) current = null;
        if (rec != null) rec.destroy();
        if (tts != null) {
            tts.shutdown();
            Events.emit(this, Events.obj("type", "reminderSpoken"));  // the page closed its microphone while the question ran
        }
        super.onDestroy();
    }
}
