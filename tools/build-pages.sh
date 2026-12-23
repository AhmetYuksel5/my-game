#!/usr/bin/env bash
# GitHub Pages için yayınlanacak klasörü hazırlar: bash tools/build-pages.sh <hedef>
set -euo pipefail
cd "$(dirname "$0")/.."
out=${1:?hedef klasör gerekli}
mkdir -p "$out/vendor"
cp -r public/. "$out/"
cp node_modules/three/build/three.module.js node_modules/three/build/three.core.js "$out/vendor/"
