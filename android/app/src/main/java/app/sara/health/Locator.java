package app.sara.health;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.location.LocationRequest;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import java.util.ArrayList;
import java.util.List;

/**
 * Where the phone is, from Android's own location service (GPS, network and, on Android 12+, the fused
 * provider; no Google Play services). Listens for up to the time limit and keeps the most accurate fix; stops
 * early once a fix is good enough. With no fresh fix, the newest last-known location is used.
 */
final class Locator {
    interface Done {
        /** best is null if nothing is known; stale is true when it is an old last-known location. */
        void got(Location best, boolean stale);
    }

    static final float GOOD_ENOUGH_M = 20f;
    static final float EXACT_M = 8f;  // someone asked "where am I?" and waits: hold out for the best the phone can do

    private Locator() {}

    static boolean allowed(Context c) {
        return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean enabled(Context c) {
        LocationManager lm = c.getSystemService(LocationManager.class);
        return lm != null && (Build.VERSION.SDK_INT < 28 || lm.isLocationEnabled());
    }

    /** Main thread. */
    @SuppressWarnings({"MissingPermission", "deprecation"})  // onStatusChanged: deprecated, but abstract before Android 11
    static void best(Context c, long timeoutMs, float enoughM, Done done) {
        Handler main = new Handler(Looper.getMainLooper());
        LocationManager lm = c.getSystemService(LocationManager.class);
        final Location[] best = {null};
        final boolean[] finished = {false};
        List<LocationListener> listeners = new ArrayList<>();
        Runnable finish = () -> {
            if (finished[0]) return;
            finished[0] = true;
            for (LocationListener l : listeners) {
                try {
                    lm.removeUpdates(l);
                } catch (RuntimeException ignored) {
                }
            }
            main.removeCallbacksAndMessages(listeners);
            if (best[0] != null) done.got(best[0], false);
            else {
                Location last = last(c);
                done.got(last, last != null);
            }
        };
        if (lm == null || !allowed(c)) {
            main.post(finish);
            return;
        }
        for (String p : providers()) {
            try {
                if (!lm.isProviderEnabled(p)) continue;
                LocationListener l = new LocationListener() {
                    @Override
                    public void onLocationChanged(Location loc) {
                        if (finished[0] || loc == null) return;
                        if (best[0] == null || (loc.hasAccuracy() && (!best[0].hasAccuracy() || loc.getAccuracy() < best[0].getAccuracy()))) {
                            best[0] = loc;
                        }
                        if (loc.hasAccuracy() && loc.getAccuracy() <= enoughM) finish.run();
                    }

                    // Abstract before Android 11: must exist or old phones crash when a provider changes state.
                    @Override
                    public void onStatusChanged(String provider, int status, Bundle extras) {}

                    @Override
                    public void onProviderEnabled(String provider) {}

                    @Override
                    public void onProviderDisabled(String provider) {}
                };
                if (Build.VERSION.SDK_INT >= 31) {
                    // Without this the combined source (GPS + Wi-Fi) runs at "balanced" and stays at about 200 m indoors.
                    lm.requestLocationUpdates(p, new LocationRequest.Builder(1000L).setQuality(LocationRequest.QUALITY_HIGH_ACCURACY).build(),
                            c.getMainExecutor(), l);
                } else {
                    lm.requestLocationUpdates(p, 1000L, 0f, l, Looper.getMainLooper());
                }
                listeners.add(l);
            } catch (RuntimeException ignored) {
                // provider missing on this phone, or permission withdrawn
            }
        }
        if (listeners.isEmpty()) {
            main.post(finish);
            return;
        }
        main.postAtTime(finish, listeners, android.os.SystemClock.uptimeMillis() + timeoutMs);
    }

    /** The newest location Android already knows. May be old or null. */
    @SuppressWarnings("MissingPermission")
    static Location last(Context c) {
        if (!allowed(c)) return null;
        LocationManager lm = c.getSystemService(LocationManager.class);
        Location newest = null;
        for (String p : providers()) {
            try {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (newest == null || l.getTime() > newest.getTime())) newest = l;
            } catch (RuntimeException ignored) {
            }
        }
        return newest;
    }

    private static String[] providers() {
        return Build.VERSION.SDK_INT >= 31
                ? new String[] {LocationManager.FUSED_PROVIDER, LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}
                : new String[] {LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER};
    }
}
