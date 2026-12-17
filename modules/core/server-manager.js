(function () {
  window.LPOpenCode = window.LPOpenCode || {};

  class ServerManager {
    constructor(config) {
      this.config = config;
      this.host = '127.0.0.1';
      this.password = null;
      this.logs = [];
      this.lastStarted = null;
      this.acode = new window.LPOpenCode.AcodeBackend(this);
      this.termux = new window.LPOpenCode.TermuxBackend(this);
    }

    getBackend() {
      const b = this.config.get('backend');
      return b === 'termux' ? 'termux' : 'acode';
    }

    getBackendInstance() {
      return this.getBackend() === 'termux' ? this.termux : this.acode;
    }

    getPort(backend) {
      const b = backend || this.getBackend();
      if (b === 'termux') {
        const p = Number(this.config.get('termuxPort'));
        return Number.isFinite(p) && p > 0 ? p : 4131;
      }
      const p = Number(this.config.get('acodePort'));
      return Number.isFinite(p) && p > 0 ? p : 4130;
    }

    setPort(backend, port) {
      const p = Number(port);
      if (!Number.isFinite(p) || p <= 0 || p > 65535) {
        throw new Error('Puerto inválido: ' + port);
      }
      const b = backend || this.getBackend();
      if (b === 'termux') this.config.set('termuxPort', p);
      else this.config.set('acodePort', p);
      return p;
    }

    getBaseUrl(backend, port) {
      const b = backend || this.getBackend();
      const p = Number(port) || this.getPort(b);
      return `http://${this.host}:${p}`;
    }

    generatePassword() {
      let saved = this.config.get('serverPassword');
      if (saved && typeof saved === 'string' && saved.length >= 16) {
        this.password = saved;
        return saved;
      }
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      saved = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      this.config.set('serverPassword', saved);
      this.password = saved;
      return saved;
    }

    getAuthenticatedUrl() {
      const base = this.getBaseUrl();
      const pass = this.password || this.config.get('serverPassword');
      if (!pass) return base;
      const raw = `opencode:${pass}`;
      const token = btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return `${base}/?auth_token=${token}`;
    }

    appendLog(line) {
      const clean = String(line || '').trim();
      if (!clean) return;
      if (clean.startsWith('proot warning:')) return;
      this.logs.push(clean);
      if (this.logs.length > 60) this.logs.shift();
    }

    getLogsText() {
      return this.logs.join('\n');
    }

    httpProbe(url, method = 'GET', body = null, timeoutMs = 1500) {
      return window.LPOpenCode.httpProbe(url, method, body, timeoutMs);
    }

    async checkHealth(backend, port) {
      const base = this.getBaseUrl(backend, port);
      const r = await this.httpProbe(`${base}/global/health`, 'GET', null, 1500);
      return !!r.ok;
    }

    async ensureInstalled(onProgress) {
      const backend = this.getBackendInstance();
      if (backend && typeof backend.ensureInstalled === 'function') {
        return await backend.ensureInstalled(onProgress);
      }
      return true;
    }

    async stopAllKnownPorts() {
      const currentBackend = this.getBackend();
      const acodePort = this.getPort('acode');
      const termuxPort = this.getPort('termux');
      const ports = [acodePort, termuxPort];
      if (this.lastStarted && this.lastStarted.port) ports.push(this.lastStarted.port);
      const unique = [...new Set(ports.filter(Boolean))];

      const shouldStopTermux =
        currentBackend === 'termux' ||
        (this.lastStarted && this.lastStarted.backend === 'termux') ||
        (await this.checkHealth('termux', termuxPort));

      for (const p of unique) {
        try { await this.acode.stop(p); } catch {}
        if (shouldStopTermux) {
          try { await this.termux.stop(p); } catch {}
        }
      }
      this.lastStarted = null;
    }

    async reinstall(onProgress) {
      const backend = this.getBackend();
      if (backend === 'termux') {
        const axsPort = await this.termux.discoverAxsPort(onProgress);
        if (!axsPort) throw new Error('AXS no encontrado. Abre Termux y ejecuta: axs');
        if (onProgress) onProgress('Reinstalando OpenCode en Termux...');
        const cmd = [
          'export DEBIAN_FRONTEND=noninteractive',
          'if command -v pkg >/dev/null 2>&1 && dpkg -s opencode >/dev/null 2>&1; then',
          '  pkg reinstall -y opencode && apt-get clean >/dev/null 2>&1 || true;',
          'else',
          '  npm install -g --force --allow-scripts=@opencode/cli @opencode/cli;',
          'fi'
        ].join(' ');
        const res = await this.termux.execCommand(axsPort, cmd, 180000);
        if (!res.ok) throw new Error(res.text || 'Falló reinstalación en Termux');
        return;
      }
      await this.acode.exec('npm install -g --force --allow-scripts=@opencode/cli @opencode/cli');
    }

    async start(onProgress) {
      this.logs = [];
      const backendName = this.getBackend();
      const backend = this.getBackendInstance();
      const port = this.getPort(backendName);
      this.password = this.generatePassword();

      this.appendLog(`Backend seleccionado: ${backendName} (:${port})`);
      if (onProgress) onProgress(`Preparando backend ${backendName}...`);

      await this.stopAllKnownPorts();
      await new Promise((r) => setTimeout(r, 400));

      await this.ensureInstalled(onProgress);
      await backend.start(port, this.password, onProgress);
      this.lastStarted = { backend: backendName, port };

      const t0 = Date.now();
      while (Date.now() - t0 < 30000) {
        if (await this.checkHealth(backendName, port)) {
          this.appendLog(`Servidor ${backendName} listo en ${this.getBaseUrl(backendName, port)}`);
          return true;
        }
        await new Promise((r) => setTimeout(r, 800));
      }
      throw new Error(`El servidor (${backendName}) no respondió en 30s en ${this.getBaseUrl(backendName, port)}.\n${this.getLogsText()}`);
    }

    async stop() {
      await this.stopAllKnownPorts();
      this.appendLog('Servidores detenidos');
    }

    async changePort(backend, port, { restart = false, onProgress } = {}) {
      const b = backend || this.getBackend();
      const newPort = this.setPort(b, port);
      this.appendLog(`Puerto ${b} actualizado a :${newPort}`);
      if (restart) {
        await this.stop();
        await this.start(onProgress);
      }
      return newPort;
    }
  }

  window.LPOpenCode.ServerManager = ServerManager;
})();
