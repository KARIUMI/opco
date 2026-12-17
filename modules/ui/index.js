(function () {
  window.LPOpenCode = window.LPOpenCode || {};

  class UIManager {
    constructor(config, callbacks) {
      this.config = config;
      this.callbacks = callbacks || {};
      this.page = null;
      this.header = null;
      this.content = null;
      this.sideBtn = null;
      this.menuEl = null;
      this._onResize = null;
    }

    isHeaderHidden() {
      const hideLandscape = !!this.config.get('hideHeaderLandscape');
      const isLandscape = window.innerWidth > window.innerHeight;
      return hideLandscape && isLandscape;
    }

    applyLayout() {
      if (!this.page) return;
      const hidden = this.isHeaderHidden();
      if (this.header) {
        this.header.style.display = hidden ? 'none' : '';
      }
      const viewportHeight = hidden ? '100vh' : 'calc(100vh - 45px)';
      this.page.style.cssText = 'padding:0 !important;margin:0 !important;overflow:hidden;background:#0d0818;';
      this.page.body.style.cssText = `padding:0 !important;margin:0 !important;width:100%;overflow:hidden;display:flex;flex-direction:column;height:${viewportHeight};background:#0d0818;`;

      const iframe = this.content?.querySelector('iframe.opencode-iframe');
      if (iframe) {
        const scalePct = Math.min(150, Math.max(70, Number(this.config.get('scale')) || 100));
        const zoom = scalePct / 100;
        iframe.style.width = `${100 / zoom}vw`;
        iframe.style.height = `calc(${viewportHeight} / ${zoom})`;
        iframe.style.transform = `scale(${zoom})`;
      }
    }

    init($page, baseUrl) {
      this.baseUrl = baseUrl || '';
      this.page = $page;
      this.page.settitle('力');

      this.header = this.page.header || this.page.querySelector('header');
      if (this.header) {
        this.header.style.background = 'linear-gradient(90deg, #160a2c 0%, #2e1065 100%)';
        this.header.style.color = '#f3e8ff';
        this.header.style.borderBottom = '1px solid rgba(192, 132, 252, 0.35)';
        const menuBtn = document.createElement('span');
        menuBtn.className = 'icon more_vert';
        menuBtn.style.cssText = 'display:flex;align-items:center;justify-content:center;width:44px;height:44px;cursor:pointer;position:relative;z-index:20;pointer-events:auto;';
        menuBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.toggleMenu();
        });
        this.header.appendChild(menuBtn);
      }

      this.content = document.createElement('div');
      this.content.className = 'opencode-container';
      this.content.style.cssText = 'width:100%;height:100%;overflow:hidden;position:relative;';
      this.applyLayout();
      this.page.body.appendChild(this.content);

      this._onResize = () => this.applyLayout();
      window.addEventListener('resize', this._onResize);
      window.addEventListener('orientationchange', this._onResize);

      this.sideBtn = window.LPOpenCode.createSideButton('力 - opco', () => this.openPage());
    }

    openPage() {
      if (this.page) this.page.show();
      this.applyLayout();
      if (this.callbacks.onOpen) this.callbacks.onOpen();
    }

    toggleMenu() {
      if (this.menuEl) {
        this.menuEl.remove();
        this.menuEl = null;
        return;
      }

      const menu = document.createElement('div');
      menu.style.cssText = [
        'position:fixed', 'top:48px', 'right:10px',
        'background:#1e1e24', 'color:#fff',
        'border:1px solid #333', 'border-radius:8px',
        'box-shadow:0 6px 20px rgba(0,0,0,0.45)',
        'z-index:10000', 'min-width:190px', 'overflow:hidden'
      ].join(';');

      const items = [
        { label: 'Start OpenCode', fn: () => this.callbacks.onStart && this.callbacks.onStart() },
        { label: 'Restart OpenCode', fn: () => this.callbacks.onRestart && this.callbacks.onRestart() },
        { label: 'Stop OpenCode', fn: () => this.callbacks.onStop && this.callbacks.onStop() },
        { label: 'Reinstall OpenCode', fn: () => this.callbacks.onReinstall && this.callbacks.onReinstall() }
      ];

      items.forEach((item) => {
        const row = document.createElement('div');
        row.textContent = item.label;
        row.style.cssText = 'padding:12px 16px;font-size:14px;cursor:pointer;border-bottom:1px solid rgba(255,255,255,0.06);';
        row.onclick = () => {
          menu.remove();
          this.menuEl = null;
          item.fn();
        };
        menu.appendChild(row);
      });

      document.body.appendChild(menu);
      this.menuEl = menu;

      setTimeout(() => {
        const close = () => {
          if (this.menuEl) {
            this.menuEl.remove();
            this.menuEl = null;
          }
          document.removeEventListener('click', close);
          document.removeEventListener('pointerdown', onOutside, true);
          window.removeEventListener('blur', close);
        };
        const onOutside = (e) => {
          if (this.menuEl && !this.menuEl.contains(e.target)) close();
        };
        document.addEventListener('click', close);
        document.addEventListener('pointerdown', onOutside, true);
        window.addEventListener('blur', close);
        const origHide = this.page.onhide;
        this.page.onhide = () => {
          close();
          if (typeof origHide === 'function') origHide();
        };
      }, 10);
    }

    clearContent() {
      if (!this.content) return;
      const iframes = this.content.querySelectorAll('iframe');
      iframes.forEach((iframe) => {
        try { iframe.src = 'about:blank'; } catch {}
        try { iframe.remove(); } catch {}
      });
      this.content.innerHTML = '';
    }

    showSpinner(text) {
      this.clearContent();
      this.content.innerHTML = `
        <div class="opencode-spinner-container">
          <div class="opencode-spinner"></div>
          <div class="opencode-spinner-text">${text || 'Cargando...'}</div>
        </div>
      `;
    }

    showError(message, logs) {
      const esc = (s) => String(s || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      this.clearContent();
      this.content.innerHTML = `
        <div class="opencode-error-container">
          <div class="opencode-error-title">${esc(message)}</div>
          <pre class="opencode-error-logs">${esc(logs || '')}</pre>
          <div class="opencode-error-actions">
            <button class="opencode-btn" id="lp-oc-retry">Retry</button>
          </div>
        </div>
      `;
      const retry = this.content.querySelector('#lp-oc-retry');
      if (retry) retry.onclick = () => this.callbacks.onStart && this.callbacks.onStart();
    }

    showWebUI(url) {
      this.applyLayout();
      const hidden = this.isHeaderHidden();
      const viewportHeight = hidden ? '100vh' : 'calc(100vh - 45px)';
      const scalePct = Math.min(150, Math.max(70, Number(this.config.get('scale')) || 100));
      const zoom = scalePct / 100;

      this.content.style.cssText = 'flex:1;width:100%;height:100%;overflow:hidden;position:relative;';
      this.clearContent();

      const iframe = document.createElement('iframe');
      iframe.className = 'opencode-iframe';
      iframe.src = url;
      iframe.style.cssText = `position:absolute;top:0;left:0;width:${100 / zoom}vw;height:calc(${viewportHeight} / ${zoom});transform:scale(${zoom});transform-origin:0 0;border:none;`;
      this.content.appendChild(iframe);
    }

    destroy() {
      this.clearContent();
      if (this._onResize) {
        window.removeEventListener('resize', this._onResize);
        window.removeEventListener('orientationchange', this._onResize);
      }
      if (this.sideBtn && this.sideBtn.hide) this.sideBtn.hide();
      if (this.menuEl) this.menuEl.remove();
    }
  }

  window.LPOpenCode.UIManager = UIManager;
})();
