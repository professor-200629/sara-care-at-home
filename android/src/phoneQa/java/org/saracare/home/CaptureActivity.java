package org.saracare.home;

import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.os.Handler;
import android.os.Looper;
import android.view.PixelCopy;
import android.view.View;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

// Only present in the isolated phoneQa APK. PixelCopy reads Sara's window.
public class CaptureActivity extends SaraActivity {
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (!intent.getBooleanExtra("frame", false)) return;
        View root = findViewById(android.R.id.content);
        int[] pos = new int[2];
        root.getLocationInWindow(pos);
        Rect crop = new Rect(pos[0], pos[1], pos[0] + root.getWidth(), pos[1] + root.getHeight());
        android.view.WindowInsets insets = root.getRootWindowInsets();
        if (insets != null) {
            crop.top = Math.max(crop.top, insets.getSystemWindowInsetTop());
            crop.bottom = Math.min(crop.bottom, getWindow().getDecorView().getHeight() - insets.getSystemWindowInsetBottom());
        }
        if (crop.isEmpty()) return;
        Bitmap bitmap = Bitmap.createBitmap(crop.width(), crop.height(), Bitmap.Config.ARGB_8888);
        PixelCopy.request(getWindow(), crop, bitmap, result -> {
            try {
                if (result != PixelCopy.SUCCESS) return;
                File temp = new File(getCacheDir(), "capture.tmp");
                try (FileOutputStream stream = new FileOutputStream(temp)) {
                    bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream);
                }
                temp.renameTo(new File(getCacheDir(), "capture.png"));
            } catch (IOException error) {
                android.util.Log.e("SaraQA", "Unable to save QA frame", error);
            } finally { bitmap.recycle(); }
        }, new Handler(Looper.getMainLooper()));
    }
}
