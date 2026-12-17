(function () {
  const plugin = {
    id: 'com.kariumi.opco',
    version: '0.9.4'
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

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-lp-opco="${src}"]`);
      if (existing) return resolve();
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
      if (document.querySelector(`link[data-lp-opco="${href}"]`)) return;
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
      try { if (this.server) await this.server.stop(); } catch {}
      try { if (this.ui) this.ui.destroy(); } catch {}
      document.querySelectorAll('[data-lp-opco]').forEach((el) => el.remove());
    }
  }

  if (window.acode) {
    const lpPlugin = new LPOpenCodePlugin();

    acode.setPluginInit(
      plugin.id,
      async (baseUrl, $page, { cacheFileUrl, cacheFile }) => {
        if (!baseUrl.endsWith('/')) baseUrl += '/';
        lpPlugin.baseUrl = baseUrl;
        await lpPlugin.init($page, cacheFile, cacheFileUrl);
      },
      {
        list: () => {
          const cfg = lpPlugin.config || new window.LPOpenCode.ConfigManager(plugin.id);
          return cfg.getSettingsList();
        },
        cb: async (key, value) => {
          if (!lpPlugin.config) return;
          lpPlugin.config.set(key, value);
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
