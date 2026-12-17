#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
test -n "$SDK"
PLATFORM="$SDK/platforms/android-36/android.jar"
BT="$(find "$SDK/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"
test -f "$PLATFORM"
OUT="$ROOT/android/build"
mkdir -p "$OUT/classes" "$OUT/dex"
"$BT/aapt" package -f -M "$ROOT/android/AndroidManifest.xml" -S "$ROOT/android/res" -I "$PLATFORM" -F "$OUT/base.apk"
javac -encoding UTF-8 -source 8 -target 8 -classpath "$PLATFORM" -d "$OUT/classes" "$ROOT/android/src/org/alilm/library/preview/MainActivity.java"
"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && "$BT/aapt" add "$OUT/base.apk" classes.dex)
"$BT/zipalign" -f 4 "$OUT/base.apk" "$OUT/aligned.apk"
keytool -genkeypair -keystore "$OUT/qa.jks" -storepass android -keypass android -alias preview -dname "CN=Al Ilm QA Preview" -keyalg RSA -keysize 2048 -validity 3650
"$BT/apksigner" sign --ks "$OUT/qa.jks" --ks-pass pass:android --key-pass pass:android --out "$OUT/Al-Ilm-0.3.0-QA.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --verbose --print-certs "$OUT/Al-Ilm-0.3.0-QA.apk"
"$BT/aapt" dump badging "$OUT/Al-Ilm-0.3.0-QA.apk" | head -15
"$BT/aapt" dump badging "$ROOT/Al-Ilm.apk" | head -15
sha256sum "$OUT/Al-Ilm-0.3.0-QA.apk"