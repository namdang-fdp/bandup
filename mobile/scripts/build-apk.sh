#!/usr/bin/env bash
# Builds the release APK, signed with the debug key of the template.
#   build-apk.sh <processors, such as arm64-v8a,armeabi-v7a>
set -euo pipefail
cd "$(dirname "$0")/.."
bunx expo prebuild --platform android --no-install
cd android
./gradlew --no-daemon -Dorg.gradle.jvmargs="-Xmx5g -XX:MaxMetaspaceSize=1g" \
  app:assembleRelease -PreactNativeArchitectures="$1"
