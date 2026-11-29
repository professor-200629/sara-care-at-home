package org.saracare.home;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;

import android.media.AudioManager;
import android.webkit.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Arrays;

public class SaraActivity extends Activity {
    private static final String ORIGIN = "http://localhost:3227";
    private WebView view;
    private PermissionRequest pending;
    private PhoneVoice phoneVoice;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        view = new WebView(this);
        setContentView(view);
        view.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                         insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUserAgentString(settings.getUserAgentString() + " SaraAndroid/1");
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return !local(req.getUrl()) || !"/".equals(req.getUrl().getPath());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (!local(uri)) return missing();
                String path = uri.getPath();
                if (Arrays.asList("/api/speech", "/api/transcribe", "/api/playback").contains(path)) return null;
                String file = "/".equals(path) ? "index.html" : path.substring(1);
                if (!Arrays.asList("index.html","app.mjs","audio.mjs","care.mjs","style.css","icon.svg","manifest.webmanifest").contains(file)) return missing();
                String mime = file.endsWith(".mjs") ? "text/javascript" : file.endsWith(".css") ? "text/css" :
                    file.endsWith(".html") ? "text/html" : file.endsWith(".svg") ? "image/svg+xml" : "application/json";
                try { return new WebResourceResponse(mime, "UTF-8", getAssets().open(file)); }
                catch (IOException e) { return missing(); }
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest req) {
                if (!local(req.getOrigin()) || !Arrays.asList(req.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) { req.deny(); return; }
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else if (pending == null) {
                    pending = req;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 1);
                } else req.deny();
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest req) {
                if (pending == req) pending = null;
            }
        });
        phoneVoice = new PhoneVoice(this, view);
        view.addJavascriptInterface(phoneVoice, "SaraPhone");
        view.loadUrl(ORIGIN + "/");
    }
    private static boolean local(Uri uri) {
        return "http".equals(uri.getScheme()) && "localhost".equals(uri.getHost()) && uri.getPort() == 3227;
    }
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,new ByteArrayInputStream(new byte[0]));
    }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 2) phoneVoice.permissionResult(results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED);
        if (code == 1 && pending != null) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED)
                pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else pending.deny();
            pending = null;
        }
    }
    @Override public void onStop() {
        view.evaluateJavascript("window.dispatchEvent(new Event('sara-background'))", null);
        phoneVoice.setForeground(false);
        view.onPause();
        super.onStop();
    }
    @Override public void onStart() { super.onStart(); if (view != null) { view.onResume(); phoneVoice.setForeground(true); } }
    @Override public void onDestroy() { phoneVoice.close(); view.destroy(); super.onDestroy(); }
}
