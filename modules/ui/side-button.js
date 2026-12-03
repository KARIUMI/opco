(function () {
  window.LPOpenCode = window.LPOpenCode || {};

  function styleNativeSideButton(text) {
    const apply = () => {
      const candidates = Array.from(document.querySelectorAll('.side-button, [class*="side-button"]'));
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
      return true;
    };

    if (!apply()) {
      setTimeout(apply, 150);
      setTimeout(apply, 500);
    }
  }

  function createSideButton(text, onclick) {
    const sideButton = acode.require('sideButton');
    const btn = sideButton({
      text,
      backgroundColor: '#581c87',
      textColor: '#ffffff',
      onclick
    });
    btn.show();
    styleNativeSideButton(text);
    return btn;
  }

  window.LPOpenCode.createSideButton = createSideButton;
  window.LPOpenCode.styleNativeSideButton = styleNativeSideButton;
})();
