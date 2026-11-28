#!/bin/bash
# Builds the example for the iOS simulator as a test build: Release, with the
# test network block compiled in. Prints the path of the .app.
# The JS bundle takes its EXPO_PUBLIC_ settings from example/.env.local.
set -euo pipefail
EXAMPLE=$(cd "$(dirname "$0")/.." && pwd)
NAME=SeatLayerReactNative
cd "$EXAMPLE"

if [ ! -d ios ]; then
  SEATLAYER_TEST_NETBLOCK=1 CI=1 npx expo prebuild --platform ios --no-install >&2
fi
[ -d "ios/$NAME.xcworkspace" ] || (cd ios && LANG=en_US.UTF-8 pod install >&2)
# A project prepared without the block must never become a test build.
grep -q "SeatLayerTestNetBlock.m" "ios/$NAME.xcodeproj/project.pbxproj" || {
  echo "example/ios was prepared without SEATLAYER_TEST_NETBLOCK=1: remove it and run again" >&2
  exit 1
}
# The project keeps a copy of the hook; build the current one.
cp netblock/SeatLayerTestNetBlock.m "ios/$NAME/SeatLayerTestNetBlock.m"

xcodebuild -workspace "ios/$NAME.xcworkspace" -scheme "$NAME" -configuration Release \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath ios/build CODE_SIGNING_ALLOWED=NO -quiet >&2
APP="$EXAMPLE/ios/build/Build/Products/Release-iphonesimulator/$NAME.app"
nm -j "$APP/$NAME" 2>/dev/null | grep "SeatLayerTestNetBlock" > /dev/null || {
  echo "the build has no SeatLayerTestNetBlock: not a test build" >&2
  exit 1
}
echo "$APP"
