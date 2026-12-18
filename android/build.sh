#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
BT="$(find "$SDK/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"
PLATFORM="$SDK/platforms/android-36/android.jar"
SRC="$ROOT/android/app/src/main"
OUT="$ROOT/android/build"
test -f "$PLATFORM"
mkdir -p "$OUT"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK"/{assets,java,classes,dex}
# Preserve the exact existing Noto Nastaliq font from the immutable original preview APK.
unzip -p "$ROOT/Al-Ilm.apk" assets/urdu.ttf > "$WORK/assets/urdu.ttf"
echo "fe24c4a05b19482beac11e4b90a0f6754214f1cb5e925cf9e86b48283ac37522  $WORK/assets/urdu.ttf" | sha256sum -c -
cat > "$WORK/java/BuildConfig.java" <<'JAVA'
package org.alilm.library;
final class BuildConfig {
  static final boolean DEBUG=false;
  static final String LIBRARY_ORIGIN="https://al-ilm-scholarly-project.github.io/Library";
}
JAVA
"$BT/aapt2" compile --dir "$SRC/res" -o "$WORK/res.zip"
"$BT/aapt2" link --manifest "$SRC/AndroidManifest.xml" --custom-package org.alilm.library -I "$PLATFORM" --java "$WORK/java" -A "$WORK/assets" -o "$WORK/base.apk" "$WORK/res.zip"
find "$SRC/java" "$WORK/java" -name '*.java' > "$WORK/sources"
javac --release 8 -classpath "$PLATFORM" -d "$WORK/classes" @"$WORK/sources"
jar cf "$WORK/classes.jar" -C "$WORK/classes" .
"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$WORK/dex" "$WORK/classes.jar"
(cd "$WORK/dex" && zip -q "$WORK/base.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$WORK/base.apk" "$WORK/aligned.apk"
keytool -genkeypair -keystore "$WORK/qa.p12" -storetype PKCS12 -storepass android -keypass android -alias nativeqa -dname "CN=Al Ilm Native QA" -keyalg RSA -keysize 3072 -validity 1000
APK="$OUT/Al-Ilm-0.3.1-Native-QA.apk"
"$BT/apksigner" sign --ks "$WORK/qa.p12" --ks-pass pass:android --key-pass pass:android --out "$APK" "$WORK/aligned.apk"
"$BT/apksigner" verify --verbose --print-certs "$APK"
"$BT/aapt" dump badging "$APK"
sha256sum "$APK"
