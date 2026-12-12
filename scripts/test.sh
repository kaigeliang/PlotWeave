#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
moon fmt --check
for target in native js wasm wasm-gc; do
  echo "Testing $target"
  moon check --target "$target" -d
  moon test --target "$target"
done
bash scripts/build.sh
node scripts/pdf_test.mjs
node scripts/browser.mjs
node scripts/agent_test.mjs
node scripts/agent_test.mjs scripts/plotweave.mjs
