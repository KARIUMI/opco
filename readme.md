# 力 - opco

> **⚠️ Importante:** Para usar el modo **Termux (AXS)** debes tener **AXS** activo en Termux (`axs`); si OpenCode aún no está instalado en Termux, el plugin lo instalará automáticamente al conectar. Si prefieres no usar Termux, puedes trabajar directamente en el modo **Acode Terminal** integrado sin dependencias externas.

**力 - opco** es un plugin para **Acode** desarrollado por **Kariumi** que integra la interfaz web completa de **OpenCode** directamente dentro de tu editor en Android, permitiéndote alternar de forma limpia y automática entre la terminal interna de **Acode** y tu entorno nativo de **Termux**.

---

## Características Principales

- **Integración nativa en Acode:** Acceso directo desde el botón lateral flotante **`力`** con interfaz oscura de borde a borde.
- **Doble entorno de ejecución:** Alterna al instante entre **Acode Terminal** y **Termux (AXS)** desde los ajustes del plugin sin procesos colgados.
- **Autoinstalación automática:** Descarga e instala OpenCode automáticamente tanto en **Acode Terminal** como en **Termux (AXS)** si aún no está instalado.
- **Terminal Web funcional en Termux:** Soporte completo para sesiones PTY en Termux sin errores de socket.
- **Autodetección de AXS:** Detecta automáticamente el puerto activo de AXS en Termux y lo guarda en la configuración.
- **Inicio directo sin login manual:** Autenticación automática contra el servidor local de OpenCode (`127.0.0.1`).

---

## Modos de Ejecución y Uso

### 1. Acode Terminal (Por defecto)
- Ejecuta OpenCode dentro del entorno interno de Acode.
- Ideal para empezar a trabajar al instante sin abrir aplicaciones externas.

### 2. Termux (AXS)
- Conecta con tu entorno real de Termux mediante **AXS**, dándote acceso directo a todos tus paquetes, repositorios Git y proyectos del teléfono (`/sdcard/...` o `~`).
- **Cómo activarlo:**
  1. Abre **Termux**, asegúrate de tener `axs` instalado y ejecuta `axs` para levantar el puente local (puerto `8767`).
  2. En **Acode**, entra a **Ajustes → Plugins → 力 - opco** (icono de engranaje) y cambia **Terminal / Entorno** a **`Termux (AXS)`**.
  3. Pulsa el botón **`力`**: el plugin detectará el puerto de AXS automáticamente, instalará OpenCode automáticamente si falta (el primer arranque tarda unos minutos mientras descarga paquetes) y abrirá la interfaz directa.

### Menú de Control (`⋮`)
Desde el botón de tres puntos en la barra superior del plugin puedes:
- **Restart OpenCode:** Reinicia el servidor local activo sin perder tus sesiones.
- **Stop OpenCode:** Detiene el servidor local del entorno activo y libera su puerto.
- **Reinstall OpenCode:** Fuerza una reinstalación limpia de OpenCode en el entorno seleccionado.

---

## 💡 Recomendaciones para un Arranque Rápido

- **Sobre la descarga de OpenCode:** Si ya tienes `opencode` instalado previamente en **Acode Terminal** o en **Termux**, el plugin abrirá la interfaz en segundos. Si es una instalación limpia desde cero, el primer arranque descargará e instalará las dependencias automáticamente (mantén la app abierta durante unos minutos hasta que termine).
- **Cómo levantar AXS en Termux sin fallos:**
  1. Abre **Termux** y asegúrate de tener instalado el puente **AXS** (`axs`).
  2. Ejecuta `axs` y deja la sesión abierta en segundo plano (sin cerrar Termux).
  3. Evita ejecutar otros servidores ocupando el puerto `8767`; el plugin detectará el puerto activo automáticamente.
  4. El plugin gestiona los sockets PTY en rutas cortas (`$PREFIX/tmp`), evitando errores de longitud en Android incluso dentro de entornos temporales aislados.

### 🧹 Wrapper recomendado para AXS (Entorno Temporal Limpio)

