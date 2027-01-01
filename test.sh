#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .build/Modules
export TZ=Europe/London
for file in Resources/Web/*.js Resources/Mail.js; do node --check "$file"; done
bash Tools/bundle-web.sh > .build/themisto.js
node --check .build/themisto.js
node --test Tests/*.test.mjs
minimum=$(plutil -extract LSMinimumSystemVersion raw Resources/Info.plist)
swiftc -target "$(uname -m)-apple-macosx$minimum" -parse-as-library -swift-version 5 -module-cache-path .build/Modules Sources/{Support,Privacy,Agenda,Forecast,Markets,Headlines,Bridges,MacTools,MediaPlayers}.swift Tests/Native.swift -o .build/checks
.build/checks "$@"
