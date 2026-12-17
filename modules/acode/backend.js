(function () {
  window.LPOpenCode = window.LPOpenCode || {};

  class AcodeBackend {
    constructor(server) {
      this.server = server;
      this.name = 'acode';
      this.bgUuid = null;
    }

    async exec(cmd) {
      return await Executor.execute(cmd, true);
    }

    async ensureInstalled(onProgress) {
      try {
        await this.exec('which opencode');
        return true;
      } catch {
        if (onProgress) onProgress('Instalando Node.js, Git y OpenCode en Acode...');
        await this.exec('apk update && apk add --no-cache nodejs npm git');
        await this.exec('npm install -g --allow-scripts=@opencode/cli @opencode/cli');
        return true;
      }
    }

    async stop(port) {
      const p = Number(port) || this.server.getPort();
      if (this.bgUuid && typeof Executor !== 'undefined' && Executor.BackgroundExecutor) {
        try { await Executor.BackgroundExecutor.stop(this.bgUuid); } catch {}
      }
      try { await this.exec(`pkill -9 -f "[o]pencode serve.*--port ${p}" 2>/dev/null || true`); } catch {}
      try { await this.exec(`for pid in $(ps -o pid,args 2>/dev/null | grep "[o]pencode serve" | grep -- "--port ${p}" | awk '{print $1}'); do [ "$pid" != "$$" ] && [ "$pid" != "$PPID" ] && kill -9 "$pid" 2>/dev/null; done`); } catch {}
      this.bgUuid = null;
    }

    async start(port, password, onProgress) {
      const p = Number(port) || this.server.getPort();
      await this.stop(p);
      await this.exec('mkdir -p "$HOME/.local/state/opencode/pty"').catch(() => {});
      await new Promise((r) => setTimeout(r, 350));

      const safePassword = String(password || '').replace(/'/g, "'\\''");
      const cmd = `env OPENCODE_SERVER_PASSWORD='${safePassword}' opencode serve --port ${p} --hostname ${this.server.host} --cors https://localhost`;
      if (onProgress) onProgress('Iniciando OpenCode en Acode...');

      this.bgUuid = await Executor.BackgroundExecutor.start(
        cmd,
        (stream, data) => {
          if (stream === 'stdout' || stream === 'stderr') {
            String(data).split('\n').forEach((l) => this.server.appendLog(l));
          }
        },
        true
      );
    }
  }

  window.LPOpenCode.AcodeBackend = AcodeBackend;
})();
