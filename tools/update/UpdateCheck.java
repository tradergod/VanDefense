package com.lastcamper.game;

import com.sun.net.httpserver.HttpServer;

import java.io.File;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Random;

/** 업데이트 내려받기 시험. 인자가 없으면 이 PC의 가짜 서버로, releases 주소를 주면 실제 릴리즈로 확인한다. */
final class UpdateCheck {
    static byte[] apk = new byte[3_000_000];
    static String manifest;
    static int hits;
    static boolean slow;

    public static void main(String[] a) {
        try { test(a); } catch (Throwable e) { e.printStackTrace(); System.exit(1); }
        System.exit(0);
    }

    static void test(String[] a) throws Exception {
        File dir = Files.createTempDirectory("upd").toFile();
        if (a.length > 0) {
            UpdateClient c = new UpdateClient(a[0]);
            UpdateClient.Info i = c.latest();
            File f = c.fetch(i, dir, (d, t) -> true);
            System.out.println("릴리즈 " + i.name + " (code " + i.code + ") " + f.getName() + " " + f.length() + " 바이트, SHA-256 일치");
            if (a.length > 1) Files.copy(f.toPath(), new File(a[1]).toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            UpdateClient.clean(dir);
            dir.delete();
            return;
        }
        new Random(1).nextBytes(apk);
        String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(apk));
        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        s.createContext("/r/latest/download/update.properties", x -> { byte[] b = manifest.getBytes(StandardCharsets.UTF_8); x.sendResponseHeaders(200, b.length); x.getResponseBody().write(b); x.close(); });
        s.createContext("/r/download/v1.2.0/Game-v1.2.0.apk", x -> {
            hits++;
            try {
                x.sendResponseHeaders(200, apk.length);
                x.getResponseBody().write(apk, 0, 100_000);
                x.getResponseBody().flush();
                if (slow) Thread.sleep(3000);
                x.getResponseBody().write(apk, 100_000, apk.length - 100_000);
            } catch (IOException | InterruptedException ignored) { }
            x.close();
        });
        s.setExecutor(java.util.concurrent.Executors.newCachedThreadPool(r -> { Thread t = new Thread(r); t.setDaemon(true); return t; }));
        s.start();
        UpdateClient c = new UpdateClient("http://127.0.0.1:" + s.getAddress().getPort() + "/r");

        manifest = make("1.2.0", "Game-v1.2.0.apk", apk.length, sha);
        UpdateClient.Info i = c.latest();
        ok(i.code == 7 && i.name.equals("1.2.0") && i.notes.equals("첫 줄\n둘째 줄"), "안내 파일을 읽는다(한글, 줄바꿈)");
        long[] last = {0};
        File f = c.fetch(i, dir, (d, t) -> { last[0] = d * 100 / t; return true; });
        ok(f.length() == apk.length && last[0] == 100, "끝까지 받고 100%를 알린다");
        c.fetch(i, dir, (d, t) -> true);
        ok(hits == 1, "이미 받은 파일은 다시 받지 않는다");
        Files.write(f.toPath(), new byte[apk.length]);
        c.fetch(i, dir, (d, t) -> true);
        ok(hits == 2, "망가진 파일은 다시 받는다");

        i.sha256 = "0".repeat(64);
        fails(() -> c.fetch(i, dir, (d, t) -> true), "checksum", "내용이 바뀐 파일을 거부한다");
        ok(dir.list().length == 0, "거부한 파일을 남기지 않는다");
        i.sha256 = sha; i.size = 1000;
        fails(() -> c.fetch(i, dir, (d, t) -> true), "too large", "안내보다 큰 파일을 거부한다");
        i.size = apk.length;
        fails(() -> c.fetch(i, dir, (d, t) -> d < 500_000), "cancelled", "도중에 그만둘 수 있다");
        slow = true;
        Thread old = new Thread(() -> { try { c.fetch(i, dir, (d, t) -> false); } catch (IOException e) { } });
        old.start();
        Thread.sleep(300);
        slow = false;
        ok(c.fetch(i, dir, (d, t) -> true).length() == apk.length, "버려진 내려받기가 남아 있어도 새로 받는다");
        old.join(8000);
        ok(!old.isAlive() && new File(dir, i.apk).length() == apk.length, "버려진 내려받기가 새 파일을 건드리지 않는다");
        UpdateClient.clean(dir);
        i.name = "9.9.9";
        fails(() -> c.fetch(i, dir, (d, t) -> true), "HTTP 404", "없는 릴리즈는 오류로 알린다");
        for (String[] m : new String[][]{{"1.2.0", "../x.apk"}, {"1.2.0", "a/b.apk"}, {"1/../2", "x.apk"}, {"1.2.0", "x.exe"}}) {
            manifest = make(m[0], m[1], 10, sha);
            fails(c::latest, "bad manifest", "이상한 안내 거부 " + String.join(" ", m));
        }
        manifest = "<html>";
        fails(c::latest, "bad manifest", "안내 파일이 아니면 거부한다");
        s.stop(0);
        UpdateClient.clean(dir);
        dir.delete();
        System.out.println("업데이트 시험 모두 통과");
    }

    static String make(String v, String apk, long size, String sha) {
        return "versionCode=7\nversionName=" + v + "\napk=" + apk + "\nsize=" + size + "\nsha256=" + sha + "\nnotes=첫 줄\\n둘째 줄\n";
    }

    interface Call { Object get() throws IOException; }

    static void fails(Call c, String msg, String name) {
        try { c.get(); } catch (IOException e) {
            ok(msg == null || msg.equals(e.getMessage()), name + (msg != null && !msg.equals(e.getMessage()) ? " : " + e : ""));
            return;
        }
        ok(false, name);
    }

    static void ok(boolean v, String name) {
        if (!v) throw new AssertionError(name);
        System.out.println("통과 " + name);
    }
}
