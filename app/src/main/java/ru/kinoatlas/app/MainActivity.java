package ru.kinoatlas.app;

import android.app.Activity;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.os.Build;
import android.os.Bundle;
import android.net.Uri;
import android.graphics.Color;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;

public final class MainActivity extends Activity {
    private static final String DOMAIN = "appassets.androidplatform.net";
    private WebView atlas;
    private FrameLayout root;
    private android.widget.Button recovery;
    private boolean ready;
    private void offline() {
        ready = true;
        WebView old = atlas;
        atlas = null;
        root.removeAllViews();
        if (old != null) old.destroy();
        root.addView(new OfflineAtlas(this), -1, -1);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets padding = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::navigateBack);
        }
        if (getIntent().getBooleanExtra("offline",false)) {
            offline();
            return;
        }
        try {
            atlas = new WebView(this);
        } catch (RuntimeException unavailable) {
            offline();
            return;
        }
        root.addView(atlas, -1, -1);
        recovery = new android.widget.Button(this);
        recovery.setText("Открыть автономную карту");
        recovery.setAllCaps(false);
        recovery.setOnClickListener(v -> offline());
        root.postDelayed(() -> {
            if (!ready && atlas != null && !isDestroyed()) {
                root.addView(recovery, new FrameLayout.LayoutParams(-2,-2,android.view.Gravity.CENTER));
            }
        }, 6000);
        atlas.setBackgroundColor(Color.rgb(14,20,27));
        WebSettings settings = atlas.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setUserAgentString(settings.getUserAgentString()+" KinoAtlas/1.2 (ru.kinoatlas.app)");
        atlas.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (atlas == view && !isDestroyed()) offline();
                return true;
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (atlas == view) {
                    ready = true;
                    root.removeView(recovery);
                }
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame() && atlas == view) root.post(() -> {
                    if (atlas == view && !isDestroyed()) offline();
                });
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if ("https".equals(uri.getScheme()) && "tile.openstreetmap.org".equals(uri.getHost())
                    && !request.isForMainFrame()) return null;
                if (DOMAIN.equals(uri.getHost()) && path != null && path.matches("/[a-zA-Z0-9._/-]+") && !path.contains("..")) {
                    if (!request.isForMainFrame() && path.matches("/archive/[0-9]{1,8}[.]jpg")) {
                        try {
                            byte[] bytes = ArchivePhoto.load(path.substring(9,path.length()-4));
                            return new WebResourceResponse("image/jpeg",null,200,"OK",
                                java.util.Collections.singletonMap("Cache-Control","private, max-age=86400"),
                                new ByteArrayInputStream(bytes));
                        } catch (IOException ignored) {
                            return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,
                                new ByteArrayInputStream(new byte[0]));
                        }
                    }
                    String mime = path.endsWith(".js") ? "application/javascript" :
                        path.endsWith(".css") ? "text/css" : path.endsWith(".jpg") ? "image/jpeg" :
                        path.endsWith(".ttf") ? "font/ttf" : path.endsWith(".json") ? "application/json" : "text/html";
                    try {
                        return new WebResourceResponse(mime, mime.startsWith("text") ? "UTF-8" : null,
                            getAssets().open(path.substring(1)));
                    } catch (IOException ignored) { /* serve a local error below */ }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri target = request.getUrl();
                if ("https".equals(target.getScheme()) && request.isForMainFrame() && request.hasGesture()) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, target).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this,"Установите браузер для открытия ссылки",Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });
        
        atlas.loadUrl("https://"+DOMAIN+"/index.html");
    }
    private void navigateBack() {
        if (atlas == null) { finish(); return; }
        atlas.evaluateJavascript("typeof goBack === 'function' && goBack()", value -> {
            if (!"true".equals(value)) finish();
        });
    }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { navigateBack(); }
    @Override protected void onDestroy() {
        if (atlas != null) {
            root.removeView(atlas);
            atlas.destroy();
            atlas = null;
        }
        super.onDestroy();
    }
}
