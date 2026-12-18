#!/usr/bin/env bash
# Owner-only local signing. Never send your passphrase or keystore to anyone.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
export ANDROID_HOME="$ANDROID_SDK_ROOT"
for tool in java javac keytool python3; do command -v "$tool" >/dev/null || { echo "Required local tool missing: $tool"; exit 1; }; done
test -x "$ANDROID_SDK_ROOT/build-tools/36.0.0/apksigner" && test -f "$ANDROID_SDK_ROOT/platforms/android-36/android.jar" || { echo "Android SDK Platform and Build Tools 36 are required."; exit 1; }
umask 077
KEYDIR="$HOME/.local/share/alilm-signing"
mkdir -p "$KEYDIR"
test ! -L "$KEYDIR"
chmod 700 "$KEYDIR"
export ALILM_KEYSTORE="$KEYDIR/alilm-release.p12" ALILM_KEY_ALIAS=alilm-release
test ! -L "$ALILM_KEYSTORE"
trap 'unset ALILM_STORE_PASSWORD ALILM_KEY_PASSWORD confirm' EXIT
if [ ! -e "$ALILM_KEYSTORE" ]; then
  echo 'Creating a NEW permanent owner key. Save your passphrase in your own password manager.'
  read -r -s -p 'Enter your new signing passphrase (at least 14 characters): ' ALILM_STORE_PASSWORD; echo
  if [ "${#ALILM_STORE_PASSWORD}" -lt 14 ]; then echo 'Passphrase too short; no key created.'; exit 1; fi
  read -r -s -p 'Confirm signing passphrase: ' confirm; echo
  if [ "$confirm" != "$ALILM_STORE_PASSWORD" ]; then echo 'Passphrases differ; no key created.'; exit 1; fi
  unset confirm
  export ALILM_STORE_PASSWORD ALILM_KEY_PASSWORD="$ALILM_STORE_PASSWORD"
  tmp="$(mktemp -d "$KEYDIR/.new.XXXXXXXX")"
  if ! keytool -genkeypair -storetype PKCS12 -keystore "$tmp/key.p12" -alias "$ALILM_KEY_ALIAS" -storepass:env ALILM_STORE_PASSWORD -keypass:env ALILM_KEY_PASSWORD -dname 'CN=Al Ilm Scholarly Project' -keyalg RSA -keysize 3072 -validity 10000; then rm -rf "$tmp"; exit 1; fi
  if [ -e "$ALILM_KEYSTORE" ]; then echo 'A key appeared unexpectedly; refusing to overwrite it.'; rm -rf "$tmp"; exit 1; fi
  mv "$tmp/key.p12" "$ALILM_KEYSTORE"; rmdir "$tmp"; chmod 600 "$ALILM_KEYSTORE"
  echo "Key created locally: $ALILM_KEYSTORE"
else
  chmod 600 "$ALILM_KEYSTORE"
  read -r -s -p 'Enter your existing signing passphrase: ' ALILM_STORE_PASSWORD; echo
  export ALILM_STORE_PASSWORD ALILM_KEY_PASSWORD="$ALILM_STORE_PASSWORD"
fi
keytool -list -keystore "$ALILM_KEYSTORE" -storepass:env ALILM_STORE_PASSWORD -alias "$ALILM_KEY_ALIAS" >/dev/null
# Local encrypted spare copy, never overwritten by a different key. Owner should copy this to separate secure storage.
BACKUP="$HOME/Documents/Al-Ilm-Signing-Backup"
mkdir -p "$BACKUP"; test ! -L "$BACKUP"; chmod 700 "$BACKUP"
if [ -e "$BACKUP/alilm-release.p12" ]; then
  cmp -s "$ALILM_KEYSTORE" "$BACKUP/alilm-release.p12" || { echo 'Existing backup does not match owner key. Stop and reconcile privately.'; exit 1; }
else
  install -m 600 "$ALILM_KEYSTORE" "$BACKUP/alilm-release.p12"
fi
echo 'Encrypted backup saved locally. Keep an additional offline copy under your control.'
ALILM_RELEASE=1 ALILM_NEW_IDENTITY=1 bash android/build.sh
unset ALILM_STORE_PASSWORD ALILM_KEY_PASSWORD
APK="$ROOT/android/build/Al-Ilm-0.3.3-Release-Candidate.apk"
test -s "$APK"
echo "SIGNED LOCAL CANDIDATE: $APK"
echo 'No APK or key has been published.'
ADB="$ANDROID_SDK_ROOT/platform-tools/adb"
if [ ! -x "$ADB" ]; then echo 'Local signing complete; connect a physical Android device for acceptance.'; exit 0; fi
export PATH="$ANDROID_SDK_ROOT/platform-tools:$PATH"
mapfile -t devices < <("$ADB" devices | awk 'NR>1 && $2=="device" {print $1}')
if [ "${#devices[@]}" -ne 1 ]; then
  echo 'Connect exactly one authorized Android device via USB and rerun this command for physical acceptance.'
  exit 0
fi
read -r -p 'Install and test the signed candidate on the connected device (downloads the shorter book for offline verification)? [y/N] ' answer
case "$answer" in [yY]|[yY][eE][sS])
  export ANDROID_SERIAL="${devices[0]}"
  "$ADB" install -r "$APK"
  python3 scripts/android-owner-smoke.py
  ;;
*) echo 'Local signing complete; device acceptance not executed.';;
esac
