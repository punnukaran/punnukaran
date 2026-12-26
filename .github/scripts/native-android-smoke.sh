#!/usr/bin/env bash
set -euo pipefail

APK="$(find "$GITHUB_WORKSPACE/artifacts" -type f -name 'app-debug.apk' -print -quit)"
if [[ -z "$APK" || ! -s "$APK" ]]; then
  echo "FAIL: installable APK is missing or empty."
  find "$GITHUB_WORKSPACE/artifacts" -maxdepth 5 -type f -print || true
  exit 1
fi

echo "APK found: $APK"
ls -lh "$APK"
sha256sum "$APK"

PACKAGE="cv.punnukaran.app24x7"
ACTIVITY="$PACKAGE/.MainActivity"

adb wait-for-device
adb shell getprop sys.boot_completed | grep -q '^1$'
adb install -r "$APK"
adb shell pm grant cv.punnukaran.app24x7 android.permission.POST_NOTIFICATIONS
adb shell pm path "$PACKAGE" | grep -q '^package:'

adb logcat -c
START_OUTPUT="$(adb shell am start -W -n "$ACTIVITY" 2>&1)"
printf '%s\n' "$START_OUTPUT"
printf '%s\n' "$START_OUTPUT" | grep -q 'Status: ok'

sleep 5
PID="$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r' || true)"
if [[ -z "$PID" ]]; then
  echo "FAIL: app process did not stay alive after launch."
  adb logcat -d -s AndroidRuntime:E
  exit 1
fi

RESUMED="$(adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' || true)"
printf 'Resumed activity: %s\n' "$RESUMED"
printf '%s\n' "$RESUMED" | grep -q "$PACKAGE"

sleep 15
PID_AFTER="$(adb shell pidof "$PACKAGE" 2>/dev/null | tr -d '\r' || true)"
if [[ -z "$PID_AFTER" ]]; then
  echo "FAIL: app process stopped during 15-second stability check."
  adb logcat -d -s AndroidRuntime:E
  exit 1
fi

CRASH_LOG="$(adb logcat -d -s AndroidRuntime:E || true)"
if printf '%s' "$CRASH_LOG" | grep -q 'FATAL EXCEPTION'; then
  printf '%s\n' "$CRASH_LOG"
  echo "FAIL: fatal Android exception detected."
  exit 1
fi

ANR_LOG="$(adb logcat -d | grep -E "ANR in $PACKAGE|\*\*\*\*\*\* ANR" || true)"
if [[ -n "$ANR_LOG" ]]; then
  printf '%s\n' "$ANR_LOG"
  echo "FAIL: ANR detected."
  exit 1
fi

adb shell screencap -p /sdcard/punnukaran-smoke.png
adb pull /sdcard/punnukaran-smoke.png "$GITHUB_WORKSPACE/punnukaran-smoke.png"
echo "PASS: install, launch, resumed activity, 15-second process stability, crash and ANR checks."
