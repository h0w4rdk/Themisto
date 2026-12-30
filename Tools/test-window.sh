#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -f build/Themisto.app/Contents/Resources/Web/themisto.js
swiftc -parse-as-library -swift-version 5 -module-cache-path .build/Modules Sources/{Support,Dashboard}.swift Tests/Window.swift -o .build/window-test
.build/window-test
