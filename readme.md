<div align="center">
  <img src="./assets/banner.svg" alt="力 - opco Banner" width="100%" />

  <h1>力 - opco (Acode OpenCode Integration)</h1>
  <p>Run and control <strong>OpenCode</strong> inside <strong>Acode</strong> on Android via native Acode Terminal (Alpine proot) or Termux (AXS bridge) with zero-login authentication and full-bleed dark UI.</p>

  <p>
    <a href="https://github.com/KARIUMI/opco/releases/tag/v1.0.4"><img src="https://img.shields.io/badge/Version-1.0.4-00e5ff?style=for-the-badge" alt="Version 1.0.4" /></a>
    <img src="https://img.shields.io/badge/Platform-Android%20(Acode%20%2B%20Termux)-a855f7?style=for-the-badge" alt="Platform Android" />
    <img src="https://img.shields.io/badge/OpenCode-v2.5.1-10b981?style=for-the-badge" alt="OpenCode v2.5.1" />
    <a href="https://github.com/KARIUMI/opco/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-eab308?style=for-the-badge" alt="MIT License" /></a>
  </p>

  <p>
    <a href="#features">Features</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#installation">Installation</a> ·
    <a href="#axs-wrapper--session-lifecycle-termux">AXS Wrapper &amp; Lifecycle</a> ·
    <a href="#configuration">Configuration</a> ·
    <a href="#troubleshooting">Troubleshooting</a>
  </p>
</div>

---

## Overview

**力 - opco** (`com.kariumi.opco`) embeds the **OpenCode** web workspace directly inside an Acode tab on Android. It supports two isolated execution backends—**Acode Terminal** (`127.0.0.1:4130`) and **Termux via AXS** (`127.0.0.1:4131`)—generating a cryptographic per-installation password (`?auth_token=`) so the UI opens immediately without manual login prompts.

> [!IMPORTANT]
> When running in **Termux** mode, Android restricts Unix domain socket (`AF_UNIX`) paths to **108 bytes**. `opco` automatically routes `XDG_RUNTIME_DIR`, `XDG_STATE_HOME`, and `OPENCODE_PTY_SOCKET_DIR` to short paths inside `$PREFIX/tmp/oc_pty_<port>` so PTY terminals work reliably even inside isolated session directories.

---

## Features

| Capability | Acode Mode (`:4130`) | Termux Mode (`:4131` via AXS) |
| :--- | :--- | :--- |
| **Execution Runtime** | Alpine Linux proot (`/public`) with Node.js + npm | Native Termux (`aarch64`) with Bun + AXS HTTP bridge (`:8767`) |
| **Auto-Provisioning** | Installs `nodejs`, `npm`, `git`, and `@opencode/cli` automatically | Installs/reinstalls `opencode` via `pkg` in background (`setsid`) |
| **Authentication** | Automatic 48-char hex `OPENCODE_SERVER_PASSWORD` + `auth_token` | Automatic 48-char hex `OPENCODE_SERVER_PASSWORD` + `auth_token` |
| **Mobile Ergonomics** | Full-bleed dark `#0d0818` frame, zoom (`70%–150%`), landscape auto-hide | Generational side button (`力 - opco`) with dynamic `6px` neighbor gap |

---

## Architecture

```mermaid
flowchart LR
  UI["Acode WebView<br/>(力 - opco v1.0.4)"] -->|Mode: acode| BG["Executor.BackgroundExecutor<br/>(Alpine /public)"]
  UI -->|Mode: termux| AXS["AXS Wrapper (:8767)<br/>$PREFIX/bin/axs"]
  BG --> OC1["opencode serve<br/>127.0.0.1:4130"]
  AXS --> TMP["Isolated Session<br/>~/sesion_tmp/{trabajo,sistema}"]
  TMP --> OC2["opencode serve<br/>127.0.0.1:4131<br/>(PTY in $PREFIX/tmp/oc_pty_4131)"]
```

### Repository Structure

```text
opco/
├── main.js                      # Plugin lifecycle, synchronous settings list & tap guard
├── plugin.json                  # Acode plugin manifest (v1.0.4, minVersionCode: 290)
├── icon.png                     # 512x512 plugin icon
├── assets/banner.svg            # Vector hero banner
├── modules/
│   ├── acode/backend.js         # Alpine proot process manager (:4130)
│   ├── config/index.js          # Persistent settings store via acode.require('settings')
│   ├── core/http-probe.js       # Dual HTTP probe (cordova.plugin.http + fetch fallback)
│   ├── core/server-manager.js   # Port orchestrator, /global/health polling & auth_token
│   ├── termux/backend.js        # AXS :8767 auto-discovery, installer & short-path PTY
│   └── ui/
│       ├── index.js             # Top header bar, action menu (⋮), landscape & iframe
│       └── side-button.js       # Generational side button singleton (6px auto-spacing)
└── styles/                      # Modular dark UI stylesheets
```

---

## Installation

