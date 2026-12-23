package com.lacquerfan.studio;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Insets;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.WindowInsets;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
  private static final String ORIGIN = "https://appassets.androidplatform.net";
  private static final String DESK = ORIGIN + "/index.html";
  private final ExecutorService saves = Executors.newSingleThreadExecutor();
  private WebView desk;
  private WebMessagePort exportPort;
  private boolean saving;

  @SuppressLint("SetJavaScriptEnabled")
  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    FrameLayout frame = new FrameLayout(this);
    frame.setBackgroundColor(0xfff4f0e7);
    setContentView(frame);
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      frame.setOnApplyWindowInsetsListener((view, insets) -> {
        Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
        view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
        return WindowInsets.CONSUMED;
      });
    }

    desk = new WebView(this);
    frame.addView(desk);
    desk.setBackgroundColor(0xfff4f0e7);
    desk.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
    WebSettings settings = desk.getSettings();
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setBlockNetworkLoads(true);
    settings.setDomStorageEnabled(true);
    // Allow Web Audio sound effects on touch-down before a tap completes.
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setJavaScriptEnabled(true);
    desk.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return true; // The studio never needs to navigate away from its bundled page.
      }

      @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        return resource(request.getUrl());
      }

      @Override public void onPageFinished(WebView view, String url) {
        if (!DESK.equals(url) || exportPort != null) return;
        view.evaluateJavascript("!!window.lacquerStudioReady", ready -> {
          if (isDestroyed()) return;
          if ("true".equals(ready)) {
            connectExport(view);
          } else {
            // An old system WebView may not support modern JS, WebGL2, or canvas APIs.
            TextView notice = new TextView(MainActivity.this);
            notice.setText(R.string.update_webview);
            notice.setGravity(Gravity.CENTER);
            notice.setPadding(64, 64, 64, 64);
            frame.removeView(view);
            frame.addView(notice);
          }
        });
      }
    });
    if (Build.VERSION.SDK_INT >= 33) {
      getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
          android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
    }
    desk.loadUrl(DESK);
  }

  // Only serve the single document, the Vite bundle, and local seal/icon/asset files.
  private WebResourceResponse resource(Uri url) {
    String path = url.getPath();
    if ("https".equals(url.getScheme()) && "appassets.androidplatform.net".equals(url.getAuthority())
        && path != null && path.matches("/(index\\.html|seal\\.svg|app-icon\\.png|assets/[\\w.-]+\\.(js|css|png|svg))")) {
      String mime = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css"
          : path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".png") ? "image/png" : "text/html";
      try {
        InputStream stream = getAssets().open(path.substring(1));
        WebResourceResponse response = new WebResourceResponse(mime, "UTF-8", stream);
        response.setResponseHeaders(Collections.singletonMap("Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'"));
        return response;
      } catch (IOException missing) { /* Return a local 404 below. */ }
    }
    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
  }

  private void connectExport(WebView view) {
    // Transfer a private port to the exact main-frame origin. No Java objects
    // are exposed to scripts and the page cannot supply a destination path.
    WebMessagePort[] ports = view.createWebMessageChannel();
    exportPort = ports[0];
    exportPort.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
      @Override public void onMessage(WebMessagePort port, WebMessage message) {
        if (saving || isDestroyed()) return;
        String payload = message.getData();
        if (payload == null) return;
        if (payload.startsWith("pin:")) {
          String png = payload.substring(4);
          saving = true;
          saves.execute(() -> {
            String result = pinShortcut(png);
            runOnUiThread(() -> {
              saving = false;
              if (!isDestroyed()) port.postMessage(new WebMessage(result));
            });
          });
          return;
        }
        saving = true;
        saves.execute(() -> {
          boolean saved = Artwork.save(getContentResolver(), payload);
          runOnUiThread(() -> {
            saving = false;
            if (!isDestroyed()) port.postMessage(new WebMessage(saved ? "saved" : "failed"));
          });
        });
      }
    });
    view.postWebMessage(new WebMessage("lacquer-export", new WebMessagePort[]{ports[1]}), Uri.parse(ORIGIN));
  }

  private String pinShortcut(String data) {
    final String prefix = "data:image/png;base64,";
    if (data == null || data.length() > 2 * 1024 * 1024 || !data.startsWith(prefix)) return "pin-failed";
    ShortcutManager sm = getSystemService(ShortcutManager.class);
    if (sm == null || !sm.isRequestPinShortcutSupported()) return "pin-unsupported";
    try {
      byte[] png = Base64.decode(data.substring(prefix.length()), Base64.NO_WRAP);
      if (png.length < 24 || png[0] != (byte) 0x89 || png[1] != 'P' || png[2] != 'N' || png[3] != 'G') {
        return "pin-failed";
      }
      Bitmap bitmap = BitmapFactory.decodeByteArray(png, 0, png.length);
      if (bitmap == null || bitmap.getWidth() <= 0 || bitmap.getHeight() <= 0
          || bitmap.getWidth() > 512 || bitmap.getHeight() > 512) {
        return "pin-failed";
      }
      Intent launch = new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN);
      ShortcutInfo info = new ShortcutInfo.Builder(this, "lacquer-fan-" + System.currentTimeMillis())
          .setShortLabel(getString(R.string.app_name))
          .setLongLabel(getString(R.string.app_name))
          .setIcon(Icon.createWithAdaptiveBitmap(bitmap))
          .setIntent(launch)
          .build();
      return sm.requestPinShortcut(info, null) ? "pinned" : "pin-failed";
    } catch (RuntimeException failed) {
      return "pin-failed";
    }
  }

  @SuppressWarnings("deprecation")
  @Override public void onBackPressed() { back(); }

  private void back() {
    desk.evaluateJavascript("window.dispatchEvent(new Event('lacquer-back', {cancelable:true}))", unhandled -> {
      if (!isDestroyed() && !"false".equals(unhandled)) moveTaskToBack(true);
    });
  }

  @Override protected void onPause() {
    desk.onPause();
    super.onPause();
  }

  @Override protected void onResume() {
    super.onResume();
    desk.onResume();
  }

  @Override protected void onDestroy() {
    if (exportPort != null) exportPort.close();
    saves.shutdown();
    desk.destroy();
    super.onDestroy();
  }
}
