package com.italostudy.app;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private boolean pageDrawn = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        // Stay on Android's logo screen until the page has drawn its own, so no blank screen shows between.
        long startedAt = SystemClock.uptimeMillis();
        splash.setKeepOnScreenCondition(() -> !pageDrawn && SystemClock.uptimeMillis() - startedAt < 5000);
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageCommitVisible(WebView view, String url) {
                pageDrawn = true;
            }
        });
        registerPlugin(VideoScreenPlugin.class);
        super.onCreate(savedInstanceState);

        // Google Pay inside the website's checkout, which only the full build has.
        if (BuildConfig.SELLS_IN_APP && WebViewFeature.isFeatureSupported(WebViewFeature.PAYMENT_REQUEST)) {
            WebSettingsCompat.setPaymentRequestEnabled(getBridge().getWebView().getSettings(), true);
        }
    }
}
