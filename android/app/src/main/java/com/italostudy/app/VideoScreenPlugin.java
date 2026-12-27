package com.italostudy.app;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.WebViewListener;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * What the lesson player needs from the phone: turning sideways, hiding the system bars and
 * keeping the screen on. A web page can't do these itself inside an Android app.
 */
@CapacitorPlugin(name = "VideoScreen")
public class VideoScreenPlugin extends Plugin {

    private boolean wasFull = false;
    private boolean listening = false;

    /** mode: "closed", "open" (upright) or "full" (sideways). awake: keep the screen on. */
    @PluginMethod
    public void set(PluginCall call) {
        String mode = call.getString("mode", "closed");
        boolean awake = Boolean.TRUE.equals(call.getBoolean("awake", false));
        getActivity().runOnUiThread(() -> {
            apply(mode, awake);
            call.resolve();
        });
    }

    /** A reload would otherwise leave the phone sideways with no player on screen. */
    @Override
    protected void handleOnStart() {
        super.handleOnStart();
        if (listening) return;
        listening = true;
        bridge.addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageStarted(WebView view) {
                    apply("closed", false);
                }
            }
        );
    }

    private void apply(String mode, boolean awake) {
        boolean full = mode.equals("full");
        boolean closed = mode.equals("closed");
        Window window = getActivity().getWindow();

        if (awake) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        int orientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        if (full) orientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
        // Stay upright after leaving full screen, even if the phone is still held sideways.
        else if (!closed && wasFull) orientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        if (getActivity().getRequestedOrientation() != orientation && (full || closed || wasFull)) {
            getActivity().setRequestedOrientation(orientation);
        }
        wasFull = !closed && (full || wasFull);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams params = window.getAttributes();
            params.layoutInDisplayCutoutMode = full
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_DEFAULT;
            window.setAttributes(params);
        }

        // The strips behind the status bar and the camera take the player's colour.
        View frame = (View) bridge.getWebView().getParent();
        if (closed) frame.setBackground(null);
        else frame.setBackgroundColor(full ? Color.BLACK : Color.parseColor("#140829"));

        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        boolean night = (getContext().getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        bars.setAppearanceLightStatusBars(closed && !night);
        bars.setAppearanceLightNavigationBars(closed && !night);
        if (full) {
            bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsetsCompat.Type.systemBars());
        } else {
            bars.show(WindowInsetsCompat.Type.systemBars());
        }
    }
}
