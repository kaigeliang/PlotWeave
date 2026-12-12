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
run=$(mktemp -d)
node scripts/plotweave.mjs examples/TideLab.pdf "$run/export" --audit
node - "$run/export" <<'JS'
const fs=require('node:fs'),assert=require('node:assert/strict'),dir=process.argv[2];
const data=JSON.parse(fs.readFileSync(dir+'/manifest.json'));
assert.equal(data.items.length,5);
assert.equal(data.items[0].series.length,2);
assert.equal(data.items[0].series[0].accepted,906);
JS
if node scripts/plotweave.mjs examples/TideLab.pdf "$run/export" 2>/dev/null; then
  echo "Existing output accepted" >&2; exit 1
fi
node scripts/browser.mjs
