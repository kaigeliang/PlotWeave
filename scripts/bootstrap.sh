#!/usr/bin/env bash
# Optional pinned installation in an empty cache. Never overwrite a toolchain.
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/toolchain.sh
if [[ ! -e "$pw_cache" && ! -L "$pw_cache" ]]; then
  root="$(dirname "$pw_cache")"
  mkdir -p "$(dirname "$root")"
  mkdir "$root"
  curl --proto '=https' -fsSL https://cli.moonbitlang.com/install/unix.sh -o "$root/installer.sh"
  HOME="$root" MOON_HOME="$pw_cache" bash "$root/installer.sh" "$PLOTWEAVE_TOOLCHAIN"
fi
MOON_HOME="$pw_cache" "$pw_cache/bin/moon" version --all
printf 'To run moon directly in this shell, use source scripts/toolchain.sh\n'
