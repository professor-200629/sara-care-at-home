package app.sara.health;

import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.speech.SpeechRecognizer;
import android.webkit.JavascriptInterface;

/**
 * window.SaraNative: what the web app may ask Android to do. The contract is docs/NATIVE_BRIDGE.md.
 * Methods run on WebView's bridge thread; anything touching views, speech or activities hops to the UI thread.
 * Calls, texts and the stored key/backup refuse to work unless the page in the WebView is Sara's own.
 * Some methods also accept fewer arguments (JavaScript calls must match the Java argument count).
 */
final class SaraBridge {
    private final MainActivity a;

    SaraBridge(MainActivity activity) {
        a = activity;
    }

    private boolean trusted() {
        return a.pageIsOurs;
    }

    private static String str(String s) {
        return s == null || "undefined".equals(s) || "null".equals(s) ? "" : s;
    }

    // ---------- basics ----------

    @JavascriptInterface
    public boolean isNative() {
        return true;
    }

    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public String appVersion() {
        try {
            PackageInfo p = a.getPackageManager().getPackageInfo(a.getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
            return p.versionName + " (" + code + ")";
        } catch (PackageManager.NameNotFoundException e) {
            return "";
        }
    }

    // ---------- speech ----------

    @JavascriptInterface
    public void speak(String text, String lang, String id, double rate) {
        String t = str(text);
        String l = str(lang);
        String i = str(id);
        float r = rate > 0 ? (float) rate : 1f;
        a.runOnUiThread(() -> a.speak(t, l, i, r));
    }

    @JavascriptInterface
    public void stopSpeaking() {
        a.runOnUiThread(() -> a.tts.stop());
    }

    /** Gets the voice for this language ready ahead of the first sentence (Tts.tune says why). */
    @JavascriptInterface
    public void prepareVoice(String lang) {
        String l = str(lang);
        a.runOnUiThread(() -> a.tts.prepare(l));
    }

    /** {"en":bool,"te":bool,"ready":bool}. Waits up to 1.5 s for the voices to load when called right at start. */
    @JavascriptInterface
    public String ttsLanguages() {
        for (int i = 0; i < 30 && !a.tts.initDone(); i++) {
            try {
                Thread.sleep(50);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            }
        }
        org.json.JSONObject o = a.tts.languages();
        Events.put(o, "ready", a.tts.ready());
        return o.toString();
    }

    @JavascriptInterface
    public boolean canListen() {
        return SpeechRecognizer.isRecognitionAvailable(a);
    }

    @JavascriptInterface
    public void startListening(String lang) {
        startListening(lang, false);
    }

    /** nonstop: one session for many sentences, for writing down what a doctor says. */
    @JavascriptInterface
    public void startListening(String lang, boolean nonstop) {
        String l = str(lang);
        a.runOnUiThread(() -> {
            a.tts.stop();  // never let Sara hear herself
            a.stt.start(l, nonstop, false);
        });
    }

    /** "Hey Sara" also while Sara is closed (WakeService). ask: open the page where the person allows Sara over other apps. */
    @JavascriptInterface
    public void wakeWhenClosed(boolean on, boolean ask) {
        a.runOnUiThread(() -> WakeService.set(a, on, ask));
    }

    /** The microphone is open for Sara's name only, without a sound, until stopListening. */
    @JavascriptInterface
    public void startWaiting(String lang) {
        String l = str(lang);
        a.runOnUiThread(() -> a.stt.start(l, false, true));
    }

    /** A talk with Sara: one session for many sentences, English and Telugu together, without a sound, until stopListening. */
    @JavascriptInterface
    public void startTalking(String lang) {
        String l = str(lang);
        a.runOnUiThread(() -> {
            a.tts.stop();  // never let Sara hear herself
            a.stt.talk(l);
        });
    }

    /** Her name was heard: the waiting session goes on as a talk. */
    @JavascriptInterface
    public void hearBoth() {
        a.runOnUiThread(() -> a.stt.hearBoth());
    }

    /** The page has taken a sentence of the talk; the next words belong to a new one. */
    @JavascriptInterface
    public void nextSentence() {
        a.runOnUiThread(() -> a.stt.nextSentence());
    }

    @JavascriptInterface
    public void stopListening() {
        a.runOnUiThread(() -> a.stt.stop());
    }

    // ---------- reminders and queued events ----------

    @JavascriptInterface
    public boolean syncReminders(String json) {
        return Reminders.sync(a.getApplicationContext(), str(json));
    }

    @JavascriptInterface
    public String drainEvents() {
        return Store.drainEvents(a);
    }

    // ---------- phone ----------

    @JavascriptInterface
    public String dialEmergency(String number) {
        if (!trusted()) return "error";
        String n = str(number);
        return onUi(() -> Calls.dialEmergency(a, n));
    }

    @JavascriptInterface
    public String placeCall(String phone, boolean speaker) {
        if (!trusted()) return "error";
        return onUi(() -> Calls.placeCall(a, str(phone), speaker));
    }

    @JavascriptInterface
    public void speakIntoCall(String text, String lang) {
        if (!trusted()) return;
        String t = str(text);
        String l = str(lang);
        a.runOnUiThread(() -> Calls.speakIntoCall(a, t, l));
    }

    @JavascriptInterface
    public String sendSms(String phone, String text) {
        if (!trusted()) return "error";
        return Sms.send(a.getApplicationContext(), str(phone), str(text), Events.obj("source", "page"), false);
    }

    /** Like sendSms, plus a network delivery report if one comes; ref is copied into the "sms" and "sms-delivery" events. */
    @JavascriptInterface
    public String sendSmsRef(String phone, String text, String ref) {
        if (!trusted()) return "error";
        return Sms.send(a.getApplicationContext(), str(phone), str(text), Events.obj("source", "page", "ref", str(ref)), false, true);
    }

    /** True while a phone call is active or dialing out (Calls.inCall). */
    @JavascriptInterface
    public boolean inCall() {
        return trusted() && Calls.inCall(a);
    }

    // ---------- location ----------

    @JavascriptInterface
    public void requestLocation() {
        if (trusted()) a.runOnUiThread(() -> a.requestLocation(20_000, Locator.GOOD_ENOUGH_M));
    }

    /** For a person who asks where they are: the most exact fix found within this time. */
    @JavascriptInterface
    public void requestLocation(int withinMs) {
        if (trusted()) a.runOnUiThread(() -> a.requestLocation(Math.max(1_000, Math.min(60_000, withinMs)), Locator.EXACT_M));
    }

    @JavascriptInterface
    public void requestAddress(double lat, double lon, String lang) {
        if (trusted()) a.requestAddress(lat, lon, str(lang));
    }

    // ---------- device ----------

    @JavascriptInterface
    public String permissions() {
        return Perms.state(a).toString();
    }

    @JavascriptInterface
    public void requestPermissions(String json) {
        String j = str(json);
        a.runOnUiThread(() -> a.askPermissions(j));
    }

    @JavascriptInterface
    public void openSettings(String which) {
        String w = str(which);
        a.runOnUiThread(() -> a.openSettings(w));
    }

    /** true: show the alarm that rings now. false: stop it (an emergency). */
    @JavascriptInterface
    public void ringing(boolean show) {
        if (show) a.runOnUiThread(a::showRinging);
        else RingService.stop(null);
    }

    @JavascriptInterface
    public void keepScreenOn(boolean on) {
        a.runOnUiThread(() -> a.keepScreenOn(on));
    }

    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public void vibrate(double ms) {
        long d = Math.max(1, Math.min(5000, Math.round(ms > 0 ? ms : 200)));
        Vibrator v = Build.VERSION.SDK_INT >= 31
                ? a.getSystemService(VibratorManager.class).getDefaultVibrator()
                : a.getSystemService(Vibrator.class);
        if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE));
    }

    @JavascriptInterface
    public void share(String text) {
        String t = str(text);
        a.runOnUiThread(() -> a.share(t));
    }

    @JavascriptInterface
    public void setCanGoBack(boolean can) {
        a.runOnUiThread(() -> a.setCanGoBack(can));
    }

    @JavascriptInterface
    public void setBarColors(String statusHex, String navHex, boolean lightIcons) {
        String n = str(navHex);
        a.runOnUiThread(() -> a.setBarColors(n, lightIcons));  // the status bar has no colour of its own: the page lies under it
    }

    @JavascriptInterface
    public String safeArea() {
        return a.safeArea;
    }

    // ---------- storage ----------

    @JavascriptInterface
    public String getAiKey() {
        return trusted() ? Store.key(a, Store.AI_KEY_FILE) : "";
    }

    @JavascriptInterface
    public boolean setAiKey(String key) {
        return trusted() && Store.setKey(a, Store.AI_KEY_FILE, str(key));
    }

    @JavascriptInterface
    public String getMapsKey() {
        return trusted() ? Store.key(a, Store.MAPS_KEY_FILE) : "";
    }

    @JavascriptInterface
    public boolean setMapsKey(String key) {
        return trusted() && Store.setKey(a, Store.MAPS_KEY_FILE, str(key));
    }

    @JavascriptInterface
    public boolean saveBackup(String json) {
        return trusted() && Store.saveBackup(a, str(json));
    }

    @JavascriptInterface
    public String loadBackup() {
        return trusted() ? Store.loadBackup(a) : "";
    }

    // ---------- helpers ----------

    /** Runs on the UI thread and waits for the answer (startActivity must run there). */
    private String onUi(java.util.concurrent.Callable<String> task) {
        java.util.concurrent.FutureTask<String> f = new java.util.concurrent.FutureTask<>(task);
        a.runOnUiThread(f);
        try {
            return f.get(5, java.util.concurrent.TimeUnit.SECONDS);
        } catch (Exception e) {
            return "error";
        }
    }
}
