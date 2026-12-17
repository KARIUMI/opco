<div align="center">

<img src="https://raw.githubusercontent.com/KARIUMI/opco/main/assets/banner.svg" alt="力 - opco by KARIUMI" width="100%" />

# 力 - opco

**Interfaz web completa de [OpenCode](https://opencode.ai) integrada de forma nativa dentro de Acode para Android, con alternancia instantánea entre Acode Terminal y Termux (AXS).**

[![Version](https://img.shields.io/badge/Version-v1.0.3-7c3aed?style=for-the-badge)](https://github.com/KARIUMI/opco/releases)
[![Acode Plugin](https://img.shields.io/badge/Acode-v290%2B-2563eb?style=for-the-badge&logo=android&logoColor=white)](https://acode.app)
[![Termux AXS](https://img.shields.io/badge/Termux-AXS%20Bridge-10b981?style=for-the-badge&logo=gnubash&logoColor=white)](#2-termux-axs)
[![License](https://img.shields.io/github/license/KARIUMI/opco?style=for-the-badge&color=475569)](./LICENSE)

[Instalación](#-instalación) · [Modos de Ejecución](#-modos-de-ejecución) · [Wrapper AXS](#-entorno-temporal-persistente-axs--axs_pkill) · [Arquitectura](#-arquitectura-y-estructura) · [Changelog](./changelogs.md)

</div>

---

> [!IMPORTANT]
> **Dos motores independientes, cero conflictos de puertos:**
> - **Acode Terminal (por defecto):** Funciona al instante dentro de Acode sin aplicaciones externas (`127.0.0.1:4130`).
> - **Termux (AXS):** Conecta con tu entorno real de Termux mediante el puente `axs` (`127.0.0.1:8767` → OpenCode en `:4131`), dándote acceso completo a `bun`, `git`, `rish` y tus repositorios locales.

## 🧭 Navegación Rápida

| Sección | Descripción |
| :--- | :--- |
| [Características](#-características-principales) | Capacidades principales, autenticación automática y diseño UI |
| [Modos de Ejecución](#-modos-de-ejecución) | Comparativa entre Acode Terminal y Termux (AXS) |
| [Wrapper AXS y `axs_pkill`](#-entorno-temporal-persistente-axs--axs_pkill) | Sesión aislada en Termux con reconexión limpia y purga bajo demanda |
| [Instalación](#-instalación) | Instalación remota por URL directa o importación local desde ZIP |
| [Configuración](#️-configuración) | Puertos, escala del visor web y modo pantalla completa horizontal |
| [Arquitectura](#-arquitectura-y-estructura) | Flujo de comunicación y árbol limpio del proyecto |

---

## ✨ Características Principales

- **Interfaz oscura de borde a borde:** Integrada en Acode mediante el botón flotante **`力 - opco`** con ajuste dinámico de separación respecto a otros botones laterales (`MutationObserver` + `requestAnimationFrame`).
- **Doble entorno sin procesos huérfanos:** Al alternar entre **Acode Terminal** y **Termux (AXS)**, el gestor detiene los puertos activos del entorno anterior antes de levantar el nuevo.
- **Autoinstalación inteligente:** Detecta e instala OpenCode automáticamente si falta en el entorno seleccionado (`apk` + `npm` en Acode; `pkg` / `bun` en Termux).
- **Terminal Web PTY funcional en Android:** Aísla `XDG_RUNTIME_DIR` y `OPENCODE_PTY_SOCKET_DIR` en rutas cortas (`$PREFIX/tmp/oc_pty_<p>`) para evitar el límite de 108 bytes de sockets Unix en Android.
- **Bypass CORS y autodetección de AXS:** Escanea automáticamente el puerto activo de AXS desde `:8767` usando `cordova.plugin.http` y autentica la sesión web vía `?auth_token=` sin login manual.
- **Modo horizontal inmersivo:** Oculta automáticamente la barra superior al rotar el teléfono (`Hide header in landscape`) expandiendo el área útil al `100vh`.

---

## ⚡ Modos de Ejecución

| Característica | 1. Acode Terminal (Por defecto) | 2. Termux (via AXS) |
| :--- | :--- | :--- |
| **Puerto OpenCode** | `127.0.0.1:4130` | `127.0.0.1:4131` |
| **Runtime** | Node.js + npm (Alpine proot interno) | Bun nativo (`pkg install opencode`) |
| **Dependencias externas** | Ninguna | Termux + puente `axs` activo |
| **Acceso a herramientas** | Entorno aislado de Acode (`/public`) | Git configurado, `rish` (Shizuku), SDKs y `/sdcard` |
| **Ideal para** | Edición rápida sin salir de Acode | Proyectos completos, Git push y flujos avanzados |

### Menú de Control (`⋮`)
Desde el menú superior derecho dentro de **力 - opco** puedes gestionar el ciclo de vida del servidor activo:
- **Start OpenCode:** Inicia el servidor en el entorno configurado.
- **Restart OpenCode:** Reinicia el proceso local liberando sockets previos.
- **Stop OpenCode:** Detiene el servidor y libera su puerto.
- **Reinstall OpenCode:** Reinstala OpenCode limpiamente (`pkg reinstall` en Termux o `npm install -g --force` en Acode).

---

## 🧹 Entorno Temporal Persistente (`axs` + `axs_pkill`)

Para ejecutar **AXS** en un espacio aislado (`$HOME/sesion_tmp`) que conserve tu sesión si pulsas `Ctrl + C` o minimizas Termux, y que solo elimine los archivos temporales cuando tú lo decidas:

1. **`axs` (Levantar / Reconectar):** Crea `$HOME/sesion_tmp/{trabajo,sistema}`, enlaza tu `.gitconfig` global para mantener tu cuenta de GitHub activa sin duplicar credenciales y sincroniza `$HOME/mecanismo/skills`. Al salir con `Ctrl + C`, **solo desconecta `axs-real`** sin borrar la sesión.
2. **`axs_pkill` (Purga total bajo demanda):** Detiene `axs-real` y cualquier proceso `opencode`/`bun` activo, libera `termux-wake-unlock` y elimina por completo `$HOME/sesion_tmp` y los sockets en `$PREFIX/tmp`.

```bash
# Crear comando de purga total: $PREFIX/bin/axs_pkill
cat << 'EOF' > "$PREFIX/bin/axs_pkill"
#!/data/data/com.termux/files/usr/bin/bash
REAL_HOME="/data/data/com.termux/files/home"
REAL_PREFIX="/data/data/com.termux/files/usr"

termux-wake-unlock 2>/dev/null || true
pkill -9 -f "[a]xs-real" 2>/dev/null || true
pkill -9 -f "[o]pencode/index.js|[o]pencode-pty|[o]pencode.*serve" 2>/dev/null || true
rm -rf "$REAL_HOME/sesion_tmp" "$REAL_PREFIX/tmp/opencode"* "$REAL_PREFIX/tmp/oc_pty_"* "$REAL_PREFIX/tmp/oc_st_"* "$REAL_PREFIX/tmp/opco_install"*
echo "AXS detenido y entorno temporal eliminado."
EOF
chmod 700 "$PREFIX/bin/axs_pkill"
```

> [!TIP]
> Si deseas añadir skills personalizadas a OpenCode en cada sesión temporal de Termux, colócalas dentro de `~/mecanismo/skills/` y el wrapper `axs` las copiará automáticamente al arrancar.

---

## 📦 Instalación

### Opción 1: Instalación Remota desde GitHub (Recomendada)
1. Abre **Acode** y dirígete a **Ajustes → Plugins → `+` → `REMOTE`**.
2. Pega el enlace directo de la última versión:
   ```text
   https://github.com/KARIUMI/opco/releases/download/v1.0.3/opco-v1.0.3.zip
   ```
3. Pulsa el botón lateral **`力 - opco`** para iniciar.

### Opción 2: Instalación Local desde ZIP
1. Descarga `opco-v1.0.3.zip` desde la sección [Releases](https://github.com/KARIUMI/opco/releases).
2. En **Acode**, entra a **Ajustes → Plugins → `+` → `LOCAL`** y selecciona el archivo `.zip`.

---

## ⚙️ Configuración

En **Ajustes → Plugins → 力 - opco** (icono de engranaje):

| Ajuste | Valor por defecto | Descripción |
| :--- | :---: | :--- |
| **Terminal / Entorno** | `acode` | Alterna entre `Acode Terminal (:4130)` y `Termux via AXS (:4131)` |
| **Acode Port** | `4130` | Puerto local de OpenCode dentro de Acode |
| **Termux Port** | `4131` | Puerto local de OpenCode dentro de Termux |
| **AXS Port (Termux)** | `8767` | Puerto base del puente AXS (autodetectado y guardado) |
| **Iframe Scale (%)** | `100` | Escala de zoom de la interfaz web (`70` – `150`) |
| **Hide header in landscape** | `true` | Oculta la barra superior en modo horizontal para pantalla completa |

---

## 🏗️ Arquitectura y Estructura

```text
Acode WebView (力 - opco)
 ├── Modo Acode  ──► Executor.BackgroundExecutor ──► opencode serve (:4130)
 └── Modo Termux ──► HTTP Probe (:8767/terminals) ─► POST /execute-command ─► opencode serve (:4131)
```

```text
opco/
├── main.js                      # Ciclo de vida del plugin y carga de módulos/estilos
├── plugin.json                  # Manifiesto oficial para Acode (v1.0.3)
├── icon.png                     # Icono del plugin
├── assets/
│   └── banner.svg               # Banner vectorial SVG (OpenCode × 力 KARIUMI)
├── readme.md                    # Documentación principal
├── changelogs.md                # Historial de cambios
├── LICENSE                      # Licencia MIT
├── modules/
│   ├── acode/
│   │   └── backend.js           # Gestión e instalación en Acode Terminal
│   ├── termux/
│   │   └── backend.js           # Autodetección AXS, instalación en background y PTY
│   ├── config/
│   │   └── index.js             # Persistencia de ajustes y puertos
│   ├── core/
│   │   ├── http-probe.js        # Cliente HTTP nativo (cordova.plugin.http + fetch)
│   │   └── server-manager.js    # Orquestador de procesos, healthchecks y auth_token
│   └── ui/
│       ├── index.js             # Contenedor oscuro, menú, orientación y visor iframe
│       └── side-button.js       # Botón lateral flotante con espaciado automático
└── styles/
    ├── base.css                 # Variables globales y reset oscuro
    ├── container.css            # Contenedor principal
    ├── headerBar.css            # Barra superior del plugin
    ├── iframe.css               # Estilos del visor web embebido
    ├── spinner.css              # Indicador de carga
    └── errorDisplay.css         # Vista de errores y logs de diagnóstico
```

---

<div align="center">

## 📄 Licencia

Distribuido bajo la licencia **[MIT](./LICENSE)**. Desarrollado por **[KARIUMI](https://github.com/KARIUMI)**.

</div>
