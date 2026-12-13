#!/usr/bin/env bash
# Membangun APK NUSATEK 77 (WebView) tanpa Gradle: aapt + javac + dx + zipalign + apksigner.
# Pemakaian: ./build-apk.sh <keystore.jks> <alias> <storepass> [versionCode] [versionName]
set -euo pipefail
cd "$(dirname "$0")"
KS="${1:?keystore}"; ALIAS="${2:?alias}"; PASS="${3:?password}"
VCODE="${4:-1}"; VNAME="${5:-1.0.0}"
SDK=/usr/lib/android-sdk
JAR="$SDK/platforms/android-23/android.jar"
DX="$SDK/build-tools/debian/dx"
OUT=build; rm -rf "$OUT"; mkdir -p "$OUT/gen" "$OUT/obj"

aapt package -f -M AndroidManifest.xml -S res -I "$JAR" -J "$OUT/gen" \
  --version-code "$VCODE" --version-name "$VNAME" -F "$OUT/unsigned.apk"
javac -nowarn --release 8 -classpath "$JAR" -d "$OUT/obj" \
  $(find "$OUT/gen" src -name '*.java')
"$DX" --dex --output="$OUT/classes.dex" "$OUT/obj"
( cd "$OUT" && aapt add -f unsigned.apk classes.dex >/dev/null )
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
apksigner sign --ks "$KS" --ks-key-alias "$ALIAS" --ks-pass "pass:$PASS" \
  --min-sdk-version 21 --out "$OUT/nusatek77.apk" "$OUT/aligned.apk"
apksigner verify -v "$OUT/nusatek77.apk"
echo "APK: $OUT/nusatek77.apk"
