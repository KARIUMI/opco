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
            const opts = { method, headers: {}, timeout: Math.max(1, timeoutMs / 1000) };
            if (body !== null && body !== undefined) {
              opts.serializer = 'json';
              opts.data = typeof body === 'string' ? JSON.parse(body) : body;
              opts.headers['Content-Type'] = 'application/json';
            }
            http.sendRequest(url, opts,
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
      return r.status === 200 || r.status === 405;
    }

    async discoverAxsPort(onProgress) {
      const configured = Number(this.server.config.get('axsPort')) || 8767;
      const candidates = [];
      const push = (p) => { p = Number(p); if (p > 0 && !candidates.includes(p)) candidates.push(p); };

      push(configured);
      push(8767);
      for (let p = 8767; p <= 8787; p++) push(p);
      [8080, 9000, 3000, 8766, 8888].forEach(push);

      if (await this.isAxsPort(configured)) {
        this.server.config.set('axsPort', configured);
        return configured;
      }

      if (onProgress) onProgress('Buscando servidor AXS en Termux (desde :8767)...');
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
      const axsPort = await this.discoverAxsPort(typeof onProgress === 'function' ? onProgress : null);
      if (!axsPort) {
        throw new Error('No se encontró AXS activo en Termux.\nAbre Termux y ejecuta: axs');
      }
      if (onProgress) onProgress('AXS detectado. Verificando OpenCode en Termux...');

      const pathFix = 'export PATH="$HOME/.npm-global/bin:$HOME/.opencode/bin:$PREFIX/bin:$PATH"';
      const check = await this.execCommand(axsPort, `${pathFix}; command -v opencode >/dev/null 2>&1 && echo __OC_OK__ || echo __OC_NO__`, 8000);
      if (!check.ok) throw new Error('No se pudo verificar el entorno en Termux mediante AXS.');
      if (!/__OC_NO__/.test(check.text || '')) return true;

      if (onProgress) onProgress('Instalando OpenCode en Termux (en segundo plano)...');

      const scriptFile = '$PREFIX/tmp/opco_install.sh';
      const logFile = '$PREFIX/tmp/opco_install.log';
      const doneFile = '$PREFIX/tmp/opco_install.done';

      const scriptContent = [
        '#!/data/data/com.termux/files/usr/bin/bash',
        'export DEBIAN_FRONTEND=noninteractive',
        'echo "[1/3] Actualizando paquetes..."',
        'pkg update -y -o Dpkg::Options::="--force-confold" >/dev/null 2>&1 || true',
        'echo "[2/3] Instalando OpenCode..."',
        '(pkg install -y opencode || (pkg install -y nodejs git && npm install -g --no-audit --no-fund --allow-scripts=@opencode/cli @opencode/cli))',
        'echo "[3/3] Verificando instalación..."',
        'apt-get clean >/dev/null 2>&1 || true; if command -v opencode >/dev/null 2>&1; then opencode --version; echo "__OK__" > "' + doneFile + '"; else echo "__FAIL__" > "' + doneFile + '"; fi'
      ].join('\\n');

      const launchInstall = [
        `rm -f "${scriptFile}" "${logFile}" "${doneFile}"`,
        `printf '${scriptContent}\\n' > "${scriptFile}"`,
        `chmod +x "${scriptFile}"`,
        `setsid bash "${scriptFile}" > "${logFile}" 2>&1 < /dev/null & sleep 1`
      ].join('; ');

      const initRes = await this.execCommand(axsPort, launchInstall, 10000);
      if (!initRes.ok) throw new Error('AXS no permitió iniciar el instalador en segundo plano.');

      const t0 = Date.now();
      while (Date.now() - t0 < 300000) {
        await new Promise((r) => setTimeout(r, 2500));
        const poll = await this.execCommand(axsPort, `[ -f "${doneFile}" ] && cat "${doneFile}" || echo "__WAIT__"`, 6000);
        const out = String(poll.text || '');

        if (/__OK__/.test(out)) {
          await this.execCommand(axsPort, `rm -f "${scriptFile}" "${logFile}" "${doneFile}"`, 5000).catch(() => {});
          return true;
        }
        if (/__FAIL__/.test(out)) {
          const err = await this.execCommand(axsPort, `tail -n 10 "${logFile}" 2>/dev/null`, 6000);
          await this.execCommand(axsPort, `rm -f "${scriptFile}" "${logFile}" "${doneFile}"`, 5000).catch(() => {});
          throw new Error('Falló la instalación de OpenCode en Termux.\n' + String(err.text || '').slice(-260));
        }
        if (/__WAIT__/.test(out) && typeof onProgress === 'function') {
          const log = await this.execCommand(axsPort, `tail -n 1 "${logFile}" 2>/dev/null`, 6000);
          const line = String(log.text || '').trim();
          if (line) onProgress(`Termux: ${line}`);
        }
      }
      throw new Error('Tiempo agotado instalando OpenCode en Termux.');
    }

    async stop(port) {
      const p = Number(port) || this.server.getPort();
      const axsPort = await this.discoverAxsPort();
      if (!axsPort) return;

      const pidFile = `$PREFIX/tmp/opencode_${p}.pid`;
      const sockDir = `$PREFIX/tmp/oc_pty_${p}`;
      const cmd = [
        `if [ -f "${pidFile}" ]; then PID=$(cat "${pidFile}"); grep -qaE "opencode|bun" "/proc/$PID/cmdline" 2>/dev/null && kill -9 "$PID" 2>/dev/null || true; fi`,
        `rm -f "${pidFile}"`,
        `pkill -9 -f "opencode.*serve.*--port ${p}" 2>/dev/null || true`,
        `rm -rf "${sockDir}"`
      ].join('; ');
      await this.execCommand(axsPort, cmd, 8000);
    }

    async start(port, password, onProgress) {
      const p = Number(port) || this.server.getPort();
      const axsPort = await this.discoverAxsPort(typeof onProgress === 'function' ? onProgress : null);
      if (!axsPort) {
        throw new Error('No se encontró AXS activo en Termux.\nAbre Termux y ejecuta: axs\nLuego pulsa Retry.');
      }

      if (onProgress) onProgress('Conectando con Termux...');
      await this.stop(p);
      await new Promise((r) => setTimeout(r, 350));

      const safePassword = String(password || '').replace(/'/g, "'\\''");
      const sockDir = `$PREFIX/tmp/oc_pty_${p}`;
      const stateDir = `$PREFIX/tmp/oc_st_${p}`;
      const logFile = `$PREFIX/tmp/opencode_${p}.log`;
      const pidFile = `$PREFIX/tmp/opencode_${p}.pid`;

      const launchCmd = [
        `mkdir -p "${sockDir}" "${stateDir}"`,
        `rm -f "${logFile}"`,
        'export PATH="$HOME/.npm-global/bin:$HOME/.opencode/bin:$PREFIX/bin:$PATH"',
        'PTY_BIN=$(ls "$PREFIX/lib/opencode/opencode-pty"* 2>/dev/null | head -n 1)',
        `nohup env XDG_RUNTIME_DIR="${sockDir}" XDG_STATE_HOME="${stateDir}" OPENCODE_PTY_SOCKET_DIR="${sockDir}" TMPDIR="$PREFIX/tmp" SHELL="$PREFIX/bin/bash" OPENCODE_PTY_BIN="$PTY_BIN" OPENCODE_SERVER_PASSWORD='${safePassword}' opencode serve --hostname ${this.server.host} --port ${p} --cors https://localhost > "${logFile}" 2>&1 < /dev/null & echo $! > "${pidFile}"; sleep 1`,
        `echo STARTED_ON_${p}`
      ].join('; ');

      const res = await this.execCommand(axsPort, launchCmd, 15000);
      if (!res.ok) {
        throw new Error(`AXS (:${axsPort}) rechazó el comando.\n${res.text || res.error || ''}`);
      }

      this.server.appendLog(`AXS ${axsPort} comando de inicio enviado: ${String(res.text || '').slice(0, 200)}`);
      if (onProgress) onProgress('Iniciando OpenCode en Termux...');
    }
  }

  window.LPOpenCode.TermuxBackend = TermuxBackend;
})();
