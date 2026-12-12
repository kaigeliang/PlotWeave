#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/toolchain.sh
moon build --target js --release
mkdir -p dist
cp _build/js/release/build/browser/browser.js dist/engine.cjs
node scripts/bundle.mjs
node scripts/pack-agent.mjs
