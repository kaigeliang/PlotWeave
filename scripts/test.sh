#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/toolchain.sh
plotweave_check_compiler
moon fmt --check
for target in native js wasm wasm-gc; do
  echo "Testing $target"
  moon check --target "$target" -d
  moon build --target "$target"
  moon test --target "$target"
  moon run --target "$target" src/example | grep -F "Accepted 6 of 9"
done
bash scripts/build.sh
node scripts/pdf_test.mjs
node scripts/browser.mjs
node scripts/agent_test.mjs
node scripts/agent_test.mjs scripts/plotweave.mjs
