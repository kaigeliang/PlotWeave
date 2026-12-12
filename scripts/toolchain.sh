# Prefer an explicitly selected or system MoonBit. Fall back to a project
# cache when an older system compiler cannot parse the 1.0 syntax.
PLOTWEAVE_TOOLCHAIN='1.0.0-rc1+3c0520448'
pw_cache="${XDG_CACHE_HOME:-$HOME/.cache}/plotweave/$PLOTWEAVE_TOOLCHAIN/.moon"
if [[ -n "${PLOTWEAVE_MOON_HOME:-}" ]]; then
  export MOON_HOME="$PLOTWEAVE_MOON_HOME"
  export PATH="$MOON_HOME/bin:$PATH"
elif [[ -x "$pw_cache/bin/moon" ]] && ! moon version --all 2>/dev/null | grep -Fq "$PLOTWEAVE_TOOLCHAIN"; then
  export MOON_HOME="$pw_cache"
  export PATH="$MOON_HOME/bin:$PATH"
fi
