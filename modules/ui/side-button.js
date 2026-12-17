(function () {
  window.LPOpenCode = window.LPOpenCode || {};

  const SIDE_GAP = 6;
  let restyle = null;
  let watcher = null;

  function sideButtons() {
    return Array.from(document.querySelectorAll('.side-button, [class*="side-button"]'))
      .filter((el) => el !== document.body)
      .filter((el) => !el.querySelector('.side-button'))
      .filter((el) => el.getClientRects().length > 0);
  }

  function sharesEdge(a, b) {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    const horizontalOverlap = ra.left < rb.right && rb.left < ra.right;
    const sameSide = Math.abs(ra.right - rb.right) <= 2 || Math.abs(ra.left - rb.left) <= 2;
    return horizontalOverlap || sameSide;
  }

  function separateFromNeighbors(btn) {
    btn.style.marginTop = '';
    btn.style.marginBottom = '';

    const rect = btn.getBoundingClientRect();
    if (!rect.height) return;

    let marginTop = 0;
    let marginBottom = 0;

    sideButtons().forEach((other) => {
      if (other === btn || btn.contains(other) || other.contains(btn)) return;
      if (!sharesEdge(btn, other)) return;

      const o = other.getBoundingClientRect();
      if (o.bottom <= rect.top + 0.5) {
        marginTop = Math.max(marginTop, SIDE_GAP - (rect.top - o.bottom));
      } else if (o.top >= rect.bottom - 0.5) {
        marginBottom = Math.max(marginBottom, SIDE_GAP - (o.top - rect.bottom));
      }
    });

    if (marginTop > 0) btn.style.marginTop = `${Math.round(marginTop)}px`;
    if (marginBottom > 0) btn.style.marginBottom = `${Math.round(marginBottom)}px`;
  }

  function isSideButtonNode(node) {
    if (!node || node.nodeType !== 1) return false;
    const selector = '.side-button, [class*="side-button"]';
    return node.matches?.(selector) || !!node.querySelector?.(selector);
  }

  function ensureGapWatcher() {
    if (watcher || typeof MutationObserver === 'undefined') return;
    let queued = false;
    const schedule = () => {
      if (queued) return;
      queued = true;
      const raf = window.requestAnimationFrame || ((cb) => setTimeout(cb, 32));
      raf(() => {
        queued = false;
        try { if (restyle) restyle(); } catch {}
      });
    };
    watcher = new MutationObserver((records) => {
      const touched = records.some((r) =>
        Array.from(r.addedNodes).some(isSideButtonNode) ||
        Array.from(r.removedNodes).some(isSideButtonNode)
      );
      if (touched) schedule();
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
  }

  function styleNativeSideButton(text) {
    const apply = () => {
      const candidates = Array.from(document.querySelectorAll('.side-button, [class*="side-button"]'))
        .filter((el) => el !== document.body && !el.querySelector('.side-button'));
      const btn = candidates.find((el) => el.textContent && el.textContent.trim() === text);
      if (!btn) return false;

      const icon = btn.querySelector('.icon, i, svg, img');
      if (icon) icon.style.display = 'none';

      const oldTrail = btn.querySelector('.lp-pixel-trail');
      if (oldTrail) oldTrail.remove();

      btn.style.width = 'fit-content';
      btn.style.maxWidth = '34px';
      btn.style.overflow = 'hidden';
      btn.style.marginRight = '0';
      btn.style.background = 'linear-gradient(180deg, #6d28d9 0%, #9333ea 50%, #581c87 100%)';
      btn.style.color = '#ffffff';
      btn.style.fontWeight = '800';
      btn.style.webkitTextStroke = '0.7px #000000';
      btn.style.paintOrder = 'stroke fill';
      btn.style.textShadow = '0 1px 2px #000000, 0 0 6px #a855f7';
      btn.style.borderTop = '1.5px solid #c084fc';
      btn.style.borderBottom = '1.5px solid #c084fc';
      btn.style.borderLeft = '1.5px solid #c084fc';
      btn.style.borderRight = 'none';
      btn.style.borderRadius = '10px 0 0 10px';
      btn.style.boxShadow = '-2px 0 10px rgba(192,132,252,0.85), inset 0 0 8px rgba(168,85,247,0.4)';

      separateFromNeighbors(btn);
      return true;
    };

    restyle = apply;
    ensureGapWatcher();

    if (!apply()) {
      setTimeout(apply, 150);
      setTimeout(apply, 500);
    }
  }

  function createSideButton(text, onclick) {
    const gen = (window.__LP_OPCO_SIDEBTN_GEN__ || 0) + 1;
    window.__LP_OPCO_SIDEBTN_GEN__ = gen;
    window.__LP_OPCO_ONCLICK__ = onclick;

    let rawBtn = window.__LP_OPCO_SIDEBTN__;
    if (!rawBtn) {
      const sideButton = acode.require('sideButton');
      rawBtn = sideButton({
        text,
        backgroundColor: '#581c87',
        textColor: '#ffffff',
        onclick: () => {
          if (typeof window.__LP_OPCO_ONCLICK__ === 'function') {
            window.__LP_OPCO_ONCLICK__();
          }
        }
      });
      window.__LP_OPCO_SIDEBTN__ = rawBtn;
    }

    // Efecto blink limpio al recargar y muestra inmediata garantizada
    try { rawBtn.hide(); } catch {}
    requestAnimationFrame(() => {
      if (window.__LP_OPCO_SIDEBTN_GEN__ === gen) {
        rawBtn.show();
        styleNativeSideButton(text);
      }
    });

    return {
      show: () => {
        if (window.__LP_OPCO_SIDEBTN_GEN__ === gen) {
          rawBtn.show();
          styleNativeSideButton(text);
        }
      },
      hide: () => {
        // Solo oculta si ninguna instancia mas nueva tomo el control tras un Reload
        if (window.__LP_OPCO_SIDEBTN_GEN__ === gen) {
          rawBtn.hide();
        }
      }
    };
  }

  window.LPOpenCode.createSideButton = createSideButton;
  window.LPOpenCode.styleNativeSideButton = styleNativeSideButton;
})();
