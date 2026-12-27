# Select the same compiler for local builds, CI and the isolated package test.
PLOTWEAVE_TOOLCHAIN='1.0.0-rc3+59b6157b9'
pw_cache="${XDG_CACHE_HOME:-$HOME/.cache}/plotweave/$PLOTWEAVE_TOOLCHAIN/.moon"
if [[ -n "${PLOTWEAVE_MOON_HOME:-}" ]]; then
  export MOON_HOME="$PLOTWEAVE_MOON_HOME"
  export PATH="$MOON_HOME/bin:$PATH"
elif [[ -x "$pw_cache/bin/moon" ]] && ! moon version --all 2>/dev/null | grep -Fq "$PLOTWEAVE_TOOLCHAIN"; then
  export MOON_HOME="$pw_cache"
  export PATH="$MOON_HOME/bin:$PATH"
fi

plotweave_check_compiler() {
  local actual
  actual="$(moonc -v 2>&1)" || { echo 'Run bash scripts/bootstrap.sh first.' >&2; return 1; }
  if [[ "$actual" != "v$PLOTWEAVE_TOOLCHAIN "* ]]; then
    printf 'Expected moonc %s, found %s. Run bash scripts/bootstrap.sh or check PLOTWEAVE_MOON_HOME.\n' "$PLOTWEAVE_TOOLCHAIN" "$actual" >&2
    return 1
  fi
}
