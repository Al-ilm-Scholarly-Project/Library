# Al Ilm native Android QA

The native Java source in `app/src/main/` was recovered from the original 0.2.1 preview archive; it replaces the temporary WebView shell as the QA build target. The original public `Al-Ilm.apk` remains untouched. The previous shell under `src/` is retained as historical source but not built.

Run `bash android/build.sh` with JDK 17+ and Android SDK platform 36 / build tools 36.0.0. It extracts the exact Noto Nastaliq Urdu font already embedded in the original APK, validates its SHA-256 and builds a separately installed, per-build QA-signed package `org.alilm.library.nativeqa`. No production signing key, release publication or Play upload occurs.

The app uses the authoritative public catalogue and supports scanned page reading, private offline reading of only the two existing books, PDF reading, plain-text CMS articles, HTTPS external links, native audio/video players, bookmarks, normalized Urdu/Arabic catalogue search and subject filtering. All 342 existing book pages remain unchanged. The alternative-origin push notification integration is disabled in this QA package because the GitHub Pages backend does not provide it.

Validation still required: install on Android 14/15/16, verify both books online/offline, CMS updates, background audio and video using authorized test media, full accessibility review, production signing and Play policy readiness.


The emulator acceptance workflow builds a separate local-fixture package, never distributed as the public or native QA APK. It serves the immutable actual book pages from the runner and generated test-only audio/video/PDF/updates over an ADB loopback; no real publication is made. The default build permits HTTPS only and still points to the independent website.


## Owner-controlled production signing

The same build supports a **local, unpublished release candidate** mode: set `ALILM_RELEASE=1`, and point `ALILM_KEYSTORE`, `ALILM_KEY_ALIAS`, `ALILM_STORE_PASSWORD`, `ALILM_KEY_PASSWORD` to the owner's existing signing material using private environment variables on their local machine. The script refuses to proceed unless the original public APK has the expected application ID, the candidate has a higher version code, and its signing certificate exactly matches the installed public package. It never uploads or publishes the result. Do not paste passwords or key files into chat or commit them. If the original preview signing key is no longer available, an in-place update cannot be signed and the owner must approve a new distribution/migration plan before release.

The revised 0.3.3 candidate also contains a compact offline page-location index for both original Urdu books. It is derived from the original PDF glyph positions; approximate results open the actual pages and do not reproduce unverified transcript text. A match is not an authenticated quotation. Existing offline books remain readable.
