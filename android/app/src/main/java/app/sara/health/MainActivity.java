package app.sara.health;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.media.AudioAttributes;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Parcelable;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The Sara shell: one full-screen WebView showing the bundled web app from https://appassets.sara/ (files in
 * assets/web), with the SaraNative bridge. Drawn edge to edge: the WebView is padded by the system bars, and two
 * plain views behind the bars take the colours the page asks for (setBarColors), so the page never sits under a bar.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.sara";
    static final String ORIGIN = "https://" + HOST;
    static final String START_URL = ORIGIN + "/index.html";
    static final String ACTION_OPEN = "app.sara.health.OPEN";
    private static final String TAG = "Sara";
    private static final int STAGE = 0xFFF2F2F5; // app/src/styles.css --paper (light pages, 12 Dec)
    private static final int REQ_PERMISSIONS = 10;
    private static final int REQ_WEB_MIC = 11;
    private static final int REQ_FILE = 20;

    @SuppressLint("StaticFieldLeak")  // cleared in onDestroy; lets receivers reach the open page
    static volatile MainActivity current;
    /** Sara is on the screen: a reminder may open its question by itself (RingActivity "ask"). */
    static volatile boolean inFront;

    WebView web;
    Tts tts;
    Stt stt;
    volatile boolean pageIsOurs;
    private boolean destroyed;
    private LinearLayout root;
    private View navScrim;
    /** Height of the status bar and of the gesture line in CSS pixels, "35.6,15.3": the page lies under both and leaves the room itself. */
    volatile String safeArea = "0,0";
    private int navColor = STAGE;
    private boolean lightIcons = false; // dark icons on the light pages until the page says otherwise
    private ValueCallback<Uri[]> fileCallback;
    private WebChromeClient.FileChooserParams chooserParams;
    private Uri cameraUri;
    private Uri usedPhoto;
    private PermissionRequest pendingWebMic;
    private ConnectivityManager.NetworkCallback networkCallback;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        current = this;
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);  // CDP over adb for tests; debug builds only
        }
        edgeToEdge();
        buildViews();
        applyBars();
        setUpWebView();
        tts = new Tts(this, this::onTtsEvent);
        stt = new Stt(this);
        Reminders.ensureChannels(this);
        new Thread(() -> Reminders.run(getApplicationContext()), "sara-reminders").start();  // re-arm in case Android dropped it
        if (saved == null) handleOpen(getIntent());
        web.loadUrl(START_URL);
    }

    // ---------- window and bars ----------

    @SuppressWarnings("deprecation")
    private void edgeToEdge() {
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        if (Build.VERSION.SDK_INT < 35) {  // from Android 15 the bars are always transparent
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
        }
        if (Build.VERSION.SDK_INT >= 29) {
            w.setStatusBarContrastEnforced(false);
            w.setNavigationBarContrastEnforced(false);
        }
    }

    private void buildViews() {
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        navScrim = new View(this);
        web = new WebView(this);
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        root.addView(navScrim, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        setContentView(root);
        root.setOnApplyWindowInsetsListener(this::onInsets);
    }

    /** The page reaches the edges of the screen. Only the keyboard and a bar with three buttons push it up. */
    @SuppressWarnings("deprecation")
    private WindowInsets onInsets(View v, WindowInsets insets) {
        int left;
        int top;
        int right;
        int bottom;
        boolean over = false;  // the thin gesture line may lie on the page
        float px = getResources().getDisplayMetrics().density;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsets.Type.ime());
            left = bars.left;
            top = bars.top;
            right = bars.right;
            bottom = Math.max(bars.bottom, ime.bottom);
            over = bottom <= 32 * px;
        } else {
            left = insets.getSystemWindowInsetLeft();
            top = insets.getSystemWindowInsetTop();
            right = insets.getSystemWindowInsetRight();
            bottom = insets.getSystemWindowInsetBottom();
        }
        setHeight(navScrim, over ? 0 : bottom);
        root.setPadding(left, 0, right, 0);
        String now = top / px + "," + (over ? bottom / px : 0);
        if (!now.equals(safeArea)) {
            safeArea = now;
            web.evaluateJavascript("window.saraEdges && window.saraEdges()", null);
        }
        return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : insets.consumeSystemWindowInsets();
    }

    private static void setHeight(View v, int h) {
        ViewGroup.LayoutParams lp = v.getLayoutParams();
        if (lp.height != h) {
            lp.height = h;
            v.setLayoutParams(lp);
        }
    }

    /** From the bridge. lightIcons=true: white status/navigation icons, for a dark page. */
    void setBarColors(String navHex, boolean light) {
        Integer n = parseColor(navHex);
        if (n != null) navColor = n;
        lightIcons = light;
        applyBars();
    }

    @SuppressWarnings("deprecation")
    private void applyBars() {
        navScrim.setBackgroundColor(navColor);
        root.setBackgroundColor(navColor);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(lightIcons ? 0 : mask, mask);
            }
        } else {
            View d = w.getDecorView();
            int flags = d.getSystemUiVisibility();
            int dark = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility(lightIcons ? flags & ~dark : flags | dark);
        }
    }

    /** "#RGB", "#RRGGBB" or "#AARRGGBB"; null if unreadable. */
    static Integer parseColor(String hex) {
        if (hex == null) return null;
        String h = hex.trim();
        if (h.matches("#[0-9a-fA-F]{3}")) {
            h = "#" + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2) + h.charAt(3) + h.charAt(3);
        }
        if (!h.matches("#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})")) return null;
        try {
            return Color.parseColor(h);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    void keepScreenOn(boolean on) {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // ---------- WebView ----------

    @SuppressLint("SetJavaScriptEnabled")  // the page is the app; only Sara's own bundled files are loaded
    private void setUpWebView() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setAllowFileAccess(false);
        s.setGeolocationEnabled(true);
        s.setSupportZoom(false);
        // Follow the phone's font size, up to a point where the screens still fit.
        s.setTextZoom(Math.round(Math.min(getResources().getConfiguration().fontScale, 1.3f) * 100));
        web.setBackgroundColor(STAGE);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new SaraBridge(this), "SaraNative");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        // A service worker's requests skip the WebViewClient: answer them from the same bundled files.
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                return serve(request);
            }
        });
        watchNetwork();
    }

    static boolean isOurs(String url) {
        if (url == null) return false;
        Uri u = Uri.parse(url);
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost());
    }

    /** Pushes one event into the page; runs onMissed if nobody in the page is listening. */
    void deliver(String json, Runnable onMissed) {
        runOnUiThread(() -> {
            if (destroyed || web == null || !pageIsOurs) {
                if (onMissed != null) onMissed.run();
                return;
            }
            String js = "(function(e){var f=window.saraNativeEvent;if(typeof f!=='function')return false;"
                    + "try{f(e)}catch(x){console.error(x)}return true})(" + json + ")";
            web.evaluateJavascript(js, r -> {
                if (!"true".equals(r) && onMissed != null) onMissed.run();
            });
        });
    }

    private void onTtsEvent(JSONObject e) {
        if ("call".equals(e.optString("id")) && !"start".equals(e.optString("state"))) Calls.restoreCallVolume(this);
        Events.emit(this, e);
    }

    /** Files of the bundled web app. Paths without a file extension get index.html (client-side routes). */
    WebResourceResponse serve(WebResourceRequest req) {
        Uri u = req.getUrl();
        if (!HOST.equals(u.getHost())) return null;
        String path = u.getPath() == null || u.getPath().isEmpty() || u.getPath().equals("/") ? "/index.html" : u.getPath();
        if (path.contains("..")) return status(400, "Bad Request");
        String last = path.substring(path.lastIndexOf('/') + 1);
        String asset = "web" + (last.contains(".") ? path : "/index.html");
        try {
            InputStream in = getAssets().open(asset);
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            String mime = mime(asset);
            boolean text = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg");
            return new WebResourceResponse(mime, text ? "utf-8" : null, 200, "OK", headers, in);
        } catch (IOException e) {
            return status(404, "Not Found");
        }
    }

    private static WebResourceResponse status(int code, String reason) {
        return new WebResourceResponse("text/plain", "utf-8", code, reason, new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    static String mime(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        String ext = n.substring(n.lastIndexOf('.') + 1);
        switch (ext) {
            case "html": case "htm": return "text/html";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": case "map": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "gif": return "image/gif";
            case "ico": return "image/x-icon";
            case "woff": return "font/woff";
            case "woff2": return "font/woff2";
            case "ttf": return "font/ttf";
            case "otf": return "font/otf";
            case "wasm": return "application/wasm";
            case "mp3": return "audio/mpeg";
            case "wav": return "audio/wav";
            case "ogg": return "audio/ogg";
            case "m4a": return "audio/mp4";
            case "mp4": return "video/mp4";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            return serve(request);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (isOurs(url.toString())) return false;
            if (!request.isForMainFrame()) return true;  // no third-party frames: they would see SaraNative
            String scheme = url.getScheme() == null ? "" : url.getScheme();
            if (scheme.equals("tel")) {
                // Opens the dialer with the number filled in. A link never places a call by itself.
                try {
                    startActivity(new Intent(Intent.ACTION_DIAL, url));
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url));  // other sites, maps, WhatsApp: outside the app
            } catch (ActivityNotFoundException | SecurityException ignored) {
            }
            return true;
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            pageIsOurs = isOurs(url);
        }

        @Override
        public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
            pageIsOurs = isOurs(url);
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // The page's renderer crashed or was killed for memory: start the screen again instead of crashing.
            Log.w(TAG, "web renderer gone, crashed=" + detail.didCrash());
            if (view == web) {
                root.removeView(web);
                web.destroy();
                web = null;
                recreate();
            }
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            deleteUsedPhoto();
            fileCallback = callback;
            chooserParams = params;
            launchChooser();  // the camera app needs no permission while Sara doesn't declare CAMERA
            return true;
        }

        @Override
        public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(() -> {
                boolean audio = Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                if (!audio || !isOurs(request.getOrigin().toString())) {
                    request.deny();
                    return;
                }
                if (Perms.granted(MainActivity.this, Manifest.permission.RECORD_AUDIO)) {
                    request.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else {
                    if (pendingWebMic != null) pendingWebMic.deny();
                    pendingWebMic = request;
                    requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, REQ_WEB_MIC);
                }
            });
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pendingWebMic == request) pendingWebMic = null;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            callback.invoke(origin, isOurs(origin) && Locator.allowed(MainActivity.this), false);
        }
    }

    // ---------- file chooser (gallery or camera) ----------

    private static boolean acceptsImages(WebChromeClient.FileChooserParams p) {
        String[] types = p.getAcceptTypes();
        if (types == null || types.length == 0) return true;
        for (String t : types) {
            for (String one : t.split(",")) {
                String x = one.trim().toLowerCase(Locale.ROOT);
                if (x.isEmpty() || x.startsWith("image/") || x.equals("*/*") || x.endsWith(".jpg") || x.endsWith(".png")) return true;
            }
        }
        return false;
    }

    private void launchChooser() {
        if (fileCallback == null || chooserParams == null) return;
        Intent camera = null;
        cameraUri = null;
        if (acceptsImages(chooserParams)) {
            Uri out = newPhotoUri();
            if (out != null) {
                camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, out)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (camera.resolveActivity(getPackageManager()) != null) {
                    cameraUri = out;
                } else {
                    deleteQuietly(out);
                    camera = null;
                }
            }
        }
        try {
            if (camera != null && chooserParams.isCaptureEnabled()) {
                startActivityForResult(camera, REQ_FILE);  // <input capture>: straight to the camera
                return;
            }
            Intent pick = chooserParams.createIntent();
            if (chooserParams.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            }
            Intent chooser = Intent.createChooser(pick, null);
            if (camera != null) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Parcelable[] {camera});
            startActivityForResult(chooser, REQ_FILE);
        } catch (ActivityNotFoundException e) {
            finishChooser(null);
        }
    }

    /** A new, empty entry in Pictures/Sara for the camera to write into (no FileProvider needed). */
    private Uri newPhotoUri() {
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, "sara_" + System.currentTimeMillis() + ".jpg");
        v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        if (Build.VERSION.SDK_INT >= 29) v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Sara");
        try {
            return getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        } catch (RuntimeException e) {
            return null;  // Android 8/9 without storage permission: gallery only
        }
    }

    private void deleteQuietly(Uri u) {
        try {
            getContentResolver().delete(u, null, null);
        } catch (RuntimeException ignored) {
        }
    }

    /** The camera's copy lives in Pictures/Sara where other apps can read it: delete it once the page has read it. */
    private void deleteUsedPhoto() {
        if (usedPhoto != null) deleteQuietly(usedPhoto);
        usedPhoto = null;
    }

    private void finishChooser(Uri[] result) {
        if (cameraUri != null) {
            boolean used = false;
            if (result != null) for (Uri r : result) used |= cameraUri.equals(r);
            if (used) usedPhoto = cameraUri;  // the page is still reading it: deleted on the next pick or on exit
            else deleteQuietly(cameraUri);
        }
        cameraUri = null;
        chooserParams = null;
        if (fileCallback != null) fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != REQ_FILE) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK) {
            List<Uri> picked = new ArrayList<>();
            if (data != null && data.getClipData() != null) {
                for (int i = 0; i < data.getClipData().getItemCount(); i++) {
                    Uri u = data.getClipData().getItemAt(i).getUri();
                    if (u != null) picked.add(u);
                }
            } else if (data != null && data.getData() != null) {
                picked.add(data.getData());
            }
            if (picked.isEmpty() && cameraUri != null) picked.add(cameraUri);  // the camera wrote into our entry
            if (!picked.isEmpty()) result = picked.toArray(new Uri[0]);
        }
        finishChooser(result);
    }

    // ---------- permissions ----------

    void askPermissions(String json) {
        String[] missing = Perms.missing(this, json);
        if (missing.length == 0) {
            Events.emit(this, permissionsEvent());
            return;
        }
        requestPermissions(missing, REQ_PERMISSIONS);
    }

    static JSONObject permissionsEvent(android.content.Context c) {
        JSONObject e = Perms.state(c);
        Events.put(e, "type", "permissions");
        return e;
    }

    private JSONObject permissionsEvent() {
        return permissionsEvent(this);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == REQ_WEB_MIC && pendingWebMic != null) {
            if (Perms.granted(this, Manifest.permission.RECORD_AUDIO)) {
                pendingWebMic.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            } else {
                pendingWebMic.deny();
            }
            pendingWebMic = null;
        }
        Events.emit(this, permissionsEvent());
    }

    @SuppressLint("BatteryLife")  // reminders must ring on time; the person decides on the system screen
    void openSettings(String which) {
        String pkg = getPackageName();
        Intent i;
        switch (which == null ? "app" : which) {
            case "battery":
                i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + pkg));
                break;
            case "notifications":
                i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
                break;
            case "exact_alarm":
                i = Build.VERSION.SDK_INT >= 31
                        ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + pkg))
                        : appDetails();
                break;
            default:
                i = appDetails();
        }
        try {
            startActivity(i);
        } catch (ActivityNotFoundException | SecurityException e) {
            try {
                startActivity(appDetails());
            } catch (ActivityNotFoundException | SecurityException ignored) {
            }
        }
    }

    private Intent appDetails() {
        return new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
    }

    // ---------- location, share ----------

    void requestLocation(long withinMs, float enoughM) {
        if (!Locator.allowed(this)) {
            Events.emit(this, Events.obj("type", "location", "error", "no_permission"));
            return;
        }
        if (!Locator.enabled(this)) {
            Events.emit(this, Events.obj("type", "location", "error", "off"));
            return;
        }
        Locator.best(this, withinMs, enoughM, (Location l, boolean stale) -> {
            if (l == null) {
                Events.emit(this, Events.obj("type", "location", "error", "unavailable"));
                return;
            }
            JSONObject e = Events.obj("type", "location", "lat", l.getLatitude(), "lon", l.getLongitude(),
                    "accuracy", l.hasAccuracy() ? Math.round(l.getAccuracy()) : null, "at", l.getTime());
            if (stale) Events.put(e, "stale", true);
            Events.emit(this, e);
        });
    }

    /** The street address of a spot, from Android's own address service: free, no key, needs the internet. Never on the screen's thread. */
    void requestAddress(double lat, double lon, String lang) {
        new Thread(() -> {
            String line = null;
            try {
                List<Address> found = Geocoder.isPresent()
                        ? new Geocoder(this, new Locale(lang.startsWith("te") ? "te" : "en", "IN")).getFromLocation(lat, lon, 1) : null;
                if (found != null && !found.isEmpty()) line = found.get(0).getAddressLine(0);
            } catch (IOException | RuntimeException ignored) {
                // no internet, or the service is not there: the page asks the open map instead
            }
            Events.emit(this, line == null || line.trim().isEmpty()
                    ? Events.obj("type", "address", "error", "unavailable") : Events.obj("type", "address", "text", line.trim()));
        }, "sara-address").start();
    }

    void share(String text) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
        try {
            startActivity(Intent.createChooser(send, null));
        } catch (ActivityNotFoundException ignored) {
        }
    }

    // ---------- network state (navigator.onLine) ----------

    private void watchNetwork() {
        try {
            ConnectivityManager cm = getSystemService(ConnectivityManager.class);
            if (cm == null) return;
            web.setNetworkAvailable(cm.getActiveNetwork() != null);
            networkCallback = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    runOnUiThread(() -> {
                        if (web != null) web.setNetworkAvailable(true);
                    });
                }

                @Override
                public void onLost(Network network) {
                    runOnUiThread(() -> {
                        if (web != null) web.setNetworkAvailable(cm.getActiveNetwork() != null);
                    });
                }
            };
            cm.registerDefaultNetworkCallback(networkCallback);
        } catch (RuntimeException e) {
            networkCallback = null;
        }
    }

    // ---------- notification taps ----------

    /** A reminder notification was tapped: tell the page which screen to open (live, or queued until it drains). */
    private void handleOpen(Intent intent) {
        if (intent == null || !ACTION_OPEN.equals(intent.getAction())) return;
        JSONObject e = Events.obj("type", "open", "route", intent.getStringExtra("route"));
        for (String k : new String[] {"id", "kind", "medId", "time", "date", "wake"}) {
            String v = intent.getStringExtra(k);
            if (v != null && !v.isEmpty()) Events.put(e, k, v);
        }
        intent.setAction(Intent.ACTION_MAIN);  // handled once
        if (intent.getStringExtra("wake") != null) {
            // "Hey Sara" with Sara closed: the page opens the voice screen and listens once Sara has stood in front a moment.
            // Unlocking pauses and resumes her (A36, 13 Dec 2026): a microphone opened at once was closed again by that pause.
            woken = e;
            wokenAt = SystemClock.uptimeMillis();
            if (inFront) sendWoken();
            return;
        }
        Events.emit(this, e);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleOpen(intent);
    }

    private JSONObject woken;  // "Hey Sara" heard while Sara was closed, not yet given to the page
    private long wokenAt;

    private void sendWoken() {
        web.removeCallbacks(giveWoken);
        web.postDelayed(giveWoken, 700);
    }

    private final Runnable giveWoken = () -> {
        if (!inFront || woken == null) return;  // paused again: onResume tries once more
        JSONObject e = woken;
        woken = null;
        if (SystemClock.uptimeMillis() - wokenAt < 60_000) Events.emit(this, e);  // later it is no answer to her name any more
    };

    // ---------- lifecycle ----------

    @Override
    protected void onResume() {
        super.onResume();
        current = this;
        inFront = true;
        WakeService.hold(this, "main", true);  // the page waits for her name itself here
        WakeService.startIfWanted(this);  // only a screen in front may start a microphone service
        if (woken != null) sendWoken();
        if (web != null) web.onResume();
        showRinging();
    }

    /** Whoever opens Sara while her alarm rings wants its buttons. */
    void showRinging() {
        String key = RingService.ringing();
        if (key != null) startActivity(RingActivity.intent(this, key));
    }

    @Override
    protected void onPause() {
        inFront = false;
        // Never keep the microphone open behind another app.
        if (stt != null) stt.cancel();
        WakeService.hold(this, "main", false);  // "Hey Sara" with Sara closed, if switched on
        if (web != null) web.onPause();
        super.onPause();
    }

    private Object backCallback;  // an OnBackInvokedCallback (API 33+), kept as Object so older phones never load that class

    /**
     * Predictive back. While the page has something to go back to, Sara takes the Back gesture; otherwise the
     * system keeps it and shows its own back-to-home preview. Android 13+ only: older phones call onBackPressed.
     */
    @SuppressWarnings("deprecation")
    void setCanGoBack(boolean can) {
        if (Build.VERSION.SDK_INT < 33 || can == (backCallback != null)) return;
        if (can) {
            android.window.OnBackInvokedCallback cb = this::onBackPressed;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
            backCallback = cb;
        } else {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((android.window.OnBackInvokedCallback) backCallback);
            backCallback = null;
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript("(function(){try{return !!(window.saraBack&&window.saraBack())}catch(e){return false}})()", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);  // the page did not handle it: leave the app
        });
    }

    // Back on Home puts Sara in the background, it never closes her: an emergency or a talk in progress lives in the page.
    // Android does that itself only when she was opened from her home-screen icon. Opened any other way (a reminder,
    // adb) it finishes the activity instead, so here "finish" means "go to the background". Sara never closes herself.
    @Override
    public void finish() {
        moveTaskToBack(true);
    }

    @Override
    protected void onDestroy() {
        destroyed = true;
        if (current == this) current = null;
        if (tts != null) tts.shutdown();
        if (stt != null) stt.destroy();
        if (networkCallback != null) {
            try {
                getSystemService(ConnectivityManager.class).unregisterNetworkCallback(networkCallback);
            } catch (RuntimeException ignored) {
            }
        }
        if (pendingWebMic != null) pendingWebMic.deny();
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        deleteUsedPhoto();
        if (web != null) {
            root.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** Speech for the page: media volume, interrupts what is being said. */
    void speak(String text, String lang, String id, float rate) {
        tts.speak(text, lang, id, rate, AudioAttributes.USAGE_MEDIA, true);
    }
}
