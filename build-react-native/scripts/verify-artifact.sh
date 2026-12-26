#!/usr/bin/env bash
# Periksa versi, penanda tangan, dan host API pada APK / AAB / IPA.
# Pakai: verify-artifact.sh <file> [host-api]
set -uo pipefail
FILE="${1:-}"; HOST="${2:-}"
[ -f "$FILE" ] || { echo "Pakai: $0 <file.apk|aab|ipa> [host-api]" >&2; exit 1; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
FAIL=0
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
BT="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)"
echo "File    : $FILE ($(du -h "$FILE" | cut -f1 | tr -d ' '))"

case "$FILE" in
  *.apk)
    BUNDLE=assets/index.android.bundle
    if [ -x "$BT/aapt2" ]; then
      "$BT/aapt2" dump badging "$FILE" 2>/dev/null | sed -n "s/^package: /Paket   : /p"
    else echo "Paket   : tidak dicek (aapt2 tidak ada)"; fi
    if [ -x "$BT/apksigner" ]; then
      SIGNER="$("$BT/apksigner" verify --print-certs "$FILE" 2>/dev/null | grep -m1 'certificate DN')"
      echo "Signing : ${SIGNER:-TIDAK VALID}"; [ -n "$SIGNER" ] || FAIL=1
    else echo "Signing : tidak dicek (apksigner tidak ada)"; fi ;;
  *.aab)
    BUNDLE=base/assets/index.android.bundle
    # Manifest AAB berformat protobuf: nama atribut, tag 0x1a, panjang, lalu nilainya
    echo "Versi   : $(unzip -p "$FILE" base/manifest/AndroidManifest.xml | LC_ALL=C perl -0777 -ne '
      for my $k ("versionName", "versionCode") {
        print "$k=", substr($_, $+[0], ord $1), " " if /$k\x1a(.)/s;
      }')"
    SIGNER="$(keytool -printcert -jarfile "$FILE" 2>/dev/null | grep -m1 -E 'Owner|Pemilik')"
    echo "Signing : ${SIGNER:-TIDAK DITANDATANGANI}"
    case "$SIGNER" in ""|*"Android Debug"*) echo "GAGAL   : AAB belum memakai upload key"; FAIL=1 ;; esac ;;
  *.ipa)
    unzip -q "$FILE" 'Payload/*' -d "$TMP" || exit 1
    APP="$(ls -d "$TMP"/Payload/*.app | head -1)"; BUNDLE=main.jsbundle
    pb() { /usr/libexec/PlistBuddy -c "Print $1" "$2" 2>/dev/null; }
    echo "Paket   : $(pb CFBundleIdentifier "$APP/Info.plist") $(pb CFBundleShortVersionString "$APP/Info.plist") ($(pb CFBundleVersion "$APP/Info.plist"))"
    echo "Signing : $(codesign -dvv "$APP" 2>&1 | grep -m1 '^Authority=')"
    codesign --verify "$APP" 2>/dev/null || { echo "GAGAL   : signature tidak valid"; FAIL=1; }
    echo "Push    : $(codesign -d --entitlements - --xml "$APP" 2>/dev/null | plutil -extract aps-environment raw - 2>/dev/null || echo 'tidak ada')" ;;
  *) echo "Ekstensi tidak didukung" >&2; exit 1 ;;
esac

if [ "${FILE##*.}" = ipa ]; then
  cp "$APP/$BUNDLE" "$TMP/bundle" 2>/dev/null
else
  unzip -p "$FILE" "$BUNDLE" > "$TMP/bundle" 2>/dev/null
fi
if [ ! -s "$TMP/bundle" ]; then
  echo "Bundle  : tidak tertanam (wajar hanya untuk development; butuh Metro)"
elif [ -n "$HOST" ]; then
  if LC_ALL=C grep -aqF -- "$HOST" "$TMP/bundle"; then echo "API     : $HOST ditemukan"
  else echo "GAGAL   : $HOST tidak ada di bundle"; FAIL=1; fi
else echo "Bundle  : tertanam (host API tidak dicek)"; fi
exit $FAIL
