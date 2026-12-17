# Al Ilm Android QA candidate
This source builds a separate, debug-signed QA application using the Android SDK and Java; it does not overwrite or upgrade the existing 0.2.1 APK. It embeds the independent website in an Android WebView (not an external browser), restricts main-frame navigation to the library and opens external links through Android. It requires a network connection for new publications; cached shell availability depends on WebView support. It is not a fully native offline book renderer. No production signing key is stored or generated. The ephemeral QA key is not suitable for upgrades. Physical device testing and release signing are required before distribution.
Build: `bash android/build.sh` with Java and Android SDK platform/build-tools 36. A fresh output directory is required for each QA build.

The QA application ID is `org.alilm.library.qa`, distinct from the existing `org.alilm.library.preview` package. Do not distribute it as an upgrade.
