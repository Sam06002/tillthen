package app.finco.local;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.os.Build;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import androidx.webkit.WebViewAssetLoader;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
    private static final int LIGHT_BACKGROUND = 0xfff7f8fa;
    private static final int DARK_BACKGROUND = 0xff111317;
    private static final int CREATE = 40, OPEN = 41;
    private static final int MAX_BYTES = 12 * 1024 * 1024;
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private WebView web;
    private FrameLayout frame;
    private String pendingExport;
    private boolean picking, modal;
    private BackRegistration back;

    private static final class BackRegistration {
        private final OnBackInvokedDispatcher dispatcher;
        private final OnBackInvokedCallback callback;
        BackRegistration(Activity activity, Runnable close) {
            dispatcher = activity.getOnBackInvokedDispatcher();
            callback = close::run;
            dispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
        }
        void release() { dispatcher.unregisterOnBackInvokedCallback(callback); }
    }

    private void setModal(boolean active) {
        modal = active;
        if (Build.VERSION.SDK_INT >= 33) {
            if (active && back == null) back = new BackRegistration(this, this::closeOverlay);
            if (!active && back != null) { back.release(); back = null; }
        }
    }

    private void closeOverlay() { web.evaluateJavascript("window.tillBack && window.tillBack()", null); }
    @Override public void onBackPressed() {
        if (modal) closeOverlay(); else super.onBackPressed();
    }

    private void result(String event, String value) {
        runOnUiThread(() -> {
            if (isDestroyed() || isFinishing()) return;
            web.evaluateJavascript("window.tillFileResult(" + JSONObject.quote(event) + "," + JSONObject.quote(value) + ")", null);
        });
    }

    private void onMessage(String message) {
        try {
            JSONObject command = new JSONObject(message);
            String action = command.getString("action");
            if ("back".equals(action)) { setModal(command.getBoolean("active")); return; }
            if ("theme".equals(action)) { applyTheme(command.getBoolean("dark")); return; }
            if (picking) return;
            boolean save = "save".equals(action);
            if (!save && !"open".equals(action)) return;
            Intent intent = new Intent(save ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(save ? "application/octet-stream" : "*/*");
            if (save) {
                pendingExport = command.getString("file");
                if (pendingExport.length() > MAX_BYTES) throw new IllegalArgumentException();
                intent.putExtra(Intent.EXTRA_TITLE, "TillThen.ttbackup");
            }
            picking = true;
            startActivityForResult(intent, save ? CREATE : OPEN);
        } catch (Exception error) {
            picking = false; pendingExport = null; result("error", "");
        }
    }

    @Override protected void onActivityResult(int request, int code, Intent data) {
        super.onActivityResult(request, code, data);
        if (request != CREATE && request != OPEN) return;
        picking = false;
        String export = pendingExport;
        pendingExport = null;
        if (code != RESULT_OK) { result("cancelled", ""); return; }
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !"content".equals(uri.getScheme())) { result("error", ""); return; }
        files.execute(() -> {
            try {
                if (request == CREATE) {
                    if (export == null) throw new IllegalStateException();
                    try (OutputStream output = getContentResolver().openOutputStream(uri, "wt")) {
                        output.write(export.getBytes(StandardCharsets.UTF_8));
                    }
                    result("saved", "");
                } else {
                    try (InputStream input = getContentResolver().openInputStream(uri)) {
                        ByteArrayOutputStream out = new ByteArrayOutputStream();
                        byte[] buffer = new byte[8192];
                        int n;
                        while ((n = input.read(buffer)) != -1) {
                            if (out.size() + n > MAX_BYTES) throw new IllegalArgumentException();
                            out.write(buffer, 0, n);
                        }
                        result("opened", out.toString("UTF-8"));
                    }
                }
            } catch (Exception error) { result("error", ""); }
        });
    }

    @Override protected void onDestroy() {
        setModal(false); files.shutdown(); super.onDestroy();
    }

    private boolean systemDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES;
    }

    private void applyTheme(boolean dark) {
        int color = dark ? DARK_BACKGROUND : LIGHT_BACKGROUND;
        frame.setBackgroundColor(color);
        web.setBackgroundColor(color);
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        getWindow().getDecorView().setSystemUiVisibility(dark ? 0 :
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }

    private void syncSystemTheme() {
        if (web != null) web.evaluateJavascript("window.tillSystemTheme && window.tillSystemTheme("
            + systemDark() + ")", null);
    }

    @Override public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        syncSystemTheme();
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.tillResume && window.tillResume()", null);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        // Shrink the WebView viewport instead of padding the WebView itself. This
        // also keeps fixed-position HTML (setup and intro) within the safe area.
        frame = new FrameLayout(this);
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                int handled = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.ime();
                android.graphics.Insets safe = insets.getInsets(handled);
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return new WindowInsets.Builder(insets)
                    .setInsets(handled, android.graphics.Insets.NONE)
                    .setDisplayCutout(null)
                    .build();
            }
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        web = new WebView(this);
        frame.addView(web, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        applyTheme(systemDark());
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        final WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                syncSystemTheme();
            }
            @Override public WebResourceResponse shouldInterceptRequest(
                WebView view, WebResourceRequest request
            ) {
                Uri url = request.getUrl();
                if ("https".equals(url.getScheme())
                    && WebViewAssetLoader.DEFAULT_DOMAIN.equals(url.getHost())
                    && url.getPort() == -1) {
                    WebResourceResponse response = assets.shouldInterceptRequest(url);
                    if (response != null) return response;
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found",
                    java.util.Collections.emptyMap(), new java.io.ByteArrayInputStream(new byte[0]));
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        settings.setUserAgentString(settings.getUserAgentString() + " TillThenAndroid");
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            String origin = "https://" + WebViewAssetLoader.DEFAULT_DOMAIN;
            WebViewCompat.addWebMessageListener(web, "TillFiles", Collections.singleton(origin),
                (view, message, source, mainFrame, reply) -> {
                    if (mainFrame && origin.equals(source.toString())) onMessage(message.getData());
                });
        }
        setContentView(frame);
        frame.requestApplyInsets();
        web.loadUrl("https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/assets/index.html");
    }
}
