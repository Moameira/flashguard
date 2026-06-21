#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
PACKAGE_NAME="flashguard-extension.zip"

cd "$ROOT_DIR"
rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"

zip -r "$DIST_DIR/$PACKAGE_NAME" \
  manifest.json \
  README.md \
  package.json \
  src \
  -x "*.DS_Store" \
  -x "src/**/*.map"

echo "Created $DIST_DIR/$PACKAGE_NAME"
