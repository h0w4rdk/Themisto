#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
# WKWebView reads the signed app's resources via file URLs. Use a single
# ordinary script there to avoid module requests from an opaque file origin.
echo "(() => { 'use strict';"
sed 's/^export //' Resources/Web/core.js
echo ';const {backdrop,thumbnail}=(() => {'
sed 's/^export //' Resources/Web/scene.js
echo ';return {backdrop,thumbnail} })();'
cat Resources/Web/{dashboard-tools,welcome,stock}.js
sed '/^import /d' Resources/Web/app.js
echo '})();'
