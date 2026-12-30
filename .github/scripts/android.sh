#!/usr/bin/env bash
# Installs the release build, starts it without its data, and looks for the texts that a person would see.
set -euo pipefail
app=dev.shakaib.shelfcheck
mkdir -p screens

shows() { # shows <file name> <text>
  for _ in $(seq 40); do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true
    if adb shell cat /sdcard/ui.xml 2>/dev/null | grep -qF "$2"; then
      adb exec-out screencap -p >"screens/$1.png"
      echo "found: $2"
      return
    fi
    sleep 2
  done
  adb exec-out screencap -p >"screens/$1-missing.png"
  adb logcat -d | grep -E "ReactNative|AndroidRuntime|$app" | tail -60
  echo "not found: $2"
  exit 1
}

# On these small machines the emulator's own launcher sometimes hangs, and its dialog would cover the app.
adb shell settings put global hide_error_dialogs 1

adb install -r android/app/build/outputs/apk/release/app-release.apk
adb shell am start -W -n "$app/.MainActivity"
shows home "Nothing on the list yet"

# A scanned barcode arrives in the form as part of the address. This is the same address.
adb shell "am start -W -a android.intent.action.VIEW -d 'shelfcheck:///add?barcode=840059614922' $app"
shows barcode "The notice lists this barcode"

adb shell am start -W -a android.intent.action.VIEW -d "shelfcheck:///notices" "$app"
shows notices "CPSC"

# Closed and opened again without a network: everything needed is on the phone.
adb shell svc wifi disable
adb shell svc data disable
adb shell am force-stop "$app"
adb shell "am start -W -a android.intent.action.VIEW -d 'shelfcheck:///notice/cpsc-27141' $app"
shows offline "The saw blade teeth can detach during use"
