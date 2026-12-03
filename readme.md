# 力 - opco

> **⚠️ Importante:** Para usar el modo **Termux (AXS)** es necesario tener **AXS** ejecutándose en Termux (`axs`), o bien puedes usar directamente el modo **Acode Terminal** integrado sin dependencias externas.

**力 - opco** es un plugin para **Acode** desarrollado por **Kariumi** que integra la interfaz web completa de **OpenCode** directamente dentro de tu editor en Android, permitiéndote alternar de forma limpia y automática entre la terminal interna de **Acode** y tu entorno nativo de **Termux**.

---

## Características Principales

- **Integración nativa en Acode:** Acceso directo desde el botón lateral flotante **`力 - opco`** con interfaz oscura de borde a borde.
- **Doble entorno de ejecución:** Alterna al instante entre **Acode Terminal** y **Termux (AXS)** desde los ajustes del plugin sin procesos colgados.
- **Terminal Web funcional en Termux:** Soporte completo para sesiones PTY en Termux sin errores de socket.
- **Autodetección de AXS:** Detecta automáticamente el puerto activo de AXS en Termux y lo guarda en la configuración.
- **Inicio directo sin login manual:** Autenticación automática contra el servidor local de OpenCode.
- **Control total:** Reinicia, detiene o reinstala OpenCode directamente desde el menú superior del plugin.

---

## Modos de Ejecución

### 1. Acode Terminal (Por defecto)
Ejecuta OpenCode dentro del contenedor interno de Acode. Ideal para empezar a trabajar al instante sin abrir aplicaciones externas.

### 2. Termux (AXS)
Conecta con tu entorno real de Termux mediante **AXS** (`/execute-command`), dándote acceso directo a todos tus paquetes, repositorios Git y herramientas instaladas en Termux.

---

## Configuración

Desde el icono de engranaje del plugin en **Ajustes → Plugins → 力 - opco** puedes ajustar:

- **Terminal / Entorno:** Elige entre `Acode Terminal` o `Termux (AXS)`.
- **Acode Port / Termux Port / AXS Port:** Puertos locales de conexión.
- **Iframe Scale (%):** Escala visual de la interfaz (`70%` – `150%`).
- **Hide header in landscape:** Oculta la barra superior en modo horizontal para ganar espacio.


---

## Repositorio

- **GitHub:** <https://github.com/KARIUMI/opco>

---

## Licencia

[MIT](./LICENSE)

Gracias por usar **力 - opco**
