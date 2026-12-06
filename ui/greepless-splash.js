/* ui/greepless-splash.js — Greepless Gr Animated Splash, Entry & Exit Transitions */
(function (window, document) {
  'use strict';

  const SESSION_KEY = 'greepless_splash_seen';
  const REDUCED_MOTION = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function injectStyles() {
    if (document.getElementById('greeplessSplashCss')) return;
    const style = document.createElement('style');
    style.id = 'greeplessSplashCss';
    style.textContent = [
      '#grSplashOverlay {',
      '  position: fixed; inset: 0; z-index: 99999;',
      '  display: flex; flex-direction: column; align-items: center; justify-content: center;',
      '  background-color: #11131b;',
      '  background-image:',
      '    radial-gradient(circle at 50% 45%, rgba(37, 99, 235, 0.14) 0%, rgba(16, 185, 129, 0.06) 42%, transparent 70%),',
      '    radial-gradient(rgba(141, 144, 160, 0.16) 1px, transparent 1px);',
      '  background-size: 100% 100%, 24px 24px;',
      '  color: #e1e2ed; user-select: none;',
      '  opacity: 0; pointer-events: none;',
      '  transition: opacity 0.36s cubic-bezier(0.22, 1, 0.36, 1), transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#grSplashOverlay.active { opacity: 1; pointer-events: auto; }',
      '#grSplashOverlay.compact { background-color: rgba(17, 19, 27, 0.88); backdrop-filter: blur(10px); }',
      '#grSplashOverlay.exiting { opacity: 0; transform: scale(1.025); pointer-events: none; }',
      '.gr-splash-skip {',
      '  position: absolute; top: 18px; right: 20px;',
      '  padding: 6px 12px; border-radius: 8px; border: 1px solid #434655;',
      '  background: rgba(29, 31, 39, 0.85); color: #8d90a0;',
      '  font-family: "Spline Sans Mono", ui-monospace, monospace; font-size: 11px; cursor: pointer;',
      '  transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease;',
      '}',
      '.gr-splash-skip:hover { color: #e1e2ed; border-color: rgba(180, 197, 255, 0.55); background: rgba(37, 99, 235, 0.2); }',
      '.gr-assembly { display: flex; flex-direction: column; align-items: center; gap: 16px; }',
      '.gr-mark-wrap { width: 220px; height: 165px; display: flex; align-items: center; justify-content: center; }',
      '#grSplashOverlay.compact .gr-mark-wrap { width: 140px; height: 105px; }',
      '.gr-mark-svg { width: 100%; height: 100%; overflow: visible; }',
      '.gr-g-group { opacity: 0; transition: opacity 0.28s ease; }',
      '.gr-g-group.visible { opacity: 1; }',
      '.gr-g-base { fill: none; stroke: rgba(37, 99, 235, 0.22); stroke-width: 19; stroke-linecap: round; stroke-linejoin: round; }',
      '.gr-g-fill { fill: none; stroke: url(#grBlueGradLive); stroke-width: 19; stroke-linecap: round; stroke-linejoin: round; opacity: 0.22; transition: opacity 0.4s ease; }',
      '.gr-g-fill.lit { opacity: 0.96; filter: drop-shadow(0 0 14px rgba(37, 99, 235, 0.45)); }',
      '.gr-g-snake { fill: none; stroke: url(#grSnakeGradLive); stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 0 8px rgba(180, 197, 255, 0.85)); opacity: 0; }',
      '.gr-node { fill: #191b23; stroke: rgba(180, 197, 255, 0.32); stroke-width: 1.5; transition: fill 0.14s ease, opacity 0.14s ease; }',
      '.gr-node.head { fill: #eeefff; stroke: #b4c5ff; stroke-width: 2; filter: drop-shadow(0 0 10px rgba(180, 197, 255, 0.95)); }',
      '.gr-node.body-1 { fill: #b4c5ff; stroke: #38bdf8; filter: drop-shadow(0 0 7px rgba(56, 189, 248, 0.85)); }',
      '.gr-node.body-2 { fill: #38bdf8; stroke: #2563eb; }',
      '.gr-node.tail { fill: #2563eb; stroke: #33467e; opacity: 0.8; }',
      '.gr-green-node { fill: #10b981; filter: drop-shadow(0 0 12px rgba(16, 185, 129, 0.65)); transition: opacity 0.22s ease; }',
      '.gr-green-node.morphed-out { opacity: 0; }',
      '.gr-green-r { fill: none; stroke: url(#grGreenGradLive); stroke-width: 17.5; stroke-linecap: round; stroke-linejoin: round; opacity: 0; filter: drop-shadow(0 0 14px rgba(16, 185, 129, 0.55)); transition: opacity 0.18s ease; }',
      '.gr-green-r.visible { opacity: 1; }',
      '.gr-shadow { fill: rgba(16, 185, 129, 0.32); }',
      '.gr-ripple { fill: none; stroke: #10b981; stroke-width: 2; opacity: 0; }',
      '.gr-wordmark { display: flex; flex-direction: column; align-items: center; gap: 6px; opacity: 0; transform: translateY(12px); transition: opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1), transform 0.45s cubic-bezier(0.22, 1, 0.36, 1); }',
      '.gr-wordmark.visible { opacity: 1; transform: translateY(0); }',
      '.gr-title { font-family: "Red Hat Text", "Instrument Sans", sans-serif; font-size: 32px; font-weight: 700; letter-spacing: -0.03em; line-height: 1; color: #e1e2ed; }',
      '#grSplashOverlay.compact .gr-title { font-size: 20px; }',
      '.gr-title .accent-g { color: #b4c5ff; }',
      '.gr-title .accent-r { color: #10b981; }',
      '.gr-sub { font-family: "Spline Sans Mono", ui-monospace, monospace; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #8d90a0; }',
      '.gr-progress { position: absolute; bottom: 26px; display: flex; align-items: center; gap: 10px; font-family: "Spline Sans Mono", ui-monospace, monospace; font-size: 11px; color: #8d90a0; opacity: 0; transform: translateY(6px); transition: opacity 0.35s ease, transform 0.35s ease; }',
      '.gr-progress.visible { opacity: 1; transform: translateY(0); }',
      '.gr-progress-track { width: 120px; height: 3px; border-radius: 999px; background: rgba(148, 163, 184, 0.16); overflow: hidden; }',
      '.gr-progress-fill { height: 100%; width: 0%; border-radius: 999px; background: linear-gradient(90deg, #2563eb, #10b981); transition: width 0.28s ease; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  let overlayEl = null;
  let els = null;
  let nodes = [];
  let pathLen = 0;
  let rLen = 0;
  let snakeSeg = 0;
  let rafId = null;
  let timers = [];
  let busy = false;

  function clearRun() {
    timers.forEach(clearTimeout);
    timers = [];
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function ensureDom() {
    if (overlayEl) return overlayEl;
    injectStyles();
    overlayEl = document.createElement('div');
    overlayEl.id = 'grSplashOverlay';
    overlayEl.setAttribute('aria-hidden', 'true');
    overlayEl.innerHTML = [
      '<button type="button" class="gr-splash-skip" id="grSplashSkip">Skip (Esc)</button>',
      '<div class="gr-assembly">',
      '  <div class="gr-mark-wrap">',
      '    <svg class="gr-mark-svg" viewBox="0 0 230 170" xmlns="http://www.w3.org/2000/svg" aria-label="Greepless Animated Logo">',
      '      <defs>',
      '        <linearGradient id="grBlueGradLive" x1="0%" y1="0%" x2="100%" y2="100%">',
      '          <stop offset="0%" stop-color="#B4C5FF" />',
      '          <stop offset="55%" stop-color="#2563EB" />',
      '          <stop offset="100%" stop-color="#004AC6" />',
      '        </linearGradient>',
      '        <linearGradient id="grGreenGradLive" x1="0%" y1="0%" x2="100%" y2="100%">',
      '          <stop offset="0%" stop-color="#34D399" />',
      '          <stop offset="100%" stop-color="#10B981" />',
      '        </linearGradient>',
      '        <linearGradient id="grSnakeGradLive" x1="0%" y1="0%" x2="100%" y2="100%">',
      '          <stop offset="0%" stop-color="#B4C5FF" />',
      '          <stop offset="50%" stop-color="#38BDF8" />',
      '          <stop offset="100%" stop-color="#10B981" />',
      '        </linearGradient>',
      '      </defs>',
      '      <g id="grGGroup" class="gr-g-group">',
      '        <path id="grGPath" class="gr-g-base" d="M 122 51 A 47 47 0 1 0 126 119 L 126 86 L 94 86" />',
      '        <path id="grGFill" class="gr-g-fill" d="M 122 51 A 47 47 0 1 0 126 119 L 126 86 L 94 86" />',
      '        <path id="grGSnake" class="gr-g-snake" d="M 122 51 A 47 47 0 1 0 126 119 L 126 86 L 94 86" />',
      '        <g id="grNodeChain"></g>',
      '      </g>',
      '      <ellipse id="grShadow" class="gr-shadow" cx="-200" cy="100" rx="11" ry="3.5" />',
      '      <circle id="grRipple" class="gr-ripple" cx="-200" cy="87" r="12" />',
      '      <path id="grGreenR" class="gr-green-r" d="M 154 132 L 154 80 C 154 68 166 64 180 67" />',
      '      <g id="grGreenNodeGroup" transform="translate(-200, 87)">',
      '        <circle id="grGreenNode" class="gr-green-node" cx="0" cy="0" r="12" />',
      '      </g>',
      '    </svg>',
      '  </div>',
      '  <div class="gr-wordmark" id="grWordmark">',
      '    <div class="gr-title"><span class="accent-g">G</span><span class="accent-r">r</span>eepless</div>',
      '    <div class="gr-sub" id="grSubLabel">BlueprintUMLDiagram</div>',
      '  </div>',
      '</div>',
      '<div class="gr-progress" id="grProgress">',
      '  <div class="gr-progress-track"><div class="gr-progress-fill" id="grProgressFill"></div></div>',
      '  <span id="grStatusText">Greepless ready</span>',
      '</div>'
    ].join('\n');
    document.body.appendChild(overlayEl);

    els = {
      skip: overlayEl.querySelector('#grSplashSkip'),
      gGroup: overlayEl.querySelector('#grGGroup'),
      gPath: overlayEl.querySelector('#grGPath'),
      gFill: overlayEl.querySelector('#grGFill'),
      gSnake: overlayEl.querySelector('#grGSnake'),
      nodeChain: overlayEl.querySelector('#grNodeChain'),
      shadow: overlayEl.querySelector('#grShadow'),
      ripple: overlayEl.querySelector('#grRipple'),
      greenR: overlayEl.querySelector('#grGreenR'),
      greenNodeGroup: overlayEl.querySelector('#grGreenNodeGroup'),
      greenNode: overlayEl.querySelector('#grGreenNode'),
      wordmark: overlayEl.querySelector('#grWordmark'),
      subLabel: overlayEl.querySelector('#grSubLabel'),
      progress: overlayEl.querySelector('#grProgress'),
      progressFill: overlayEl.querySelector('#grProgressFill'),
      statusText: overlayEl.querySelector('#grStatusText')
    };

    pathLen = els.gPath.getTotalLength();
    rLen = els.greenR.getTotalLength();
    snakeSeg = pathLen * 0.28;
    els.gSnake.style.strokeDasharray = snakeSeg + ' ' + pathLen;
    els.greenR.style.strokeDasharray = String(rLen);

    nodes = [];
    const TOTAL = 15;
    for (let i = 0; i < TOTAL; i++) {
      const pt = els.gPath.getPointAtLength((i / (TOTAL - 1)) * pathLen);
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', pt.x.toFixed(1));
      c.setAttribute('cy', pt.y.toFixed(1));
      c.setAttribute('r', '5.5');
      c.setAttribute('class', 'gr-node');
      els.nodeChain.appendChild(c);
      nodes.push(c);
    }

    els.skip.addEventListener('click', dismissImmediate);
    overlayEl.addEventListener('click', function (e) {
      if (e.target === overlayEl) dismissImmediate();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlayEl && overlayEl.classList.contains('active')) {
        dismissImmediate();
      }
    });

    return overlayEl;
  }

  function paintSnakeAt(headIdx) {
    nodes.forEach(function (n, idx) {
      const dist = headIdx - idx;
      n.classList.remove('head', 'body-1', 'body-2', 'tail');
      if (dist === 0) { n.classList.add('head'); n.setAttribute('r', '7.5'); }
      else if (dist === 1) { n.classList.add('body-1'); n.setAttribute('r', '6.6'); }
      else if (dist === 2) { n.classList.add('body-2'); n.setAttribute('r', '6.0'); }
      else if (dist === 3 || dist === 4) { n.classList.add('tail'); n.setAttribute('r', '5.5'); }
      else { n.setAttribute('r', '5.0'); }
    });
  }

  function resetVisuals() {
    els.gGroup.classList.remove('visible');
    nodes.forEach(function (n) { n.setAttribute('class', 'gr-node'); n.setAttribute('r', '5.5'); });
    els.gFill.classList.remove('lit');
    els.gSnake.style.opacity = '0';
    els.greenNodeGroup.setAttribute('transform', 'translate(-200, 87) scale(1, 1)');
    els.greenNode.classList.remove('morphed-out');
    els.greenR.classList.remove('visible');
    els.greenR.style.strokeDashoffset = String(rLen);
    els.shadow.setAttribute('cx', '-200');
    els.shadow.setAttribute('opacity', '0.35');
    els.ripple.setAttribute('opacity', '0');
    els.wordmark.classList.remove('visible');
    els.progress.classList.remove('visible');
    els.progressFill.style.width = '0%';
  }

  function dismissImmediate() {
    clearRun();
    busy = false;
    if (!overlayEl) return;
    overlayEl.classList.add('exiting');
    timers.push(setTimeout(function () {
      overlayEl.classList.remove('active', 'compact', 'exiting');
      overlayEl.setAttribute('aria-hidden', 'true');
    }, 320));
  }

  // 1. Opening Splash Sequence (snappy ~2.6s developer-friendly timing, skippable)
  function playIntro(opts) {
    const o = opts || {};
    ensureDom();
    clearRun();
    if (REDUCED_MOTION) return;

    busy = true;
    resetVisuals();
    overlayEl.classList.remove('compact', 'exiting');
    overlayEl.classList.add('active');
    overlayEl.setAttribute('aria-hidden', 'false');
    els.skip.style.display = 'inline-flex';
    els.subLabel.textContent = o.subtitle || 'BlueprintUMLDiagram';
    els.statusText.textContent = o.status || 'Greepless ready';

    const hopDuration = o.full ? 2400 : 1050;
    const totalHops = o.full ? 4 : 3;
    const startX = -170;
    const endX = 156;
    const t0 = performance.now();

    function stepHop(now) {
      const p = Math.min((now - t0) / hopDuration, 1);
      const easeX = 1 - Math.pow(1 - p, 1.45);
      const x = startX + (endX - startX) * easeX;
      const hp = p * totalHops;
      const hi = Math.min(Math.floor(hp), totalHops - 1);
      const u = hp - hi;
      const maxH = totalHops === 4 ? [58, 46, 32, 16] : [54, 34, 16];
      const arc = Math.sin(u * Math.PI);
      const y = -maxH[hi] * arc;

      let sx = 1 - 0.1 * arc;
      let sy = 1 + 0.12 * arc;
      if (u > 0.88 && p < 1) {
        const sq = (u - 0.88) / 0.12;
        sx = 1 + 0.2 * sq;
        sy = 1 - 0.18 * sq;
      }
      els.greenNodeGroup.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + (87 + y).toFixed(1) + ') scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')');
      const hr = Math.min(Math.abs(y) / 58, 1);
      els.shadow.setAttribute('cx', x.toFixed(1));
      els.shadow.setAttribute('rx', (11 * (1 - 0.55 * hr)).toFixed(1));
      els.shadow.setAttribute('opacity', (0.36 * (1 - 0.65 * hr)).toFixed(2));
      if (u < 0.28 && hi > 0) {
        const ru = u / 0.28;
        els.ripple.setAttribute('cx', x.toFixed(1));
        els.ripple.setAttribute('r', (12 + ru * 18).toFixed(1));
        els.ripple.setAttribute('opacity', (0.5 * (1 - ru)).toFixed(2));
      } else {
        els.ripple.setAttribute('opacity', '0');
      }

      if (p < 1) {
        rafId = requestAnimationFrame(stepHop);
      } else {
        els.shadow.setAttribute('opacity', '0');
        els.ripple.setAttribute('opacity', '0');
        runMorphToR();
      }
    }

    function runMorphToR() {
      els.greenR.classList.add('visible');
      const mDur = 340;
      const mt0 = performance.now();
      function stepM(now) {
        const t = Math.min((now - mt0) / mDur, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        const sc = 1 - 0.65 * eased;
        const dy = 87 - 25 * eased;
        els.greenNodeGroup.setAttribute('transform', 'translate(156,' + dy.toFixed(1) + ') scale(' + sc.toFixed(3) + ')');
        if (t > 0.35) els.greenNode.classList.add('morphed-out');
        els.greenR.style.strokeDashoffset = (rLen * (1 - eased)).toFixed(1);
        if (t < 1) rafId = requestAnimationFrame(stepM);
        else { els.greenR.style.strokeDashoffset = '0'; runGSnake(); }
      }
      rafId = requestAnimationFrame(stepM);
    }

    function runGSnake() {
      els.gGroup.classList.add('visible');
      els.gSnake.style.opacity = '0.95';
      const sDur = 820;
      const st0 = performance.now();
      function stepS(now) {
        const t = Math.min((now - st0) / sDur, 1);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        els.gSnake.style.strokeDashoffset = (snakeSeg - eased * (pathLen + snakeSeg)).toFixed(1);
        paintSnakeAt(Math.floor(eased * (nodes.length + 4)));
        if (t < 1) rafId = requestAnimationFrame(stepS);
        else {
          els.gSnake.style.opacity = '0';
          els.gFill.classList.add('lit');
          els.wordmark.classList.add('visible');
          els.progress.classList.add('visible');
          timers.push(setTimeout(function () { els.progressFill.style.width = '100%'; }, 40));
          timers.push(setTimeout(function () {
            try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {}
            dismissImmediate();
            if (typeof o.onDone === 'function') o.onDone();
          }, 560));
        }
      }
      rafId = requestAnimationFrame(stepS);
    }

    rafId = requestAnimationFrame(stepHop);
  }

  // 2. Fast View-Switch Transition (Grid Hub <-> Main Canvas <-> Freeplan, ~340ms total)
  function playTransition(label, onMidpoint) {
    if (REDUCED_MOTION || busy) {
      if (typeof onMidpoint === 'function') onMidpoint();
      return;
    }
    ensureDom();
    clearRun();
    busy = true;
    resetVisuals();

    overlayEl.classList.remove('exiting');
    overlayEl.classList.add('active', 'compact');
    overlayEl.setAttribute('aria-hidden', 'false');
    els.skip.style.display = 'none';
    els.gGroup.classList.add('visible');
    els.gFill.classList.add('lit');
    els.greenNode.classList.add('morphed-out');
    els.greenR.classList.add('visible');
    els.greenR.style.strokeDashoffset = '0';
    els.subLabel.textContent = label || 'Switching View';
    els.wordmark.classList.add('visible');

    els.gSnake.style.opacity = '0.95';
    const dur = 320;
    const t0 = performance.now();
    let switched = false;

    function stepT(now) {
      const t = Math.min((now - t0) / dur, 1);
      els.gSnake.style.strokeDashoffset = (snakeSeg - t * (pathLen + snakeSeg)).toFixed(1);
      paintSnakeAt(Math.floor(t * (nodes.length + 3)));
      if (!switched && t >= 0.45) {
        switched = true;
        if (typeof onMidpoint === 'function') onMidpoint();
      }
      if (t < 1) {
        rafId = requestAnimationFrame(stepT);
      } else {
        els.gSnake.style.opacity = '0';
        dismissImmediate();
      }
    }
    rafId = requestAnimationFrame(stepT);
  }

  // 3. Clean Exit Transition (r retracts into emerald dot & hops out)
  function playExit(label, onComplete) {
    if (REDUCED_MOTION) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    ensureDom();
    clearRun();
    busy = true;
    resetVisuals();

    overlayEl.classList.remove('exiting');
    overlayEl.classList.add('active', 'compact');
    overlayEl.setAttribute('aria-hidden', 'false');
    els.skip.style.display = 'none';
    els.gGroup.classList.add('visible');
    els.gFill.classList.add('lit');
    els.greenNode.classList.add('morphed-out');
    els.greenR.classList.add('visible');
    els.greenR.style.strokeDashoffset = '0';
    els.subLabel.textContent = label || 'Closing Workspace';
    els.wordmark.classList.add('visible');

    const dur = 360;
    const t0 = performance.now();
    function stepExit(now) {
      const t = Math.min((now - t0) / dur, 1);
      els.greenR.style.strokeDashoffset = (rLen * t).toFixed(1);
      if (t > 0.35) {
        els.greenNode.classList.remove('morphed-out');
        const hopT = (t - 0.35) / 0.65;
        const x = 156 + hopT * 140;
        const y = 87 - Math.sin(hopT * Math.PI) * 34;
        els.greenNodeGroup.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + (1 - 0.35 * hopT).toFixed(2) + ')');
      }
      if (t > 0.5) els.gGroup.classList.remove('visible');
      if (t < 1) rafId = requestAnimationFrame(stepExit);
      else {
        busy = false;
        if (typeof onComplete === 'function') onComplete();
        else dismissImmediate();
      }
    }
    rafId = requestAnimationFrame(stepExit);
  }

  function init() {
    ensureDom();
    // Clicking top-left brand logo replays the full Gr opening splash
    const logoBtn = document.querySelector('#stitchAppHeader .st-logo');
    if (logoBtn) {
      logoBtn.style.cursor = 'pointer';
      logoBtn.title = 'Replay Greepless Intro Animation';
      logoBtn.addEventListener('click', function () {
        playIntro({ full: true });
      });
    }

    // Skip auto-intro inside embedded floating preview iframes
    if (window.location.search.indexOf('embed=') !== -1) return;

    // Play snappy intro once per browser session on first load
    let seen = false;
    try { seen = sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) {}
    if (!seen) {
      playIntro({ full: false });
    }

    // Subtle exit veil on page unload / reload
    window.addEventListener('pagehide', function () {
      if (overlayEl && !REDUCED_MOTION) {
        overlayEl.classList.add('active', 'compact');
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.GreeplessSplash = {
    playIntro: playIntro,
    playTransition: playTransition,
    playExit: playExit,
    dismiss: dismissImmediate
  };
})(window, document);
