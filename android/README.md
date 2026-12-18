# Al Ilm native Android QA

The native Java source in `app/src/main/` was recovered from the original 0.2.1 preview archive; it replaces the temporary WebView shell as the QA build target. The original public `Al-Ilm.apk` remains untouched. The previous shell under `src/` is retained as historical source but not built.

Run `bash android/build.sh` with JDK 17+ and Android SDK platform 36 / build tools 36.0.0. It extracts the exact Noto Nastaliq Urdu font already embedded in the original APK, validates its SHA-256 and builds a separately installed, per-build QA-signed package `org.alilm.library.nativeqa`. No production signing key, release publication or Play upload occurs.

The app uses the authoritative public catalogue and supports scanned page reading, private offline reading of only the two existing books, PDF reading, plain-text CMS articles, HTTPS external links, native audio/video players, bookmarks, normalized Urdu/Arabic catalogue search and subject filtering. All 342 existing book pages remain unchanged. The alternative-origin push notification integration is disabled in this QA package because the GitHub Pages backend does not provide it.

Validation still required: install on Android 14/15/16, verify both books online/offline, CMS updates, background audio and video using authorized test media, full accessibility review, production signing and Play policy readiness.


The emulator acceptance workflow builds a separate local-fixture package, never distributed as the public or native QA APK. It serves the immutable actual book pages from the runner and generated test-only audio/video/PDF/updates over an ADB loopback; no real publication is made. The default build permits HTTPS only and still points to the independent website.
