#!/bin/sh
# Run unit tests. Uses Node if installed, otherwise macOS's built-in JavaScriptCore.
cd "$(dirname "$0")/.." || exit 1
if command -v node >/dev/null 2>&1; then
  node tests/all.test.js
else
  /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/all.test.js
fi
