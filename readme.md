<div align="center">

<img src="https://raw.githubusercontent.com/KARIUMI/opco/main/assets/banner.svg" alt="力 - opco by KARIUMI" width="100%" />

# 力 - opco

**Full [OpenCode](https://opencode.ai) web interface integrated natively inside Acode for Android, with instant switching between Acode Terminal and Termux (AXS).**

[![Version](https://img.shields.io/badge/Version-v1.0.4-7c3aed?style=for-the-badge)](https://github.com/KARIUMI/opco/releases)
[![Acode Plugin](https://img.shields.io/badge/Acode-v290%2B-2563eb?style=for-the-badge&logo=android&logoColor=white)](https://acode.app)
[![Termux AXS](https://img.shields.io/badge/Termux-AXS%20Bridge-10b981?style=for-the-badge&logo=gnubash&logoColor=white)](#execution-modes)
[![License](https://img.shields.io/github/license/KARIUMI/opco?style=for-the-badge&color=475569)](./LICENSE)

[Installation](#installation) · [Execution Modes](#execution-modes) · [AXS & Live Workspace](#isolated-termux-environment-axs--axs_pkill) · [MCP & Agents](#live-agentsmd--mcp-integration) · [Architecture](#architecture) · [Configuration](#configuration)

</div>

---

> [!IMPORTANT]
> **Two independent runtimes, zero port conflicts:**
> - **Acode Terminal (Default):** Runs immediately inside Acode's internal environment with zero external dependencies (`127.0.0.1:4130`).
> - **Termux (AXS):** Bridges directly into your real Termux environment via `axs` (`127.0.0.1:8767` → OpenCode on `:4131`), giving OpenCode full access to `bun`, `git`, SDKs, and local repositories.

## Quick Navigation

| Section | Summary |
| :--- | :--- |
| [Key Features](#key-features) | Edge-to-edge dark UI, auto-login, PTY sockets, and CORS bypass |
| [Execution Modes](#execution-modes) | Side-by-side comparison between Acode Terminal and Termux (AXS) |
| [AXS Wrapper Setup](#isolated-termux-environment-axs--axs_pkill) | Complete `axs` + `axs_pkill` setup with live symlinks and safe detach |
| [MCP & Live Agents](#live-agentsmd--mcp-integration) | Persistent `AGENTS.md`, skills, and `opencode.json` MCP servers across purges |
| [Installation](#installation) | One-click remote install URL or local `.zip` import |
| [Architecture](#architecture) | Communication flow and clean project directory layout |
| [Configuration](#configuration) | Ports, web zoom scale, and immersive landscape header settings |

---

## Key Features

- **Edge-to-Edge Dark Interface:** Launches from the floating **`力 - opco`** side button with automatic `6px` neighbor spacing (`MutationObserver` + `requestAnimationFrame`) and hot-reload persistence.
- **Clean Backend Switching:** Automatically stops active processes on known ports (`:4130` / `:4131`) before starting the selected runtime so no orphaned servers stay behind.
- **Smart Auto-Installer:** Detects and installs OpenCode automatically if missing in the chosen environment (`apk` + `npm` in Acode; `pkg` / `bun` in Termux).
- **Android-Safe Web PTY Terminal:** Isolates `XDG_RUNTIME_DIR` and `OPENCODE_PTY_SOCKET_DIR` under short paths (`$PREFIX/tmp/oc_pty_<port>`) to avoid Android's 108-byte `AF_UNIX` socket path limit.
- **CORS Bypass & Auto-Authentication:** Probes AXS ports starting at `:8767` via `cordova.plugin.http` and authenticates the embedded web UI automatically via `?auth_token=`.
- **Immersive Landscape Mode:** Automatically hides the top bar when rotating to landscape (`Hide header in landscape`), expanding the workspace to `100vh`.

---

## Execution Modes

| Attribute | 1. Acode Terminal (Default) | 2. Termux (via AXS) |
| :--- | :--- | :--- |
| **OpenCode Port** | `127.0.0.1:4130` | `127.0.0.1:4131` |
| **Runtime Engine** | Node.js + npm (Alpine proot `/public`) | Native Bun (`pkg install opencode`) |
| **External Apps** | None | Termux + active `axs` bridge (`:8767`) |
| **Environment Access** | Isolated Acode container | Full Termux tools, Git credentials, and `/sdcard` |

### Control Menu (`⋮`)
Tap the top-right three-dot menu inside **力 - opco** to manage the active server:
- **Start OpenCode:** Boots the server on the selected backend.
- **Restart OpenCode:** Cleanly restarts the active instance and clears stale sockets.
- **Stop OpenCode:** Stops the server and releases its local port.
- **Reinstall OpenCode:** Performs a clean reinstall (`pkg reinstall -y opencode` in Termux or `npm install -g --force @opencode/cli` in Acode).

---

## Isolated Termux Environment (`axs` + `axs_pkill`)

To prevent OpenCode and AXS from cluttering your real Termux `$HOME` while keeping your session alive if you press `Ctrl + C` or close the Termux window, wrap the `axs` binary with two complementary commands:

1. **`axs` (Start & Reconnect with Live Symlinks):**
   - Creates an isolated workspace at `~/sesion_tmp/{trabajo,sistema}` (`HOME` and `TMPDIR` point to `sistema`, while projects live in `trabajo`).
   - Uses **live symlinks (`ln -sfn`)** from `~/mecanismo/` into `sistema/.config/opencode/` so updates to `AGENTS.md`, `opencode.json` (MCP), or `skills/` take effect immediately without restarting `axs` and survive full purges.
   - Symlinks your real `~/.gitconfig` so `git clone`, `git commit`, and `git push` authenticate seamlessly inside `trabajo/` without duplicating tokens.
   - **Disconnect-safe:** Pressing `Ctrl + C` only releases `termux-wake-unlock` and detaches your shell—**`~/sesion_tmp` and OpenCode stay intact**. Running `axs` again reconnects immediately without `Port is already in use` errors.
2. **`axs_pkill` (On-Demand Full Purge):**
   - Stops `axs-real` and any active `opencode`/`bun` processes, unlocks wake-lock, and deletes `~/sesion_tmp` plus all temporary sockets/logs in `$PREFIX/tmp`.

### One-Time Setup in Termux

First, preserve the original `axs` binary as `axs-real` and create your persistent configuration directory:

```bash
[ ! -f "$PREFIX/bin/axs-real" ] && mv "$PREFIX/bin/axs" "$PREFIX/bin/axs-real"
mkdir -p "$HOME/mecanismo/skills"
```

Next, create the **`axs`** wrapper and **`axs_pkill`** purge command:

```bash
cat << 'EOF' > "$PREFIX/bin/axs"
#!/data/data/com.termux/files/usr/bin/bash
REAL_HOME="/data/data/com.termux/files/home"
REAL_PREFIX="/data/data/com.termux/files/usr"
BASE="$REAL_HOME/sesion_tmp"
MEC_DIR="$REAL_HOME/mecanismo"
OC_CFG="$BASE/sistema/.config/opencode"

mkdir -p "$BASE/trabajo" "$OC_CFG"

# Live symlinks into ~/mecanismo (instant sync, survives axs_pkill)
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

# Reconnect cleanly if axs-real is already listening on :8767
if pgrep -f "[a]xs-real" >/dev/null 2>&1; then
  echo "AXS is already active on :8767 (sesion_tmp preserved)."
  echo "Attaching shell (type exit to detach or axs_pkill to purge)..."
  cd "$BASE/trabajo" && HOME="$BASE/sistema" TMPDIR="$BASE/sistema" "$REAL_PREFIX/bin/bash" -l
  exit 0
fi

cd "$BASE/trabajo" && HOME="$BASE/sistema" TMPDIR="$BASE/sistema" "$REAL_PREFIX/bin/axs-real" "$@"
EOF

cat << 'EOF' > "$PREFIX/bin/axs_pkill"
#!/data/data/com.termux/files/usr/bin/bash
REAL_HOME="/data/data/com.termux/files/home"
REAL_PREFIX="/data/data/com.termux/files/usr"

termux-wake-unlock 2>/dev/null || true
pkill -9 -f "[a]xs-real" 2>/dev/null || true
pkill -9 -f "[o]pencode/index.js|[o]pencode-pty|[o]pencode.*serve" 2>/dev/null || true
rm -rf \
  "$REAL_HOME/sesion_tmp" \
  "$REAL_PREFIX/tmp/opencode"* \
  "$REAL_PREFIX/tmp/oc_pty_"* \
  "$REAL_PREFIX/tmp/oc_st_"* \
  "$REAL_PREFIX/tmp/opco_install"*
echo "AXS stopped and temporary environment purged."
EOF

chmod 700 "$PREFIX/bin/axs" "$PREFIX/bin/axs_pkill"
```

> [!TIP]
> When opening a workspace inside OpenCode's folder picker in Termux mode, always select **`trabajo`** (or a project subfolder inside `trabajo/<project>`), never `sistema`.

---

## Live `AGENTS.md` & MCP Integration

Because `axs` symlinks `~/mecanismo/opencode.json`, `~/mecanismo/AGENTS.md`, and `~/mecanismo/skills` directly into `~/sesion_tmp/sistema/.config/opencode/`:

- **Persistent MCP Servers (`~/mecanismo/opencode.json`):** Configure remote MCP endpoints (such as `context7`) or local `bunx` MCP servers (such as `@modelcontextprotocol/server-memory`) once in `~/mecanismo/opencode.json` and they remain active across every session and `axs_pkill` cycle.
- **Surgical Project Routing (`~/mecanismo/AGENTS.md`):** Place global instructions and per-project line maps inside `~/mecanismo/` so OpenCode jumps directly to exact file line ranges without scanning unrelated repositories.

---

## Installation

### Option 1: Remote Install in Acode (Recommended)
1. Open **Acode** and navigate to **Settings → Plugins → `+` → `REMOTE`**.
2. Paste the release archive URL:
   ```text
   https://github.com/KARIUMI/opco/releases/download/v1.0.4/opco-v1.0.4.zip
   ```
3. Tap the floating **`力 - opco`** side button to launch.

### Option 2: Local ZIP Import
1. Download `opco-v1.0.4.zip` from [Releases](https://github.com/KARIUMI/opco/releases).
2. In **Acode**, go to **Settings → Plugins → `+` → `LOCAL`** and select the downloaded `.zip` file.

---

## Architecture

```mermaid
flowchart LR
    UI["Acode WebView<br/>(力 - opco)"]
    AcodeBE["Acode Backend<br/>BackgroundExecutor"]
    TermuxBE["Termux Backend<br/>HTTP Probe (:8767)"]
    AXS["AXS Wrapper<br/>~/sesion_tmp"]
    MEC["~/mecanismo<br/>(AGENTS / MCP / Skills)"]
    OC1["OpenCode Server<br/>127.0.0.1:4130"]
    OC2["OpenCode Server<br/>127.0.0.1:4131"]

    UI -->|Default Mode| AcodeBE --> OC1
    UI -->|Termux Mode| TermuxBE -->|POST /execute-command| AXS --> OC2
    MEC -.->|Live Symlinks| AXS
```

```text
opco/
├── main.js                      # Plugin lifecycle, synchronous settings, and UI guards
├── plugin.json                  # Acode manifest (v1.0.4, minVersionCode: 290)
├── icon.png                     # Official 512x512 plugin icon (OpenCode × 力 KRM)
├── readme.md                    # Project documentation
├── changelogs.md                # Release history
├── LICENSE                      # MIT License
├── assets/
│   └── banner.svg               # Custom vector SVG hero banner
├── modules/
│   ├── acode/
│   │   └── backend.js           # Acode internal terminal process & installer
│   ├── termux/
│   │   └── backend.js           # AXS port discovery, background installer, and PTY
│   ├── config/
│   │   └── index.js             # Persistent plugin settings manager
│   ├── core/
│   │   ├── http-probe.js        # Dual HTTP client (cordova.plugin.http + fetch)
│   │   └── server-manager.js    # Server orchestration, healthchecks, and auth_token
│   └── ui/
│       ├── index.js             # Dark container, menu, landscape layout, and iframe
│       └── side-button.js       # Floating side button with dynamic neighbor spacing
└── styles/
    ├── base.css                 # Theme variables and dark reset
    ├── container.css            # Main page container layout
    ├── headerBar.css            # Plugin top bar styling
    ├── iframe.css               # Embedded WebUI frame rules
    ├── spinner.css              # Loading spinner animation
    └── errorDisplay.css         # Error and diagnostic log view
```

---

## Configuration

Open **Settings → Plugins → 力 - opco** (gear icon) to customize:

| Setting | Default | Description |
| :--- | :---: | :--- |
| **Terminal / Entorno** | `acode` | Switch between `Acode` (`:4130`) and `Termux` (`:4131` via AXS) |
| **Acode Port** | `4130` | Local OpenCode server port inside Acode |
| **Termux Port** | `4131` | Local OpenCode server port inside Termux |
| **AXS Port (Termux)** | `8767` | Base port for the AXS bridge (auto-detected and saved) |
| **Iframe Scale (%)** | `100` | Web interface zoom level (`70` – `150`) |
| **Hide header in landscape** | `true` | Hides the top header bar in landscape mode for full-screen coding |

---

<div align="center">

## License

Distributed under the **[MIT](./LICENSE)** License. Crafted by **[KARIUMI](https://github.com/KARIUMI)**.

</div>
