package com.lastcamper.game;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Properties;
import java.util.regex.Pattern;

/**
 * 릴리즈 확인·내려받기·검증. 안드로이드 없이도 도는 순수 자바라 PC에서 시험한다(tools/UpdateCheck.java).
 * 최신 릴리즈에 첨부된 update.properties 를 읽는다. GitHub API와 달리 시간당 횟수 제한이 없다.
 */
final class UpdateClient {
    static final Pattern APK = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._-]*\\.apk");
    private static final Pattern VERSION = Pattern.compile("\\d+(\\.\\d+){1,3}");
    private static final Pattern SHA256 = Pattern.compile("[0-9a-f]{64}");
    private static final long MAX_SIZE = 300L << 20;

    static final class Info {
        int code;
        String name, apk, sha256, notes;
        long size;
    }

    /** false를 돌려주면 내려받기를 그만둔다. */
    interface Progress { boolean at(long done, long total); }

    private final String releases;

    /** @param releases 예: https://github.com/owner/repo/releases */
    UpdateClient(String releases) { this.releases = releases; }

    Info latest() throws IOException {
        HttpURLConnection c = open(releases + "/latest/download/update.properties");
        try {
            Properties p = new Properties();
            p.load(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8));
            Info i = new Info();
            i.code = Integer.parseInt(p.getProperty("versionCode", ""));
            i.size = Long.parseLong(p.getProperty("size", ""));
            i.name = p.getProperty("versionName", "");
            i.apk = p.getProperty("apk", "");
            i.sha256 = p.getProperty("sha256", "");
            i.notes = p.getProperty("notes", "");
            if (!VERSION.matcher(i.name).matches() || !APK.matcher(i.apk).matches() || !SHA256.matcher(i.sha256).matches()
                    || i.size <= 0 || i.size > MAX_SIZE) throw new IOException("bad manifest");
            return i;
        } catch (IllegalArgumentException e) {
            throw new IOException("bad manifest", e);
        } finally {
            c.disconnect();
        }
    }

    /** 이미 받아 둔 온전한 파일이 있으면 그대로 쓰고, 없으면 받아서 크기와 SHA-256을 확인한다. */
    File fetch(Info i, File dir, Progress progress) throws IOException {
        File out = new File(dir, i.apk);
        if (out.isFile() && out.length() == i.size && i.sha256.equals(sha256(out))) return out;
        clean(dir);
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("mkdir");
        File part = File.createTempFile("apk", ".part", dir);
        try {
            HttpURLConnection c = open(releases + "/download/v" + i.name + "/" + i.apk);
            try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(part)) {
                byte[] b = new byte[65536];
                long done = 0;
                for (int n; (n = in.read(b)) > 0; ) {
                    if ((done += n) > i.size) throw new IOException("too large");
                    o.write(b, 0, n);
                    if (!progress.at(done, i.size)) throw new IOException("cancelled");
                }
            } finally {
                c.disconnect();
            }
            if (part.length() != i.size || !i.sha256.equals(sha256(part)) || !part.renameTo(out)) throw new IOException("checksum");
        } finally {
            part.delete();
        }
        return out;
    }

    static void clean(File dir) {
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(12000);
        c.setReadTimeout(20000);
        c.setUseCaches(false);
        c.setRequestProperty("User-Agent", "LastCamper");
        int code = c.getResponseCode();
        if (code != 200) {
            c.disconnect();
            throw new IOException("HTTP " + code);
        }
        return c;
    }

    private static String sha256(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) d.update(b, 0, n);
            StringBuilder s = new StringBuilder();
            for (byte x : d.digest()) s.append(String.format("%02x", x));
            return s.toString();
        } catch (GeneralSecurityException e) {
            throw new IOException(e);
        }
    }
}
