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
cp -r "$SRC/res" "$WORK/res"; cp "$SRC/AndroidManifest.xml" "$WORK/AndroidManifest.xml"
APK="$OUT/Al-Ilm-0.3.3-Native-QA.apk"
ORIGIN="https://al-ilm-scholarly-project.github.io/Library"
DEBUG=false
RELEASE="${ALILM_RELEASE:-0}"
if [ "$RELEASE" = 1 ]; then
  test "${ALILM_FIXTURE:-0}" = 0
  : "${ALILM_KEYSTORE:?Owner keystore required}" "${ALILM_KEY_ALIAS:?Owner key alias required}" "${ALILM_STORE_PASSWORD:?Set owner store password securely}" "${ALILM_KEY_PASSWORD:?Set owner key password securely}"
  test -f "$ALILM_KEYSTORE"
  APK="$OUT/Al-Ilm-0.3.3-Release-Candidate.apk"
  ORIGINAL_PACKAGE="$("$BT/aapt" dump badging "$ROOT/Al-Ilm.apk" | sed -n "s/^package: name='\([^']*\)'.*/\1/p")"
  case "$ORIGINAL_PACKAGE" in
    org.alilm.library) ;;
    org.alilm.library.preview)
      if [ "${ALILM_NEW_IDENTITY:-0}" != 1 ]; then
        echo "Original APK is a separately installed preview with a disposable signing key. Owner must explicitly choose the new production identity." >&2; exit 1
      fi ;;
    *) echo "Unrecognized original package" >&2; exit 1 ;;
  esac
  ORIGINAL_CODE="$("$BT/aapt" dump badging "$ROOT/Al-Ilm.apk" | sed -n "s/^package:.*versionCode='\([0-9]*\)'.*/\1/p")"
  test "$ORIGINAL_CODE" -lt 7
  ORIGINAL_CERT="$("$BT/apksigner" verify --print-certs "$ROOT/Al-Ilm.apk" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')"
  test "${#ORIGINAL_CERT}" = 64
  sed -i 's/org.alilm.library.nativeqa/org.alilm.library/g;s/Al Ilm Native QA/Al Ilm/g;s/0.3.3-native-qa/0.3.3/g' "$WORK/AndroidManifest.xml"
  APK="$OUT/Al-Ilm-0.3.3-Release-Candidate.apk"
fi
if [ "${ALILM_FIXTURE:-0}" = 1 ]; then
  APK="$OUT/Al-Ilm-Local-Fixture-QA.apk"; DEBUG=true; ORIGIN="http://127.0.0.1:8765"
  sed -i 's/org.alilm.library.nativeqa/org.alilm.library.fixtureqa/g;s/Al Ilm Native QA/Al Ilm Local Fixture QA/g' "$WORK/AndroidManifest.xml"
  cat > "$WORK/res/xml/network.xml" <<'XML'
<network-security-config><base-config cleartextTrafficPermitted="false"/><domain-config cleartextTrafficPermitted="true"><domain>127.0.0.1</domain><domain>localhost</domain></domain-config></network-security-config>
XML
fi
mkdir -p "$WORK/assets/search"
cp "$ROOT/books/search/"*.json "$WORK/assets/search/"
# Preserve the exact existing Noto Nastaliq font from the immutable original preview APK.
unzip -p "$ROOT/Al-Ilm.apk" assets/urdu.ttf > "$WORK/assets/urdu.ttf"
echo "fe24c4a05b19482beac11e4b90a0f6754214f1cb5e925cf9e86b48283ac37522  $WORK/assets/urdu.ttf" | sha256sum -c -
cat > "$WORK/java/BuildConfig.java" <<JAVA
package org.alilm.library;
final class BuildConfig {
  static final boolean DEBUG=$DEBUG;
  static final String LIBRARY_ORIGIN="$ORIGIN";
}
JAVA
"$BT/aapt2" compile --dir "$WORK/res" -o "$WORK/res.zip"
"$BT/aapt2" link --manifest "$WORK/AndroidManifest.xml" --custom-package org.alilm.library -I "$PLATFORM" --java "$WORK/java" -A "$WORK/assets" -o "$WORK/base.apk" "$WORK/res.zip"
find "$SRC/java" "$WORK/java" -name '*.java' > "$WORK/sources"
javac --release 8 -classpath "$PLATFORM" -d "$WORK/classes" @"$WORK/sources"
jar cf "$WORK/classes.jar" -C "$WORK/classes" .
"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$WORK/dex" "$WORK/classes.jar"
(cd "$WORK/dex" && zip -q "$WORK/base.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$WORK/base.apk" "$WORK/aligned.apk"
if [ "$RELEASE" = 1 ]; then
  "$BT/apksigner" sign --ks "$ALILM_KEYSTORE" --ks-key-alias "$ALILM_KEY_ALIAS" --ks-pass env:ALILM_STORE_PASSWORD --key-pass env:ALILM_KEY_PASSWORD --out "$WORK/candidate.apk" "$WORK/aligned.apk"
  CANDIDATE_CERT="$("$BT/apksigner" verify --print-certs "$WORK/candidate.apk" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')"
  if [ "$ORIGINAL_PACKAGE" = org.alilm.library ] && [ "$CANDIDATE_CERT" != "$ORIGINAL_CERT" ]; then echo "Release refused: signing certificate does not match existing production APK." >&2; exit 1; fi
  if [ "$ORIGINAL_PACKAGE" = org.alilm.library.preview ] && [ "$CANDIDATE_CERT" = "$ORIGINAL_CERT" ]; then echo "Release refused: do not reuse the disposable preview signing key." >&2; exit 1; fi
  mv "$WORK/candidate.apk" "$APK"
else
keytool -genkeypair -keystore "$WORK/qa.p12" -storetype PKCS12 -storepass android -keypass android -alias nativeqa -dname "CN=Al Ilm Native QA" -keyalg RSA -keysize 3072 -validity 1000
"$BT/apksigner" sign --ks "$WORK/qa.p12" --ks-pass pass:android --key-pass pass:android --out "$APK" "$WORK/aligned.apk"
fi
"$BT/apksigner" verify --verbose --print-certs "$APK"
"$BT/aapt" dump badging "$APK"
sha256sum "$APK"

