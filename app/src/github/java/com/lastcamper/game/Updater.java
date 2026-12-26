package com.lastcamper.game;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.SystemClock;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;

/**
 * GitHub 배포판의 앱 내 업데이트. 게임 화면에서는 window.Native 로 보인다.
 * 진행 상황은 G.U.update({s:'new'|'latest'|'perm'|'down'|'ready'|'error', ...}) 로 알린다.
 */
final class Updater {
    private static final String RELEASES = "https://github.com/tradergod/VanDefense/releases";

    private final Activity act;
    private final UpdateClient client = new UpdateClient(RELEASES);
    private WebView web;
    private volatile UpdateClient.Info info;
    /** 지금 유효한 작업. 취소하면 null이 되고, 버려진 스레드는 아무것도 알리지 않고 끝난다. */
    private Object job;
    private boolean waitingPermission;

    Updater(Activity act) { this.act = act; }

    void attach(WebView w) {
        web = w;
        w.addJavascriptInterface(this, "Native");
    }

    /** 설치 허용 설정에서 돌아오면 이어서 진행한다. */
    void onResume() {
        if (waitingPermission && act.getPackageManager().canRequestPackageInstalls()) {
            waitingPermission = false;
            install();
        }
    }

    void onDestroy() {
        cancel();
    }

    @JavascriptInterface
    public String version() { return self().versionName; }

    @JavascriptInterface
    public void check() {
        run(me -> {
            UpdateClient.Info i = client.latest();
            if (!live(me)) return;
            if (i.code > self().versionCode) {
                info = i;
                emit("new", "v", i.name, "notes", i.notes, "size", i.size);
            } else {
                UpdateClient.clean(ApkProvider.dir(act));
                emit("latest");
            }
        });
    }

    @JavascriptInterface
    public void install() {
        UpdateClient.Info i = info;
        if (i == null) return;
        if (!act.getPackageManager().canRequestPackageInstalls()) {
            emit("perm");
            return;
        }
        run(me -> {
            emit("down", "p", 0);
            long[] last = {0};
            File f = client.fetch(i, ApkProvider.dir(act), (done, total) -> {
                long now = SystemClock.uptimeMillis();
                if (!live(me)) return false;
                if (now - last[0] < 80 && done < total) return true;
                last[0] = now;
                emit("down", "p", done * 100 / total);
                return true;
            });
            PackageInfo p = act.getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
            if (p == null || !act.getPackageName().equals(p.packageName) || p.versionCode != i.code) throw new IOException("package");
            if (!live(me)) return;
            emit("ready");
            act.runOnUiThread(() -> {
                Uri u = new Uri.Builder().scheme("content").authority(act.getPackageName() + ".apk").appendPath(f.getName()).build();
                start(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            });
        });
    }

    @JavascriptInterface
    public synchronized void cancel() { job = null; }

    @JavascriptInterface
    public void allow() {
        act.runOnUiThread(() -> {
            waitingPermission = true;
            start(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName())));
        });
    }

    private void start(Intent i) {
        try { act.startActivity(i); } catch (RuntimeException e) { emit("error", "m", "open"); }
    }

    private interface Job { void run(Object me) throws IOException; }

    private synchronized boolean live(Object me) { return job == me; }

    private synchronized void run(Job j) {
        if (job != null || act.isDestroyed()) return;
        Object me = job = new Object();
        new Thread(() -> {
            String error = null;
            try {
                j.run(me);
            } catch (IOException | RuntimeException e) {
                error = String.valueOf(e.getMessage());
            }
            synchronized (this) {
                if (job != me) return;
                job = null;
            }
            if (error != null) emit("error", "m", error);
        }, "update").start();
    }

    private PackageInfo self() {
        try {
            return act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
        } catch (android.content.pm.PackageManager.NameNotFoundException e) {
            throw new IllegalStateException(e);
        }
    }

    private void emit(String state, Object... kv) {
        JSONObject o = new JSONObject();
        try {
            o.put("s", state);
            for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        act.runOnUiThread(() -> { if (!act.isDestroyed()) web.evaluateJavascript("window.G&&G.U.update&&G.U.update(" + o + ")", null); });
    }
}
