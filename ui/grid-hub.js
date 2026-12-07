(function (window, document) {
  'use strict';

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const BASE_MODULES = [
    { id: 'p01', num: '01', short: 'Templates', group: 'core', row: 1, icon: 'dashboard_customize', tone: 'primary', tag: '01 · CORE', meta: '3 Templates', title: 'Templates & Mermaid Import', desc: 'Pick a starter architecture template or validate and import Mermaid flowchart code onto the canvas.', bullets: ['Starter architecture templates & flowchart LR/TD paste', 'Automatic node and wire converter', '+ Merge into Canvas or Replace Canvas & Load', 'Import Freeplan source diagrams'], inIds: ['p11'], outIds: ['p02'], action: 'canvas+click:#btnImportMermaid' },
    { id: 'p02', num: '02', short: 'Canvas', group: 'core', row: 1, icon: 'account_tree', tone: 'primary', tag: '02 · MAIN HUB', meta: '12 Nodes · 16 Wires', metaTone: 'ok', featured: true, title: 'Main Architecture Canvas (Nodes & Wires)', desc: 'Drag-and-drop node graph, P0–P3 area annotations, layer filters, and live inspector.', bullets: ['Node selection shortcuts (Tab / Arrows / Ctrl+K / I / Esc)', 'Draw Area & Add Comment (P0–P3 + file/note attachments)', 'I/O Only filter & layer-based node color coding', 'Right-side 3-tab Node / Mermaid / AI Pack inspector'], inIds: ['p01', 'p03', 'p04', 'p05', 'p06', 'p11'], outIds: ['p05', 'p06', 'p08', 'p09', 'p12'], action: 'canvas' },
    { id: 'p03', num: '03', short: 'Search/CRUD', group: 'core', row: 1, icon: 'manage_search', tone: 'primary', tag: '03 · CORE', meta: 'Ctrl+K', title: 'Search / Global CRUD Hub', desc: 'Instant search across all nodes, APIs, DBs, and comments, with bulk status updates and quick editing.', bullets: ['Global search (Nodes, APIs, DBs, Files, Comments)', 'Status updates (Working / Partial / Broken / Planned)', 'Quick create / edit / delete (CRUD) drawer', 'Jump directly from results to Canvas or related modules'], inIds: ['p02', 'p05', 'p06', 'p10'], outIds: ['p02', 'p05', 'p06', 'p10'], action: 'canvas+click:#btnUnifiedSearch' },
    { id: 'p04', num: '04', short: 'Files', group: 'core', row: 1, icon: 'folder_open', tone: 'primary', tag: '04 · CORE', meta: 'Live Tree', title: 'Live Project Folder & File Tree', desc: 'Manage file links between your project directory hierarchy and architecture nodes.', bullets: ['Live disk file and folder explorer', 'Persistent per-file/folder notes (file_notes.json)', 'Code/text preview and Full-Screen Reader', '+ Add Node to Canvas to link files directly'], inIds: ['p11'], outIds: ['p02', 'p10'], action: 'canvas+click:#btnToggleTree' },
    { id: 'p05', num: '05', short: 'ComfyUI', group: 'eng', row: 2, icon: 'widgets', tone: 'info', tag: '05 · ENGINEERING', meta: '5 Components', title: 'Frontend & ComfyUI Component CRUD', desc: 'CRUD table for UI screens, control middleware, and ComfyUI workflow parameters.', bullets: ['Button, Image/ComfyUI, Card, Input, Navbar, Modal CRUD', 'Live preview, color/radius/size controls, SVG icons', 'Linked Local Model & ComfyUI Visual Prompt SVG generation', '+ Add to Canvas to place components directly'], inIds: ['p02', 'p03', 'p06'], outIds: ['p02', 'p03'], action: 'canvas+click:#btnUiBuilder' },
    { id: 'p06', num: '06', short: 'API/AI', group: 'eng', row: 2, icon: 'api', tone: 'info', tag: '06 · ENGINEERING', meta: 'Ollama / CLI', title: 'Custom API, Ollama & ComfyUI', desc: 'API routes, Gemini JSON validator schemas, and local model connection profiles.', bullets: ['RTX 4060 8GB one-click project profiles (Game, Web, ComfyUI)', 'Saved local Ollama & Custom API profiles (Ping/Run)', 'Base URL, Endpoint, Temp, num_ctx, and System Prompt', 'Feeds R1/Qwen/Neon/Hydrogen models to Tests & Freeplan'], inIds: ['p02', 'p03'], outIds: ['p02', 'p03', 'p05', 'p07', 'p08', 'p11'], action: 'canvas+click:#btnApiManager' },
    { id: 'p07', num: '07', short: 'Security', group: 'eng', row: 2, icon: 'verified_user', tone: 'success', tag: '07 · ENGINEERING', meta: 'Shield Active', metaTone: 'ok', title: 'Security, Skills & Web Audit', desc: 'Working System Shield, protected component policies, and AI agent skill boundaries.', bullets: ['Network permission policy (allowInternet, allowSkillDownload)', 'SSRF-guarded domain allowlist and timeouts', 'Skill files (.md) management', 'Send security findings directly to Priority Queue'], inIds: ['p06', 'p10'], outIds: ['p09'], action: 'canvas+click:#btnSecSkills' },
    { id: 'p08', num: '08', short: 'Tests/R1', group: 'eng', row: 2, icon: 'fact_check', tone: 'success', tag: '08 · ENGINEERING', meta: '3/3 Passed', metaTone: 'ok', title: 'Consistency Tests & R1 / Neon Audit', desc: 'Cycle-free DAG verification, smoke/unit test results, and broken wire scanning.', bullets: ['Deterministic Architecture & Mermaid Test (Score: 100/100)', 'Antigravity Neon/Hydrogen (agy CLI) & DeepSeek-R1 audit', 'Auto-add audit findings to Priority Queue', 'Critical inconsistency and orphan node reporting'], inIds: ['p02', 'p06'], outIds: ['p09', 'p12'], action: 'canvas+click:#btnValidateBp' },
    { id: 'p09', num: '09', short: 'Priority', group: 'ai', row: 3, icon: 'low_priority', tone: 'warning', tag: '09 · KNOWLEDGE & AI', meta: 'P0–P3 Queue', title: 'AI Priority Queue (Priority Tiers)', desc: 'Order selected area comments by priority and choose which tasks enter the compiled package.', bullets: ['P0–P3 priority tiers and custom tier CRUD', 'Reorder Selected Area Comments queue from Canvas', 'Manage automated findings from consistency audits', 'Feed selected tasks into COMPILE: Mermaid + AI'], inIds: ['p02', 'p07', 'p08'], outIds: ['p12'], action: 'canvas+click:#btnPriorityCrud' },
    { id: 'p10', num: '10', short: 'Docs', group: 'ai', row: 3, icon: 'description', tone: 'primary', tag: '10 · KNOWLEDGE & AI', meta: '.md Reader', title: 'Project Documents & MD Reader', desc: 'Markdown-based PRDs, architecture decision records, and technical docs linked to nodes.', bullets: ['Browse README.md, compiled_blueprint.md, and *_skill.md', 'Instant .md / .mmd file search and filtering', 'Markdown reader with Rendered / Raw Text toggle', 'Link skill files to Security and docs to Compile'], inIds: ['p03', 'p04', 'p11', 'p12'], outIds: ['p03', 'p07', 'p12'], action: 'canvas+click:#btnDocReader' },
    { id: 'p11', num: '11', short: 'Freeplan', group: 'ai', row: 3, icon: 'sync_alt', tone: 'primary', tag: '11 · KNOWLEDGE & AI', meta: 'Obsidian', title: 'Freeplan (Obsidian) Studio', desc: 'Two-way sync for Obsidian canvas plans such as architecture-plan.canvas and roadmap.canvas.', bullets: ['Full-screen Obsidian Vault & .canvas/.md editor', 'Auto image reading (Plan) + JSON Schema generation', 'DeepSeek-R1 / Neon / Hydrogen chat and rollback log', 'Shortcuts: Ctrl+K Search · Ctrl+S Save · N New · F Fit'], inIds: ['p06'], outIds: ['p01', 'p02', 'p04', 'p10'], action: 'freeplan' },
    { id: 'p12', num: '12', short: 'Compile', group: 'ai', row: 3, icon: 'terminal', tone: 'warning', tag: '12 · OUTPUT HUB', meta: 'Mermaid + MD', metaTone: 'info', title: 'COMPILE: Mermaid + AI Task Pack', desc: 'Generate live Mermaid diagrams and COMPILED_BLUEPRINT.MD task packs with one-click copy.', bullets: ['Live Mermaid diagram generation and one-click copy', 'Write COMPILED_BLUEPRINT.MD AI task pack to disk', 'Inject P0–P3 priority rules and Shield (DO NOT TOUCH)', 'Read output in Documents or return to Canvas'], inIds: ['p02', 'p08', 'p09', 'p10'], outIds: ['p02', 'p10'], action: 'canvas+click:#btnCompile' }
  ];

  const ATTACH_TEMPLATES = {
    test: { short: 'Test Node', icon: 'fact_check', tone: 'success', tag: 'ATTACHED · TEST', meta: 'Auto Test', title: 'Test & R1 Verification Node', desc: 'Deterministic structure check, broken wire detection, and R1 audit on the linked node.', bullets: ['Deterministic structure check on the linked node', 'Broken wire & missing connection verification', 'Send findings directly to Priority Queue'], action: 'canvas+click:#btnValidateBp' },
    security: { short: 'Security Node', icon: 'verified_user', tone: 'success', tag: 'ATTACHED · SECURITY', meta: 'Shield / SSRF', title: 'Security & Policy Node', desc: 'Network & SSRF policy, skill file boundaries, and external data guardrails for the linked module.', bullets: ['Network & SSRF allowlist policy for the linked module', 'Skill file and external data boundary checks', 'Report risk findings to Priority Queue'], action: 'canvas+click:#btnSecSkills' },
    freeplan: { short: 'Freeplan Node', icon: 'sync_alt', tone: 'primary', tag: 'ATTACHED · FREEPLAN', meta: 'Obsidian .canvas', title: 'Freeplan (.canvas) Sync Node', desc: 'Links freeform ideas and .canvas groups to the node with two-way Canvas sync.', bullets: ['Links freeform ideas and .canvas groups to the node', 'Converts freeform notes into architecture with AI models', 'Two-way sync with Canvas and Documents'], action: 'freeplan' }
  };

  const modules = BASE_MODULES.map(function (m) {
    return Object.assign({}, m, { inIds: m.inIds.slice(), outIds: m.outIds.slice(), comments: [] });
  });

  const hubState = {
    open: true,
    filter: 'all',
    query: '',
    selectedId: null,
    menubarHidden: false,
    nodeCounter: 12,
    panels: { top: true, left: true, right: true, bottom: true },
    winZ: 1185,
    winOffset: 0
  };

  function getLiveStats() {
    if (window.BP_UML_STUDIO && window.BP_UML_STUDIO.getState) {
      const st = window.BP_UML_STUDIO.getState();
      const nodes = (st.nodes || []).length;
      const done = (st.nodes || []).filter(function (n) { return n.status === 'done' || n.status === 'working'; }).length;
      const edges = (st.edges || []).length;
      if (nodes > 0) return { pill: done + '/' + nodes + ' WORKING', canvasMeta: nodes + ' Nodes · ' + edges + ' Wires' };
    }
    return { pill: '12/12 WORKING', canvasMeta: '12 Nodes · 16 Wires' };
  }

  function findModule(id) {
    return modules.find(function (m) { return m.id === id; }) || null;
  }

  function updateNavHighlight() {
    const navHub = document.getElementById('stNavHub');
    const navCanvas = document.getElementById('stNavCanvas');
    if (navHub) navHub.classList.toggle('active', hubState.open);
    if (navCanvas) navCanvas.classList.toggle('active', !hubState.open);
    document.body.classList.toggle('hub-open', hubState.open);
  }

  function runAction(action) {
    closeCtxMenu();
    const isFreeplanTarget = action === 'freeplan';
    const isCurrentlyFreeplan = !!(window.ObsidianFreeplan && window.ObsidianFreeplan.isActive());
    const willSwitchView = hubState.open || (isFreeplanTarget !== isCurrentlyFreeplan);
    const label = isFreeplanTarget ? 'Freeplan (Obsidian)' : (action === 'canvas' ? 'Main Canvas' : 'Opening Module');

    const applySwitch = function () {
      GridHub.close();
      if (isFreeplanTarget) {
        if (window.ObsidianFreeplan) window.ObsidianFreeplan.toggleMode(true);
        return;
      }
      if (window.ObsidianFreeplan && window.ObsidianFreeplan.isActive()) {
        window.ObsidianFreeplan.toggleMode(false);
      }
      if (action === 'canvas') {
        setTimeout(function () {
          const fitBtn = document.getElementById('btnFitAll');
          if (fitBtn) fitBtn.click();
        }, 40);
        return;
      }
      if (action && action.indexOf('canvas+click:') === 0) {
        const el = document.querySelector(action.slice(13));
        if (el) setTimeout(function () { el.click(); }, 30);
      }
    };

    if (willSwitchView && window.GreeplessSplash && window.GreeplessSplash.playTransition) {
      window.GreeplessSplash.playTransition(label, applySwitch);
    } else {
      applySwitch();
    }
  }

  // === 4-Panel Collapse System (U / L / R / B / F) ===
  function togglePanel(key, forceVisible) {
    if (!(key in hubState.panels)) return;
    const nextVisible = typeof forceVisible === 'boolean' ? forceVisible : !hubState.panels[key];
    hubState.panels[key] = nextVisible;
    document.body.classList.toggle('ux-hide-' + key, !nextVisible);
    const btn = document.getElementById('stDockToggle_' + key);
    if (btn) btn.classList.toggle('active', nextVisible);
    const anyOpen = Object.keys(hubState.panels).some(function (k) { return hubState.panels[k]; });
    const zenBtn = document.getElementById('stDockZen');
    if (zenBtn) zenBtn.classList.toggle('active', !anyOpen);
    requestAnimationFrame(drawConnectors);
  }

  function toggleZen() {
    const anyOpen = Object.keys(hubState.panels).some(function (k) { return hubState.panels[k]; });
    ['top', 'left', 'right', 'bottom'].forEach(function (k) { togglePanel(k, !anyOpen); });
  }

  function buildDockbar() {
    if (document.getElementById('stPanelDockbar')) return;
    const bar = document.createElement('div');
    bar.id = 'stPanelDockbar';
    bar.className = 'st-dockbar';
    bar.innerHTML = [
      '<div class="st-dock-group">',
      '  <span class="st-dock-label">PANELS:</span>',
      '  <button type="button" class="st-dock-btn active" id="stDockToggle_top" data-panel="top">Top [U]</button>',
      '  <button type="button" class="st-dock-btn active" id="stDockToggle_left" data-panel="left">Left [L]</button>',
      '  <button type="button" class="st-dock-btn active" id="stDockToggle_right" data-panel="right">Right [R]</button>',
      '  <button type="button" class="st-dock-btn active" id="stDockToggle_bottom" data-panel="bottom">Bottom [B]</button>',
      '  <button type="button" class="st-dock-btn" id="stDockZen">Zen / All [F]</button>',
      '</div>',
      '<div class="st-dock-group">',
      '  <span class="st-dock-count" id="stOpenWinCount">Open Windows: 0</span>',
      '  <button type="button" class="st-dock-btn" id="stBtnOpenWin">Open Selected in Window [O]</button>',
      '  <button type="button" class="st-dock-btn" id="stBtnCloseWins">Close Windows</button>',
      '  <button type="button" class="st-dock-btn" id="stBtnGlobalCrud">Ctrl+K · Global CRUD</button>',
      '</div>'
    ].join('\n');
    document.body.insertBefore(bar, document.body.firstChild);

    ['top', 'left', 'right', 'bottom'].forEach(function (k) {
      document.getElementById('stDockToggle_' + k).addEventListener('click', function () { togglePanel(k); });
    });
    document.getElementById('stDockZen').addEventListener('click', toggleZen);
    document.getElementById('stBtnOpenWin').addEventListener('click', function () {
      if (hubState.open) openPageWindow(hubState.selectedId || 'p02');
      else {
        const sel = document.querySelector('.bp-node.selected');
        const nid = sel ? (sel.getAttribute('data-node-id') || sel.getAttribute('data-id')) : null;
        openIdeNodeWindow(nid);
      }
    });
    document.getElementById('stBtnCloseWins').addEventListener('click', closeAllWindows);
    document.getElementById('stBtnGlobalCrud').addEventListener('click', function () {
      if (window.UnifiedMapSearchCrud && window.UnifiedMapSearchCrud.toggleDrawer) {
        window.UnifiedMapSearchCrud.toggleDrawer();
      }
    });
  }

  // === Right-Click Context Menu ===
  let ctxMenu = null;
  function ensureCtxMenu() {
    if (ctxMenu) return ctxMenu;
    ctxMenu = document.createElement('div');
    ctxMenu.id = 'ghCtxMenu';
    ctxMenu.className = 'gh-ctx-menu';
    document.body.appendChild(ctxMenu);
    return ctxMenu;
  }
  function closeCtxMenu() {
    if (ctxMenu) ctxMenu.style.display = 'none';
  }

  function openContextInspector(mod, x, y) {
    const el = ensureCtxMenu();
    const jumpHtml = [].concat(
      mod.inIds.map(function (iid) {
        return '<button type="button" class="gh-jump-btn" data-ctx-jump="' + iid + '">&lt;- ' + iid.toUpperCase() + '</button>';
      }),
      mod.outIds.map(function (oid) {
        return '<button type="button" class="gh-jump-btn" style="border-color:#38BDF8;color:#38BDF8;" data-ctx-jump="' + oid + '">-&gt; ' + oid.toUpperCase() + '</button>';
      })
    ).join(' ');

    el.innerHTML = [
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #434655;padding-bottom:6px;margin-bottom:8px;">',
      '  <strong style="font-family:var(--gb-font-mono);color:#B4C5FF;">[' + mod.num + '] ' + mod.title + '</strong>',
      '  <button type="button" class="st-win-btn" id="ghCtxClose">Esc</button>',
      '</div>',
      '<ul style="list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:4px;color:#C3C6D7;font-size:11.5px;">',
      mod.bullets.map(function (b) { return '<li>▪ ' + b + '</li>'; }).join(''),
      '</ul>',
      '<div style="display:flex;gap:6px;margin-bottom:10px;">',
      '  <button type="button" class="st-primary-btn" style="flex:1;justify-content:center;padding:5px 8px;font-size:11.5px;" id="ghCtxRun">⚡ Open Module</button>',
      '  <button type="button" class="st-dock-btn" style="flex:1;" id="ghCtxWin">🪟 Open in Window</button>',
      '</div>',
      '<div style="border-top:1px dashed #434655;padding-top:8px;margin-bottom:8px;">',
      '  <div class="gh-menubar-lbl" style="margin-bottom:5px;">ATTACH LINKED NODE:</div>',
      '  <div style="display:flex;gap:5px;flex-wrap:wrap;">',
      '    <button type="button" class="gh-attach-btn" data-ctx-attach="test">+ Test</button>',
      '    <button type="button" class="gh-attach-btn" data-ctx-attach="security">+ Security</button>',
      '    <button type="button" class="gh-attach-btn" data-ctx-attach="freeplan">+ Freeplan</button>',
      '  </div>',
      '</div>',
      '<div style="border-top:1px dashed #434655;padding-top:8px;margin-bottom:8px;">',
      '  <div class="gh-menubar-lbl" style="margin-bottom:5px;">ADD COMMENT:</div>',
      '  <div style="display:flex;gap:4px;">',
      '    <select id="ghCtxPrio" class="obs-select" style="padding:3px 6px;font-size:11px;"><option>P0</option><option selected>P1</option><option>P2</option><option>P3</option></select>',
      '    <input id="ghCtxComment" class="obs-input" style="flex:1;padding:4px 8px;font-size:11.5px;" placeholder="Add a note or task for this page...">',
      '    <button type="button" id="ghCtxAddComment" class="st-dock-btn active">Add</button>',
      '  </div>',
      '</div>',
      '<div style="border-top:1px dashed #434655;padding-top:8px;">',
      '  <div class="gh-menubar-lbl" style="margin-bottom:5px;">LOGICAL TRANSITIONS (CLICK TO JUMP):</div>',
      '  <div style="display:flex;flex-wrap:wrap;gap:4px;">' + (jumpHtml || '<span style="color:#8D90A0;">No links</span>') + '</div>',
      '</div>'
    ].join('\n');

    el.style.left = Math.min(x, window.innerWidth - 375) + 'px';
    el.style.top = Math.min(y, window.innerHeight - 380) + 'px';
    el.style.display = 'block';

    el.querySelector('#ghCtxClose').addEventListener('click', closeCtxMenu);
    el.querySelector('#ghCtxRun').addEventListener('click', function () { runAction(mod.action); });
    el.querySelector('#ghCtxWin').addEventListener('click', function () { closeCtxMenu(); openPageWindow(mod.id); });
    el.querySelectorAll('[data-ctx-jump]').forEach(function (b) {
      b.addEventListener('click', function () { closeCtxMenu(); selectModule(b.dataset.ctxJump); });
    });
    el.querySelectorAll('[data-ctx-attach]').forEach(function (b) {
      b.addEventListener('click', function () { closeCtxMenu(); attachModuleNode(b.dataset.ctxAttach, mod.id); });
    });
    el.querySelector('#ghCtxAddComment').addEventListener('click', function () {
      const txt = (el.querySelector('#ghCtxComment').value || '').trim();
      const prio = el.querySelector('#ghCtxPrio').value;
      if (txt) {
        mod.comments.push({ priority: prio, text: txt });
        renderAll();
      }
      closeCtxMenu();
    });
  }

  // === Attachable Dynamic Module Nodes (Row 4) ===
  function attachModuleNode(kind, anchorId) {
    const tpl = ATTACH_TEMPLATES[kind];
    if (!tpl) return;
    hubState.nodeCounter += 1;
    const num = String(hubState.nodeCounter).padStart(2, '0');
    const newId = 'p' + num;
    const targetId = anchorId || hubState.selectedId || 'p02';
    const targetMod = findModule(targetId);

    const newMod = {
      id: newId,
      num: num,
      short: tpl.short,
      group: kind === 'freeplan' ? 'ai' : 'eng',
      row: 4,
      icon: tpl.icon,
      tone: tpl.tone,
      tag: num + ' · ' + tpl.tag,
      meta: tpl.meta,
      title: tpl.title,
      desc: tpl.desc,
      bullets: tpl.bullets.slice(),
      inIds: [targetId],
      outIds: ['p09'],
      comments: [],
      action: tpl.action
    };
    modules.push(newMod);
    if (targetMod && targetMod.outIds.indexOf(newId) === -1) {
      targetMod.outIds.push(newId);
    }
    const prioMod = findModule('p09');
    if (prioMod && prioMod.inIds.indexOf(newId) === -1) {
      prioMod.inIds.push(newId);
    }
    selectModule(newId);
  }

  // === Sequential Cascade Floating Page Windows ===
  function ensureWindowLayer() {
    let layer = document.getElementById('stWindowLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'stWindowLayer';
      document.body.appendChild(layer);
    }
    return layer;
  }

  const MOBILE_SHORTCUTS_KEY = 'greepless_mobile_shortcuts_v1';
  const MOBILE_SHORTCUT_CATALOG = [
    { id: 'canvas',    icon: 'account_tree',  label: 'Main Canvas',  run: function () { returnToMainCanvas(); } },
    { id: 'live_flow', icon: 'play_arrow',    label: 'Live Flow',    run: function () { returnToMainCanvas(); if (window.GreeplessLiveFlow) window.GreeplessLiveFlow.open(true); } },
    { id: 'search',    icon: 'manage_search', label: 'Search',       run: function () { var b = document.getElementById('btnUnifiedSearch'); if (b) b.click(); } },
    { id: 'scan',     icon: 'radar',         label: 'Scan Code',    run: function () { var b = document.getElementById('stBtnScanCode'); if (b) b.click(); } },
    { id: 'new_node', icon: 'add',           label: 'New Node',     run: function () { var b = document.getElementById('stBtnAddNode'); if (b) b.click(); } },
    { id: 'multi',    icon: 'select_all',    label: 'Multi-Select', run: function () { var b = document.getElementById('stBtnMultiSelect'); if (b) b.click(); } },
    { id: 'area',     icon: 'edit_square',   label: 'Comment',      run: function () { var b = document.getElementById('stBtnAreaComment'); if (b) b.click(); } },
    { id: 'fit',      icon: 'fit_screen',    label: 'Fit View',     run: function () { var b = document.getElementById('btnFitAll'); if (b) b.click(); } },
    { id: 'files',    icon: 'folder_open',   label: 'Files',        run: function () { openPageWindow('p04'); } },
    { id: 'docs',     icon: 'description',   label: 'Docs',         run: function () { openPageWindow('p10'); } },
    { id: 'freeplan', icon: 'sync_alt',      label: 'Freeplan',     run: function () { openPageWindow('p11'); } },
    { id: 'api',      icon: 'api',           label: 'API / AI',     run: function () { openPageWindow('p06'); } },
    { id: 'security', icon: 'verified_user', label: 'Security',     run: function () { openPageWindow('p07'); } },
    { id: 'tests',    icon: 'fact_check',    label: 'Tests / R1',   run: function () { openPageWindow('p08'); } },
    { id: 'compile',  icon: 'bolt',          label: 'Compile',      run: function () { var b = document.getElementById('stCompileBtn'); if (b) b.click(); } },
    { id: 'hub',      icon: 'grid_view',     label: 'Grid Hub',     run: function () { var b = document.getElementById('stNavHub'); if (b) b.click(); } }
  ];
  const DEFAULT_MOBILE_SHORTCUTS = ['live_flow', 'search', 'scan', 'new_node', 'files', 'compile'];
  let bubblePickerOpen = false;

  function loadMobileShortcuts() {
    try {
      const raw = localStorage.getItem(MOBILE_SHORTCUTS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter(function (id) { return MOBILE_SHORTCUT_CATALOG.some(function (c) { return c.id === id; }); });
      }
    } catch (e) {}
    return DEFAULT_MOBILE_SHORTCUTS.slice();
  }

  function saveMobileShortcuts(ids) {
    try { localStorage.setItem(MOBILE_SHORTCUTS_KEY, JSON.stringify(ids)); } catch (e) {}
  }

  function ensureMobileWinBubble() {
    let wrap = document.getElementById('stMobileWinBubbleWrap');
    if (wrap) return wrap;
    wrap = document.createElement('div');
    wrap.id = 'stMobileWinBubbleWrap';
    wrap.className = 'st-win-bubble-wrap';
    wrap.innerHTML = [
      '<div id="stMobileWinPopover" class="st-win-bubble-pop" hidden></div>',
      '<button type="button" id="stMobileWinBubble" class="st-win-bubble" aria-label="Quick Actions & Windows Bubble">',
      '  <span class="material-symbols-outlined st-win-bubble-ico" aria-hidden="true">bolt</span>',
      '  <span id="stMobileWinBadge" class="st-win-bubble-badge" hidden>0</span>',
      '</button>'
    ].join('');
    document.body.appendChild(wrap);

    const btn = wrap.querySelector('#stMobileWinBubble');
    const pop = wrap.querySelector('#stMobileWinPopover');
    const BUBBLE_POS_KEY = 'greepless_mobile_bubble_pos_v1';
    const BUBBLE_SIZE = 52;
    let dragMoved = false;
    let sx = 0, sy = 0, origLeft = 0, origTop = 0;

    function updatePopoverAnchor(leftPx, topPx) {
      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 800;
      const onLeft = (leftPx + BUBBLE_SIZE / 2) < (vw / 2);
      const onTop = (topPx + BUBBLE_SIZE / 2) < (vh / 2);
      if (pop) {
        pop.style.left = onLeft ? '0px' : 'auto';
        pop.style.right = onLeft ? 'auto' : '0px';
        pop.style.top = onTop ? (BUBBLE_SIZE + 8) + 'px' : 'auto';
        pop.style.bottom = onTop ? 'auto' : (BUBBLE_SIZE + 8) + 'px';
        pop.style.maxWidth = Math.max(200, vw - 24) + 'px';
        pop.style.maxHeight = Math.max(180, Math.floor((onTop ? (vh - topPx - BUBBLE_SIZE - 84) : (topPx - 64)))) + 'px';
      }
    }

    function applyBubblePos(leftPx, topPx, animateSnap) {
      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 800;
      const minX = 10;
      const maxX = Math.max(minX, vw - BUBBLE_SIZE - 10);
      const minY = 56;
      const maxY = Math.max(minY, vh - BUBBLE_SIZE - 76);
      const cx = Math.max(minX, Math.min(maxX, Math.round(leftPx)));
      const cy = Math.max(minY, Math.min(maxY, Math.round(topPx)));
      wrap.style.transition = animateSnap ? 'left 180ms cubic-bezier(0.22, 1, 0.36, 1), top 180ms cubic-bezier(0.22, 1, 0.36, 1)' : '';
      wrap.style.right = 'auto';
      wrap.style.bottom = 'auto';
      wrap.style.left = cx + 'px';
      wrap.style.top = cy + 'px';
      updatePopoverAnchor(cx, cy);
      return { x: cx, y: cy };
    }

    // Restore saved corner or default to bottom-right safe corner
    let initX = (window.innerWidth || 390) - BUBBLE_SIZE - 12;
    let initY = (window.innerHeight || 800) - BUBBLE_SIZE - 86;
    try {
      const saved = JSON.parse(localStorage.getItem(BUBBLE_POS_KEY) || 'null');
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        initX = saved.x;
        initY = saved.y;
      }
    } catch (e) {}
    applyBubblePos(initX, initY, false);

    btn.addEventListener('touchstart', function (ev) {
      if (!ev.touches || ev.touches.length !== 1) return;
      const t = ev.touches[0];
      sx = t.clientX; sy = t.clientY;
      dragMoved = false;
      const rect = btn.getBoundingClientRect();
      origLeft = rect.left;
      origTop = rect.top;
    }, { passive: true });

    btn.addEventListener('touchmove', function (ev) {
      if (!ev.touches || ev.touches.length !== 1) return;
      const t = ev.touches[0];
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.hypot(dx, dy) > 8) {
        dragMoved = true;
        if (pop) pop.hidden = true;
        ev.preventDefault();
        applyBubblePos(origLeft + dx, origTop + dy, false);
      }
    }, { passive: false });

    btn.addEventListener('touchend', function () {
      if (!dragMoved) return;
      const rect = btn.getBoundingClientRect();
      const vw = window.innerWidth || 390;
      const snapX = (rect.left + BUBBLE_SIZE / 2) < (vw / 2) ? 10 : (vw - BUBBLE_SIZE - 10);
      const pos = applyBubblePos(snapX, rect.top, true);
      try { localStorage.setItem(BUBBLE_POS_KEY, JSON.stringify(pos)); } catch (e) {}
    });

    window.addEventListener('resize', function () {
      const rect = btn.getBoundingClientRect();
      if (rect.width > 0) applyBubblePos(rect.left, rect.top, false);
    });

    btn.addEventListener('click', function () {
      if (dragMoved) { dragMoved = false; return; }
      const rect = btn.getBoundingClientRect();
      updatePopoverAnchor(rect.left, rect.top);
      pop.hidden = !pop.hidden;
      if (!pop.hidden) syncWindowBars();
    });

    return wrap;
  }

  function getOpenMobileOverlays() {
    const list = [];
    const searchEl = document.getElementById('unifiedCrudDrawer');
    if (searchEl && !searchEl.hidden && searchEl.classList.contains('open') && !searchEl.classList.contains('st-win-embedded')) {
      list.push({
        id: 'ov:search',
        icon: 'manage_search',
        label: 'Search / CRUD',
        close: function () {
          const closeBtn = searchEl.querySelector('.ucd-close, [data-ucd-close], #ucdCloseBtn');
          if (closeBtn) closeBtn.click();
          else { searchEl.classList.remove('open'); searchEl.hidden = true; }
        }
      });
    }
    const fpEl = document.getElementById('obsidianFreeplanWrap');
    if (fpEl && !fpEl.hidden && !fpEl.classList.contains('st-win-embedded')) {
      list.push({
        id: 'ov:freeplan',
        icon: 'sync_alt',
        label: 'Freeplan Studio',
        close: function () {
          if (window.ObsidianFreeplan && window.ObsidianFreeplan.toggleMode) window.ObsidianFreeplan.toggleMode(false);
          else fpEl.hidden = true;
        }
      });
    }
    document.querySelectorAll('.bp-tree-overlay.open').forEach(function (ov) {
      if (ov.classList.contains('st-win-embedded')) return;
      const h2 = ov.querySelector('h2, .sec-title');
      const title = (h2 && h2.textContent ? h2.textContent.trim() : ov.id).replace(/^[^\w]+/, '').slice(0, 20) || 'Panel';
      list.push({
        id: 'ov:' + (ov.id || title),
        icon: 'layers',
        label: title,
        close: function () { ov.classList.remove('open'); }
      });
    });
    return list;
  }

  function returnToMainCanvas() {
    getOpenMobileOverlays().forEach(function (ov) { ov.close(); });
    const layer = ensureWindowLayer();
    Array.from(layer.querySelectorAll('.st-page-win')).forEach(function (w) { w.classList.add('minimized'); });
    if (hubState.open) GridHub.close();
    const canvasNav = document.getElementById('stNavCanvas');
    if (canvasNav) canvasNav.click();
    const mobCanvas = document.querySelector('[data-mob-tab="canvas"]');
    if (mobCanvas) mobCanvas.click();
    syncWindowBars();
  }

  function syncMobileWinBubble(wins) {
    const wrap = ensureMobileWinBubble();
    const badge = wrap.querySelector('#stMobileWinBadge');
    const ico = wrap.querySelector('.st-win-bubble-ico');
    const pop = wrap.querySelector('#stMobileWinPopover');
    const openOverlays = getOpenMobileOverlays();
    const totalOpen = wins.length + openOverlays.length;
    wrap.hidden = false;
    if (badge) {
      badge.textContent = String(totalOpen);
      badge.hidden = totalOpen === 0;
    }
    if (ico) ico.textContent = totalOpen > 0 ? 'web_asset' : 'bolt';
    if (!pop) return;

    const pinnedIds = loadMobileShortcuts();
    let html = '';

    // Always-available quick return to Main Canvas + Undo / Redo + Close All bar
    html += '<div class="st-win-pop-row" style="margin-bottom:4px;">' +
      '<button type="button" class="st-win-pop-focus is-top" data-pop-main-canvas>' +
        '<span class="material-symbols-outlined" aria-hidden="true">account_tree</span>' +
        '<span>Canvas</span>' +
      '</button>' +
      '<button type="button" class="st-win-pop-ico-btn" data-pop-undo title="Undo"><span class="material-symbols-outlined">undo</span></button>' +
      '<button type="button" class="st-win-pop-ico-btn" data-pop-redo title="Redo"><span class="material-symbols-outlined">redo</span></button>' +
      (totalOpen > 0 ? '<button type="button" class="st-win-pop-ico-btn danger" data-pop-closeall title="Close All Open Panels & Windows"><span class="material-symbols-outlined">delete_sweep</span></button>' : '') +
    '</div>';

    // 1. Open Windows & Overlays section: Prev/Next switch, Hide All, Close All, per-item Bring-to-Front, Reorder, Min/Open, Close
    if (totalOpen > 0) {
      let topWinId = null;
      let bestZ = -Infinity;
      wins.forEach(function (w) {
        if (!w.classList.contains('minimized')) {
          const z = Number(w.style.zIndex) || 0;
          if (z >= bestZ) { bestZ = z; topWinId = w.dataset.winId; }
        }
      });

      html += '<div class="st-win-pop-head">' +
        '<span><span class="material-symbols-outlined" style="font-size:14px;vertical-align:-2px;margin-right:4px;">web_asset</span>Open (' + totalOpen + ')</span>' +
        '<div class="st-win-pop-head-acts">' +
          (wins.length > 1 ? '<button type="button" class="st-win-pop-ico-btn" data-pop-prev title="Previous Window"><span class="material-symbols-outlined">chevron_left</span></button>' : '') +
          (wins.length > 1 ? '<button type="button" class="st-win-pop-ico-btn" data-pop-next title="Next Window"><span class="material-symbols-outlined">chevron_right</span></button>' : '') +
          (wins.length > 0 ? '<button type="button" class="st-win-pop-ico-btn" data-pop-minall title="Hide All Windows"><span class="material-symbols-outlined">visibility_off</span></button>' : '') +
        '</div>' +
      '</div>';

      openOverlays.forEach(function (ov) {
        html += '<div class="st-win-pop-row is-active">' +
          '<button type="button" class="st-win-pop-focus is-top" data-pop-ov-focus="' + escHtml(ov.id) + '">' +
            '<span class="material-symbols-outlined" aria-hidden="true">' + escHtml(ov.icon) + '</span>' +
            '<span>' + escHtml(ov.label) + '</span>' +
          '</button>' +
          '<button type="button" class="st-win-pop-close" data-pop-ov-close="' + escHtml(ov.id) + '" title="Close"><span class="material-symbols-outlined" aria-hidden="true">close</span></button>' +
        '</div>';
      });

      wins.forEach(function (w, idx) {
        const wid = w.dataset.winId || '';
        const lbl = w.dataset.winLabel || wid;
        const isMin = w.classList.contains('minimized');
        const isTop = !isMin && wid === topWinId;
        html += '<div class="st-win-pop-row' + (isTop ? ' is-active' : '') + '">' +
          '<button type="button" class="st-win-pop-focus' + (isMin ? ' is-min' : '') + (isTop ? ' is-top' : '') + '" data-pop-focus="' + escHtml(wid) + '" title="Bring to front">' +
            '<span class="material-symbols-outlined" aria-hidden="true">' + (isMin ? 'visibility_off' : (isTop ? 'radio_button_checked' : 'web_asset')) + '</span>' +
            '<span>' + escHtml(lbl) + '</span>' +
          '</button>' +
          (idx > 0 ? '<button type="button" class="st-win-pop-ico-btn" data-pop-up="' + escHtml(wid) + '" title="Move Up"><span class="material-symbols-outlined">arrow_upward</span></button>' : '') +
          (idx < wins.length - 1 ? '<button type="button" class="st-win-pop-ico-btn" data-pop-down="' + escHtml(wid) + '" title="Move Down"><span class="material-symbols-outlined">arrow_downward</span></button>' : '') +
          '<button type="button" class="st-win-pop-ico-btn" data-pop-toggle="' + escHtml(wid) + '" title="' + (isMin ? 'Open' : 'Minimize') + '"><span class="material-symbols-outlined">' + (isMin ? 'open_in_full' : 'minimize') + '</span></button>' +
          '<button type="button" class="st-win-pop-close" data-pop-close="' + escHtml(wid) + '" title="Close"><span class="material-symbols-outlined" aria-hidden="true">close</span></button>' +
        '</div>';
      });
    }

    // 2. Pinned Quick Shortcuts section + "+ Add" customizer
    html += '<div class="st-win-pop-head" style="margin-top:' + (wins.length ? '6px' : '0') + ';">' +
      '<span><span class="material-symbols-outlined" style="font-size:14px;vertical-align:-2px;margin-right:4px;">bolt</span>Shortcuts</span>' +
      '<button type="button" class="st-win-pop-add" data-pop-toggle-add>' + (bubblePickerOpen ? 'Done' : '+ Add') + '</button>' +
    '</div>';

    if (bubblePickerOpen) {
      html += '<div class="st-win-shortcut-grid">';
      MOBILE_SHORTCUT_CATALOG.forEach(function (item) {
        const active = pinnedIds.indexOf(item.id) !== -1;
        html += '<button type="button" class="st-win-sc-pick' + (active ? ' active' : '') + '" data-sc-toggle="' + escHtml(item.id) + '">' +
          '<span class="material-symbols-outlined" aria-hidden="true">' + (active ? 'check' : item.icon) + '</span>' +
          '<span>' + escHtml(item.label) + '</span>' +
        '</button>';
      });
      html += '</div>';
    } else {
      html += '<div class="st-win-shortcut-grid">';
      pinnedIds.forEach(function (pid) {
        const item = MOBILE_SHORTCUT_CATALOG.find(function (c) { return c.id === pid; });
        if (!item) return;
        html += '<button type="button" class="st-win-sc-btn" data-sc-run="' + escHtml(item.id) + '">' +
          '<span class="material-symbols-outlined" aria-hidden="true">' + escHtml(item.icon) + '</span>' +
          '<span>' + escHtml(item.label) + '</span>' +
        '</button>';
      });
      if (!pinnedIds.length) {
        html += '<div style="font-size:11px;color:#94a3b8;padding:4px;">Tap + Add to pin shortcuts.</div>';
      }
      html += '</div>';
    }

    pop.innerHTML = html;

    pop.querySelectorAll('[data-pop-focus]').forEach(function (b) {
      b.addEventListener('click', function () {
        focusOrOpenWindow(b.getAttribute('data-pop-focus'));
        pop.hidden = true;
      });
    });
    pop.querySelectorAll('[data-pop-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        const wid = b.getAttribute('data-pop-toggle');
        const layer = ensureWindowLayer();
        const w = layer.querySelector('.st-page-win[data-win-id="' + wid + '"]');
        if (!w) return;
        if (w.classList.contains('minimized')) {
          w.classList.remove('minimized');
          w.style.zIndex = ++hubState.winZ;
        } else {
          w.classList.add('minimized');
        }
        syncWindowBars();
      });
    });
    pop.querySelectorAll('[data-pop-up], [data-pop-down]').forEach(function (b) {
      b.addEventListener('click', function () {
        const isUp = b.hasAttribute('data-pop-up');
        const wid = b.getAttribute(isUp ? 'data-pop-up' : 'data-pop-down');
        const layer = ensureWindowLayer();
        const curWins = Array.from(layer.querySelectorAll('.st-page-win'));
        const idx = curWins.findIndex(function (x) { return x.dataset.winId === wid; });
        if (idx === -1) return;
        const swapIdx = isUp ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= curWins.length) return;
        if (isUp) layer.insertBefore(curWins[idx], curWins[swapIdx]);
        else layer.insertBefore(curWins[swapIdx], curWins[idx]);
        syncWindowBars();
      });
    });
    const prevBtn = pop.querySelector('[data-pop-prev]');
    const nextBtn = pop.querySelector('[data-pop-next]');
    function cycleBubbleWindow(delta) {
      if (wins.length < 2) return;
      let activeIdx = 0;
      let bestZ = -Infinity;
      wins.forEach(function (w, i) {
        if (!w.classList.contains('minimized')) {
          const z = Number(w.style.zIndex) || 0;
          if (z >= bestZ) { bestZ = z; activeIdx = i; }
        }
      });
      const nextIdx = (activeIdx + delta + wins.length) % wins.length;
      const target = wins[nextIdx];
      if (target) {
        target.classList.remove('minimized');
        target.style.zIndex = ++hubState.winZ;
        syncWindowBars();
      }
    }
    if (prevBtn) prevBtn.addEventListener('click', function () { cycleBubbleWindow(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { cycleBubbleWindow(1); });

    pop.querySelectorAll('[data-pop-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        const wid = b.getAttribute('data-pop-close');
        const layer = ensureWindowLayer();
        const targetWin = layer.querySelector('.st-page-win[data-win-id="' + wid + '"]');
        if (targetWin) {
          const closeBtn = targetWin.querySelector('[data-win-close]');
          if (closeBtn) closeBtn.click();
          else { restoreWindowModule(targetWin); targetWin.remove(); syncWindowBars(); }
        }
      });
    });
    const minAll = pop.querySelector('[data-pop-minall]');
    if (minAll) {
      minAll.addEventListener('click', function () {
        wins.forEach(function (w) { w.classList.add('minimized'); });
        pop.hidden = true;
        syncWindowBars();
      });
    }
    const mainCanvasBtn = pop.querySelector('[data-pop-main-canvas]');
    if (mainCanvasBtn) {
      mainCanvasBtn.addEventListener('click', function () {
        pop.hidden = true;
        returnToMainCanvas();
      });
    }
    const undoBtn = pop.querySelector('[data-pop-undo]');
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        const fpEl = document.getElementById('obsidianFreeplanWrap');
        const fpVisible = fpEl && !fpEl.hidden && fpEl.offsetParent !== null;
        if (fpVisible) {
          const obsUndo = document.getElementById('obsUndoBtn');
          if (obsUndo) obsUndo.click();
        } else if (window.BP_UML_STUDIO && typeof window.BP_UML_STUDIO.undo === 'function') {
          window.BP_UML_STUDIO.undo();
        }
      });
    }
    const redoBtn = pop.querySelector('[data-pop-redo]');
    if (redoBtn) {
      redoBtn.addEventListener('click', function () {
        const fpEl = document.getElementById('obsidianFreeplanWrap');
        const fpVisible = fpEl && !fpEl.hidden && fpEl.offsetParent !== null;
        if (fpVisible && window.ObsidianFreeplan && typeof window.ObsidianFreeplan.redo === 'function') {
          window.ObsidianFreeplan.redo();
        } else if (window.BP_UML_STUDIO && typeof window.BP_UML_STUDIO.redo === 'function') {
          window.BP_UML_STUDIO.redo();
        }
      });
    }
    pop.querySelectorAll('[data-pop-ov-close]').forEach(function (b) {
      b.addEventListener('click', function () {
        const oid = b.getAttribute('data-pop-ov-close');
        const found = openOverlays.find(function (o) { return o.id === oid; });
        if (found) found.close();
        syncWindowBars();
      });
    });
    pop.querySelectorAll('[data-pop-ov-focus]').forEach(function (b) {
      b.addEventListener('click', function () { pop.hidden = true; });
    });

    const closeAllBtn = pop.querySelector('[data-pop-closeall]');
    if (closeAllBtn) {
      closeAllBtn.addEventListener('click', function () {
        openOverlays.forEach(function (ov) { ov.close(); });
        closeAllWindows();
        pop.hidden = true;
      });
    }
    const addBtn = pop.querySelector('[data-pop-toggle-add]');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        bubblePickerOpen = !bubblePickerOpen;
        syncMobileWinBubble(wins);
      });
    }
    pop.querySelectorAll('[data-sc-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        const sid = b.getAttribute('data-sc-toggle');
        const cur = loadMobileShortcuts();
        const idx = cur.indexOf(sid);
        if (idx === -1) cur.push(sid);
        else cur.splice(idx, 1);
        saveMobileShortcuts(cur);
        syncMobileWinBubble(wins);
      });
    });
    pop.querySelectorAll('[data-sc-run]').forEach(function (b) {
      b.addEventListener('click', function () {
        const sid = b.getAttribute('data-sc-run');
        const item = MOBILE_SHORTCUT_CATALOG.find(function (c) { return c.id === sid; });
        pop.hidden = true;
        if (item && typeof item.run === 'function') item.run();
      });
    });
  }

  function syncWindowBars() {
    const layer = ensureWindowLayer();
    const wins = Array.from(layer.querySelectorAll('.st-page-win'));
    const countEl = document.getElementById('stOpenWinCount');
    const stripEl = document.getElementById('ghBottomWindowsStrip');
    const kanvasStripEl = document.getElementById('stBottomWinStrip');
    if (countEl) countEl.textContent = 'Open Windows: ' + wins.length;
    const pillsHtml = wins.map(function (w) {
      return '<button type="button" class="gh-jump-btn" data-focus-win="' + escHtml(w.dataset.winId) + '">' + escHtml(w.dataset.winLabel) + '</button>';
    }).join(' ');
    if (stripEl) {
      stripEl.innerHTML = wins.length ? pillsHtml : 'No open windows yet (double-click a card or press [O])';
      stripEl.querySelectorAll('[data-focus-win]').forEach(function (b) {
        b.addEventListener('click', function () { focusOrOpenWindow(b.dataset.focusWin); });
      });
    }
    if (kanvasStripEl) {
      kanvasStripEl.innerHTML = pillsHtml;
      kanvasStripEl.querySelectorAll('[data-focus-win]').forEach(function (b) {
        b.addEventListener('click', function () { focusOrOpenWindow(b.dataset.focusWin); });
      });
    }
    syncMobileWinBubble(wins);
  }

  function focusOrOpenWindow(id) {
    const layer = ensureWindowLayer();
    const existing = layer.querySelector('.st-page-win[data-win-id="' + id + '"]');
    if (existing) {
      existing.classList.remove('minimized');
      existing.style.zIndex = ++hubState.winZ;
      layer.appendChild(existing);
      syncWindowBars();
      return;
    }
    if (findModule(id)) openPageWindow(id);
    else openIdeNodeWindow(id);
  }

  function openIdeNodeWindow(nodeId) {
    const st = (window.BP_UML_STUDIO && window.BP_UML_STUDIO.getState) ? window.BP_UML_STUDIO.getState() : { nodes: [], edges: [] };
    const node = (st.nodes || []).find(function (n) { return n.id === nodeId; }) || (st.nodes && st.nodes[0]);
    if (!node) return;
    const layer = ensureWindowLayer();
    const existing = layer.querySelector('.st-page-win[data-win-id="node:' + node.id + '"]');
    if (existing) {
      existing.classList.remove('minimized');
      existing.style.zIndex = ++hubState.winZ;
      layer.appendChild(existing);
      syncWindowBars();
      return;
    }
    const outEdges = (st.edges || []).filter(function (e) { return e.from === node.id; });
    const win = document.createElement('section');
    win.className = 'st-page-win';
    win.style.width = '420px';
    win.style.height = 'auto';
    win.dataset.winId = 'node:' + node.id;
    win.dataset.winLabel = (node.title || node.id).slice(0, 18);
    const cx = 260 + (hubState.winOffset % 5) * 44;
    const cy = 110 + (hubState.winOffset % 5) * 34;
    hubState.winOffset += 1;
    win.style.left = Math.min(cx, Math.max(16, window.innerWidth - 440)) + 'px';
    win.style.top = Math.min(cy, Math.max(44, window.innerHeight - 300)) + 'px';
    win.style.zIndex = ++hubState.winZ;

    win.innerHTML = [
      '<div class="st-win-head">',
      '  <span>' + escHtml(node.title || node.id) + '</span>',
      '  <div class="st-win-actions">',
      '    <button type="button" class="st-win-btn" data-win-min title="Minimize">_</button>',
      '    <button type="button" class="st-win-btn" data-win-close title="Close">×</button>',
      '  </div>',
      '</div>',
      '<div class="st-win-body">',
      '  <div class="st-win-content" style="padding:14px;display:flex;flex-direction:column;gap:8px;">',
      '    <div style="font-family:var(--gb-font-mono);font-size:11px;color:#B4C5FF;">' + escHtml(node.layer || 'layer') + ' · ' + escHtml(node.file || 'no file') + '</div>',
      '    <p style="margin:0;font-size:12.5px;color:#C3C6D7;line-height:1.5;">' + escHtml(node.summary || 'No description.') + '</p>',
      (node.file && /\.canvas$/i.test(node.file) ? '    <button type="button" class="st-primary-btn" style="justify-content:center;" data-node-open-fp>🗺️ Open in Freeplan Window</button>' : ''),
      '  </div>',
      '  <div class="st-win-footer">',
      '    <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">',
      '      <span style="color:#8D90A0;">CASCADE NEXT:</span>',
      (outEdges.length
        ? outEdges.map(function (e) { return '<button type="button" class="gh-jump-btn" data-next-node="' + escHtml(e.to) + '">+ ' + escHtml(e.to) + '</button>'; }).join('')
        : '<span style="color:#8D90A0;">End node</span>'),
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    win.addEventListener('mousedown', function () { win.style.zIndex = ++hubState.winZ; });
    win.querySelector('[data-win-min]').addEventListener('click', function () { win.classList.toggle('minimized'); syncWindowBars(); });
    win.querySelector('[data-win-close]').addEventListener('click', function () { win.remove(); syncWindowBars(); });
    const fpBtn = win.querySelector('[data-node-open-fp]');
    if (fpBtn) {
      fpBtn.addEventListener('click', function () {
        openPageWindow('p11');
        if (window.ObsidianFreeplan) setTimeout(function () { window.ObsidianFreeplan.openCanvas(node.file); }, 250);
      });
    }
    win.querySelectorAll('[data-next-node]').forEach(function (b) {
      b.addEventListener('click', function () { openIdeNodeWindow(b.dataset.nextNode); });
    });

    const head = win.querySelector('.st-win-head');
    head.addEventListener('mousedown', function (e) {
      if (e.target.closest('button')) return;
      const sx = e.clientX - win.offsetLeft;
      const sy = e.clientY - win.offsetTop;
      function onMove(ev) { win.style.left = Math.max(0, ev.clientX - sx) + 'px'; win.style.top = Math.max(34, ev.clientY - sy) + 'px'; }
      function onUp() { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });

    attachWindowResizer(win);
    layer.appendChild(win);
    syncWindowBars();
  }

  function attachWindowResizer(win) {
    if (!win || win.querySelector('.st-win-resizer')) return;
    const grip = document.createElement('div');
    grip.className = 'st-win-resizer';
    grip.title = 'Drag to resize window';
    grip.addEventListener('pointerdown', function (e) {
      if (win.classList.contains('maximized') || win.classList.contains('minimized')) return;
      e.preventDefault();
      e.stopPropagation();
      win.style.zIndex = ++hubState.winZ;
      win.classList.add('resizing');
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = win.offsetWidth;
      const startH = win.offsetHeight;
      function onMove(ev) {
        const maxW = Math.max(320, window.innerWidth - win.offsetLeft - 8);
        const maxH = Math.max(220, window.innerHeight - win.offsetTop - 8);
        const nextW = Math.max(320, Math.min(maxW, startW + (ev.clientX - startX)));
        const nextH = Math.max(220, Math.min(maxH, startH + (ev.clientY - startY)));
        win.style.width = nextW + 'px';
        win.style.height = nextH + 'px';
      }
      function onUp() {
        win.classList.remove('resizing');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      }
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });
    win.appendChild(grip);
  }

  const WINDOW_MAP = {
    p01: { overlayId: 'mermaidImportOverlay', triggerId: 'btnImportMermaid' },
    p02: { iframeUrl: '/?embed=canvas' },
    p03: { overlayId: 'unifiedCrudDrawer', triggerId: 'btnUnifiedSearch' },
    p04: { overlayId: 'bpTreeOverlay', triggerId: 'btnToggleTree' },
    p05: { overlayId: 'uiBuilderOverlay', triggerId: 'btnUiBuilder' },
    p06: { overlayId: 'apiManagerOverlay', triggerId: 'btnApiManager' },
    p07: { overlayId: 'secSkillsOverlay', triggerId: 'btnSecSkills' },
    p08: { overlayId: 'validateOverlay', triggerId: 'btnValidateBp' },
    p09: { overlayId: 'priorityCrudOverlay', triggerId: 'btnPriorityCrud' },
    p10: { overlayId: 'docReaderOverlay', triggerId: 'btnDocReader' },
    p11: { overlayId: 'obsidianFreeplanWrap', freeplan: true },
    p12: { overlayId: 'compileResultOverlay', triggerId: 'btnCompile' }
  };

  function restoreWindowModule(win) {
    if (!win || !win._mountedEl) return;
    const el = win._mountedEl;
    el.classList.remove('st-win-embedded');
    el.classList.remove('open');
    if (el.id === 'obsidianFreeplanWrap' || el.id === 'unifiedCrudDrawer') {
      el.hidden = true;
    }
    if (win._origParent) {
      if (win._origNext && win._origNext.parentNode === win._origParent) {
        win._origParent.insertBefore(el, win._origNext);
      } else {
        win._origParent.appendChild(el);
      }
    }
    win._mountedEl = null;
  }

  function closeAllWindows() {
    const layer = ensureWindowLayer();
    Array.from(layer.querySelectorAll('.st-page-win')).forEach(function (w) {
      restoreWindowModule(w);
      w.remove();
    });
    syncWindowBars();
  }

  function openPageWindow(id) {
    const mod = findModule(id);
    if (!mod) return;
    const layer = ensureWindowLayer();
    const existing = layer.querySelector('.st-page-win[data-win-id="' + id + '"]');
    if (existing) {
      existing.classList.remove('minimized');
      existing.style.zIndex = ++hubState.winZ;
      layer.appendChild(existing);
      syncWindowBars();
      return;
    }

    const win = document.createElement('section');
    win.className = 'st-page-win';
    win.dataset.winId = id;
    win.dataset.winLabel = mod.num + ' ' + mod.short;
    const cx = 70 + (hubState.winOffset % 5) * 48;
    const cy = 62 + (hubState.winOffset % 5) * 36;
    hubState.winOffset += 1;
    win.style.left = Math.min(cx, Math.max(12, window.innerWidth - 680)) + 'px';
    win.style.top = Math.min(cy, Math.max(40, window.innerHeight - 510)) + 'px';
    win.style.zIndex = ++hubState.winZ;

    win.innerHTML = [
      '<div class="st-win-head">',
      '  <span>[' + mod.num + '] ' + mod.title + '</span>',
      '  <div class="st-win-actions">',
      '    <button type="button" class="st-win-btn" data-win-min title="Minimize">_</button>',
      '    <button type="button" class="st-win-btn" data-win-max title="Maximize / Restore">□</button>',
      '    <button type="button" class="st-win-btn" data-win-close title="Close">×</button>',
      '  </div>',
      '</div>',
      '<div class="st-win-body">',
      '  <div class="st-win-content"></div>',
      '  <div class="st-win-footer">',
      '    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">',
      '      <span style="color:#8D90A0;">NEXT WINDOW:</span>',
      (mod.outIds.length
        ? mod.outIds.map(function (oid) { return '<button type="button" class="gh-jump-btn" data-win-next="' + oid + '">+ ' + oid.toUpperCase() + '</button>'; }).join('')
        : '<span style="color:#8D90A0;">—</span>'),
      '    </div>',
      '    <button type="button" class="gh-jump-btn" data-win-full>⤢ Full Page</button>',
      '  </div>',
      '</div>'
    ].join('\n');

    const contentHost = win.querySelector('.st-win-content');
    const spec = WINDOW_MAP[id] || (mod.action === 'freeplan' ? WINDOW_MAP.p11 : mod.action && mod.action.includes('btnValidateBp') ? WINDOW_MAP.p08 : mod.action && mod.action.includes('btnSecSkills') ? WINDOW_MAP.p07 : null);

    if (spec && spec.iframeUrl) {
      const ifr = document.createElement('iframe');
      ifr.className = 'st-win-iframe';
      ifr.src = spec.iframeUrl;
      ifr.title = mod.title;
      contentHost.appendChild(ifr);
    } else if (spec && spec.overlayId) {
      if (spec.freeplan && window.ObsidianFreeplan) {
        if (window.ObsidianFreeplan.init) window.ObsidianFreeplan.init();
      } else if (spec.triggerId) {
        const trig = document.getElementById(spec.triggerId);
        if (trig) trig.click();
      }
      const realEl = document.getElementById(spec.overlayId);
      if (realEl) {
        win._mountedEl = realEl;
        win._origParent = realEl.parentNode;
        win._origNext = realEl.nextSibling;
        realEl.hidden = false;
        realEl.classList.add('open', 'st-win-embedded');
        contentHost.appendChild(realEl);
        if (spec.freeplan && window.ObsidianFreeplan) {
          window.ObsidianFreeplan.loadVault();
        }
      } else {
        contentHost.innerHTML = '<div style="padding:14px;color:#C3C6D7;">' + mod.desc + '</div>';
      }
    } else {
      contentHost.innerHTML = '<div style="padding:14px;color:#C3C6D7;">' + mod.desc + '</div>';
    }

    win.addEventListener('mousedown', function () { win.style.zIndex = ++hubState.winZ; });
    win.querySelector('[data-win-min]').addEventListener('click', function () { win.classList.toggle('minimized'); syncWindowBars(); });
    win.querySelector('[data-win-max]').addEventListener('click', function () {
      win.classList.remove('minimized');
      win.classList.toggle('maximized');
    });
    win.querySelector('[data-win-close]').addEventListener('click', function () {
      restoreWindowModule(win);
      win.remove();
      syncWindowBars();
    });
    win.querySelector('[data-win-full]').addEventListener('click', function () {
      restoreWindowModule(win);
      win.remove();
      syncWindowBars();
      runAction(mod.action);
    });
    win.querySelectorAll('[data-win-next]').forEach(function (b) {
      b.addEventListener('click', function () { openPageWindow(b.dataset.winNext); });
    });

    const head = win.querySelector('.st-win-head');
    head.addEventListener('mousedown', function (e) {
      if (e.target.closest('button') || win.classList.contains('maximized')) return;
      const sx = e.clientX - win.offsetLeft;
      const sy = e.clientY - win.offsetTop;
      function onMove(ev) {
        win.style.left = Math.max(0, ev.clientX - sx) + 'px';
        win.style.top = Math.max(34, ev.clientY - sy) + 'px';
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });

    attachWindowResizer(win);
    layer.appendChild(win);
    syncWindowBars();
  }

  // === SVG Flow Connectors Across Grid Hub Cards ===
  function drawConnectors() {
    if (!hubState.open) return;
    const svg = document.getElementById('ghConnectorSvg');
    const wrap = document.getElementById('ghMainWrap');
    if (!svg || !wrap) return;
    const wrapRect = wrap.getBoundingClientRect();
    if (!wrapRect.width || !wrapRect.height) return;

    svg.setAttribute('viewBox', '0 0 ' + wrapRect.width + ' ' + wrapRect.height);
    svg.innerHTML =
      '<defs>' +
      '<marker id="ghArrowMuted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#434655"/></marker>' +
      '<marker id="ghArrowIn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#10B981"/></marker>' +
      '<marker id="ghArrowOut" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8"/></marker>' +
      '</defs>';

    let edgeIdx = 0;
    modules.forEach(function (m) {
      m.outIds.forEach(function (toId) {
        edgeIdx++;
        const isOut = hubState.selectedId && m.id === hubState.selectedId;
        const isIn = hubState.selectedId && toId === hubState.selectedId;
        if (hubState.selectedId && !isOut && !isIn) return;

        const elA = wrap.querySelector('.gh-card[data-id="' + m.id + '"]');
        const elB = wrap.querySelector('.gh-card[data-id="' + toId + '"]');
        if (!elA || !elB) return;

        const ra = elA.getBoundingClientRect();
        const rb = elB.getBoundingClientRect();
        const ax = ra.left - wrapRect.left + ra.width / 2;
        const ay = ra.top - wrapRect.top + ra.height / 2;
        const bx = rb.left - wrapRect.left + rb.width / 2;
        const by = rb.top - wrapRect.top + rb.height / 2;

        let x1 = ax, y1 = ay, x2 = bx, y2 = by;
        if (Math.abs(by - ay) < 60) {
          x1 = bx > ax ? (ra.right - wrapRect.left) : (ra.left - wrapRect.left);
          x2 = bx > ax ? (rb.left - wrapRect.left) : (rb.right - wrapRect.left);
        } else if (by > ay) {
          y1 = ra.bottom - wrapRect.top;
          y2 = rb.top - wrapRect.top;
        } else {
          y1 = ra.top - wrapRect.top;
          y2 = rb.bottom - wrapRect.top;
        }

        const off = ((edgeIdx % 3) - 1) * 14;
        const cx1 = (x1 + x2) / 2 + off;
        const cy1 = y1 + (y2 - y1) * 0.25;
        const cx2 = (x1 + x2) / 2 - off;
        const cy2 = y1 + (y2 - y1) * 0.75;

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' C ' + cx1 + ' ' + cy1 + ', ' + cx2 + ' ' + cy2 + ', ' + x2 + ' ' + y2);
        path.setAttribute('fill', 'none');
        if (isOut) {
          path.setAttribute('stroke', '#38BDF8');
          path.setAttribute('stroke-width', '2.4');
          path.setAttribute('marker-end', 'url(#ghArrowOut)');
        } else if (isIn) {
          path.setAttribute('stroke', '#10B981');
          path.setAttribute('stroke-width', '2.4');
          path.setAttribute('marker-end', 'url(#ghArrowIn)');
        } else {
          path.setAttribute('stroke', '#434655');
          path.setAttribute('stroke-width', '1.3');
          path.setAttribute('stroke-dasharray', '5,4');
          path.setAttribute('marker-end', 'url(#ghArrowMuted)');
        }
        svg.appendChild(path);
      });
    });
  }

  function selectModule(id) {
    hubState.selectedId = id;
    renderAll();
  }

  function buildHub() {
    if (document.getElementById('gridHubOverlay')) return;
    const overlay = document.createElement('section');
    overlay.id = 'gridHubOverlay';
    overlay.innerHTML = [
      '<div class="gh-container">',
      '  <div class="gh-top-region">',
      '    <div class="gh-head">',
      '      <div>',
      '        <h1>Module Switcher Hub</h1>',
      '        <p>12 workspace modules in the Greepless architecture. Single-click to inspect links, double-click to open in a window, right-click to attach nodes or comments.</p>',
      '      </div>',
      '      <div class="gh-controls">',
      '        <div class="gh-search-wrap" role="search">',
      '          <input type="search" id="ghSearchInput" class="gh-search" placeholder="Search modules or tools..." aria-label="Search modules">',
      '          <span class="material-symbols-outlined gh-search-ico" aria-hidden="true">search</span>',
      '        </div>',
      '        <div id="ghTabs" class="gh-tabs" role="tablist" aria-label="Layer groups">',
      '          <button type="button" class="gh-tab active" data-filter="all">All (12)</button>',
      '          <button type="button" class="gh-tab" data-filter="core">Core (4)</button>',
      '          <button type="button" class="gh-tab" data-filter="eng">Engineering (4)</button>',
      '          <button type="button" class="gh-tab" data-filter="ai">Knowledge &amp; AI (4)</button>',
      '        </div>',
      '      </div>',
      '    </div>',
      '    <nav class="gh-menubar" id="ghPageMenubar" style="margin-top:14px;">',
      '      <div class="gh-menubar-row">',
      '        <div class="gh-menubar-group" id="ghMenubarPages"></div>',
      '        <button type="button" class="st-dock-btn" id="ghBtnHideMenubar">Hide Menu</button>',
      '      </div>',
      '      <div class="gh-menubar-row sub">',
      '        <div class="gh-menubar-group">',
      '          <span class="gh-menubar-lbl">Attach Node:</span>',
      '          <button type="button" class="gh-attach-btn" data-attach="test">+ Test Node</button>',
      '          <button type="button" class="gh-attach-btn" data-attach="security">+ Security Node</button>',
      '          <button type="button" class="gh-attach-btn" data-attach="freeplan">+ Freeplan Node</button>',
      '        </div>',
      '        <span style="font-family:var(--gb-font-mono);font-size:10.5px;color:#8D90A0;">Right-click any card to attach a node or add a comment directly</span>',
      '      </div>',
      '    </nav>',
      '    <div class="gh-menubar-collapsed" id="ghMenubarCollapsed" style="margin-top:10px;">',
      '      <button type="button" class="st-dock-btn" id="ghBtnShowMenubar">☰ Show Page Switcher Menu</button>',
      '    </div>',
      '  </div>',
      '  <div class="gh-selection-bar">',
      '    <span id="ghSelectionText"></span>',
      '    <div style="display:flex;gap:6px;">',
      '      <button type="button" class="st-dock-btn" id="ghBtnShowAllLinks">All Links</button>',
      '      <button type="button" class="st-dock-btn" id="ghBtnClearSel">Clear Selection (Esc)</button>',
      '    </div>',
      '  </div>',
      '  <div class="gh-workspace">',
      '    <aside class="gh-side-panel" id="ghPanelLeft">',
      '      <div class="gh-side-head"><span>LEFT · PAGE TREE</span><button type="button" class="st-win-btn" id="ghCloseLeft">×</button></div>',
      '      <div class="gh-side-body" id="ghLeftNav"></div>',
      '    </aside>',
      '    <div class="gh-main-wrap" id="ghMainWrap">',
      '      <svg id="ghConnectorSvg"></svg>',
      '      <div class="gh-rows" id="ghRows"></div>',
      '    </div>',
      '    <aside class="gh-side-panel" id="ghPanelRight">',
      '      <div class="gh-side-head"><span>RIGHT · DETAILS &amp; WINDOW</span><button type="button" class="st-win-btn" id="ghCloseRight">×</button></div>',
      '      <div class="gh-side-body" id="ghRightDetail"></div>',
      '    </aside>',
      '  </div>',
      '  <footer class="gh-bottom-panel" id="ghPanelBottom">',
      '    <div><strong>BOTTOM PANEL · OPEN WINDOWS:</strong> <span id="ghBottomWindowsStrip" style="margin-left:8px;color:#8D90A0;">No open windows yet (double-click a card or press [O])</span></div>',
      '    <div style="display:flex;gap:8px;align-items:center;">',
      '      <span style="color:#8D90A0;">Shortcuts: [U] Top · [L] Left · [R] Right · [B] Bottom · [F] Zen</span>',
      '      <button type="button" class="st-dock-btn" id="ghCloseBottom">Hide Bottom</button>',
      '    </div>',
      '  </footer>',
      '</div>'
    ].join('\n');

    const header = document.getElementById('stitchAppHeader');
    if (header && header.nextSibling) document.body.insertBefore(overlay, header.nextSibling);
    else document.body.appendChild(overlay);

    document.getElementById('ghSearchInput').addEventListener('input', function () {
      hubState.query = this.value || '';
      renderAll();
    });
    document.getElementById('ghTabs').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      hubState.filter = btn.dataset.filter;
      this.querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b === btn); });
      renderAll();
    });
    document.getElementById('ghBtnHideMenubar').addEventListener('click', function () {
      document.getElementById('ghPageMenubar').classList.add('hidden');
      document.getElementById('ghMenubarCollapsed').classList.add('visible');
      requestAnimationFrame(drawConnectors);
    });
    document.getElementById('ghBtnShowMenubar').addEventListener('click', function () {
      document.getElementById('ghPageMenubar').classList.remove('hidden');
      document.getElementById('ghMenubarCollapsed').classList.remove('visible');
      requestAnimationFrame(drawConnectors);
    });
    overlay.querySelectorAll('[data-attach]').forEach(function (b) {
      b.addEventListener('click', function () { attachModuleNode(b.dataset.attach, hubState.selectedId || 'p02'); });
    });
    document.getElementById('ghBtnShowAllLinks').addEventListener('click', function () { selectModule(null); });
    document.getElementById('ghBtnClearSel').addEventListener('click', function () { selectModule(null); });
    document.getElementById('ghCloseLeft').addEventListener('click', function () { togglePanel('left', false); });
    document.getElementById('ghCloseRight').addEventListener('click', function () { togglePanel('right', false); });
    document.getElementById('ghCloseBottom').addEventListener('click', function () { togglePanel('bottom', false); });
  }

  function renderAll() {
    const rowsEl = document.getElementById('ghRows');
    const menuEl = document.getElementById('ghMenubarPages');
    const leftEl = document.getElementById('ghLeftNav');
    const rightEl = document.getElementById('ghRightDetail');
    const selEl = document.getElementById('ghSelectionText');
    if (!rowsEl) return;

    const stats = getLiveStats();
    const badge = document.getElementById('stStatusBadge');
    if (badge) badge.textContent = stats.pill;

    // 1. Page transition menubar pills
    menuEl.innerHTML = '<span class="gh-menubar-lbl">Page Switcher:</span>' +
      modules.map(function (m) {
        return '<button type="button" class="gh-jump-btn' + (hubState.selectedId === m.id ? ' active' : '') + '" data-jump-m="' + m.id + '">' + m.num + ' ' + m.short + '</button>';
      }).join('');
    menuEl.querySelectorAll('[data-jump-m]').forEach(function (b) {
      b.addEventListener('click', function () { selectModule(b.dataset.jumpM); });
    });

    // 2. Left Page Tree
    leftEl.innerHTML = '';
    modules.forEach(function (m) {
      const row = document.createElement('div');
      row.className = 'gh-side-item' + (hubState.selectedId === m.id ? ' active' : '');
      row.innerHTML = '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + m.num + ' ' + m.short + '</span><button type="button" class="st-win-btn" data-swin="' + m.id + '" title="Open in Window">↗</button>';
      row.addEventListener('click', function (e) {
        if (e.target.dataset.swin) { openPageWindow(e.target.dataset.swin); return; }
        selectModule(m.id);
      });
      leftEl.appendChild(row);
    });

    // 3. Selection bar & Right Detail Inspector
    const activeMod = hubState.selectedId ? findModule(hubState.selectedId) : null;
    if (!activeMod) {
      selEl.innerHTML = 'Shortcuts: <strong>[U/L/R/B/F]</strong> Panels · <strong>[O / Double-Click]</strong> Open in Window · <strong>[1–9 / Arrows]</strong> Select · <strong>[Ctrl+K]</strong> Global CRUD · <strong>[Right-Click]</strong> Node/Comment';
      rightEl.innerHTML = '<div style="color:#8D90A0;line-height:1.5;">Single-click a module card to view links, double-click to open in a window, or right-click to attach a node/comment.</div>';
    } else {
      const nextNames = activeMod.outIds.map(function (oid) {
        const om = findModule(oid);
        return om ? om.short : oid;
      });
      selEl.innerHTML = 'Selected: <strong>[' + activeMod.num + '] ' + activeMod.title + '</strong> | In: <strong>' + activeMod.inIds.length + '</strong> · Out: <strong>' + activeMod.outIds.length + '</strong> | Next: <strong>' + (nextNames.join(', ') || 'Final Output') + '</strong>';
      rightEl.innerHTML = [
        '<div style="font-family:var(--gb-font-mono);font-weight:700;color:#B4C5FF;">[' + activeMod.num + '] ' + activeMod.title + '</div>',
        '<div style="font-size:11.5px;color:#C3C6D7;">' + activeMod.desc + '</div>',
        '<button type="button" class="st-primary-btn" style="justify-content:center;" id="ghRightRunBtn">⚡ Open Module</button>',
        '<button type="button" class="st-dock-btn" style="width:100%;" id="ghRightWinBtn">🪟 Open in Window [O]</button>',
        '<div class="gh-menubar-lbl" style="margin-top:6px;">OPEN NEXT PAGE IN WINDOW:</div>',
        '<div style="display:flex;flex-wrap:wrap;gap:4px;">' +
          (activeMod.outIds.map(function (oid) { return '<button type="button" class="gh-jump-btn" data-rwin="' + oid + '">-&gt; ' + oid.toUpperCase() + '</button>'; }).join('') || '<span style="color:#8D90A0;">None</span>') +
        '</div>'
      ].join('\n');
      rightEl.querySelector('#ghRightRunBtn').addEventListener('click', function () { runAction(activeMod.action); });
      rightEl.querySelector('#ghRightWinBtn').addEventListener('click', function () { openPageWindow(activeMod.id); });
      rightEl.querySelectorAll('[data-rwin]').forEach(function (b) {
        b.addEventListener('click', function () { openPageWindow(b.dataset.rwin); });
      });
    }

    // 4. Filter & Render Rows 1..4
    const q = hubState.query.trim().toLowerCase();
    const visible = modules.filter(function (m) {
      if (hubState.filter !== 'all' && m.group !== hubState.filter) return false;
      if (!q) return true;
      return (m.title + ' ' + m.desc + ' ' + m.tag + ' ' + m.meta + ' ' + m.bullets.join(' ')).toLowerCase().indexOf(q) !== -1;
    });

    const rowDefs = [
      { row: 1, label: 'Row 1 — Core Design, Shortcuts & Structure' },
      { row: 2, label: 'Row 2 — Layers, Local AI & Audit Modules' },
      { row: 3, label: 'Row 3 — Prioritization, Knowledge Base & AI Compile' },
      { row: 4, label: 'Row 4 — Attached Module Nodes (Test · Security · Freeplan)' }
    ];

    rowsEl.innerHTML = '';
    rowDefs.forEach(function (rd) {
      const items = visible.filter(function (m) { return m.row === rd.row; });
      if (!items.length) return;
      const sec = document.createElement('section');
      sec.innerHTML = '<div class="gh-row-label">' + rd.label + '</div><div class="gh-grid"></div>';
      const grid = sec.querySelector('.gh-grid');

      items.forEach(function (m) {
        const card = document.createElement('article');
        let cls = 'gh-card' + (m.featured ? ' featured' : '');
        if (activeMod) {
          if (m.id === activeMod.id) cls += ' selected';
          else if (activeMod.inIds.indexOf(m.id) !== -1) cls += ' connected-in';
          else if (activeMod.outIds.indexOf(m.id) !== -1) cls += ' connected-out';
          else cls += ' dimmed';
        }
        card.className = cls;
        card.dataset.id = m.id;
        const metaText = m.id === 'p02' ? stats.canvasMeta : m.meta;

        const commentsHtml = m.comments.length
          ? '<div class="gh-card-comments">' + m.comments.map(function (c) { return '<div>💬 [' + escHtml(c.priority) + '] ' + escHtml(c.text) + '</div>'; }).join('') + '</div>'
          : '';

        card.innerHTML = [
          '<div>',
          '  <div class="gh-card-top">',
          '    <span class="gh-card-tag gh-tone-' + m.tone + '"><span class="material-symbols-outlined">' + m.icon + '</span><span>' + m.tag + '</span></span>',
          '    <span class="gh-card-meta' + (m.metaTone ? (' ' + m.metaTone) : '') + '">' + metaText + '</span>',
          '  </div>',
          '  <h2>' + m.title + '</h2>',
          '  <p>' + m.desc + '</p>',
          '</div>',
          commentsHtml,
          '<div class="gh-card-links">' +
            (m.inIds.length ? '<span class="gh-chip in">&lt;- ' + m.inIds.map(function (x) { return x.slice(1); }).join(', ') + '</span>' : '') +
            (m.outIds.length ? '<span class="gh-chip out">-&gt; ' + m.outIds.map(function (x) { return x.slice(1); }).join(', ') + '</span>' : '') +
          '</div>',
          '<div class="gh-card-foot">',
          '  <button type="button" class="gh-jump-btn" data-open-mod="' + m.id + '">⚡ Open</button>',
          '  <button type="button" class="gh-jump-btn" data-open-win="' + m.id + '">🪟 Window</button>',
          '</div>'
        ].join('\n');

        card.addEventListener('click', function (e) {
          closeCtxMenu();
          if (e.target.dataset.openMod) { runAction(m.action); return; }
          if (e.target.dataset.openWin) { openPageWindow(m.id); return; }
          selectModule(hubState.selectedId === m.id ? null : m.id);
        });
        card.addEventListener('dblclick', function () { openPageWindow(m.id); });
        card.addEventListener('contextmenu', function (e) {
          e.preventDefault();
          selectModule(m.id);
          openContextInspector(m, e.clientX, e.clientY);
        });
        grid.appendChild(card);
      });
      rowsEl.appendChild(sec);
    });

    requestAnimationFrame(drawConnectors);
  }

  const GridHub = {
    open: function () {
      buildHub();
      if (window.ObsidianFreeplan && window.ObsidianFreeplan.isActive()) {
        window.ObsidianFreeplan.toggleMode(false);
      }
      hubState.open = true;
      const ov = document.getElementById('gridHubOverlay');
      if (ov) ov.hidden = false;
      updateNavHighlight();
      renderAll();
    },
    close: function () {
      closeCtxMenu();
      hubState.open = false;
      const ov = document.getElementById('gridHubOverlay');
      if (ov) ov.hidden = true;
      updateNavHighlight();
    },
    toggle: function () {
      if (hubState.open) this.close();
      else this.open();
    },
    openWindow: openPageWindow,
    togglePanel: togglePanel,
    toggleZen: toggleZen
  };

  function init() {
    buildDockbar();
    buildHub();

    const navHub = document.getElementById('stNavHub');
    const navCanvas = document.getElementById('stNavCanvas');
    const compileBtn = document.getElementById('stCompileBtn');
    const legacyHubBtn = document.getElementById('btnGridHub');

    if (navHub) navHub.addEventListener('click', function () {
      if (hubState.open) return;
      if (window.GreeplessSplash && window.GreeplessSplash.playTransition) {
        window.GreeplessSplash.playTransition('Grid Hub', function () { GridHub.open(); });
      } else {
        GridHub.open();
      }
    });
    if (navCanvas) navCanvas.addEventListener('click', function () {
      const isCurrentlyFreeplan = !!(window.ObsidianFreeplan && window.ObsidianFreeplan.isActive());
      if (!hubState.open && !isCurrentlyFreeplan) return;
      runAction('canvas');
    });
    if (compileBtn) compileBtn.addEventListener('click', function () { runAction('canvas+click:#btnCompile'); });
    if (legacyHubBtn) legacyHubBtn.addEventListener('click', function () { GridHub.open(); });

    // Stitch 02 Main Architecture Canvas floating toolbar + right 3-tabs + I/O Only
    const stAddNode = document.getElementById('stBtnAddNode');
    const stAreaBtn = document.getElementById('stBtnAreaComment');
    const stIoBtn = document.getElementById('stBtnIoOnly');
    const stSelPill = document.getElementById('stSelectedPill');
    let ioOnly = false;
    let lastSelectedNodeId = null;

    function applyIoFocus() {
      const st = (window.BP_UML_STUDIO && window.BP_UML_STUDIO.getState) ? window.BP_UML_STUDIO.getState() : { nodes: [], edges: [] };
      const nodeEls = document.querySelectorAll('.bp-node');
      if (!ioOnly || !lastSelectedNodeId) {
        nodeEls.forEach(function (el) { el.classList.remove('st-io-dimmed'); });
        return;
      }
      const related = new Set([lastSelectedNodeId]);
      (st.edges || []).forEach(function (e) {
        if (e.from === lastSelectedNodeId) related.add(e.to);
        if (e.to === lastSelectedNodeId) related.add(e.from);
      });
      nodeEls.forEach(function (el) {
        const nid = el.getAttribute('data-node-id') || el.getAttribute('data-id') || '';
        el.classList.toggle('st-io-dimmed', !related.has(nid));
      });
    }

    function syncSelectedPill() {
      const sel = document.querySelector('.bp-node.selected');
      if (sel) {
        const nid = sel.getAttribute('data-node-id') || sel.getAttribute('data-id') || '';
        const st = (window.BP_UML_STUDIO && window.BP_UML_STUDIO.getState) ? window.BP_UML_STUDIO.getState() : { nodes: [] };
        const nObj = (st.nodes || []).find(function (x) { return x.id === nid; });
        lastSelectedNodeId = nid;
        if (stSelPill) stSelPill.textContent = 'Selected: ' + ((nObj && (nObj.title || nObj.label)) || nid);
        applyIoFocus();
      }
    }

    // Inline Selected Area & Add Comment Panel (#stAreaCommentPanel)
    const areaPanel = document.getElementById('stAreaCommentPanel');
    let areaPrio = 'P0';
    if (areaPanel) {
      document.getElementById('stCloseAreaPanel').addEventListener('click', function () { areaPanel.hidden = true; });
      document.getElementById('stAreaDrawBoxBtn').addEventListener('click', function () {
        areaPanel.hidden = true;
        const b = document.getElementById('btnDrawRegion');
        if (b) b.click();
      });
      document.getElementById('stAreaPrioGroup').addEventListener('click', function (e) {
        const b = e.target.closest('button[data-aprio]');
        if (!b) return;
        areaPrio = b.dataset.aprio;
        this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('active', x === b); });
      });
      document.getElementById('stSaveAreaComment').addEventListener('click', function () {
        const inp = document.getElementById('stAreaCommentInput');
        const txt = (inp.value || '').trim();
        if (!txt || !window.BP_UML_STUDIO) return;
        const cur = window.BP_UML_STUDIO.getState();
        const targetNode = lastSelectedNodeId ? (cur.nodes || []).find(function (n) { return n.id === lastSelectedNodeId; }) : null;
        cur.regions = cur.regions || [];
        cur.regions.push({
          id: 'REG_AREA_' + String(Date.now()).slice(-4),
          title: txt.slice(0, 38),
          priority: areaPrio,
          order: cur.regions.length + 1,
          included: true,
          mode: 'fix',
          x: targetNode ? Math.max(10, targetNode.x - 16) : 160,
          y: targetNode ? Math.max(10, targetNode.y - 16) : 160,
          w: 260,
          h: 150,
          targetNodeIds: targetNode ? [targetNode.id] : [],
          comment: txt,
          attachments: []
        });
        window.BP_UML_STUDIO.setState(cur);
        inp.value = '';
        areaPanel.hidden = true;
      });
    }

    if (stAddNode) stAddNode.addEventListener('click', function () { const b = document.getElementById('btnAddNode'); if (b) b.click(); });
    if (stAreaBtn) stAreaBtn.addEventListener('click', function () {
      if (areaPanel) {
        areaPanel.hidden = !areaPanel.hidden;
        if (!areaPanel.hidden) {
          const inp = document.getElementById('stAreaCommentInput');
          if (inp) setTimeout(function () { inp.focus(); }, 20);
        }
      } else {
        const b = document.getElementById('btnDrawRegion');
        if (b) b.click();
      }
    });
    if (stIoBtn) stIoBtn.addEventListener('click', function () {
      ioOnly = !ioOnly;
      stIoBtn.classList.toggle('active', ioOnly);
      syncSelectedPill();
      applyIoFocus();
    });

    const rTabs = document.getElementById('stRightTabs');
    if (rTabs) {
      rTabs.addEventListener('click', function (e) {
        const btn = e.target.closest('button[data-rtab]');
        if (!btn) return;
        const tab = btn.dataset.rtab;
        rTabs.querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b === btn); });
        ['node', 'mermaid', 'ai'].forEach(function (t) {
          const pane = document.getElementById('stPane' + t.charAt(0).toUpperCase() + t.slice(1));
          if (pane) pane.hidden = tab !== t;
        });
      });
    }

    function openCanvasContextMenu(nodeId, clientX, clientY) {
      const el = ensureCtxMenu();
      const st = (window.BP_UML_STUDIO && window.BP_UML_STUDIO.getState) ? window.BP_UML_STUDIO.getState() : { nodes: [], edges: [], regions: [] };
      const node = nodeId ? (st.nodes || []).find(function (n) { return n.id === nodeId; }) : null;
      const title = node ? (node.title || node.label || node.id) : 'Main Architecture Canvas';
      const sub = node ? ((node.layer || 'layer') + ' · ' + (node.file || 'no file')) : 'Empty canvas area — quick-add a node or comment';

      const inEdges = node ? (st.edges || []).filter(function (e) { return e.to === node.id; }) : [];
      const outEdges = node ? (st.edges || []).filter(function (e) { return e.from === node.id; }) : [];
      const jumpHtml = [].concat(
        inEdges.map(function (e) { return '<button type="button" class="gh-jump-btn" data-bp-jump="' + escHtml(e.from) + '">&lt;- ' + escHtml(e.from) + '</button>'; }),
        outEdges.map(function (e) { return '<button type="button" class="gh-jump-btn" style="border-color:#38BDF8;color:#38BDF8;" data-bp-jump="' + escHtml(e.to) + '">-&gt; ' + escHtml(e.to) + '</button>'; })
      ).join(' ');

      el.innerHTML = [
        '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #434655;padding-bottom:6px;margin-bottom:8px;">',
        '  <strong style="font-family:var(--gb-font-mono);color:#B4C5FF;">' + escHtml(title) + '</strong>',
        '  <button type="button" class="st-win-btn" id="bpCtxClose">Esc</button>',
        '</div>',
        '<div style="font-family:var(--gb-font-mono);font-size:10.5px;color:#94a3b8;margin-bottom:8px;">' + escHtml(sub) + '</div>',
        '<div style="border-top:1px dashed #434655;padding-top:8px;margin-bottom:8px;">',
        '  <div class="gh-menubar-lbl" style="margin-bottom:5px;">ATTACH LINKED NODE:</div>',
        '  <div style="display:flex;gap:5px;flex-wrap:wrap;">',
        '    <button type="button" class="gh-attach-btn" data-bp-attach="test">+ Test Node</button>',
        '    <button type="button" class="gh-attach-btn" data-bp-attach="security">+ Security</button>',
        '    <button type="button" class="gh-attach-btn" data-bp-attach="freeplan">+ Freeplan</button>',
        '    <button type="button" class="gh-attach-btn" data-bp-attach="custom">+ New Node</button>',
        '  </div>',
        '</div>',
        '<div style="border-top:1px dashed #434655;padding-top:8px;margin-bottom:8px;">',
        '  <div class="gh-menubar-lbl" style="margin-bottom:5px;">ADD COMMENT / TASK (P0–P3):</div>',
        '  <div style="display:flex;gap:4px;">',
        '    <select id="bpCtxPrio" class="obs-select" style="padding:3px 6px;font-size:11px;"><option>P0</option><option selected>P1</option><option>P2</option><option>P3</option></select>',
        '    <input id="bpCtxComment" class="obs-input" style="flex:1;padding:4px 8px;font-size:11.5px;" placeholder="Write a comment or task for this node...">',
        '    <button type="button" id="bpCtxAddComment" class="st-dock-btn active">Add</button>',
        '  </div>',
        '</div>',
        (node ? '<div style="border-top:1px dashed #434655;padding-top:8px;margin-bottom:8px;"><div class="gh-menubar-lbl" style="margin-bottom:5px;">CONNECTED NODES:</div><div style="display:flex;flex-wrap:wrap;gap:4px;">' + (jumpHtml || '<span style="color:#8D90A0;">No connections</span>') + '</div></div>' : ''),
        '<div style="border-top:1px dashed #434655;padding-top:8px;display:flex;gap:5px;flex-wrap:wrap;">',
        '  <button type="button" class="st-dock-btn" id="bpCtxIo">🔻 I/O Only</button>',
        '  <button type="button" class="st-dock-btn" id="bpCtxFit">⤢ Fit View</button>',
        (node && node.file && /\.canvas$/i.test(node.file) ? '<button type="button" class="st-dock-btn active" id="bpCtxOpenCanvas">🗺️ Freeplan Window</button>' : ''),
        (node ? '<button type="button" class="st-dock-btn" style="color:#fca5a5;" id="bpCtxDel">🗑️ Delete</button>' : ''),
        '</div>'
      ].join('\n');

      el.style.left = Math.min(clientX, window.innerWidth - 375) + 'px';
      el.style.top = Math.min(clientY, window.innerHeight - 360) + 'px';
      el.style.display = 'block';

      el.querySelector('#bpCtxClose').addEventListener('click', closeCtxMenu);
      el.querySelector('#bpCtxIo').addEventListener('click', function () { closeCtxMenu(); if (stIoBtn) stIoBtn.click(); });
      el.querySelector('#bpCtxFit').addEventListener('click', function () { closeCtxMenu(); const f = document.getElementById('btnFitAll'); if (f) f.click(); });

      const openC = el.querySelector('#bpCtxOpenCanvas');
      if (openC && node) {
        openC.addEventListener('click', function () {
          closeCtxMenu();
          openPageWindow('p11');
          if (window.ObsidianFreeplan) setTimeout(function () { window.ObsidianFreeplan.openCanvas(node.file); }, 250);
        });
      }

      const delBtn = el.querySelector('#bpCtxDel');
      if (delBtn && node) {
        delBtn.addEventListener('click', function () {
          closeCtxMenu();
          if (!confirm('Delete node "' + title + '"?')) return;
          const cur = window.BP_UML_STUDIO.getState();
          cur.nodes = (cur.nodes || []).filter(function (x) { return x.id !== node.id; });
          cur.edges = (cur.edges || []).filter(function (e) { return e.from !== node.id && e.to !== node.id; });
          window.BP_UML_STUDIO.setState(cur);
        });
      }

      el.querySelectorAll('[data-bp-jump]').forEach(function (b) {
        b.addEventListener('click', function () {
          closeCtxMenu();
          const targetEl = document.querySelector('.bp-node[data-node-id="' + b.dataset.bpJump + '"], .bp-node[data-id="' + b.dataset.bpJump + '"]');
          if (targetEl) { targetEl.click(); setTimeout(syncSelectedPill, 20); }
        });
      });

      el.querySelectorAll('[data-bp-attach]').forEach(function (b) {
        b.addEventListener('click', function () {
          closeCtxMenu();
          if (!window.BP_UML_STUDIO) return;
          const kind = b.dataset.bpAttach;
          const cur = window.BP_UML_STUDIO.getState();
          const map = {
            test: { title: '🧪 TEST: New Verification', layer: 'infra', color: '#22C55E', file: 'tests/' },
            security: { title: '🛡️ SECURITY: Shield Policy', layer: 'middleware', color: '#10B981', file: 'engine/architecture-guard.js' },
            freeplan: { title: '🗺️ FREEPLAN: New Canvas', layer: 'data', color: '#A855F7', file: 'architecture-plan.canvas' },
            custom: { title: 'New Component', layer: 'core', color: '#38BDF8', file: '' }
          };
          const cfg = map[kind] || map.custom;
          const newId = kind.toUpperCase() + '_' + String(Date.now()).slice(-4);
          cur.nodes.push({
            id: newId,
            title: cfg.title,
            layer: cfg.layer,
            status: 'planned',
            color: cfg.color,
            x: node ? (node.x + 280) : 220,
            y: node ? (node.y + 40) : 180,
            file: cfg.file,
            summary: 'Added from context menu.'
          });
          if (node) cur.edges.push({ from: node.id, to: newId, color: cfg.color });
          window.BP_UML_STUDIO.setState(cur);
        });
      });

      el.querySelector('#bpCtxAddComment').addEventListener('click', function () {
        const txt = (el.querySelector('#bpCtxComment').value || '').trim();
        const prio = el.querySelector('#bpCtxPrio').value;
        if (txt && window.BP_UML_STUDIO) {
          const cur = window.BP_UML_STUDIO.getState();
          cur.regions = cur.regions || [];
          cur.regions.push({
            id: 'REG_CTX_' + String(Date.now()).slice(-4),
            title: (node ? (title.slice(0, 26) + ' — ') : '') + txt.slice(0, 32),
            priority: prio,
            order: cur.regions.length + 1,
            included: true,
            mode: 'fix',
            x: node ? Math.max(10, node.x - 16) : 160,
            y: node ? Math.max(10, node.y - 16) : 160,
            w: 260,
            h: 150,
            targetNodeIds: node ? [node.id] : [],
            comment: txt,
            attachments: []
          });
          window.BP_UML_STUDIO.setState(cur);
        }
        closeCtxMenu();
      });
    }

    const canvasWrap = document.getElementById('bpCanvasWrap');
    if (canvasWrap) {
      canvasWrap.addEventListener('click', function () { setTimeout(syncSelectedPill, 20); });
      canvasWrap.addEventListener('dblclick', function (e) {
        const nodeEl = e.target.closest('.bp-node');
        if (!nodeEl) return;
        const nid = nodeEl.getAttribute('data-node-id') || nodeEl.getAttribute('data-id');
        if (nid) openIdeNodeWindow(nid);
      });
      canvasWrap.addEventListener('contextmenu', function (e) {
        if (e.target.closest('.bp-tree-overlay') || e.target.closest('.st-canvas-topbar')) return;
        e.preventDefault();
        const nodeEl = e.target.closest('.bp-node');
        const nid = nodeEl ? (nodeEl.getAttribute('data-node-id') || nodeEl.getAttribute('data-id') || '') : null;
        if (nodeEl) { nodeEl.click(); setTimeout(syncSelectedPill, 15); }
        openCanvasContextMenu(nid, e.clientX, e.clientY);
      });
    }

    document.addEventListener('click', function (e) {
      if (ctxMenu && !ctxMenu.contains(e.target) && !e.target.closest('.gh-card')) closeCtxMenu();
    });

    // Unified Input-Safe Shortcuts (U/L/R/B/F/O/1-9/Arrows/I/C/Esc)
    document.addEventListener('keydown', function (e) {
      const tag = (e.target && e.target.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) {
        if (e.key === 'Escape') closeCtxMenu();
        return;
      }
      if (window.ObsidianFreeplan && window.ObsidianFreeplan.isActive()) return;

      const k = e.key.toLowerCase();
      if (e.key === 'Escape') {
        closeCtxMenu();
        if (areaPanel) areaPanel.hidden = true;
        if (hubState.open && hubState.selectedId) selectModule(null);
        if (ioOnly) {
          ioOnly = false;
          if (stIoBtn) stIoBtn.classList.remove('active');
          applyIoFocus();
        }
        return;
      }
      if (document.querySelector('.bp-tree-overlay.open')) return;
      if (k === 'u') { togglePanel('top'); return; }
      if (k === 'l') { togglePanel('left'); return; }
      if (k === 'r') { togglePanel('right'); return; }
      if (k === 'b') { togglePanel('bottom'); return; }
      if (k === 'f') { toggleZen(); return; }
      if (k === 'o') {
        if (hubState.open) openPageWindow(hubState.selectedId || 'p02');
        else {
          const activeId = (window.BP_UML_STUDIO && window.BP_UML_STUDIO.getSelectedIds && window.BP_UML_STUDIO.getSelectedIds()[0]) || lastSelectedNodeId;
          openIdeNodeWindow(activeId);
        }
        return;
      }

      if (hubState.open) {
        if (/^[1-9]$/.test(e.key)) {
          const idx = parseInt(e.key, 10) - 1;
          if (modules[idx]) selectModule(modules[idx].id);
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const curIdx = hubState.selectedId ? modules.findIndex(function (m) { return m.id === hubState.selectedId; }) : -1;
          const delta = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
          const next = curIdx === -1 ? 0 : (curIdx + delta + modules.length) % modules.length;
          selectModule(modules[next].id);
        }
      } else {
        if (k === 'i' && stIoBtn) stIoBtn.click();
        else if (k === 'c' && stAreaBtn) stAreaBtn.click();
      }
    });

    window.addEventListener('resize', drawConnectors);
    const isEmbedCanvas = window.location.search.indexOf('embed=canvas') !== -1;
    if (isEmbedCanvas) {
      document.body.classList.add('st-embed-mode');
      GridHub.close();
    } else {
      // Open directly on Stitch 02 Main Architecture Canvas (Grid Hub 1-click in header)
      GridHub.close();
      setTimeout(function () {
        const stats = getLiveStats();
        const badge = document.getElementById('stStatusBadge');
        const shieldNum = document.getElementById('stShieldCount');
        const sumSub = document.getElementById('stSummarySub');
        if (badge) badge.textContent = stats.pill;
        if (shieldNum) shieldNum.textContent = stats.pill.split('/')[0];
        if (sumSub) sumSub.textContent = stats.canvasMeta;
        const fitBtn = document.getElementById('btnFitAll');
        if (fitBtn) fitBtn.click();
        syncSelectedPill();
        syncWindowBars();
      }, 250);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.GreeplessGridHub = GridHub;
})(window, document);
