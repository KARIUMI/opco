(function () {
  const PLUGIN_ID = 'com.kariumi.opco';

  const CSS_FILES = [
    'base.css', 'confirmModal.css', 'container.css', 'dirPicker.css',
    'errorDisplay.css', 'floatingActionButton.css', 'headerBar.css',
    'idle.css', 'iframe.css', 'keyRow.css', 'modeChooser.css',
    'modifierBar.css', 'ready.css', 'spinner.css', 'tui.css'
  ];

  const MODULE_FILES = [
    'modules/config/index.js',
    'modules/acode/backend.js',
    'modules/termux/backend.js',
    'modules/core/http-probe.js',
    'modules/core/server-manager.js',
    'modules/ui/side-button.js',
    'modules/ui/index.js'
  ];

  const RESTART_KEYS = ['backend', 'acodePort', 'termuxPort', 'axsPort'];

  const SETTINGS = [
    {
      key: 'backend',
      text: 'Terminal / Entorno',
      info: 'Selecciona dónde ejecutar OpenCode',
      value: 'acode',
      select: [
        ['acode', 'Acode Terminal'],
        ['termux', 'Termux (AXS)']
      ]
    },
    { key: 'acodePort', text: 'Acode Port', info: 'Puerto del servidor OpenCode en Acode (default 4130)', value: 4130, prompt: 'Acode Port', promptType: 'number' },
    { key: 'termuxPort', text: 'Termux Port', info: 'Puerto del servidor OpenCode en Termux (default 4131)', value: 4131, prompt: 'Termux Port', promptType: 'number' },
    { key: 'axsPort', text: 'AXS Port (Termux)', info: 'Puerto de AXS; se autodetecta desde 8767 y se guarda', value: 8767, prompt: 'AXS Port', promptType: 'number' },
    { key: 'scale', text: 'Iframe Scale (%)', info: 'Escala de la interfaz web (70-150, default 100)', value: 100, prompt: 'Iframe Scale (%)', promptType: 'number' },
    { key: 'hideHeaderLandscape', text: 'Hide header in landscape', checkbox: true }
  ];

  class LPOpenCodePlugin {
    constructor() {
      this.baseUrl = '';
      this.config = null;
      this.server = null;
      this.ui = null;
      this.started = false;
      this.starting = false;
      this.restarting = false;
      this.restartPending = false;
      this.styleEls = [];
    }

    loadStyle(relPath) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `${this.baseUrl}${relPath}`;
      document.head.appendChild(link);
      this.styleEls.push(link);
      return link;
    }

    loadScript(relPath) {
      if (Array.isArray(relPath)) {
        return relPath.reduce((p, path) => p.then(() => this.loadScript(path)), Promise.resolve());
      }
      if (arguments.length > 1) {
        return Array.from(arguments).reduce((p, path) => p.then(() => this.loadScript(path)), Promise.resolve());
      }
      return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = `${this.baseUrl}${relPath}?v=${Date.now()}`;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error(`Failed to load script: ${relPath}`));
        document.head.appendChild(s);
      });
    }

    async init($page) {
      ['container.css', 'spinner.css', 'errorDisplay.css', 'iframe.css'].forEach((f) => this.loadStyle(`styles/${f}`));
      await this.loadScript(MODULE_FILES);

      const { ConfigManager, ServerManager, UIManager } = window.LPOpenCode;
      this.config = new ConfigManager(PLUGIN_ID);
      if (!localStorage.getItem('lp_opencode_installed')) { this.config.set('backend', 'acode'); localStorage.setItem('lp_opencode_installed', '1'); }
      // Un arranque limpio (o ajustes heredados de otra versión con el mismo ID)
      // nunca debe heredar Termux. Solo un cambio explícito en Ajustes lo habilita.
      try {
        const res = await fetch(`${this.baseUrl}plugin.json?t=${Date.now()}`);
        const lm = res.headers.get('last-modified') || (await res.text());
        if (this.config.get('installSignature') !== lm) {
          this.config.set('installSignature', lm);
          this.config.set('backendExplicitlySelected', false);
          this.config.set('backend', 'acode');
        }
      } catch {}
      const savedBackend = this.config.get('backend');
      const backendChosenInSettings = this.config.get('backendExplicitlySelected') === true;
      if (!backendChosenInSettings || (savedBackend !== 'acode' && savedBackend !== 'termux')) {
        this.config.set('backend', 'acode');
      }
      this.server = new ServerManager(this.config);
      this.ui = new UIManager(this.config, {
        onOpen: () => { if (!this.started && !this.starting && !this.restarting) this.bootServer(); },
        onStart: () => this.bootServer(),
        onRestart: () => this.restartServer(),
        onStop: () => this.stopServer(),
        onReinstall: () => this.reinstall()
      });
      this.ui.init($page, this.baseUrl);
    }

    async bootServer() {
      if (this.starting) return;
      this.starting = true;
      try {
        const isTermux = this.config.get('backend') === 'termux';
        const backend = isTermux ? 'Termux (AXS)' : 'Acode';
        this.ui.showSpinner(`Iniciando OpenCode (${backend})...`);
        await this.server.start((msg) => this.ui.showSpinner(msg));
        this.started = true;
        this.ui.showWebUI(this.server.getAuthenticatedUrl());
      } catch (err) {
        this.started = false;
        const logs = this.server ? this.server.getLogsText() : '';
        const msg = err?.message || String(err);
        this.ui.showError('Error al iniciar OpenCode', logs ? `${msg}\n\n${logs}` : msg);
      } finally {
        this.starting = false;
        if (this.restartPending && !this.restarting) {
          this.restartPending = false;
          this.restartServer();
        }
      }
    }

    async restartServer() {
      if (this.restarting) {
        this.restartPending = true;
        return;
      }
      this.restarting = true;
      try {
        do {
          this.restartPending = false;
          this.ui.showSpinner('Reiniciando servidor...');
          try { await this.server.stop(); } catch {}
          this.started = false;
          this.starting = false;
          await this.bootServer();
        } while (this.restartPending);
      } finally {
        this.restarting = false;
      }
    }

    async stopServer() {
      this.ui.showSpinner('Deteniendo servidor...');
      try { await this.server.stop(); } catch {}
      this.started = false;
      this.starting = false;
      this.ui.showError('Servidor detenido', 'Usa Start Server en el menú para volver a iniciarlo.');
    }

    async reinstall() {
      this.ui.showSpinner('Reinstalando OpenCode CLI...');
      try { await this.server.stop(); } catch {}
      this.started = false;
      this.starting = false;
      try {
        await this.server.reinstall((msg) => this.ui.showSpinner(msg));
        await this.bootServer();
      } catch (err) {
        this.ui.showError('Error al reinstalar', err?.message || String(err));
      }
    }

    destroy() {
      if (this.server) {
        try { this.server.stop(); } catch {}
      }
      if (this.ui) this.ui.destroy();
      this.styleEls.forEach((el) => { try { el.remove(); } catch {} });
    }
  }

  if (window.acode) {
    const plugin = new LPOpenCodePlugin();
    acode.setPluginInit(
      PLUGIN_ID,
      async (baseUrl, $page) => {
        if (!baseUrl.endsWith('/')) baseUrl += '/';
        plugin.baseUrl = baseUrl;
        await plugin.init($page);
      },
      {
        list: SETTINGS,
        cb: (key, value) => {
          if (!plugin.config) return;
          const previousBackend = key === 'backend' ? plugin.config.get('backend') : null;
          plugin.config.set(key, value);
          if (key === 'backend' && plugin.config.get('backend') !== previousBackend) {
            plugin.config.set('backendExplicitlySelected', true);
          }
          if (RESTART_KEYS.includes(key)) {
            if (plugin.starting || plugin.restarting) plugin.restartPending = true;
            else if (plugin.started) plugin.restartServer();
          }
          if (key === 'scale' && plugin.started && plugin.server && plugin.ui) {
            plugin.ui.showWebUI(plugin.server.getAuthenticatedUrl());
          }
        }
      }
    );
    acode.setPluginUnmount(PLUGIN_ID, () => {
      try {
        const s = window.acode && acode.require('settings');
        if (s && s.value && s.value[PLUGIN_ID]) {
          delete s.value[PLUGIN_ID];
          if (typeof s.update === 'function') s.update(true);
        }
      } catch {}
      plugin.destroy();
    });
  }
})();

