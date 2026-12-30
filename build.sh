#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .build/Modules .build/Themisto.iconset
export CLANG_MODULE_CACHE_PATH="$PWD/.build/Modules"
export SWIFT_MODULECACHE_PATH="$CLANG_MODULE_CACHE_PATH"
minimum=$(plutil -extract LSMinimumSystemVersion raw Resources/Info.plist)
target="$(uname -m)-apple-macosx$minimum"
mkdir -p build
stage=$(mktemp -d "$PWD/.build/app.XXXXXX")
app="$stage/Themisto.app"
bundle="$app/Contents"
mkdir -p "$bundle/MacOS" "$bundle/Resources/Web"
swiftc -target "$target" -parse-as-library -swift-version 5 -module-cache-path .build/Modules -O -whole-module-optimization Sources/*.swift -o .build/Themisto
install -m 755 .build/Themisto "$bundle/MacOS/Themisto"
swift -module-cache-path .build/Modules Tools/Icon.swift .build/Themisto.iconset Resources/Web/themisto.svg "$bundle/Resources/Themisto.icns"
cp Resources/Info.plist "$bundle/"
# Keep existing preferences for developers with a previous local installation.
identifier=$(plutil -extract CFBundleIdentifier raw Resources/Info.plist)
if [[ -f .themisto-bundle-id ]]; then
  identifier=$(cat .themisto-bundle-id)
  [[ "$identifier" =~ ^[a-zA-Z0-9.-]+$ ]] || { echo 'Invalid local bundle identifier' >&2; exit 1; }
  plutil -replace CFBundleIdentifier -string "$identifier" "$bundle/Info.plist"
fi
cp LICENSE THIRD_PARTY.md "$bundle/Resources/"
cp Resources/Mail.js "$bundle/Resources/"
cp Resources/Web/{app.css,index.html,start.js,themisto.svg} "$bundle/Resources/Web/"
bash Tools/bundle-web.sh > "$bundle/Resources/Web/themisto.js"
plutil -lint "$bundle/Info.plist"
codesign --force --sign "${THEMISTO_SIGN_IDENTITY:--}" --identifier "$identifier" "$app"
codesign --verify --strict --verbose=1 "$app"
# Never merge old resources or executables into a new build.
if [[ -e build/Themisto.app ]]; then
  mv build/Themisto.app "$stage/previous.bundle"
fi
mv "$app" build/Themisto.app
echo "Ready: $PWD/build/Themisto.app"
