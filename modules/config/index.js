(function () {
  window.LPOpenCode = window.LPOpenCode || {};

  const PLUGIN_ID = 'com.kariumi.opco';
  const DEFAULTS = {
    backend: 'acode',
    serverPassword: '',
    axsPort: 8767,
    acodePort: 4130,
    termuxPort: 4131,
    scale: 100,
    hideHeaderLandscape: true
  };

  class ConfigManager {
    constructor(pluginId) {
      this.pluginId = pluginId || PLUGIN_ID;
      this.defaults = { ...DEFAULTS };
      this.settings = (window.acode && acode.require('settings')) || null;
      this._ensure();
    }

    _ensure() {
      if (!this.settings) return;
      const current = this.settings.value[this.pluginId];
      if (!current || typeof current !== 'object') {
        this.settings.value[this.pluginId] = { ...this.defaults };
        this.settings.update(false);
      } else {
        // Merge defaults without overwriting user-saved values
        this.settings.value[this.pluginId] = Object.assign({}, this.defaults, current);
        this.settings.update(false);
      }
    }

    get(key) {
      if (key === undefined) {
        if (this.settings && this.settings.value[this.pluginId]) {
          return Object.assign({}, this.defaults, this.settings.value[this.pluginId]);
        }
        return { ...this.defaults };
      }
      if (this.settings && this.settings.value[this.pluginId]) {
        const val = this.settings.value[this.pluginId][key];
        return val !== undefined ? val : this.defaults[key];
      }
      return this.defaults[key];
    }

    set(key, value) {
      if (!this.settings) return;
      if (key === 'backend') {
        const selected = Array.isArray(value) ? value[0] : value;
        value = selected === 'termux' ? 'termux' : 'acode';
      }
      if (!this.settings.value[this.pluginId] || typeof this.settings.value[this.pluginId] !== 'object') {
        this.settings.value[this.pluginId] = { ...this.defaults };
      }
      this.settings.value[this.pluginId][key] = value;
      this.settings.update(false);
    }

    getSettingsList() {
      const backend = this.get('backend') || 'acode';
      return [
        {
          key: 'backend',
          text: 'Terminal / Entorno',
          info: 'Selecciona dónde ejecutar OpenCode',
          value: backend,
          select: [
            ['acode', 'Acode Terminal (Interna)  :4130'],
            ['termux', 'Termux (via AXS)  :4131']
          ]
        },
        {
          key: 'acodePort',
          text: 'Acode Port',
          info: 'Puerto del servidor OpenCode en Acode (default 4130)',
          value: this.get('acodePort'),
          prompt: 'Acode Port',
          promptType: 'number'
        },
        {
          key: 'termuxPort',
          text: 'Termux Port',
          info: 'Puerto del servidor OpenCode en Termux (default 4131)',
          value: this.get('termuxPort'),
          prompt: 'Termux Port',
          promptType: 'number'
        },
        {
          key: 'axsPort',
          text: 'AXS Port (Termux)',
          info: 'Puerto de AXS; se autodetecta desde 8767 y se guarda',
          value: this.get('axsPort'),
          prompt: 'AXS Port',
          promptType: 'number'
        },
        {
          key: 'scale',
          text: 'Iframe Scale (%)',
          info: 'Escala de la interfaz web (70-150, default 100)',
          value: this.get('scale'),
          prompt: 'Iframe Scale (%)',
          promptType: 'number'
        },
        {
          key: 'hideHeaderLandscape',
          text: 'Hide header in landscape',
          info: 'Oculta la barra superior en modo horizontal',
          checkbox: !!this.get('hideHeaderLandscape')
        }
      ];
    }
  }

  window.LPOpenCode.PLUGIN_ID = PLUGIN_ID;
  window.LPOpenCode.DEFAULTS = DEFAULTS;
  window.LPOpenCode.ConfigManager = ConfigManager;
})();
