# Changelog

## 1.0.4
- **Nuevo icono oficial (`icon.png`):** Actualizada la portada del plugin con el emblema vectorial de OpenCode × `力` (`KRM`) a juego con el banner del repositorio.

## 1.0.3
- **Identidad visual vectorial (`assets/banner.svg`):** Reemplazado el icono duplicado del README por un banner SVG diseñado a puro código que fusiona la estética de OpenCode con el sello `力` y la firma de `KARIUMI`.

## 1.0.2
- **Pulido visual en ajustes:** Eliminado el sombreado de fila completa en `Terminal / Entorno` al tocar dentro o fuera del selector derecho.

## 1.0.1
- **Respuesta táctil inmediata en selector:** Validación por coordenada `clientX` sobre el cuadro derecho de `Terminal / Entorno` preservando el flujo nativo de eventos de Acode.

## 1.0.0
- **Área táctil exacta en ajustes:** Uso de `pointer-events` nativo sobre el cuadro selector derecho de `Terminal / Entorno`, evitando toques accidentales en la fila y abriendo el diálogo al instante al primer toque.

## 0.9.9
- **Selector de entorno limpio:** Opciones simplificadas a `Acode` y `Termux` sin mostrar puertos en el diálogo, y activación restringida al tocar únicamente el cuadro selector derecho.

## 0.9.8
- **Recarga sin desaparición del botón:** Eliminada condición de carrera entre `unmount` asíncrono y `init` mediante token generacional en `sideButton`, logrando un parpadeo limpio al pulsar Reload (`↻`).

## 0.9.7
- **Botón lateral persistente tras Reload (`↻`):** Reutilización mediante singleton global de `sideButton` en Acode para que el botón flotante `力 - opco` no desaparezca ni se duplique al recargar o actualizar el plugin en caliente.

## 0.9.6
- **Menú Settings en Acode:** Corregido `settings.list` en `acode.setPluginInit` pasando el array `SettingItem[]` directamente en lugar de una función, restaurando el acceso completo a los ajustes del plugin.

## 0.9.5
- **Ajustes restaurados en Acode:** Registro síncrono de `settings.list` en `main.js` sin depender de la carga previa de módulos.
- **Sin duplicados al recargar:** Limpieza explícita del botón lateral previo `力 - opco` al usar Reload (`↻`) en Acode.
- **Icono en Overview:** URL absoluta de `icon.png` en `readme.md` para carga directa dentro del gestor de plugins de Acode.

## 0.9.4
- **Limpieza de repositorio:** Eliminados 9 archivos CSS heredados sin uso en `styles/` y actualizado `.gitignore`.
- **Optimización de cambio de backend:** Evita escanear 26 puertos de AXS al arrancar en modo Acode cuando Termux/AXS no está activo.
- **Reinstalación nativa en Termux:** Soporte para `pkg reinstall -y opencode` (entornos basados en `bun`) con fallback a `npm`.
- **Seguridad en procesos:** Corregido patrón `[o]pencode` en `TermuxBackend.stop` y limpieza de directorios `oc_st_*`.
- **UI y orientación:** Implementado `Hide header in landscape` dinámico y unificadas etiquetas del menú superior.
- **Documentación:** Rediseño completo de `readme.md` con flujo actualizado de `axs` y `axs_pkill`.

## 0.9.3
- Interfaz oscura de borde a borde eliminando el margen blanco nativo de Acode.
- Espaciado dinámico automático en el botón lateral `力 - opco`.
- Instalación desacoplada en segundo plano en Termux vía AXS con limpieza de caché (`apt-get clean`).
- Gestión de sockets PTY en rutas cortas (`$PREFIX/tmp`).

## 0.9.0
- Instalación automática de OpenCode en Termux vía AXS, verificación de versión y detención limpia por puerto/PID.
