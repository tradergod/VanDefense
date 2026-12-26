package com.lastcamper.game;

import android.app.Activity;
import android.webkit.WebView;

/** 스토어판은 스토어가 업데이트를 맡는다. 앱이 스스로 APK를 받아 설치하면 Play 정책 위반이다. */
final class Updater {
    Updater(Activity act) { }
    void attach(WebView w) { }
    void onResume() { }
    void onDestroy() { }
}
