package com.gambitmiami.game;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    private static final String LIVE_BASE = "https://sonjilox.github.io/chess-1007/";
    private static final String ASSET_BASE = "file:///android_asset/www/";
    private static final String[] LIVE_FILES = { "index.html", "game.js", "styles.css", "manifest.json" };
    private WebView webView;
    private File liveDir;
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
        hideSystemUI();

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

        liveDir = new File(getFilesDir(), "live_www");
        if (!liveDir.exists()) liveDir.mkdirs();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().equals("file:///android_asset/www/index.html");
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ASSET_BASE)) {
                    String name = url.substring(ASSET_BASE.length());
                    int q = name.indexOf('?');
                    if (q >= 0) name = name.substring(0, q);
                    for (String allowed : LIVE_FILES) {
                        if (allowed.equals(name)) {
                            File cached = new File(liveDir, name);
                            if (cached.exists() && cached.length() > 100) {
                                try {
                                    String mime = name.endsWith(".js") ? "application/javascript"
                                            : name.endsWith(".css") ? "text/css"
                                            : name.endsWith(".json") ? "application/json"
                                            : "text/html";
                                    return new WebResourceResponse(mime, "UTF-8", new FileInputStream(cached));
                                } catch (Exception ignored) {}
                            }
                        }
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }
        });
        // Keep the original file origin and path for 1.0 WebView localStorage.
        webView.addJavascriptInterface(lanBridge, "ChessLan");
        webView.loadUrl("file:///android_asset/www/index.html");
        setContentView(webView);
        checkLiveUpdate();
    }

    private String fetchText(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(4000);
        conn.setReadTimeout(8000);
        conn.setUseCaches(false);
        conn.setRequestProperty("Cache-Control", "no-cache");
        if (conn.getResponseCode() != 200) throw new Exception("HTTP " + conn.getResponseCode());
        try (InputStream in = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int r;
            while ((r = in.read(buf)) != -1) out.write(buf, 0, r);
            return out.toString("UTF-8");
        } finally {
            conn.disconnect();
        }
    }

    private void checkLiveUpdate() {
        new Thread(() -> {
            try {
                String sw = fetchText(LIVE_BASE + "sw.js?t=" + System.currentTimeMillis());
                File verFile = new File(liveDir, ".version");
                String localVer = "";
                if (verFile.exists()) {
                    try (FileInputStream in = new FileInputStream(verFile); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                        byte[] buf = new byte[256];
                        int r;
                        while ((r = in.read(buf)) != -1) out.write(buf, 0, r);
                        localVer = out.toString("UTF-8").trim();
                    }
                }
                String remoteVer = String.valueOf(sw.hashCode());
                if (remoteVer.equals(localVer)) return;
                for (String name : LIVE_FILES) {
                    String content = fetchText(LIVE_BASE + name + "?t=" + System.currentTimeMillis());
                    if (content.length() < 100) return;
                    File tmp = new File(liveDir, name + ".tmp");
                    try (FileOutputStream fos = new FileOutputStream(tmp)) {
                        fos.write(content.getBytes("UTF-8"));
                    }
                    tmp.renameTo(new File(liveDir, name));
                }
                try (FileOutputStream fos = new FileOutputStream(verFile)) {
                    fos.write(remoteVer.getBytes("UTF-8"));
                }
                runOnUiThread(() -> {
                    if (webView != null) webView.reload();
                });
            } catch (Exception ignored) {
                // Offline or unreachable — keep using cached/bundled files.
            }
        }).start();
    }

    private void hideSystemUI() {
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
        if (hasFocus) hideSystemUI();
    }

    @Override
    public void onBackPressed() {
        webView.evaluateJavascript("window.dispatchEvent(new Event('androidback',{cancelable:true}))",
                new android.webkit.ValueCallback<String>() {
                    @Override public void onReceiveValue(String unhandled) {
                        if ("true".equals(unhandled)) moveTaskToBack(true);
                    }
                });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('gamebackground'))", null);
            webView.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.evaluateJavascript("window.dispatchEvent(new Event('gameforeground'))", null);
        }
        hideSystemUI();
    }

    @Override
    protected void onDestroy() {
        lanBridge.stop();
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
