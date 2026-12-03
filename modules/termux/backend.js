(function () {
  window.LPOpenCode = window.LPOpenCode || {};

  class TermuxBackend {
    constructor(server) {
      this.server = server;
      this.name = 'termux';
    }

    _httpRequest(url, method = 'GET', body = null, timeoutMs = 1500) {
      const http = window.cordova?.plugin?.http;
      if (http) {
        return new Promise((resolve) => {
          let done = false;
          const finish = (v) => { if (!done) { done = true; resolve(v); } };
          const timer = setTimeout(() => finish({ ok: false, status: 0, text: '', error: 'timeout' }), timeoutMs);
          try {
            const opts = {
              method,
              headers: {},
              timeout: Math.max(1, timeoutMs / 1000)
            };
            if (body !== null && body !== undefined) {
              opts.serializer = 'json';
              opts.data = typeof body === 'string' ? JSON.parse(body) : body;
              opts.headers['Content-Type'] = 'application/json';
            }
            http.sendRequest(
              url,
              opts,
              (res) => {
                clearTimeout(timer);
                const data = res?.data;
                const text = typeof data === 'string' ? data : JSON.stringify(data || '');
                finish({ ok: true, status: res?.status || 200, text, data });
              },
              (err) => {
                clearTimeout(timer);
                const st = typeof err?.status === 'number' ? err.status : 0;
                const errText = typeof err?.error === 'string' ? err.error : JSON.stringify(err?.error || err || '');
                finish({ ok: st > 0, status: st, text: errText, error: err });
              }
            );
          } catch (e) {
            clearTimeout(timer);
            finish({ ok: false, status: 0, text: String(e?.message || e), error: e });
          }
        });
      }

      // Fallback to fetch
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = setTimeout(() => { try { ctrl && ctrl.abort(); } catch {} }, timeoutMs);
      const opts = { method, signal: ctrl ? ctrl.signal : undefined };
      if (body !== null && body !== undefined) {
        opts.headers = { 'Content-Type': 'application/json' };
        opts.body = typeof body === 'string' ? body : JSON.stringify(body);
      }
      return fetch(url, opts)
        .then(async (r) => {
          clearTimeout(timer);
          let text = '';
          try { text = await r.text(); } catch {}
          return { ok: r.status > 0, status: r.status, text };
        })
        .catch((e) => {
          clearTimeout(timer);
          return { ok: false, status: 0, text: String(e?.message || e), error: e };
        });
    }

    async isAxsPort(port) {
      const p = Number(port);
      if (!p) return false;
      const r = await this._httpRequest(`http://${this.server.host}:${p}/terminals`, 'GET', null, 1200);
      // AXS responds on /terminals; accept 200/405 as alive (method/impl dependent)
      return r.status === 200 || r.status === 405;
    }

    async discoverAxsPort(onProgress) {
      const configured = Number(this.server.config.get('axsPort')) || 8767;
      const candidates = [];
      const push = (p) => { p = Number(p); if (p > 0 && !candidates.includes(p)) candidates.push(p); };

      // Start at configured (usually 8767), then scan nearby common ports
      push(configured);
      push(8767);
      for (let p = 8767; p <= 8787; p++) push(p);
      [8080, 9000, 3000, 8766, 8888].forEach(push);

      // Try configured first quickly
      if (await this.isAxsPort(configured)) {
        this.server.config.set('axsPort', configured);
        return configured;
      }

      if (onProgress) onProgress('Buscando servidor AXS en Termux (desde :8767)...');
      // Probe in small parallel batches to be fast but not excessive
      const rest = candidates.filter((p) => p !== configured);
      const batchSize = 6;
      for (let i = 0; i < rest.length; i += batchSize) {
        const batch = rest.slice(i, i + batchSize);
        const results = await Promise.all(batch.map(async (p) => ((await this.isAxsPort(p)) ? p : null)));
        const found = results.find((p) => p !== null);
        if (found) {
          this.server.config.set('axsPort', found);
          this.server.appendLog(`AXS detectado en puerto ${found}`);
          return found;
        }
      }
      return null;
    }

    async execCommand(axsPort, command, timeoutMs = 12000) {
      const p = Number(axsPort) || (Number(this.server.config.get('axsPort')) || 8767);
      return await this._httpRequest(
        `http://${this.server.host}:${p}/execute-command`,
        'POST',
        { command },
        timeoutMs
      );
    }

    async ensureInstalled(onProgress) {
      // Installation happens inside Termux environment; AXS must be reachable.
      const axsPort = await this.discoverAxsPort(typeof onProgress === "function" ? onProgress : null);
      if (!axsPort) {
        throw new Error('No se encontró AXS activo en Termux.\nAbre Termux y ejecuta: axs');
      }
      if (onProgress) onProgress(`AXS detectado. Verificando OpenCode en Termux...`);
      // Best-effort check; don't hard fail if command endpoint behaves differently.
      const check = await this.execCommand(axsPort, 'command -v opencode >/dev/null 2>&1 && echo __OC_OK__ || echo __OC_NO__', 8000);
      if (!check.ok) {
        throw new Error('No se pudo verificar el entorno en Termux mediante AXS.');
      }
      if (/__OC_NO__/.test(check.text || '')) {
        if (onProgress) onProgress('Instalando OpenCode en Termux...');
        const installCmd = [
          'pkg update -y -o Dpkg::Options::="--force-confnew" >/dev/null 2>&1 || true',
          '(pkg install -y opencode || (pkg install -y nodejs git && npm install -g --allow-scripts=@opencode/cli @opencode/cli) || (pkg install -y curl bash && curl -fsSL https://opencode.ai | bash)) 2>&1 | tail -n 8',
          'command -v opencode >/dev/null 2>&1 && opencode --version && echo __INSTALLED_OK__ || echo __INSTALL_FAIL__'
        ].join('; ');
        const inst = await this.execCommand(axsPort, installCmd, 180000);
        if (!inst.ok || !/__INSTALLED_OK__/.test(inst.text || '')) {
          const detail = String(inst.text || '').replace(/__INSTALL_FAIL__/g, '').trim().slice(-240);
          throw new Error(`No se pudo instalar OpenCode en Termux.\n${detail || 'Verifica tu conexión a internet e inténtalo de nuevo.'}`);
        }
      }
      return true;
    }

    async stop(port) {
      const onProgress = null;
      const p = Number(port) || this.server.getPort();
      const axsPort = await this.discoverAxsPort();
      if (!axsPort) return;
      const pidFile = `$PREFIX/tmp/opencode_${p}.pid`;
      const cmd = [
        `if [ -f "${pidFile}" ]; then PID=$(cat "${pidFile}"); grep -qa "opencode" "/proc/$PID/cmdline" 2>/dev/null && kill -9 "$PID" 2>/dev/null || true; fi`,
        `rm -f "${pidFile}"`,
        `pkill -9 -f "[o]pencode serve.*--port ${p}" 2>/dev/null || true`
      ].join('; ');
      await this.execCommand(axsPort, cmd, 8000);
    }

    async start(port, password, onProgress) {
      const p = Number(port) || this.server.getPort();
      const axsPort = await this.discoverAxsPort(typeof onProgress === "function" ? onProgress : null);
      if (!axsPort) {
        throw new Error('No se encontró AXS activo en Termux.\nAbre Termux y ejecuta: axs\nLuego pulsa Retry.');
      }

      if (onProgress) onProgress(`Conectando con Termux...`);
      await this.stop(p);
      await new Promise((r) => setTimeout(r, 350));

      const safePassword = String(password || '').replace(/'/g, "'\\''");
      const logFile = '$PREFIX/tmp/opencode_acode.log';
      const launchCmd = [
        'mkdir -p "$HOME/.local/state/opencode/pty" "$PREFIX/tmp/opencode-pty" "$PREFIX/tmp"',
        `rm -f ${logFile}`,
        `nohup env XDG_RUNTIME_DIR="$PREFIX/tmp" OPENCODE_PTY_SOCKET_DIR="$PREFIX/tmp/opencode-pty" TMPDIR="$PREFIX/tmp" OPENCODE_SERVER_PASSWORD='${safePassword}' opencode serve --hostname ${this.server.host} --port ${p} --cors https://localhost > ${logFile} 2>&1 < /dev/null & echo $! > "$PREFIX/tmp/opencode_${p}.pid"; sleep 1`,
        `echo STARTED_ON_${p}`
      ].join('; ');

      const res = await this.execCommand(axsPort, launchCmd, 15000);
      if (!res.ok) {
        throw new Error(`AXS (:${axsPort}) rechazó el comando.\n${res.text || res.error || ''}`);
      }

      this.server.appendLog(`AXS ${axsPort} comando de inicio enviado: ${String(res.text || '').slice(0, 200)}`);
      if (onProgress) onProgress(`Iniciando OpenCode en Termux...`);
    }
  }

  window.LPOpenCode.TermuxBackend = TermuxBackend;
})();
