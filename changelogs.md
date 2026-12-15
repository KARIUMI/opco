## 0.9.3

- Interfaz oscura real de borde a borde eliminando el margen blanco nativo de Acode.
- Espaciado dinámico automático en el botón lateral **力** para evitar solapamientos con otros plugins.
- Instalación desacoplada en segundo plano en Termux vía AXS con limpieza automática de caché (`apt-get clean`) y soporte para `apk update` en Acode.
- Gestión segura de sockets PTY en rutas cortas (`$PREFIX/tmp`) y detención limpia de procesos `opencode` / `bun`.

## 0.9.0

- Instalación automática de **OpenCode** en **Termux** vía AXS cuando no está instalado previamente, con verificación de versión y detención limpia por puerto/PID.