Si deseas ejecutar **AXS** en un entorno aislado que limpie cachés, procesos `opencode`/`bun` y archivos temporales de `$PREFIX/tmp` automáticamente al cerrar (`Ctrl + C`), puedes usar este wrapper en `$PREFIX/bin/axs`:

```bash
#!/data/data/com.termux/files/usr/bin/bash
BASE="\$HOME/sesion_tmp"
mkdir -p "BASE/trabajo" "BASE/sistema"
echo "cd BASE/trabajo" > "BASE/sistema/.profile"
termux-wake-lock 2>/dev/null || true
trap 'termux-wake-unlock 2>/dev/null || true; pkill -9 -f "opencode/index.js|opencode-pty" 2>/dev/null || true; rm -rf "BASE" "PREFIX/tmp/opencode"* "\(PREFIX/tmp/oc_pty_"* "\)PREFIX/tmp/oc_st_"*' EXIT INT TERM
cd "\$BASE/trabajo" && env -i HOME="\$BASE/sistema" TMPDIR="BASE/sistema" PREFIX="PREFIX" PATH="\(PATH" LD_LIBRARY_PATH="\)PREFIX/lib" SSL_CERT_FILE="PREFIX/etc/tls/cert.pem" TERM="{TERM:-xterm-256color}" "PREFIX/bin/axs-real" "@"
```

## Instalación

### Opción 1: Instalación Remota desde GitHub (Recomendada)
1. Abre **Acode** y ve a **Ajustes → Plugins → `+` → `REMOTE`**.
2. Pega el siguiente enlace:
   `https://github.com/KARIUMI/opco/releases/download/v0.9.3/opco-v0.9.3.zip`
3. Pulsa el botón lateral **`力`** para iniciar.

### Opción 2: Instalación Local desde ZIP
1. Descarga el archivo `.zip` desde la sección [Releases](https://github.com/KARIUMI/opco/releases).
2. En **Acode**, ve a **Ajustes → Plugins → `+` → `LOCAL`** y selecciona el archivo descargado.

---

## Configuración

Desde el icono de engranaje del plugin en **Ajustes → Plugins → 力 - opco** puedes ajustar:

- **Terminal / Entorno:** Elige entre `Acode Terminal` o `Termux (AXS)`.
- **Acode Port / Termux Port / AXS Port:** Puertos locales de conexión (`1` – `65535`).
- **Iframe Scale (%):** Escala visual de la interfaz (`70%` – `150%`).
- **Hide header in landscape:** Oculta la barra superior en modo horizontal para ganar espacio.

---

## Estructura del Proyecto

```text
力 - opco/
├── main.js                      # Punto de entrada y ciclo de vida del plugin
├── plugin.json                  # Manifiesto y metadatos para Acode
├── icon.png                     # Icono oficial del plugin
├── readme.md                    # Documentación principal
├── changelogs.md                # Historial de versiones
├── LICENSE                      # Licencia MIT
├── modules/
│   ├── acode/
│   │   └── backend.js           # Gestión e instalación en Acode Terminal
│   ├── termux/
│   │   └── backend.js           # Conexión AXS, autodetección y PTY en Termux
│   ├── config/
│   │   └── index.js             # Configuración persistente y puertos
│   ├── core/
│   │   ├── http-probe.js        # Verificación HTTP y puertos locales
│   │   └── server-manager.js    # Orquestador de servidores y autenticación
│   └── ui/
│       ├── index.js             # Interfaz oscura, spinner y visor web
│       └── side-button.js       # Botón lateral flotante (力)
└── styles/
    ├── base.css                 # Variables y tema oscuro base
    ├── headerBar.css            # Barra superior del contenedor
    ├── iframe.css               # Estilos del visor embebido
    └── tui.css                  # Estilos de controles y ajustes
```

---

## Repositorio

- **GitHub:** <https://github.com/KARIUMI/opco>

---

## Licencia

[MIT](./LICENSE)

Gracias por usar **力 - opco**
