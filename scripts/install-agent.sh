#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source_dir="$PWD/dist/plotweave"
test -x "$source_dir/scripts/plotweave.mjs" || { echo 'Run npm ci and npm run build first.' >&2; exit 2; }
target="${CODEX_HOME:-$HOME/.codex}/skills/plotweave"
bin="$HOME/.local/bin/plotweave"
if [[ -e "$target" || -L "$target" || -e "$bin" || -L "$bin" ]]; then
  echo 'An installation already exists. No files changed.' >&2
  exit 2
fi
node "$source_dir/scripts/plotweave.mjs" --version
mkdir -p "$(dirname "$target")" "$(dirname "$bin")"
mkdir "$target"
cp -R "$source_dir/." "$target/"
ln -s "$target/scripts/plotweave.mjs" "$bin"
"$bin" --version
printf 'Installed %s and %s\n' "$target" "$bin"
