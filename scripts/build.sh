#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/toolchain.sh
plotweave_check_compiler
moon build --target js --release
mkdir -p dist
cp _build/js/release/build/browser/browser.js dist/engine.cjs
cp _build/js/release/build/browser/evaluation/evaluation.js dist/evaluation.cjs
node scripts/bundle.mjs
node scripts/pack-agent.mjs
