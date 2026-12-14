package ru.kontur.mobile;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;

/** Native Android container. No JavaScript bridge or arbitrary local file access. */
public final class MainActivity extends Activity {
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String DEMO = "https://" + ASSET_HOST + "/?view=board";
    private static final int INK = Color.rgb(35,44,41);
    private LinearLayout root;
    private WebView web;
    private SharedPreferences prefs;
    private String currentOrigin;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("kontur", MODE_PRIVATE);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(244,245,239));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(root);
        if (state != null && state.getString("page") != null) open(state.getString("page"));
        else home();
    }
    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private TextView text(String value, int size) {
        TextView t = new TextView(this); t.setText(value); t.setTextColor(INK); t.setTextSize(size);
        t.setPadding(0, dp(8), 0, dp(8)); return t;
    }
    private Button button(String value) {
        Button b = new Button(this); b.setText(value); b.setAllCaps(false); b.setTextColor(INK); return b;
    }
    private void reset() {
        if (web != null) { web.stopLoading(); web.destroy(); web = null; }
        root.removeAllViews();
    }
    private void home() {
        reset(); currentOrigin = null;
        ScrollView scroll = new ScrollView(this);
        LinearLayout form = new LinearLayout(this); form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(24),dp(32),dp(24),dp(24)); scroll.addView(form); root.addView(scroll);
        form.addView(text("К О Н Т У Р",32));
        form.addView(text("Рабочее место мастера и бригады",20));
        form.addView(text("Задачи, готовность работ, потребности объекта и общение с бригадой — в одном приложении.",16));
        Button demo = button("Посмотреть демоверсию"); form.addView(demo); demo.setOnClickListener(v -> open(DEMO));
        form.addView(text("Демоданные хранятся на телефоне. Они не отправляются другим участникам.",14));
        form.addView(text("Подключение к компании",22));
        form.addView(text("Укажите адрес КОНТУРа, который открывается в браузере телефона. Для локального сервера телефон и компьютер должны быть в одной сети Wi-Fi.",15));
        EditText address = new EditText(this); address.setSingleLine(true);
        address.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        address.setHint("https://kontur.example.ru"); address.setContentDescription("Адрес сервера КОНТУР");
        address.setText(prefs.getString("server", "")); form.addView(address);
        Button connect = button("Подключиться к серверу"); form.addView(connect);
        connect.setOnClickListener(v -> {
            String raw = address.getText().toString().trim();
            try {
                String origin = validateOrigin(raw);
                prefs.edit().putString("server", origin).apply(); open(origin + "/?view=board");
            } catch (IllegalArgumentException ex) { address.setError(ex.getMessage()); }
        });
        form.addView(text("127.0.0.1 и localhost обозначают сам телефон. Для компьютера нужен его адрес в сети, например http://192.168.1.3:8080. HTTP разрешён только для локальных адресов; для удалённого сервера используйте HTTPS.",14));
        form.addView(text("Вход мастера в учебную базу: master@kontur.local\nПароль: Kontur2026!\nРаботает, если сервер запущен с демонстрационными аккаунтами.",14));
    }
    static String validateOrigin(String raw) {
        Uri u = Uri.parse(raw);
        String scheme = u.getScheme(), host = u.getHost();
        if (host == null || !("https".equals(scheme) || "http".equals(scheme)) || u.getUserInfo() != null || u.getQuery() != null || u.getFragment() != null ||
            (u.getPath() != null && !u.getPath().equals("") && !u.getPath().equals("/")) || u.getPort() > 65535 || u.getPort() == 0)
            throw new IllegalArgumentException("Укажите адрес http(s)://сервер:порт без пути и пароля");
        if (host.equals(ASSET_HOST)) throw new IllegalArgumentException("Это внутренний адрес демоверсии");
        if ("http".equals(scheme) && !privateHost(host))
            throw new IllegalArgumentException("Для внешнего сервера необходим HTTPS");
        return scheme + "://" + u.getEncodedAuthority();
    }
    static boolean privateHost(String host) {
        if ("localhost".equals(host)) return true;
        String[] parts = host.split("\\.");
        if (parts.length != 4) return false;
        int[] p = new int[4];
        try { for (int i=0;i<4;i++) { p[i]=Integer.parseInt(parts[i]); if (p[i]<0 || p[i]>255) return false; } }
        catch (NumberFormatException e) { return false; }
        return p[0]==10 || p[0]==127 || (p[0]==192 && p[1]==168) || (p[0]==172 && p[1]>=16 && p[1]<=31);
    }
    private void open(String url) {
        reset();
        Uri initial = Uri.parse(url); currentOrigin = initial.getScheme() + "://" + initial.getEncodedAuthority();
        LinearLayout bar = new LinearLayout(this); bar.setGravity(Gravity.CENTER_VERTICAL); bar.setBackgroundColor(INK);
        TextView brand = text("  КОНТУР",15); brand.setTextColor(Color.WHITE);
        bar.addView(brand,new LinearLayout.LayoutParams(0,dp(48),1));
        Button server = button("Сервер"); bar.addView(server); server.setOnClickListener(v -> home()); root.addView(bar);
        web = new WebView(this); root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " KonturAndroid/1.0");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!ASSET_HOST.equals(uri.getHost())) return null;
                if (!"GET".equals(request.getMethod()) || uri.getPath().startsWith("/api/"))
                    return response("application/json",503,"{\"error\":\"Откройте кнопку «Сервер» вверху приложения и подключитесь к компании\"}");
                String path = uri.getPath(); if (path == null || path.equals("/")) path="/index.html";
                if (path.contains("..") || path.contains("\\")) return response("text/plain",404,"Not found");
                String mime = path.endsWith(".js") ? "application/javascript" : path.endsWith(".css") ? "text/css" : path.endsWith(".png") ? "image/png" : path.endsWith(".webmanifest") ? "application/manifest+json" : path.endsWith(".html") ? "text/html" : "application/octet-stream";
                try { return new WebResourceResponse(mime,"UTF-8",getAssets().open("www"+path)); }
                catch (IOException e) { return response("text/plain",404,"Not found"); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl(); String origin = u.getScheme()+"://"+u.getEncodedAuthority();
                if (currentOrigin.equals(origin)) return false;
                if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,u)); } catch (Exception e) { Toast.makeText(MainActivity.this,"Не удалось открыть ссылку",Toast.LENGTH_SHORT).show(); }
                }
                return true;
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) runOnUiThread(() -> {
                    home(); Toast.makeText(MainActivity.this,"Сервер недоступен. Проверьте адрес, Wi-Fi и запуск КОНТУРа.",Toast.LENGTH_LONG).show();
                });
            }
        });
        web.setDownloadListener((u,a,c,m,l) -> Toast.makeText(this,"Для выгрузки CSV откройте КОНТУР в браузере телефона",Toast.LENGTH_LONG).show());
        web.loadUrl(url);
    }
    private WebResourceResponse response(String mime,int code,String content) {
        return new WebResourceResponse(mime,"UTF-8",code,code==404?"Not Found":"Service Unavailable",Collections.emptyMap(),new ByteArrayInputStream(content.getBytes(StandardCharsets.UTF_8)));
    }
    @Override public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack(); else if (web != null) home(); else super.onBackPressed();
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        if (web != null) state.putString("page",web.getUrl()); super.onSaveInstanceState(state);
    }
    @Override protected void onPause() { CookieManager.getInstance().flush(); super.onPause(); }
    @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }
}
