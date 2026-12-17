(function () {
  const plugin = {
    id: 'com.kariumi.opco',
    version: '1.0.3'
  };

  const DEFAULTS = {
    backend: 'acode',
    serverPassword: '',
    axsPort: 8767,
    acodePort: 4130,
    termuxPort: 4131,
    scale: 100,
    hideHeaderLandscape: true
  };

  const STYLE_FILES = [
    'styles/base.css',
    'styles/container.css',
    'styles/headerBar.css',
    'styles/iframe.css',
    'styles/spinner.css',
    'styles/errorDisplay.css'
  ];

  const MODULE_FILES = [
    'modules/config/index.js',
    'modules/core/http-probe.js',
    'modules/acode/backend.js',
    'modules/termux/backend.js',
    'modules/core/server-manager.js',
    'modules/ui/side-button.js',
    'modules/ui/index.js'
  ];

  function getSavedConfig() {
    try {
      const appSettings = window.acode && acode.require('settings');
      if (!appSettings) return { ...DEFAULTS };
      const saved = appSettings.value[plugin.id];
      if (!saved || typeof saved !== 'object') {
        appSettings.value[plugin.id] = { ...DEFAULTS };
        appSettings.update(false);
        return { ...DEFAULTS };
      }
      return Object.assign({}, DEFAULTS, saved);
    } catch {
      return { ...DEFAULTS };
    }
  }

  function createSettingsList() {
    const cfg = getSavedConfig();
    const backend = cfg.backend === 'termux' ? 'termux' : 'acode';
    return [
      {
        key: 'backend',
        text: 'Terminal / Entorno',
        info: 'Selecciona dónde ejecutar OpenCode',
        value: backend,
        select: [
          ['acode', 'Acode'],
          ['termux', 'Termux']
        ]
      },
      {
        key: 'acodePort',
        text: 'Acode Port',
        info: 'Puerto del servidor OpenCode en Acode (default 4130)',
        value: cfg.acodePort,
        prompt: 'Acode Port',
        promptType: 'number'
      },
      {
        key: 'termuxPort',
        text: 'Termux Port',
        info: 'Puerto del servidor OpenCode en Termux (default 4131)',
        value: cfg.termuxPort,
        prompt: 'Termux Port',
        promptType: 'number'
      },
      {
        key: 'axsPort',
        text: 'AXS Port (Termux)',
        info: 'Puerto de AXS; se autodetecta desde 8767 y se guarda',
        value: cfg.axsPort,
        prompt: 'AXS Port',
        promptType: 'number'
      },
      {
        key: 'scale',
        text: 'Iframe Scale (%)',
        info: 'Escala de la interfaz web (70-150, default 100)',
        value: cfg.scale,
        prompt: 'Iframe Scale (%)',
        promptType: 'number'
      },
      {
        key: 'hideHeaderLandscape',
        text: 'Hide header in landscape',
        info: 'Oculta la barra superior en modo horizontal',
        checkbox: !!cfg.hideHeaderLandscape,
        value: !!cfg.hideHeaderLandscape
      }
    ];
  }

  // Elimina el sombreado gris de toda la fila y restringe toque/ripple solo al cuadrito derecho
  function installSelectBoxCoordGuard() {
    if (window.__LP_OPCO_COORD_GUARD__) return;
    window.__LP_OPCO_COORD_GUARD__ = true;

    const style = document.createElement('style');
    style.textContent = `
      [data-lp-opco-no-highlight],
      [data-lp-opco-no-highlight]:active,
      [data-lp-opco-no-highlight]:focus,
      [data-lp-opco-no-highlight]:hover {
        background: transparent !important;
        background-color: transparent !important;
        -webkit-tap-highlight-color: transparent !important;
        user-select: none !important;
        outline: none !important;
      }
      [data-lp-opco-no-highlight]::before,
      [data-lp-opco-no-highlight]::after {
        display: none !important;
      }
    `;
    document.head.appendChild(style);

    const markRow = () => {
      document.querySelectorAll('.list-item, [class*="list-item"], li').forEach((row) => {
        if (row.textContent && row.textContent.includes('Terminal / Entorno')) {
          row.setAttribute('data-lp-opco-no-highlight', '1');
        }
      });
    };

    const obs = new MutationObserver(markRow);
    obs.observe(document.body, { childList: true, subtree: true });
    markRow();

    const filterEvent = (e) => {
      const row = e.target?.closest?.('.list-item, [class*="list-item"], li');
      if (!row) return;
      if (!row.textContent || !row.textContent.includes('Terminal / Entorno')) return;
      row.setAttribute('data-lp-opco-no-highlight', '1');

      const rowRect = row.getBoundingClientRect();
      if (!rowRect.width) return;

      let boxLeft = rowRect.right - 125;
      row.querySelectorAll('*').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (
          r.width >= 60 &&
          r.width <= 160 &&
          Math.abs(r.right - rowRect.right) <= 36
        ) {
          boxLeft = r.left;
        }
      });

      const touch = e.touches?.[0] || e.changedTouches?.[0] || e;
      const clientX = touch?.clientX;
      if (typeof clientX === 'number' && clientX > 0 && clientX < boxLeft) {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    };

    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach((evt) => {
      document.addEventListener(evt, filterEvent, { capture: true, passive: false });
    });
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-lp-opco="${src}"]`);
      if (existing) existing.remove();
      const s = document.createElement('script');
      s.src = src;
      s.dataset.lpOpco = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
      document.head.appendChild(s);
    });
  }

  function loadStyles(baseUrl) {
    STYLE_FILES.forEach((rel) => {
      const href = `${baseUrl}${rel}`;
      const existing = document.querySelector(`link[data-lp-opco="${href}"]`);
      if (existing) existing.remove();
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.lpOpco = href;
      document.head.appendChild(link);
    });
  }

  class LPOpenCodePlugin {
    constructor() {
      this.config = null;
      this.server = null;
      this.ui = null;
      this.booting = false;
    }

    async init($page, cacheFile, cacheFileUrl) {
      const baseUrl = this.baseUrl || '';
      loadStyles(baseUrl);
      installSelectBoxCoordGuard();

      for (const rel of MODULE_FILES) {
        await loadScript(`${baseUrl}${rel}`);
      }

      const { ConfigManager, ServerManager, UIManager } = window.LPOpenCode;
      this.config = new ConfigManager(plugin.id);
      this.server = new ServerManager(this.config);
      this.ui = new UIManager(this.config, {
        onOpen: () => this.ensureRunning(),
        onStart: () => this.bootServer(),
        onRestart: () => this.restartServer(),
        onStop: () => this.stopServer(),
        onReinstall: () => this.reinstallServer()
      });

      this.ui.init($page, baseUrl);
    }

    async ensureRunning() {
      if (this.booting) return;
      const backend = this.server.getBackend();
      const port = this.server.getPort(backend);
      const healthy = await this.server.checkHealth(backend, port);
      if (healthy) {
        this.ui.showWebUI(this.server.getAuthenticatedUrl());
        return;
      }
      await this.bootServer();
    }

    async bootServer() {
      if (this.booting) return;
      this.booting = true;
      try {
        await this.server.start((msg) => this.ui.showSpinner(msg));
        this.ui.showWebUI(this.server.getAuthenticatedUrl());
      } catch (err) {
        this.ui.showError(err?.message || 'Error iniciando OpenCode', this.server.getLogsText());
      } finally {
        this.booting = false;
      }
    }

    async restartServer() {
      if (this.booting) return;
      this.booting = true;
      try {
        this.ui.showSpinner('Reiniciando servidor OpenCode...');
        await this.server.stop();
        await this.server.start((msg) => this.ui.showSpinner(msg));
        this.ui.showWebUI(this.server.getAuthenticatedUrl());
      } catch (err) {
        this.ui.showError(err?.message || 'Error reiniciando OpenCode', this.server.getLogsText());
      } finally {
        this.booting = false;
      }
    }

    async stopServer() {
      try {
        this.ui.showSpinner('Deteniendo OpenCode...');
        await this.server.stop();
        this.ui.showError('Servidor OpenCode detenido.', this.server.getLogsText());
      } catch (err) {
        this.ui.showError(err?.message || 'Error deteniendo OpenCode', this.server.getLogsText());
      }
    }

    async reinstallServer() {
      if (this.booting) return;
      this.booting = true;
      try {
        this.ui.showSpinner('Reinstalando OpenCode...');
        await this.server.stop();
        await this.server.reinstall((msg) => this.ui.showSpinner(msg));
        await this.server.start((msg) => this.ui.showSpinner(msg));
        this.ui.showWebUI(this.server.getAuthenticatedUrl());
      } catch (err) {
        this.ui.showError(err?.message || 'Error reinstalando OpenCode', this.server.getLogsText());
      } finally {
        this.booting = false;
      }
    }

    async destroy() {
      try { if (this.ui) this.ui.destroy(); } catch {}
      try { if (this.server) await this.server.stop(); } catch {}
      document.querySelectorAll('[data-lp-opco]').forEach((el) => el.remove());
    }
  }

  if (window.acode) {
    const lpPlugin = new LPOpenCodePlugin();
    const settingsList = createSettingsList();
    installSelectBoxCoordGuard();

    acode.setPluginInit(
      plugin.id,
      async (baseUrl, $page, { cacheFileUrl, cacheFile }) => {
        if (!baseUrl.endsWith('/')) baseUrl += '/';
        lpPlugin.baseUrl = baseUrl;
        await lpPlugin.init($page, cacheFile, cacheFileUrl);
      },
      {
        list: settingsList,
        cb: async (key, value) => {
          if (key === 'backend') {
            const selected = Array.isArray(value) ? value[0] : value;
            value = selected === 'termux' ? 'termux' : 'acode';
          }

          const item = settingsList.find((it) => it.key === key);
          if (item) {
            item.value = value;
            if ('checkbox' in item) item.checkbox = !!value;
          }

          const appSettings = acode.require('settings');
          if (appSettings) {
            if (!appSettings.value[plugin.id] || typeof appSettings.value[plugin.id] !== 'object') {
              appSettings.value[plugin.id] = { ...DEFAULTS };
            }
            appSettings.value[plugin.id][key] = value;
            appSettings.update(false);
          }

          if (lpPlugin.config) {
            lpPlugin.config.set(key, value);
          }
          if (key === 'hideHeaderLandscape' || key === 'scale') {
            lpPlugin.ui?.applyLayout?.();
          }
          if (key === 'backend' || key === 'acodePort' || key === 'termuxPort') {
            await lpPlugin.restartServer();
          }
        }
      }
    );

    acode.setPluginUnmount(plugin.id, () => {
      lpPlugin.destroy();
    });
  }
})();
