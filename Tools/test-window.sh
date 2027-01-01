#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
name=$(plutil -extract CFBundleName raw Resources/Info.plist)
test -f "build/$name.app/Contents/Resources/Web/themisto.js"
swiftc -parse-as-library -swift-version 5 -module-cache-path .build/Modules Sources/{Support,Markets,LockedView,FinanceBrowser,Dashboard}.swift Tests/Window.swift -o .build/window-test
.build/window-test "$@"
