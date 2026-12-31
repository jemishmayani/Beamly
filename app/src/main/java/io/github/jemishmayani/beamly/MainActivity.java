package io.github.jemishmayani.beamly;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.ColorSpace;
import android.graphics.ImageDecoder;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Display;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * A thin native shell around the editor in assets/www.
 * It serves the bundled files, opens the photo picker, saves to the gallery and shares.
 * The Play Store version asks for no permissions at all. The version from GitHub may go online for one thing only:
 * to look for a newer release (see Updates.java in src/debug and src/release).
 */
public class MainActivity extends Activity {
    // A name Google reserves for files inside an app. Nothing is ever fetched from the network.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final int PICK = 1;
    private static final Map<String, String> TYPES = new HashMap<>();

    static {
        TYPES.put("html", "text/html");
        TYPES.put("css", "text/css");
        TYPES.put("js", "text/javascript");
        TYPES.put("webp", "image/webp");
        TYPES.put("woff2", "font/woff2");
        TYPES.put("txt", "text/plain");
        TYPES.put("wasm", "application/wasm");
        TYPES.put("onnx", "application/octet-stream");
    }

    private WebView web;
    private ValueCallback<Uri[]> picking;
    private volatile Uri incoming;
    private volatile Uri last; // the photo the page was given last, in case it can't read it
    private static volatile boolean crashed; // the page ran out of memory and is being started again
    private volatile String resumed = "";
    private final Bridge bridge = new Bridge();
    private volatile String bars = "0,0,0,0"; // top, right, bottom, left, in page pixels

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(25, 27, 29));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(25, 27, 29));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        drawBehindSystemBars(root);
        useFastestScreenRate();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // recent edits, favourites and presets, kept inside the app
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // lets the page read the photo the person picked
        s.setTextZoom(100);
        boolean debug = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debug);

        web.addJavascriptInterface(bridge, "BeamlyAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chooser());
        handleBack();
        if (state == null) takePhotoFrom(getIntent());
        else resumed = crashed ? "crash" : "killed"; // the page then opens the edit that was on the screen
        crashed = false;
        web.loadUrl(START);
    }

    /** The page draws behind the system bars and is told how much space to leave for them. */
    @SuppressWarnings("deprecation")
    private void drawBehindSystemBars(View root) {
        getWindow().setNavigationBarContrastEnforced(false);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        } else {
            root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        root.setOnApplyWindowInsetsListener((v, in) -> {
            float d = getResources().getDisplayMetrics().density;
            int t, r, b, l;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                t = i.top; r = i.right; b = i.bottom; l = i.left;
            } else {
                t = in.getSystemWindowInsetTop();
                r = in.getSystemWindowInsetRight();
                b = in.getSystemWindowInsetBottom();
                l = in.getSystemWindowInsetLeft();
            }
            bars = Math.round(t / d) + "," + Math.round(r / d) + "," + Math.round(b / d) + "," + Math.round(l / d);
            if (web != null) {
                web.evaluateJavascript("window.beamlyInsets && beamlyInsets(" + bars + ")", null);
                if (Build.VERSION.SDK_INT >= 30) {
                    int k = Math.round(in.getInsets(WindowInsets.Type.ime()).bottom / d);
                    web.evaluateJavascript("window.beamlyKeyboard && beamlyKeyboard(" + k + ")", null);
                }
            }
            return in;
        });
    }

    /** Asks for 90 or 120 pictures a second where the screen can do it, at the same resolution. */
    @SuppressWarnings("deprecation")
    private void useFastestScreenRate() {
        Display screen = getWindowManager().getDefaultDisplay();
        Display.Mode best = screen.getMode();
        for (Display.Mode m : screen.getSupportedModes()) {
            if (m.getPhysicalWidth() == best.getPhysicalWidth() && m.getPhysicalHeight() == best.getPhysicalHeight()
                    && m.getRefreshRate() > best.getRefreshRate()) {
                best = m;
            }
        }
        WindowManager.LayoutParams a = getWindow().getAttributes();
        a.preferredDisplayModeId = best.getModeId();
        getWindow().setAttributes(a);
    }

    private void handleBack() {
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::goBack);
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { // Android 12 and earlier
        goBack();
    }

    /** The page closes a dialog or panel first. If there is nothing to close, the app goes away. */
    private void goBack() {
        if (web == null) return;
        web.evaluateJavascript("window.beamlyBack ? beamlyBack() : false", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    // ---------- photos shared to Beamly from other apps ----------

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (takePhotoFrom(intent) && web != null) {
            web.evaluateJavascript("window.beamlyIncoming && void beamlyIncoming()", null);
        }
    }

    @SuppressWarnings("deprecation")
    private boolean takePhotoFrom(Intent in) {
        if (in == null || in.getAction() == null) return false;
        Uri u = null;
        if (Intent.ACTION_SEND.equals(in.getAction())) u = in.getParcelableExtra(Intent.EXTRA_STREAM);
        else if (Intent.ACTION_EDIT.equals(in.getAction())) u = in.getData();
        // Only content from other apps, never a path into this app's own files.
        if (u == null || !ContentResolver.SCHEME_CONTENT.equals(u.getScheme())) return false;
        incoming = u;
        return true;
    }

    // ---------- the photo picker ----------

    private class Chooser extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
            if (picking != null) picking.onReceiveValue(null);
            picking = done;
            Intent any = new Intent(Intent.ACTION_GET_CONTENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
            try {
                if (Build.VERSION.SDK_INT >= 33) {
                    try {
                        startActivityForResult(new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"), PICK);
                        return true;
                    } catch (ActivityNotFoundException ignored) {
                        // Fall through to the older picker.
                    }
                }
                startActivityForResult(any, PICK);
                return true;
            } catch (ActivityNotFoundException e) {
                picking = null;
                return false;
            }
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK) return;
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (picking == null) { // Android closed the app while the picker was open. The page takes the photo as soon as it is ready
            if (u == null) return;
            incoming = u;
            if (web != null) web.evaluateJavascript("window.beamlyIncoming && void beamlyIncoming()", null);
            return;
        }
        if (u != null) last = u;
        picking.onReceiveValue(u == null ? null : new Uri[]{u});
        picking = null;
    }

    // ---------- serving the page ----------

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String scheme = u.getScheme();
            if ("blob".equals(scheme) || "data".equals(scheme) || "content".equals(scheme)) return null;
            String path = u.getPath();
            if (!HOST.equals(u.getHost()) || path == null || path.contains("..")) return missing();
            try {
                if (path.equals("/incoming")) {
                    Uri photo = incoming;
                    incoming = null;
                    if (photo != null) last = photo;
                    InputStream in = photo == null ? null : getContentResolver().openInputStream(photo);
                    return in == null ? missing() : new WebResourceResponse("application/octet-stream", null, in);
                }
                if (path.equals("/picked")) { // the file itself, when the page was refused it
                    InputStream in = last == null ? null : getContentResolver().openInputStream(last);
                    return in == null ? missing() : new WebResourceResponse("application/octet-stream", null, in);
                }
                if (path.equals("/decoded")) {
                    byte[] photo = decode(last);
                    return photo == null ? missing() : new WebResourceResponse("image/jpeg", null, new ByteArrayInputStream(photo));
                }
                String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
                boolean text = type != null && type.startsWith("text/");
                return new WebResourceResponse(type, text ? "utf-8" : null, getAssets().open("www" + path));
            } catch (IOException | RuntimeException e) { // the other app may answer with any error of its own, which must not close this one
                return missing();
            }
        }

        /** HEIC and other pictures that the page can't read, read by Android and handed over as a JPG in full quality. */
        private byte[] decode(Uri u) {
            if (u == null) return null;
            Bitmap b = null;
            try {
                b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(), u), (d, info, source) -> {
                    int w = info.getSize().getWidth(), h = info.getSize().getHeight();
                    double k = Math.min(1, 8192.0 / Math.max(w, h));
                    k = Math.min(k, Math.max(4096.0 / Math.max(w, h), Math.sqrt(4096.0 * 3072 / ((double) w * h)))); // the page's own limit
                    if (k < 1) d.setTargetSize(Math.max(1, (int) Math.round(w * k)), Math.max(1, (int) Math.round(h * k)));
                    d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    d.setTargetColorSpace(ColorSpace.get(ColorSpace.Named.SRGB));
                });
                ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 22);
                return b.compress(Bitmap.CompressFormat.JPEG, 98, out) ? out.toByteArray() : null;
            } catch (IOException | RuntimeException | OutOfMemoryError e) {
                return null;
            } finally {
                if (b != null) b.recycle();
            }
        }

        private WebResourceResponse missing() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    new HashMap<>(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !HOST.equals(r.getUrl().getHost()); // the editor never leaves its own page
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // Out of memory: start the page again instead of crashing, and open the edit again.
            crashed = true;
            bridge.cancelSave(); // a half-written file never stays in the gallery
            ((FrameLayout) v.getParent()).removeView(v);
            v.destroy();
            web = null;
            recreate();
            return true;
        }
    }

    // ---------- what the page can ask for (see assets/www/js/device.js) ----------

    private class Bridge {
        private Uri saving;
        private OutputStream out;

        @JavascriptInterface
        public String insets() {
            return bars;
        }

        /** Android's own touch feedback, which follows the phone's settings and needs no permission. */
        @JavascriptInterface
        public void touch(int kind) {
            int c = kind == 1 ? HapticFeedbackConstants.LONG_PRESS
                    : kind == 2 && Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.CLOCK_TICK;
            runOnUiThread(() -> {
                if (web != null) web.performHapticFeedback(c);
            });
        }

        @JavascriptInterface
        public boolean canUpdate() {
            return Updates.ON;
        }

        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (PackageManager.NameNotFoundException e) {
                return "";
            }
        }

        /** The answer comes back to the page through beamlyUpdate(). */
        @JavascriptInterface
        public void checkUpdate() {
            if (!Updates.ON) return;
            new Thread(() -> {
                String answer = Base64.encodeToString(Updates.latest(), Base64.NO_WRAP);
                runOnUiThread(() -> {
                    if (web != null) web.evaluateJavascript("window.beamlyUpdate && beamlyUpdate('" + answer + "')", null);
                });
            }).start();
        }

        /** Opens the new file in the browser, which downloads it. Nothing but this project's releases can be opened. */
        @JavascriptInterface
        public boolean openUpdate(String url) {
            if (!Updates.ON || url == null || !url.startsWith(Updates.PAGES)) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return true;
            } catch (ActivityNotFoundException e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean canDecode() {
            return last != null;
        }

        /** Why the page is starting: "crash", "killed" or nothing. Told once. */
        @JavascriptInterface
        public String resumed() {
            String why = resumed;
            resumed = "";
            return why;
        }

        @JavascriptInterface
        public boolean hasIncoming() {
            return incoming != null;
        }

        @JavascriptInterface
        public synchronized boolean beginSave(String name, String type) {
            cancelSave();
            boolean image = type.startsWith("image/"); // anything else, such as a LUT, goes to Downloads
            ContentValues c = new ContentValues();
            c.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            c.put(MediaStore.Images.Media.MIME_TYPE, type);
            c.put(MediaStore.Images.Media.RELATIVE_PATH, image ? Environment.DIRECTORY_PICTURES + "/Beamly" : Environment.DIRECTORY_DOWNLOADS);
            c.put(MediaStore.Images.Media.IS_PENDING, 1);
            try {
                saving = getContentResolver().insert(image ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, c);
                out = saving == null ? null : getContentResolver().openOutputStream(saving);
            } catch (IOException | RuntimeException e) {
                out = null;
            }
            if (out == null) cancelSave();
            return out != null;
        }

        @JavascriptInterface
        public synchronized boolean write(String base64) {
            if (out == null) return false;
            try {
                out.write(Base64.decode(base64, Base64.DEFAULT));
                return true;
            } catch (IOException | IllegalArgumentException e) {
                return false;
            }
        }

        @JavascriptInterface
        public synchronized String endSave() {
            if (out == null) return "";
            try {
                out.close();
                out = null;
                ContentValues c = new ContentValues();
                c.put(MediaStore.Images.Media.IS_PENDING, 0);
                getContentResolver().update(saving, c, null, null);
                String ref = saving.toString();
                saving = null;
                return ref;
            } catch (IOException | RuntimeException e) {
                cancelSave();
                return "";
            }
        }

        @JavascriptInterface
        public synchronized void cancelSave() {
            try {
                if (out != null) out.close();
            } catch (IOException ignored) {
                // The unfinished file is removed below.
            }
            out = null;
            if (saving != null) {
                try {
                    getContentResolver().delete(saving, null, null);
                } catch (RuntimeException ignored) {
                    // Android clears unfinished files by itself after a while.
                }
            }
            saving = null;
        }

        @JavascriptInterface
        public void share(String ref) {
            Uri u = Uri.parse(ref);
            Intent send = new Intent(Intent.ACTION_SEND).setType("image/*")
                    .putExtra(Intent.EXTRA_STREAM, u)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(android.content.ClipData.newRawUri(null, u));
            runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (picking != null) picking.onReceiveValue(null);
        picking = null;
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
