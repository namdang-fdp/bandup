#!/usr/bin/env bash
# Runs the flows on the connected emulator against the mock server.
#   run.sh <folder for screenshots and logs>
set -euo pipefail
cd "$(dirname "$0")/.."
out="$1"
mkdir -p "$out/screens"

export EXPECTED=sign-in,sign-out,renewed,redirect,write,token,"refused sign-in","answer counted","answer sent twice","deck copied","card added","recording asked for","sentence written","sentence spoken","session started","waits for the room","socket redirect","queue joined","room entered",held,"goes on","answer done","back in the room","examiner heard","answer streamed",ping,"test answer saved","test answer saved twice","test handed in","file of a test","essay graded"
export ANSWER_SECONDS=180
bun e2e/server.ts >"$out/server.log" 2>&1 &
server=$!
# From the start and into a file: the phone itself keeps only the last minutes.
adb logcat -c
adb logcat >"$out/logcat.log" 2>/dev/null &
logcat=$!
trap 'kill "$server" "$logcat" || true' EXIT

# The app talks to localhost, as on the machine of a developer. 4011 must never be called.
adb reverse tcp:4010 tcp:4010
adb reverse tcp:4011 tcp:4011
adb install -r android/app/build/outputs/apk/release/app-release.apk

# The home screen of the emulator is often too slow for Android, whose dialog then covers the app.
# Crashes of the app itself are looked for below.
adb shell settings put global hide_error_dialogs 1

status=0
flow() {
  # Also takes away a dialog about it that was there before the setting above.
  adb shell am force-stop com.google.android.apps.nexuslauncher
  maestro test --debug-output "$out/maestro" "e2e/flows/$1.yaml" || status=1
}
flow sign-in
flow study
flow tour
flow listening
flow speaking
flow tests
adb shell settings put system font_scale 2.0
flow large-text
flow large-tests
adb shell settings put system font_scale 1.0
# Nothing listens on that port of the phone any more.
adb reverse --remove tcp:4010
flow offline
adb reverse tcp:4010 tcp:4010
flow online-again
# Maestro keeps them deep in a folder of its own, with one of the moment when something failed.
find "$out/maestro" -name '*.png' -exec cp {} "$out/screens/" \;
curl -fsS http://localhost:4010/__report | tee "$out/report.json"
echo
# Secrets must not reach the log of the phone.
if grep -E 'mat-khau-cua-lan|session_token=|XSRF-TOKEN=' "$out/logcat.log"; then
  echo "A password or a cookie is in the log of the phone" >&2
  status=1
fi
trouble='ANR in com\.dorriss\.bandup|Process: com\.dorriss\.bandup|E ReactNativeJS'
if grep -qE "$trouble" "$out/logcat.log"; then
  echo "The app crashed or stopped answering" >&2
  grep -A 25 -E "$trouble" "$out/logcat.log" | cut -c1-300 | head -120 || true
  status=1
fi
[[ "$(jq .ok "$out/report.json")" == true ]] || status=1
echo "::group::Small copies of the screenshots"
java e2e/Preview.java "$out/screens" || true
echo "::endgroup::"
echo "::group::What the app asked for"
cat "$out/server.log"
echo "::endgroup::"
exit "$status"
