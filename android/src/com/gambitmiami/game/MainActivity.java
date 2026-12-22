package com.gambitmiami.game;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView webView;
    private volatile boolean destroyed;
    private volatile LanSession lan;
    private final LanBridge lanBridge = new LanBridge();

    public final class LanBridge {
        @JavascriptInterface public synchronized String host() {
            stop();
            lan = LanSession.host(LanSession.PORT);
            return lan.code();
        }

        @JavascriptInterface public synchronized void join(String ip, String code) {
            stop();
            lan = LanSession.join(ip, code, LanSession.PORT);
        }

        @JavascriptInterface public synchronized void stop() {
            if (lan != null) lan.close();
            lan = null;
        }

        @JavascriptInterface public String addresses() { return LanSession.addresses(); }
        @JavascriptInterface public String state() {
            LanSession session = lan;
            return session == null ? "closed" : session.state();
        }
        @JavascriptInterface public void send(String data) {
            LanSession session = lan;
            if (session != null) session.send(data);
        }
        @JavascriptInterface public String poll() {
            LanSession session = lan;
            return session == null ? null : session.receive();
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setFlags(
                WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN
        );
        // Use both edges in landscape so the camera cutout cannot shift the menu.
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams params = window.getAttributes();
            params.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(params);
        }
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0f0718"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().equals("file:///android_asset/www/index.html");
            }

        });
        // Keep the original file origin and path for 1.0 WebView localStorage.
        webView.addJavascriptInterface(lanBridge, "ChessLan");
        webView.loadUrl("file:///android_asset/www/index.html");
        setContentView(webView);
        hideSystemUI();
    }

    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        if (webView != null) webView.post(this::hideSystemUI);
    }

    private void hideSystemUI() {
        if (destroyed || isFinishing()) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
                return;
            }
        }
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && !destroyed && !isFinishing() && !isDestroyed()) hideSystemUI();
    }

    @Override
    public void onBackPressed() {
        if (destroyed || isFinishing() || isDestroyed() || webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript("window.dispatchEvent(new Event('androidback',{cancelable:true}))",
                new android.webkit.ValueCallback<String>() {
                    @Override public void onReceiveValue(String unhandled) {
                        if (!destroyed && !isFinishing() && !isDestroyed() && "true".equals(unhandled)) {
                            moveTaskToBack(true);
                        }
                    }
                });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (!destroyed && webView != null) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('gamebackground'))", null);
            webView.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (!destroyed && webView != null) {
            webView.onResume();
            webView.evaluateJavascript("window.dispatchEvent(new Event('gameforeground'))", null);
        }
        if (!destroyed) hideSystemUI();
    }

    @Override
    protected void onDestroy() {
        destroyed = true;
        lanBridge.stop();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
