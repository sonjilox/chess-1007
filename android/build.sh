#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK directory}"
: "${KEYSTORE:?Set KEYSTORE to the existing signing keystore outside the repository}"
: "${KS_PASS:?Set KS_PASS in the environment}"
tools="$ANDROID_HOME/build-tools/${BUILD_TOOLS:-37.0.0}"
sdk="$ANDROID_HOME/platforms/${PLATFORM:-android-37.0}/android.jar"
dest="${1:-android/chess-1007.apk}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{gen,classes,dex,assets/www}
cp -R index.html game.js arena3d.js styles.css manifest.json icon-192.png audio img "$tmp/assets/www/"
"$tools/aapt2" compile --dir android/res -o "$tmp/res.zip"
"$tools/aapt2" link -I "$sdk" --manifest android/AndroidManifest.xml -A "$tmp/assets" \
  --java "$tmp/gen" -o "$tmp/game.apk" "$tmp/res.zip"
javac --release 8 -classpath "$sdk" -d "$tmp/classes" \
  android/src/com/gambitmiami/game/*.java "$tmp/gen"/com/gambitmiami/game/*.java
"$tools/d8" --lib "$sdk" --min-api 24 --output "$tmp/dex" "$tmp/classes"/com/gambitmiami/game/*.class
jar --update --file "$tmp/game.apk" -C "$tmp/dex" classes.dex
"$tools/zipalign" -f 4 "$tmp/game.apk" "$tmp/aligned.apk"
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "${KEY_ALIAS:-androiddebugkey}" \
  --ks-pass env:KS_PASS --v4-signing-enabled false --out "$dest" "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$dest"
"$tools/zipalign" -c 4 "$dest"
