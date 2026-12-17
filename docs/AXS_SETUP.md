# AXS Isolated Wrapper & Session Lifecycle (`Termux`)

This guide explains how to configure a clean, zero-pollution wrapper around `$PREFIX/bin/axs-real` in **Termux** so that **力 - opco** runs with live-linked configuration (`AGENTS.md`, `opencode.json`, `skills`, `.gitconfig`), safe `Ctrl+C` reconnects, and on-demand teardown (`axs_pkill`).

---

## 1. How the Isolation Works

Instead of polluting `$HOME` (`/data/data/com.termux/files/home`) with `.cache`, `.local`, or temporary PTY files, the wrapper isolates `HOME` and `TMPDIR` inside `~/sesion_tmp/sistema` and sets the working directory to `~/sesion_tmp/trabajo`:

- **Live Symlinks (`ln -sfn`):** Points `AGENTS.md`, `opencode.json`, `skills/`, and `.gitconfig` directly to your persistent directory (`~/mecanismo/`). Any edit you make before or while `axs` is running takes effect immediately (`0 ms`).
- **Reconnect Without Port Collisions:** Pressing `Ctrl+C` or closing Termux only calls `termux-wake-unlock`; `~/sesion_tmp` and active OpenCode servers remain alive. Running `axs` again detects `[a]xs-real` on `:8767` and attaches a new interactive shell cleanly.
- **On-Demand Purging (`axs_pkill`):** Only `axs_pkill` kills `axs-real` + `opencode`/`bun` workers and deletes `~/sesion_tmp` along with `$PREFIX/tmp/oc_*` sockets.

---

## 2. Wrapper Script (`$PREFIX/bin/axs`)

```bash
#!/data/data/com.termux/files/usr/bin/bash
REAL_HOME="/data/data/com.termux/files/home"
REAL_PREFIX="/data/data/com.termux/files/usr"
BASE="$REAL_HOME/sesion_tmp"
MEC_DIR="$REAL_HOME/mecanismo"
OC_CFG="$BASE/sistema/.config/opencode"

mkdir -p "$BASE/trabajo" "$OC_CFG"

# Live symlinks into persistent ~/mecanismo (0 ms sync)
[ -f "$MEC_DIR/opencode.json" ] && ln -sfn "$MEC_DIR/opencode.json" "$OC_CFG/opencode.json"
[ -f "$MEC_DIR/AGENTS.md" ] && ln -sfn "$MEC_DIR/AGENTS.md" "$OC_CFG/AGENTS.md"
[ -d "$MEC_DIR/skills" ] && rm -rf "$OC_CFG/skills" && ln -sfn "$MEC_DIR/skills" "$OC_CFG/skills"
[ -d "$MEC_DIR" ] && ln -sfn "$MEC_DIR" "$BASE/trabajo/.mecanismo"
[ -f "$REAL_HOME/.gitconfig" ] && ln -sfn "$REAL_HOME/.gitconfig" "$BASE/sistema/.gitconfig"

cat << 'PROFILE' > "$BASE/sistema/.profile"
[ -f "/data/data/com.termux/files/home/.bashrc" ] && source "/data/data/com.termux/files/home/.bashrc"
cd /data/data/com.termux/files/home/sesion_tmp/trabajo
PROFILE

termux-wake-lock 2>/dev/null || true
trap 'termux-wake-unlock 2>/dev/null || true' EXIT INT TERM

if pgrep -f "[a]xs-real" >/dev/null 2>&1; then
  echo "AXS is already running on :8767 (sesion_tmp preserved)."
  cd "$BASE/trabajo" && HOME="$BASE/sistema" TMPDIR="$BASE/sistema" "$REAL_PREFIX/bin/bash" -l
  exit 0
fi

cd "$BASE/trabajo" && HOME="$BASE/sistema" TMPDIR="$BASE/sistema" "$REAL_PREFIX/bin/axs-real" "$@"
```

Save with `chmod 700 "$PREFIX/bin/axs"`.

---

## 3. Teardown Script (`$PREFIX/bin/axs_pkill`)

```bash
#!/data/data/com.termux/files/usr/bin/bash
REAL_HOME="/data/data/com.termux/files/home"
REAL_PREFIX="/data/data/com.termux/files/usr"
BASE="$REAL_HOME/sesion_tmp"

termux-wake-unlock 2>/dev/null || true
pkill -9 -f "[a]xs-real" 2>/dev/null || true

for pf in "$REAL_PREFIX/tmp/opencode_"*.pid; do
  [ -f "$pf" ] || continue
  PID=$(cat "$pf" 2>/dev/null)
  if [ -n "$PID" ] && grep -qaE "opencode|bun" "/proc/$PID/cmdline" 2>/dev/null; then
    kill -9 "$PID" 2>/dev/null || true
  fi
done
pkill -9 -f "[o]pencode/index.js|[o]pencode-pty|[o]pencode.*serve" 2>/dev/null || true

rm -rf   "$BASE"   "$REAL_PREFIX/tmp/opencode"*   "$REAL_PREFIX/tmp/oc_pty_"*   "$REAL_PREFIX/tmp/oc_st_"*   "$REAL_PREFIX/tmp/opco_install"*   "$REAL_PREFIX/tmp/opco-lab"

echo "AXS stopped and temporary session (sesion_tmp) purged."
```

Save with `chmod 700 "$PREFIX/bin/axs_pkill"`.