1. Download **`opco-v1.0.4.zip`** from the [GitHub Releases](https://github.com/KARIUMI/opco/releases/tag/v1.0.4) page (or install directly from Acode's Plugin Registry).
2. Open **Acode → Settings → Plugins → `+` (Local / ZIP)** and select `opco-v1.0.4.zip`.
3. Tap the **`力 - opco`** button in Acode's left sidebar to launch OpenCode.

---

## AXS Wrapper & Session Lifecycle (Termux)

For clean isolation on Android without polluting `$HOME` or leaving orphaned processes, wrap `$PREFIX/bin/axs-real` with `$PREFIX/bin/axs` and pair it with a dedicated `$PREFIX/bin/axs_pkill` teardown command:

### 1. Isolated Launcher (`$PREFIX/bin/axs`)

- **Live Symlinks (`ln -sfn`):** Links `AGENTS.md`, `opencode.json` (MCP servers), `skills/`, `gh_config/`, and `.gitconfig` from persistent storage (`~/mecanismo/`) into `~/sesion_tmp/sistema/` at `0 ms` overhead.
- **Safe Reconnect on `Ctrl+C`:** Pressing `Ctrl+C` or closing Termux only releases `termux-wake-unlock`—it **preserves** `~/sesion_tmp` and active OpenCode servers. Re-running `axs` detects `[a]xs-real` on `:8767` and attaches a new shell cleanly without port collisions.

```bash
#!/data/data/com.termux/files/usr/bin/bash
REAL_HOME="/data/data/com.termux/files/home"
REAL_PREFIX="/data/data/com.termux/files/usr"
BASE="$REAL_HOME/sesion_tmp"
MEC_DIR="$REAL_HOME/mecanismo"
OC_CFG="$BASE/sistema/.config/opencode"

mkdir -p "$BASE/trabajo" "$OC_CFG" "$MEC_DIR/gh_config"

[ -f "$MEC_DIR/opencode.json" ] && ln -sfn "$MEC_DIR/opencode.json" "$OC_CFG/opencode.json"
[ -f "$MEC_DIR/AGENTS.md" ] && ln -sfn "$MEC_DIR/AGENTS.md" "$OC_CFG/AGENTS.md"
[ -d "$MEC_DIR/skills" ] && rm -rf "$OC_CFG/skills" && ln -sfn "$MEC_DIR/skills" "$OC_CFG/skills"
[ -d "$MEC_DIR/gh_config" ] && rm -rf "$BASE/sistema/.config/gh" && ln -sfn "$MEC_DIR/gh_config" "$BASE/sistema/.config/gh"
[ -d "$MEC_DIR" ] && ln -sfn "$MEC_DIR" "$BASE/trabajo/.mecanismo"
[ -f "$REAL_HOME/.gitconfig" ] && ln -sfn "$REAL_HOME/.gitconfig" "$BASE/sistema/.gitconfig"

cat << 'PROFILE' > "$BASE/sistema/.profile"
[ -f "/data/data/com.termux/files/home/.bashrc" ] && source "/data/data/com.termux/files/home/.bashrc"
cd /data/data/com.termux/files/home/sesion_tmp/trabajo
PROFILE

termux-wake-lock 2>/dev/null || true
trap 'termux-wake-unlock 2>/dev/null || true' EXIT INT TERM

if pgrep -f "[a]xs-real" >/dev/null 2>&1; then
  cd "$BASE/trabajo" && HOME="$BASE/sistema" TMPDIR="$BASE/sistema" "$REAL_PREFIX/bin/bash" -l
  exit 0
fi

cd "$BASE/trabajo" && HOME="$BASE/sistema" TMPDIR="$BASE/sistema" "$REAL_PREFIX/bin/axs-real" "$@"
```

### 2. Full On-Demand Teardown (`$PREFIX/bin/axs_pkill`)

Run `axs_pkill` only when you want to stop `axs-real`, kill all `opencode`/`bun` workers, and purge `~/sesion_tmp` plus `$PREFIX/tmp/oc_*` sockets:

```bash
#!/data/data/com.termux/files/usr/bin/bash
REAL_HOME="/data/data/com.termux/files/home"
REAL_PREFIX="/data/data/com.termux/files/usr"

termux-wake-unlock 2>/dev/null || true
pkill -9 -f "[a]xs-real" 2>/dev/null || true
pkill -9 -f "[o]pencode/index.js|[o]pencode-pty|[o]pencode.*serve" 2>/dev/null || true
rm -rf "$REAL_HOME/sesion_tmp" "$REAL_PREFIX/tmp/opencode"* "$REAL_PREFIX/tmp/oc_pty_"* "$REAL_PREFIX/tmp/oc_st_"* "$REAL_PREFIX/tmp/opco_install"*
```

---

## Configuration

Open **Acode → Settings → Plugins → 力 - opco** to adjust runtime settings:

| Setting Key | Default | Description |
| :--- | :---: | :--- |
| `terminalType` | `acode` | Selects runtime backend (`acode` for Alpine proot or `termux` for AXS bridge). |
| `acodePort` | `4130` | Localhost port used when running OpenCode inside Acode Terminal. |
| `termuxPort` | `4131` | Localhost port used when running OpenCode inside Termux. |
| `axsPort` | `8767` | Starting port probed for the AXS HTTP bridge (`8767..8787`). |
| `scale` | `1.0` | WebView UI zoom scale (`0.7` to `1.5`). |
| `hideHeaderLandscape` | `true` | Automatically hides the plugin header bar in landscape orientation for extra vertical space. |

---

## Troubleshooting

- **AXS not detected (`No se encontró AXS activo en Termux`):** Open Termux, run `axs`, keep Termux running in the background, and tap **Retry** in Acode.
- **Port `8767` already in use:** Your previous `axs-real` daemon is still running in the background—re-running `axs` attaches cleanly, or run `axs_pkill` to reset everything from scratch.
- **Corrupted or outdated OpenCode installation:** Open the plugin menu (`⋮`) in Acode and tap **Reinstall OpenCode** (`pkg reinstall -y opencode` in Termux or `npm install -g @opencode/cli` in Acode).

---

## License

Released under the [MIT License](https://github.com/KARIUMI/opco/blob/main/LICENSE) by **KARIUMI**.
