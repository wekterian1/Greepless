(function (window, document) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  const state = {
    initialized: false,
    active: false,
    vaultRoot: '',
    vaultList: { canvas: [], markdown: [], assets: [] },
    currentCanvasPath: '',
    canvasModel: { nodes: [], edges: [], _rawExtras: {} },
    canvasMtime: null,
    dirty: false,
    selectedId: null,
    connectMode: false,
    connectFromId: null,
    currentMdPath: '',
    mdMtime: null,
    mdMode: 'split',
    panX: 80,
    panY: 80,
    scale: 1,
    syncTimer: null,
    history: null,
    visionSummaries: {},
    els: {}
  };

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSimpleMd(md) {
    const lines = String(md || '').split(/\r?\n/);
    return lines.map(function (line) {
      let s = escHtml(line);
      if (/^###\s+/.test(s)) return '<h4>' + s.replace(/^###\s+/, '') + '</h4>';
      if (/^##\s+/.test(s)) return '<h3>' + s.replace(/^##\s+/, '') + '</h3>';
      if (/^#\s+/.test(s)) return '<h2>' + s.replace(/^#\s+/, '') + '</h2>';
      if (/^[-*]\s+/.test(s)) return '<div class="obs-md-li">• ' + s.replace(/^[-*]\s+/, '') + '</div>';
      s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      return s ? '<p>' + s + '</p>' : '<br>';
    }).join('');
  }

  function isImagePath(p) {
    return /\.(png|jpe?g|webp|svg|gif)$/i.test(String(p || ''));
  }

  function isMdPath(p) {
    return /\.md$/i.test(String(p || ''));
  }

  function setSyncBadge(kind, text) {
    const el = state.els.syncBadge;
    if (!el) return;
    el.className = 'obs-sync-badge ' + kind;
    el.textContent = text;
  }

  function buildShell() {
    let wrap = document.getElementById('obsidianFreeplanWrap');
    if (!wrap) {
      wrap = document.createElement('section');
      wrap.id = 'obsidianFreeplanWrap';
      wrap.className = 'obs-wrap';
      wrap.hidden = true;
      document.body.appendChild(wrap);
    }
    if (wrap.dataset.obsBuilt === '1') return;
    wrap.dataset.obsBuilt = '1';

    wrap.innerHTML = [
      '<div class="obs-topbar">',
      '  <button type="button" id="obsBackBtn" class="bp-btn" title="Back to Blueprint UML Mode">← Blueprint</button>',
      '  <button type="button" id="obsVaultToggleBtn" class="bp-btn obs-vault-toggle" title="Configure Obsidian Vault Folder"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">settings</span><span>Vault</span></button>',
      '  <div id="obsVaultGroup" class="obs-vault-group">',
      '    <input type="text" id="obsVaultInput" class="obs-input obs-vault-input" placeholder="Obsidian Vault Path..." aria-label="Vault Path">',
      '    <button type="button" id="obsVaultBrowseBtn" class="bp-btn" title="Browse Local Folders"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">folder_open</span><span>Browse</span></button>',
      '    <button type="button" id="obsVaultSetBtn" class="bp-btn cyan">Link Vault</button>',
      '    <div id="obsVaultBrowserBox" class="obs-vault-browser" hidden></div>',
      '  </div>',
      '  <select id="obsCanvasSelect" class="obs-select" aria-label="Canvas File"><option value="">📄 Select .canvas...</option></select>',
      '  <select id="obsMdSelect" class="obs-select" aria-label="Markdown File"><option value="">📝 Open .md...</option></select>',
      '  <span id="obsSyncBadge" class="obs-sync-badge synced" title="Click to Sync with Obsidian" style="cursor:pointer;">🟢 Synced</span>',
      '  <button type="button" id="obsUndoBtn" class="bp-btn" title="Undo Last Change (Ctrl+Z)">↩️ Undo</button>',
      '  <button type="button" id="obsSaveBtn" class="bp-btn green" title="Save (Ctrl+S)">💾 Save</button>',
      '  <button type="button" id="obsReloadBtn" class="bp-btn" title="Refresh Active Canvas & Vault (Preserves Camera)">🔄 Refresh</button>',
      '  <button type="button" id="obsZoomOutBtn" class="bp-btn" title="Zoom Out">−</button>',
      '  <span id="obsZoomLbl" style="font-family:Consolas,monospace;font-size:11.5px;min-width:40px;text-align:center;">100%</span>',
      '  <button type="button" id="obsZoomInBtn" class="bp-btn" title="Zoom In">+</button>',
      '  <button type="button" id="obsFitBtn" class="bp-btn" title="Fit to Screen (F)">⤢ Fit</button>',
      '  <button type="button" id="obsAiChatBtn" class="bp-btn purple" title="DeepSeek-R1 Canvas Chat & Change Log">🤖 DeepSeek-R1 & Log</button>',
      '</div>',
      '<div id="obsConflictBanner" class="obs-conflict-banner" hidden>',
      '  <span>⚠️ This file was modified externally by Obsidian!</span>',
      '  <button type="button" id="obsConflictReloadBtn" class="bp-btn cyan">Load Obsidian Version</button>',
      '  <button type="button" id="obsConflictForceBtn" class="bp-btn amber">Overwrite</button>',
      '</div>',
      '<div id="obsStage" class="obs-stage">',
      '  <div id="obsWorld" class="obs-world">',
      '    <svg id="obsEdges" class="obs-edges" width="8000" height="8000" viewBox="-4000 -4000 8000 8000">',
      '      <defs>',
      '        <marker id="obsArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">',
      '          <path d="M 0 1 L 10 5 L 0 9 z" fill="#60a5fa"></path>',
      '        </marker>',
      '      </defs>',
      '      <g id="obsEdgeLayer"></g>',
      '    </svg>',
      '    <div id="obsNodes" class="obs-nodes"></div>',
      '  </div>',
      '</div>',
      '<div id="obsNodeCrudBar" class="obs-node-crud-bar" hidden>',
      '  <span id="obsCrudLabel" class="obs-crud-label">Node</span>',
      '  <button type="button" id="obsCrudEditBtn" class="bp-btn" title="Edit Selected Card"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">edit</span><span>Edit</span></button>',
      '  <button type="button" id="obsCrudDupBtn" class="bp-btn" title="Duplicate Card"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">content_copy</span><span>Dup</span></button>',
      '  <button type="button" id="obsCrudColorBtn" class="bp-btn" title="Cycle Obsidian Color"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">palette</span><span>Color</span></button>',
      '  <button type="button" id="obsCrudDelBtn" class="bp-btn" style="color:#fca5a5;" title="Delete Card &amp; Edges"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">delete</span><span>Del</span></button>',
      '  <button type="button" id="obsCrudCloseBtn" class="bp-btn" aria-label="Deselect"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">close</span></button>',
      '</div>',
      '<div class="obs-bottombar">',
      '  <button type="button" id="obsAddTextBtn" class="bp-btn" title="New Text Card (N)">+ Text Card</button>',
      '  <button type="button" id="obsAddFileBtn" class="bp-btn cyan" title="Add Image or .md Card">+ Image / File</button>',
      '  <button type="button" id="obsAddGroupBtn" class="bp-btn purple" title="New Group (G)">+ Group</button>',
      '  <button type="button" id="obsNewMdBtn" class="bp-btn green" title="New .md Note (M)">+ New .md</button>',
      '  <button type="button" id="obsConnectBtn" class="bp-btn" title="Tap two cards to connect"><span class="material-symbols-outlined" style="font-size:16px;" aria-hidden="true">cable</span><span>Connect</span></button>',
      '</div>',
      '<div id="obsMdModal" class="obs-md-modal" hidden>',
      '  <div class="obs-md-dialog">',
      '    <div class="obs-md-header">',
      '      <strong id="obsMdTitle">Markdown Note</strong>',
      '      <div class="obs-md-actions">',
      '        <button type="button" id="obsMdModeEdit" class="bp-btn">Edit</button>',
      '        <button type="button" id="obsMdModeSplit" class="bp-btn cyan">Split</button>',
      '        <button type="button" id="obsMdModePreview" class="bp-btn">Preview</button>',
      '        <button type="button" id="obsMdSaveBtn" class="bp-btn green">💾 Save</button>',
      '        <button type="button" id="obsMdDeleteBtn" class="bp-btn amber">🗑️ Delete</button>',
      '        <button type="button" id="obsMdCloseBtn" class="bp-btn">✕</button>',
      '      </div>',
      '    </div>',
      '    <div id="obsMdBody" class="obs-md-body mode-split">',
      '      <textarea id="obsMdTextarea" class="obs-md-textarea" placeholder="# Write your Markdown note..."></textarea>',
      '      <div id="obsMdPreview" class="obs-md-preview"></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    state.els = {
      wrap: wrap,
      vaultInput: document.getElementById('obsVaultInput'),
      canvasSelect: document.getElementById('obsCanvasSelect'),
      mdSelect: document.getElementById('obsMdSelect'),
      syncBadge: document.getElementById('obsSyncBadge'),
      conflictBanner: document.getElementById('obsConflictBanner'),
      stage: document.getElementById('obsStage'),
      world: document.getElementById('obsWorld'),
      edgeLayer: document.getElementById('obsEdgeLayer'),
      nodesLayer: document.getElementById('obsNodes'),
      mdModal: document.getElementById('obsMdModal'),
      mdTitle: document.getElementById('obsMdTitle'),
      mdBody: document.getElementById('obsMdBody'),
      mdTextarea: document.getElementById('obsMdTextarea'),
      mdPreview: document.getElementById('obsMdPreview')
    };
  }

  function applyTransform() {
    if (!state.els.world) return;
    state.els.world.style.transform =
      'translate(' + Math.round(state.panX) + 'px, ' + Math.round(state.panY) + 'px) scale(' + state.scale + ')';
    const zLbl = document.getElementById('obsZoomLbl');
    if (zLbl) zLbl.textContent = Math.round(state.scale * 100) + '%';
  }

  function zoomFreeplanAt(nextScale, clientX, clientY) {
    const stage = state.els.stage;
    const rect = stage ? stage.getBoundingClientRect() : { left: 0, top: 0, width: 800, height: 500 };
    const cx = (typeof clientX === 'number' ? clientX : (rect.left + rect.width / 2)) - rect.left;
    const cy = (typeof clientY === 'number' ? clientY : (rect.top + rect.height / 2)) - rect.top;
    const clamped = Math.max(0.2, Math.min(2.5, nextScale));
    const ratio = clamped / (state.scale || 1);
    state.panX = Math.round(cx - (cx - state.panX) * ratio);
    state.panY = Math.round(cy - (cy - state.panY) * ratio);
    state.scale = clamped;
    applyTransform();
  }

  function getPortCoord(node, side) {
    const x = Number(node.x) || 0;
    const y = Number(node.y) || 0;
    const w = Number(node.width) || 260;
    const h = Number(node.height) || 140;
    if (side === 'top') return { x: x + w / 2, y: y };
    if (side === 'bottom') return { x: x + w / 2, y: y + h };
    if (side === 'left') return { x: x, y: y + h / 2 };
    return { x: x + w, y: y + h / 2 };
  }

  function renderEdges() {
    const layer = state.els.edgeLayer;
    if (!layer) return;
    layer.innerHTML = '';
    const nodeMap = {};
    (state.canvasModel.nodes || []).forEach(function (n) { nodeMap[n.id] = n; });

    (state.canvasModel.edges || []).forEach(function (edge) {
      const from = nodeMap[edge.fromNode];
      const to = nodeMap[edge.toNode];
      if (!from || !to) return;
      const p1 = getPortCoord(from, edge.fromSide || 'right');
      const p2 = getPortCoord(to, edge.toSide || 'left');
      const dx = Math.abs(p2.x - p1.x) * 0.45;
      const dy = Math.abs(p2.y - p1.y) * 0.45;
      const c1x = edge.fromSide === 'left' ? p1.x - dx : edge.fromSide === 'right' ? p1.x + dx : p1.x;
      const c1y = edge.fromSide === 'top' ? p1.y - dy : edge.fromSide === 'bottom' ? p1.y + dy : p1.y;
      const c2x = edge.toSide === 'left' ? p2.x - dx : edge.toSide === 'right' ? p2.x + dx : p2.x;
      const c2y = edge.toSide === 'top' ? p2.y - dy : edge.toSide === 'bottom' ? p2.y + dy : p2.y;

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', 'M ' + p1.x + ' ' + p1.y + ' C ' + c1x + ' ' + c1y + ', ' + c2x + ' ' + c2y + ', ' + p2.x + ' ' + p2.y);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', state.selectedId === edge.id ? '#f59e0b' : '#60a5fa');
      path.setAttribute('stroke-width', state.selectedId === edge.id ? '3' : '2');
      path.setAttribute('marker-end', 'url(#obsArrow)');
      path.style.pointerEvents = 'stroke';
      path.style.cursor = 'pointer';
      path.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.selectedId = edge.id;
        renderEdges();
      });
      path.addEventListener('dblclick', function (ev) {
        ev.stopPropagation();
        const next = prompt('Edge label (leave blank to clear):', edge.label || '');
        if (next === null) return;
        if (next.trim()) edge.label = next.trim();
        else delete edge.label;
        markDirty();
        renderEdges();
      });
      layer.appendChild(path);

      if (edge.label) {
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;
        const txt = document.createElementNS(SVG_NS, 'text');
        txt.setAttribute('x', mx);
        txt.setAttribute('y', my - 6);
        txt.setAttribute('text-anchor', 'middle');
        txt.setAttribute('fill', '#e2e8f0');
        txt.setAttribute('font-size', '12');
        txt.setAttribute('class', 'obs-edge-label');
        txt.textContent = edge.label;
        txt.style.cursor = 'pointer';
        txt.style.pointerEvents = 'all';
        txt.addEventListener('dblclick', function (ev) {
          ev.stopPropagation();
          const next = prompt('Edge label:', edge.label || '');
          if (next !== null) {
            edge.label = next.trim();
            markDirty();
            renderEdges();
          }
        });
        layer.appendChild(txt);
      }
    });
  }

  function renderCanvas() {
    const container = state.els.nodesLayer;
    if (!container) return;
    container.innerHTML = '';

    const nodes = (state.canvasModel.nodes || []).slice().sort(function (a, b) {
      return (a.type === 'group' ? 0 : 1) - (b.type === 'group' ? 0 : 1);
    });

    nodes.forEach(function (node) {
      const card = document.createElement('div');
      card.className = 'obs-card obs-type-' + (node.type || 'text') + (state.selectedId === node.id ? ' selected' : '');
      card.dataset.nodeId = node.id;
      card.style.left = (Number(node.x) || 0) + 'px';
      card.style.top = (Number(node.y) || 0) + 'px';
      card.style.width = (Number(node.width) || 260) + 'px';
      card.style.height = (Number(node.height) || 140) + 'px';

      const header = document.createElement('div');
      header.className = 'obs-card-head';
      header.textContent = node.type === 'group'
        ? ('📦 ' + (node.label || 'Group'))
        : node.type === 'file'
          ? ('📄 ' + (node.file || 'File'))
          : node.type === 'link'
            ? ('🔗 ' + (node.url || 'Link'))
            : '📝 Note';
      card.appendChild(header);

      const body = document.createElement('div');
      body.className = 'obs-card-body';

      if (node.type === 'file') {
        if (isImagePath(node.file)) {
          const img = document.createElement('img');
          img.className = 'obs-card-img';
          img.src = '/api/obsidian/asset?path=' + encodeURIComponent(node.file);
          img.alt = node.file;
          img.draggable = false;
          body.appendChild(img);
        } else if (isMdPath(node.file)) {
          body.innerHTML = '<div class="obs-md-card-loading">Loading Markdown...</div>';
          fetch('/api/obsidian/markdown?path=' + encodeURIComponent(node.file))
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
              if (d && typeof d.content === 'string') {
                body.innerHTML = '<div class="obs-md-card-preview">' + renderSimpleMd(d.content) + '</div>';
              } else {
                body.textContent = node.file;
              }
            })
            .catch(function () { body.textContent = node.file; });
          body.addEventListener('dblclick', function (ev) {
            ev.stopPropagation();
            ObsidianFreeplan.openMarkdown(node.file);
          });
        } else {
          body.textContent = node.file || '';
        }
      } else if (node.type === 'link') {
        const a = document.createElement('a');
        a.href = node.url || '#';
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = node.url || '';
        body.appendChild(a);
      } else if (node.type === 'group') {
        body.innerHTML = '';
        header.addEventListener('dblclick', function (ev) {
          ev.stopPropagation();
          const next = prompt('Group name:', node.label || '');
          if (next !== null) {
            node.label = next;
            markDirty();
            renderCanvas();
          }
        });
      } else {
        body.innerHTML = renderSimpleMd(node.text || '');
        body.addEventListener('dblclick', function (ev) {
          ev.stopPropagation();
          const ta = document.createElement('textarea');
          ta.className = 'obs-inline-edit';
          ta.value = node.text || '';
          body.innerHTML = '';
          body.appendChild(ta);
          ta.focus();
          ta.addEventListener('blur', function () {
            node.text = ta.value;
            markDirty();
            renderCanvas();
          });
        });
      }
      card.appendChild(body);

      ['top', 'right', 'bottom', 'left'].forEach(function (side) {
        const port = document.createElement('div');
        port.className = 'obs-port obs-port-' + side;
        port.dataset.side = side;
        port.title = 'Drag connection (' + side + ')';
        port.addEventListener('pointerdown', function (ev) {
          ev.stopPropagation();
          startEdgeDrag(node.id, side, ev);
        });
        card.appendChild(port);
      });

      const resize = document.createElement('div');
      resize.className = 'obs-resize-handle';
      resize.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        startCardResize(node, card, ev);
      });
      card.appendChild(resize);

      header.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        if (state.connectMode) {
          handleConnectTap(node.id, container);
          return;
        }
        state.selectedId = node.id;
        syncObsNodeCrudBar();
        startCardDrag(node, card, ev);
      });

      card.addEventListener('pointerdown', function (ev) {
        if (state.connectMode) {
          ev.stopPropagation();
          handleConnectTap(node.id, container);
          return;
        }
        if (state.selectedId !== node.id) {
          state.selectedId = node.id;
          container.querySelectorAll('.obs-card.selected').forEach(function (el) { el.classList.remove('selected'); });
          card.classList.add('selected');
        }
        syncObsNodeCrudBar();
      });

      container.appendChild(card);
    });

    renderEdges();
    applyTransform();
    syncObsNodeCrudBar();
  }

  function syncObsNodeCrudBar() {
    const bar = document.getElementById('obsNodeCrudBar');
    const lbl = document.getElementById('obsCrudLabel');
    if (!bar) return;
    const node = (state.canvasModel.nodes || []).find(function (n) { return n.id === state.selectedId; });
    bar.hidden = !node;
    if (node && lbl) {
      const title = node.type === 'group' ? (node.label || 'Group') : node.type === 'file' ? (node.file || 'File') : (node.text || 'Note');
      lbl.textContent = String(title).split(/\r?\n/)[0].slice(0, 16) || 'Card';
    }
  }

  function editSelectedObsNode() {
    const node = (state.canvasModel.nodes || []).find(function (n) { return n.id === state.selectedId; });
    if (!node) return;
    if (node.type === 'file' && isMdPath(node.file)) {
      ObsidianFreeplan.openMarkdown(node.file);
      return;
    }
    if (node.type === 'group') {
      const next = prompt('Group name:', node.label || '');
      if (next !== null) { node.label = next; markDirty(); renderCanvas(); }
      return;
    }
    if (node.type === 'link') {
      const nextUrl = prompt('Link URL:', node.url || 'https://');
      if (nextUrl !== null) { node.url = nextUrl; markDirty(); renderCanvas(); }
      return;
    }
    const cardEl = state.els.nodesLayer && state.els.nodesLayer.querySelector('.obs-card[data-node-id="' + node.id + '"]');
    const bodyEl = cardEl && cardEl.querySelector('.obs-card-body');
    if (bodyEl) {
      const ta = document.createElement('textarea');
      ta.className = 'obs-inline-edit';
      ta.value = node.text || '';
      bodyEl.innerHTML = '';
      bodyEl.appendChild(ta);
      ta.focus();
      ta.addEventListener('blur', function () {
        node.text = ta.value;
        markDirty();
        renderCanvas();
      });
    } else {
      const nextTxt = prompt('Card text:', node.text || '');
      if (nextTxt !== null) { node.text = nextTxt; markDirty(); renderCanvas(); }
    }
  }

  function duplicateSelectedObsNode() {
    const node = (state.canvasModel.nodes || []).find(function (n) { return n.id === state.selectedId; });
    if (!node) return;
    const copy = Object.assign({}, node, {
      id: 'n_' + Date.now().toString(16) + '_' + Math.floor(Math.random() * 1000).toString(16),
      x: (Number(node.x) || 0) + 32,
      y: (Number(node.y) || 0) + 32
    });
    state.canvasModel.nodes.push(copy);
    state.selectedId = copy.id;
    markDirty();
    renderCanvas();
  }

  function cycleSelectedObsNodeColor() {
    const node = (state.canvasModel.nodes || []).find(function (n) { return n.id === state.selectedId; });
    if (!node) return;
    const palette = ['', '1', '2', '3', '4', '5', '6'];
    const idx = palette.indexOf(String(node.color || ''));
    const next = palette[(idx + 1) % palette.length];
    if (next) node.color = next;
    else delete node.color;
    markDirty();
    renderCanvas();
  }

  function deleteSelectedObsNode() {
    if (!state.selectedId) return;
    const delId = state.selectedId;
    state.canvasModel.nodes = (state.canvasModel.nodes || []).filter(function (n) { return n.id !== delId; });
    state.canvasModel.edges = (state.canvasModel.edges || []).filter(function (e) { return e.fromNode !== delId && e.toNode !== delId; });
    state.selectedId = null;
    markDirty();
    renderCanvas();
  }

  function startCardDrag(node, card, ev) {
    const startX = ev.clientX;
    const startY = ev.clientY;
    const origX = Number(node.x) || 0;
    const origY = Number(node.y) || 0;

    function onMove(e) {
      node.x = Math.round(origX + (e.clientX - startX) / state.scale);
      node.y = Math.round(origY + (e.clientY - startY) / state.scale);
      card.style.left = node.x + 'px';
      card.style.top = node.y + 'px';
      renderEdges();
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      markDirty();
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function startCardResize(node, card, ev) {
    const startX = ev.clientX;
    const startY = ev.clientY;
    const origW = Number(node.width) || 260;
    const origH = Number(node.height) || 140;

    function onMove(e) {
      node.width = Math.max(140, Math.round(origW + (e.clientX - startX) / state.scale));
      node.height = Math.max(80, Math.round(origH + (e.clientY - startY) / state.scale));
      card.style.width = node.width + 'px';
      card.style.height = node.height + 'px';
      renderEdges();
    }
    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      markDirty();
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function pickSmartSides(fromNode, toNode) {
    const fx = (Number(fromNode.x) || 0) + (Number(fromNode.width) || 260) / 2;
    const fy = (Number(fromNode.y) || 0) + (Number(fromNode.height) || 140) / 2;
    const tx = (Number(toNode.x) || 0) + (Number(toNode.width) || 260) / 2;
    const ty = (Number(toNode.y) || 0) + (Number(toNode.height) || 140) / 2;
    const dx = tx - fx;
    const dy = ty - fy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx >= 0 ? { fromSide: 'right', toSide: 'left' } : { fromSide: 'left', toSide: 'right' };
    }
    return dy >= 0 ? { fromSide: 'bottom', toSide: 'top' } : { fromSide: 'top', toSide: 'bottom' };
  }

  function connectTwoNodes(fromNodeId, toNodeId, explicitFromSide, labelText) {
    if (!fromNodeId || !toNodeId || fromNodeId === toNodeId) return false;
    const nodes = state.canvasModel.nodes || [];
    const fromNode = nodes.find(function (n) { return n.id === fromNodeId; });
    const toNode = nodes.find(function (n) { return n.id === toNodeId; });
    if (!fromNode || !toNode) return false;
    const smart = pickSmartSides(fromNode, toNode);
    const fromSide = explicitFromSide || smart.fromSide;
    const toSide = smart.toSide;
    const lbl = String(labelText || '').trim();
    const edge = window.ObsidianCanvasCodec
      ? window.ObsidianCanvasCodec.createEdge(fromNodeId, fromSide, toNodeId, toSide, lbl)
      : { id: Date.now().toString(16), fromNode: fromNodeId, fromSide: fromSide, toNode: toNodeId, toSide: toSide, label: lbl };
    state.canvasModel.edges.push(edge);
    markDirty();
    renderEdges();
    setSyncBadge('synced', 'Connected');
    return true;
  }

  function handleConnectTap(nodeId, container) {
    if (!state.connectFromId) {
      state.connectFromId = nodeId;
      if (container) {
        container.querySelectorAll('.obs-card.obs-connect-source').forEach(function (el) { el.classList.remove('obs-connect-source'); });
        const srcEl = container.querySelector('.obs-card[data-node-id="' + nodeId + '"]');
        if (srcEl) srcEl.classList.add('obs-connect-source');
      }
      setSyncBadge('dirty', 'Tap target card...');
      return;
    }
    if (state.connectFromId === nodeId) {
      state.connectFromId = null;
      if (container) container.querySelectorAll('.obs-card.obs-connect-source').forEach(function (el) { el.classList.remove('obs-connect-source'); });
      setSyncBadge('synced', 'Connect: Tap source');
      return;
    }
    connectTwoNodes(state.connectFromId, nodeId, null, '');
    state.connectFromId = null;
    if (container) container.querySelectorAll('.obs-card.obs-connect-source').forEach(function (el) { el.classList.remove('obs-connect-source'); });
  }

  function startEdgeDrag(fromNodeId, fromSide) {
    function onUp(e) {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      const hitEl = (typeof e.clientX === 'number' && typeof document.elementFromPoint === 'function')
        ? document.elementFromPoint(e.clientX, e.clientY)
        : e.target;
      const targetCard = hitEl && hitEl.closest ? hitEl.closest('.obs-card') : null;
      if (!targetCard) return;
      const toNodeId = targetCard.dataset.nodeId;
      if (!toNodeId || toNodeId === fromNodeId) return;
      const isTouch = e.pointerType === 'touch' || (window.innerWidth || 1024) <= 768;
      const label = isTouch ? '' : (prompt('Edge label (optional):', '') || '');
      connectTwoNodes(fromNodeId, toNodeId, fromSide, label);
    }
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function markDirty(summary, actor, opsCount) {
    state.dirty = true;
    setSyncBadge('dirty', '🟡 Unsaved');
    if (state.history && summary) {
      state.history.push({
        actor: actor || 'user',
        summary: summary,
        opsCount: opsCount || 1,
        snapshot: state.canvasModel
      });
      window.dispatchEvent(new CustomEvent('obsidian-history-changed'));
    }
  }

  function bindStagePanZoom() {
    const stage = state.els.stage;
    if (!stage) return;

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origPanX = 0;
    let origPanY = 0;
    let pinchDist = 0;

    stage.addEventListener('pointerdown', function (e) {
      if (e.target !== stage && e.target !== state.els.world && e.target.tagName !== 'svg') return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origPanX = state.panX;
      origPanY = state.panY;
    });

    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      state.panX = origPanX + (e.clientX - startX);
      state.panY = origPanY + (e.clientY - startY);
      applyTransform();
    });

    window.addEventListener('pointerup', function () { dragging = false; });

    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoomFreeplanAt(state.scale * factor, e.clientX, e.clientY);
    }, { passive: false });

    stage.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      const cardEl = e.target.closest ? e.target.closest('.obs-card') : null;
      const nid = cardEl ? cardEl.dataset.nodeId : null;
      if (nid) state.selectedId = nid;
      let menu = document.getElementById('obsCtxMenu');
      if (!menu) {
        menu = document.createElement('div');
        menu.id = 'obsCtxMenu';
        menu.className = 'gh-ctx-menu';
        document.body.appendChild(menu);
        document.addEventListener('click', function (ev) { if (!menu.contains(ev.target)) menu.style.display = 'none'; });
      }
      menu.innerHTML = [
        '<div style="font-family:var(--gb-font-mono);font-weight:700;color:#B4C5FF;border-bottom:1px solid #434655;padding-bottom:6px;margin-bottom:8px;">' + (nid ? ('Card Actions (' + nid + ')') : 'Freeplan Canvas Menu') + '</div>',
        '<div style="display:flex;flex-direction:column;gap:5px;">',
        '  <button type="button" class="st-dock-btn" data-octx="text">+ Add Text Card</button>',
        '  <button type="button" class="st-dock-btn" data-octx="group">+ Add Group</button>',
        '  <button type="button" class="st-dock-btn" data-octx="md">+ New .md Note</button>',
        (nid ? '  <button type="button" class="st-dock-btn" style="color:#fca5a5;" data-octx="del">🗑️ Delete Selected Card</button>' : ''),
        '  <div style="display:flex;gap:5px;margin-top:4px;">',
        '    <button type="button" class="st-dock-btn" style="flex:1;" data-octx="fit">⤢ Fit</button>',
        '    <button type="button" class="st-dock-btn active" style="flex:1;" data-octx="save">💾 Save</button>',
        '  </div>',
        '</div>'
      ].join('\n');
      menu.style.left = Math.min(e.clientX, window.innerWidth - 260) + 'px';
      menu.style.top = Math.min(e.clientY, window.innerHeight - 260) + 'px';
      menu.style.width = '240px';
      menu.style.display = 'block';
      menu.querySelectorAll('[data-octx]').forEach(function (b) {
        b.addEventListener('click', function () {
          menu.style.display = 'none';
          const act = b.dataset.octx;
          if (act === 'text') ObsidianFreeplan.getAdapter().createItem('text', { text: 'New Note' });
          else if (act === 'group') ObsidianFreeplan.getAdapter().createItem('group', { label: 'New Group' });
          else if (act === 'md') ObsidianFreeplan.createMarkdown();
          else if (act === 'del' && nid) ObsidianFreeplan.getAdapter().deleteItem(nid);
          else if (act === 'fit') ObsidianFreeplan.fitView();
          else if (act === 'save') ObsidianFreeplan.saveCanvas(false);
        });
      });
    });

    stage.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchDist = Math.hypot(dx, dy);
      }
    }, { passive: true });

    stage.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && pinchDist > 0) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        state.scale = Math.max(0.2, Math.min(2.5, state.scale * (dist / pinchDist)));
        pinchDist = dist;
        applyTransform();
      }
    }, { passive: false });
  }

  function bindToolbarEvents() {
    document.getElementById('obsBackBtn').addEventListener('click', function () {
      ObsidianFreeplan.toggleMode(false);
    });
    const vaultToggleBtn = document.getElementById('obsVaultToggleBtn');
    const vaultGroup = document.getElementById('obsVaultGroup');
    const vaultBrowseBtn = document.getElementById('obsVaultBrowseBtn');
    const vaultBrowserBox = document.getElementById('obsVaultBrowserBox');

    function loadObsVaultDirs(startPath) {
      if (!vaultBrowserBox) return;
      vaultBrowserBox.hidden = false;
      vaultBrowserBox.innerHTML = '<div style="font-size:12px;color:#94a3b8;">⏳ Loading folders...</div>';
      const q = startPath ? ('?path=' + encodeURIComponent(startPath)) : '';
      fetch('/api/fs/dirs' + q)
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d || !d.ok) {
            vaultBrowserBox.innerHTML = '<div style="font-size:12px;color:#f87171;">' + escHtml((d && d.error) || 'Cannot list folders.') + '</div>';
            return;
          }
          let html = '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
            '<span style="font-size:11px;color:#93c5fd;word-break:break-all;">📁 ' + escHtml(d.current) + '</span>' +
            '<div style="display:flex;gap:4px;">' +
              (d.parent ? '<button type="button" class="bp-btn" data-ov-dir="' + escHtml(d.parent) + '" style="padding:3px 8px;min-height:34px;font-size:11px;">⬆️ Up</button>' : '') +
              '<button type="button" class="bp-btn green" data-ov-use="' + escHtml(d.current) + '" style="padding:3px 8px;min-height:34px;font-size:11px;">✅ Link Here</button>' +
            '</div></div>';
          if (Array.isArray(d.dirs) && d.dirs.length) {
            html += '<div style="display:flex;flex-direction:column;gap:4px;">';
            d.dirs.forEach(function (sub) {
              html += '<button type="button" class="bp-btn" data-ov-dir="' + escHtml(sub.path) + '" style="justify-content:flex-start;text-align:left;padding:6px 10px;min-height:38px;font-size:12px;">📁 ' + escHtml(sub.name) + '</button>';
            });
            html += '</div>';
          }
          vaultBrowserBox.innerHTML = html;
          vaultBrowserBox.querySelectorAll('[data-ov-dir]').forEach(function (b) {
            b.onclick = function () {
              const next = b.getAttribute('data-ov-dir');
              if (state.els.vaultInput) state.els.vaultInput.value = next;
              loadObsVaultDirs(next);
            };
          });
          const useBtn = vaultBrowserBox.querySelector('[data-ov-use]');
          if (useBtn) {
            useBtn.onclick = function () {
              const chosen = useBtn.getAttribute('data-ov-use');
              if (state.els.vaultInput) state.els.vaultInput.value = chosen;
              vaultBrowserBox.hidden = true;
              if (vaultGroup) vaultGroup.classList.remove('open');
              document.getElementById('obsVaultSetBtn').click();
            };
          }
        })
        .catch(function () {
          vaultBrowserBox.innerHTML = '<div style="font-size:12px;color:#f87171;">Could not load folders.</div>';
        });
    }

    if (vaultToggleBtn && vaultGroup) {
      vaultToggleBtn.addEventListener('click', function () {
        vaultGroup.classList.toggle('open');
      });
    }
    if (vaultBrowseBtn) {
      vaultBrowseBtn.addEventListener('click', function () {
        loadObsVaultDirs(state.els.vaultInput ? state.els.vaultInput.value.trim() : '');
      });
    }

    const crudEdit = document.getElementById('obsCrudEditBtn');
    const crudDup = document.getElementById('obsCrudDupBtn');
    const crudColor = document.getElementById('obsCrudColorBtn');
    const crudDel = document.getElementById('obsCrudDelBtn');
    const crudClose = document.getElementById('obsCrudCloseBtn');
    if (crudEdit) crudEdit.addEventListener('click', editSelectedObsNode);
    if (crudDup) crudDup.addEventListener('click', duplicateSelectedObsNode);
    if (crudColor) crudColor.addEventListener('click', cycleSelectedObsNodeColor);
    if (crudDel) crudDel.addEventListener('click', deleteSelectedObsNode);
    if (crudClose) {
      crudClose.addEventListener('click', function () {
        state.selectedId = null;
        if (state.els.nodesLayer) state.els.nodesLayer.querySelectorAll('.obs-card.selected').forEach(function (el) { el.classList.remove('selected'); });
        syncObsNodeCrudBar();
      });
    }

    const connectBtn = document.getElementById('obsConnectBtn');
    if (connectBtn) {
      connectBtn.addEventListener('click', function () {
        state.connectMode = !state.connectMode;
        state.connectFromId = null;
        connectBtn.classList.toggle('active', state.connectMode);
        if (state.els.nodesLayer) {
          state.els.nodesLayer.querySelectorAll('.obs-card.obs-connect-source').forEach(function (el) { el.classList.remove('obs-connect-source'); });
        }
        setSyncBadge(state.connectMode ? 'dirty' : 'synced', state.connectMode ? 'Connect: Tap source' : 'Synced');
      });
    }

    document.getElementById('obsVaultSetBtn').addEventListener('click', async function () {
      const val = state.els.vaultInput.value.trim();
      if (!val) return;
      await fetch('/api/obsidian/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vaultRoot: val })
      });
      await ObsidianFreeplan.loadVault();
    });
    state.els.canvasSelect.addEventListener('change', function () {
      if (this.value) ObsidianFreeplan.openCanvas(this.value);
    });
    state.els.mdSelect.addEventListener('change', function () {
      if (this.value) {
        ObsidianFreeplan.openMarkdown(this.value);
        this.value = '';
      }
    });
    document.getElementById('obsUndoBtn').addEventListener('click', function () {
      ObsidianFreeplan.undo();
    });
    state.els.syncBadge.addEventListener('click', function () {
      ObsidianFreeplan.syncNow();
    });
    document.getElementById('obsSaveBtn').addEventListener('click', function () {
      ObsidianFreeplan.saveCanvas(false);
    });
    document.getElementById('obsReloadBtn').addEventListener('click', function () {
      ObsidianFreeplan.reloadCurrentCanvas();
    });
    document.getElementById('obsAiChatBtn').addEventListener('click', function () {
      if (window.ObsidianAiChatUI && window.ObsidianAiChatUI.toggle) {
        window.ObsidianAiChatUI.toggle();
      }
    });
    document.getElementById('obsZoomOutBtn').addEventListener('click', function () {
      zoomFreeplanAt(state.scale / 1.18);
    });
    document.getElementById('obsZoomInBtn').addEventListener('click', function () {
      zoomFreeplanAt(state.scale * 1.18);
    });
    document.getElementById('obsFitBtn').addEventListener('click', function () {
      ObsidianFreeplan.fitView();
    });
    document.getElementById('obsConflictReloadBtn').addEventListener('click', function () {
      state.els.conflictBanner.hidden = true;
      if (state.currentCanvasPath) ObsidianFreeplan.openCanvas(state.currentCanvasPath);
    });
    document.getElementById('obsConflictForceBtn').addEventListener('click', function () {
      state.els.conflictBanner.hidden = true;
      ObsidianFreeplan.saveCanvas(true);
    });
    document.getElementById('obsAddTextBtn').addEventListener('click', function () {
      ObsidianFreeplan.getAdapter().createItem('text', { text: 'New Note' });
    });
    document.getElementById('obsAddFileBtn').addEventListener('click', function () {
      const choices = [].concat(state.vaultList.assets || [], state.vaultList.markdown || []).map(function (f) { return f.path; });
      const def = choices[0] || '';
      const p = prompt('File path inside vault (image or .md):\nExamples: ' + choices.slice(0, 5).join(', '), def);
      if (p) ObsidianFreeplan.getAdapter().createItem('file', { file: p.trim() });
    });
    document.getElementById('obsAddGroupBtn').addEventListener('click', function () {
      ObsidianFreeplan.getAdapter().createItem('group', { label: 'New Group' });
    });
    document.getElementById('obsNewMdBtn').addEventListener('click', function () {
      ObsidianFreeplan.createMarkdown();
    });

    document.getElementById('obsMdModeEdit').addEventListener('click', function () { setMdMode('edit'); });
    document.getElementById('obsMdModeSplit').addEventListener('click', function () { setMdMode('split'); });
    document.getElementById('obsMdModePreview').addEventListener('click', function () { setMdMode('preview'); });
    document.getElementById('obsMdSaveBtn').addEventListener('click', function () { ObsidianFreeplan.saveMarkdown(); });
    document.getElementById('obsMdDeleteBtn').addEventListener('click', function () {
      if (state.currentMdPath) ObsidianFreeplan.deleteMarkdown(state.currentMdPath);
    });
    document.getElementById('obsMdCloseBtn').addEventListener('click', function () {
      state.els.mdModal.hidden = true;
    });
    state.els.mdTextarea.addEventListener('input', function () {
      state.els.mdPreview.innerHTML = renderSimpleMd(this.value);
    });
  }

  function setMdMode(mode) {
    state.mdMode = mode;
    state.els.mdBody.className = 'obs-md-body mode-' + mode;
  }

  const ObsidianFreeplan = {
    init: function () {
      if (state.initialized) return;
      state.initialized = true;
      buildShell();
      bindToolbarEvents();
      bindStagePanZoom();
      const btn = document.getElementById('btnFreeplanMode');
      if (btn) {
        btn.addEventListener('click', function () {
          ObsidianFreeplan.toggleMode();
        });
      }
    },

    isActive: function () {
      return state.active;
    },

    toggleMode: function (forceActive) {
      if (!state.initialized) this.init();
      const next = typeof forceActive === 'boolean' ? forceActive : !state.active;
      state.active = next;
      const mainLayout = document.querySelector('.bp-layout');
      const btn = document.getElementById('btnFreeplanMode');
      if (state.els.wrap) state.els.wrap.hidden = !next;
      if (mainLayout) mainLayout.hidden = next;
      if (btn) btn.classList.toggle('active', next);

      if (next) {
        this.loadVault();
        if (state.syncTimer) clearInterval(state.syncTimer);
        state.syncTimer = setInterval(function () {
          if (!state.active || document.hidden || !state.currentCanvasPath) return;
          fetch('/api/obsidian/canvas?path=' + encodeURIComponent(state.currentCanvasPath))
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
              if (d && state.canvasMtime && Math.abs(d.mtime - state.canvasMtime) > 5) {
                state.els.conflictBanner.hidden = false;
                setSyncBadge('conflict', '🔴 Changed Externally');
              }
            })
            .catch(function () {});
        }, 5000);
      } else if (state.syncTimer) {
        clearInterval(state.syncTimer);
        state.syncTimer = null;
      }
    },

    loadVault: async function (opts) {
      try {
        const skipAutoOpen = !!(opts && opts.skipAutoOpen);
        const cfgRes = await fetch('/api/obsidian/config');
        const cfg = await cfgRes.json();
        state.vaultRoot = cfg.vaultRoot || '';
        if (state.els.vaultInput) state.els.vaultInput.value = state.vaultRoot;

        const listRes = await fetch('/api/obsidian/list');
        const list = await listRes.json();
        fetch('/api/obsidian/vision-cache')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { if (d && d.summaries) state.visionSummaries = d.summaries; })
          .catch(function () {});
        state.vaultList = {
          canvas: Array.isArray(list.canvas) ? list.canvas : [],
          markdown: Array.isArray(list.markdown) ? list.markdown : [],
          assets: Array.isArray(list.assets) ? list.assets : []
        };

        const cSel = state.els.canvasSelect;
        cSel.innerHTML = '<option value="">📄 Select .canvas (' + state.vaultList.canvas.length + ')</option>';
        state.vaultList.canvas.forEach(function (f) {
          const o = document.createElement('option');
          o.value = f.path;
          o.textContent = f.path;
          cSel.appendChild(o);
        });

        const mSel = state.els.mdSelect;
        mSel.innerHTML = '<option value="">📝 Open .md (' + state.vaultList.markdown.length + ')</option>';
        state.vaultList.markdown.forEach(function (f) {
          const o = document.createElement('option');
          o.value = f.path;
          o.textContent = f.path;
          mSel.appendChild(o);
        });

        if (skipAutoOpen) {
          if (state.currentCanvasPath) cSel.value = state.currentCanvasPath;
        } else if (state.currentCanvasPath && state.vaultList.canvas.some(function (f) { return f.path === state.currentCanvasPath; })) {
          cSel.value = state.currentCanvasPath;
        } else if (state.vaultList.canvas.length > 0) {
          cSel.value = state.vaultList.canvas[0].path;
          await this.openCanvas(state.vaultList.canvas[0].path);
        } else {
          state.canvasModel = { nodes: [], edges: [], _rawExtras: {} };
          renderCanvas();
        }
      } catch (err) {
        console.error('ObsidianFreeplan loadVault error:', err);
        setSyncBadge('conflict', '🔴 Vault Error');
      }
    },

    openCanvas: async function (relPath, opts) {
      if (!relPath) return;
      const preserveViewport = !!(opts && opts.preserveViewport);
      const res = await fetch('/api/obsidian/canvas?path=' + encodeURIComponent(relPath));
      if (!res.ok) return;
      const data = await res.json();
      state.currentCanvasPath = data.path || relPath;
      state.canvasModel = window.ObsidianCanvasCodec
        ? window.ObsidianCanvasCodec.parseCanvas(data.canvas || { nodes: [], edges: [] })
        : (data.canvas || { nodes: [], edges: [] });
      state.canvasMtime = data.mtime || null;
      state.dirty = false;
      state.els.conflictBanner.hidden = true;
      if (state.els.canvasSelect) state.els.canvasSelect.value = state.currentCanvasPath;
      setSyncBadge('synced', '🟢 Synced');
      if (window.ObsidianHistory) {
        if (!state.history || state.history.canvasKey !== state.currentCanvasPath) {
          state.history = new window.ObsidianHistory(state.currentCanvasPath);
          if (!state.history.list().length) {
            state.history.push({ actor: 'system', summary: 'Opened canvas: ' + state.currentCanvasPath, opsCount: 0, snapshot: state.canvasModel });
          }
        }
        window.dispatchEvent(new CustomEvent('obsidian-history-changed'));
      }
      renderCanvas();
      if (!preserveViewport) this.fitView();
    },

    reloadCurrentCanvas: async function () {
      const activePath = state.currentCanvasPath;
      await this.loadVault({ skipAutoOpen: !!activePath });
      if (activePath) {
        await this.openCanvas(activePath, { preserveViewport: true });
        setSyncBadge('synced', '🟢 Refreshed');
      }
    },

    syncNow: async function () {
      if (!state.currentCanvasPath) return this.reloadCurrentCanvas();
      if (state.dirty) {
        await this.saveCanvas(false);
      } else {
        await this.openCanvas(state.currentCanvasPath, { preserveViewport: true });
        setSyncBadge('synced', '🟢 Synced');
      }
    },

    undo: function () {
      if (!state.history || !state.history.canUndo()) return false;
      const entry = state.history.undo();
      if (!entry || !entry.snapshot) return false;
      state.canvasModel = entry.snapshot;
      state.dirty = true;
      setSyncBadge('dirty', '🟡 Undone');
      renderCanvas();
      window.dispatchEvent(new CustomEvent('obsidian-history-changed'));
      return true;
    },

    redo: function () {
      if (!state.history || !state.history.canRedo()) return false;
      const entry = state.history.redo();
      if (!entry || !entry.snapshot) return false;
      state.canvasModel = entry.snapshot;
      state.dirty = true;
      setSyncBadge('dirty', '🟡 Redone');
      renderCanvas();
      window.dispatchEvent(new CustomEvent('obsidian-history-changed'));
      return true;
    },

    rollbackTo: function (entryId) {
      if (!state.history) return false;
      const entry = state.history.rollbackTo(entryId);
      if (!entry || !entry.snapshot) return false;
      state.canvasModel = entry.snapshot;
      state.dirty = true;
      setSyncBadge('dirty', '🟡 Rolled Back');
      renderCanvas();
      window.dispatchEvent(new CustomEvent('obsidian-history-changed'));
      return true;
    },

    getHistory: function () {
      return state.history ? state.history.list() : [];
    },

    setVisionSummaries: function (map) {
      state.visionSummaries = map || {};
    },

    getCanvasSummary: function () {
      const nodes = (state.canvasModel.nodes || []).map(function (n) {
        return {
          id: n.id,
          type: n.type || 'text',
          x: Math.round(Number(n.x) || 0),
          y: Math.round(Number(n.y) || 0),
          text: n.text ? String(n.text).slice(0, 140) : undefined,
          file: n.file || undefined,
          label: n.label || undefined
        };
      });
      const edges = (state.canvasModel.edges || []).map(function (e) {
        return {
          id: e.id,
          fromNode: e.fromNode,
          fromSide: e.fromSide || 'bottom',
          toNode: e.toNode,
          toSide: e.toSide || 'top',
          label: e.label || ''
        };
      });

      const mLines = ['flowchart TD'];
      nodes.forEach(function (n) {
        const rawLbl = (n.text || n.file || n.label || n.id).replace(/[\r\n"]+/g, ' ').slice(0, 60);
        mLines.push('  ' + n.id + '["' + rawLbl + '"]');
      });
      edges.forEach(function (e) {
        const lbl = e.label ? ('|"' + e.label.replace(/[\r\n"]+/g, ' ').slice(0, 40) + '"| ') : '';
        mLines.push('  ' + e.fromNode + ' -->' + lbl + e.toNode);
      });

      const recentHistory = (state.history ? state.history.list().slice(0, 8) : []).map(function (h) {
        return (h.isCurrent ? '[ACTIVE] ' : '') + h.actor + ': ' + h.summary;
      });

      const bpMermaidEl = document.getElementById('mermaidCode') || document.getElementById('mermaidOutput');
      const blueprintMermaid = bpMermaidEl ? String(bpMermaidEl.value || bpMermaidEl.textContent || '').slice(0, 1200) : '';

      return {
        vaultRoot: state.vaultRoot || '',
        path: state.currentCanvasPath || 'untitled.canvas',
        vaultCanvasFiles: (state.vaultList.canvas || []).map(function (f) { return f.path; }),
        vaultMdFiles: (state.vaultList.markdown || []).map(function (f) { return f.path; }),
        canvasMermaid: mLines.join('\n'),
        blueprintMermaid: blueprintMermaid,
        visionSummaries: state.visionSummaries || {},
        recentHistory: recentHistory,
        nodes: nodes,
        edges: edges
      };
    },

    applyAiOps: async function (ops, actorLabel) {
      if (!Array.isArray(ops) || !ops.length) return { applied: 0, summaries: [] };
      const summaries = [];
      let applied = 0;

      for (let i = 0; i < ops.length; i++) {
        const op = ops[i] || {};
        if (op.op === 'write_markdown' && op.path) {
          const mdPath = String(op.path).endsWith('.md') ? String(op.path) : (String(op.path) + '.md');
          await fetch('/api/obsidian/markdown', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: mdPath, content: op.text || op.content || ('# ' + mdPath), expectedMtime: null })
          });
          summaries.push('New .md: ' + mdPath);
          applied++;
        } else if (op.op === 'create_canvas' && op.path) {
          const filePath = String(op.path).endsWith('.canvas') ? String(op.path) : (String(op.path) + '.canvas');
          const initNodes = Array.isArray(op.nodes) ? op.nodes : [];
          const initEdges = Array.isArray(op.edges) ? op.edges : [];
          await fetch('/api/obsidian/canvas', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: filePath, canvas: { nodes: initNodes, edges: initEdges }, expectedMtime: null })
          });
          summaries.push('New canvas: ' + filePath + ' (' + initNodes.length + ' cards)');
          applied++;
        } else if (op.op === 'add_node') {
          const type = op.type || 'text';
          const props = {
            id: op.id || undefined,
            x: typeof op.x === 'number' ? op.x : Math.round((160 - state.panX) / state.scale + applied * 40),
            y: typeof op.y === 'number' ? op.y : Math.round((140 - state.panY) / state.scale + applied * 40),
            width: typeof op.width === 'number' ? op.width : 280,
            height: typeof op.height === 'number' ? op.height : 150
          };
          if (type === 'text') props.text = op.text || op.label || 'AI Card';
          else if (type === 'file') props.file = op.file || '';
          else if (type === 'group') props.label = op.label || 'AI Group';
          else if (type === 'link') props.url = op.url || '';
          const node = window.ObsidianCanvasCodec
            ? window.ObsidianCanvasCodec.createNode(type, props)
            : Object.assign({ id: op.id || ('ai_' + Date.now().toString(16) + i), type: type }, props);
          state.canvasModel.nodes.push(node);
          summaries.push('+ Card (' + (node.text || node.label || node.file || node.id).slice(0, 30) + ')');
          applied++;
        } else if (op.op === 'update_node' && op.id) {
          const n = (state.canvasModel.nodes || []).find(function (x) { return x.id === op.id; });
          if (n) {
            if (op.text != null) n.text = op.text;
            if (op.label != null) n.label = op.label;
            if (typeof op.x === 'number') n.x = op.x;
            if (typeof op.y === 'number') n.y = op.y;
            summaries.push('~ Updated (' + op.id + ')');
            applied++;
          }
        } else if (op.op === 'delete_node' && op.id) {
          state.canvasModel.nodes = (state.canvasModel.nodes || []).filter(function (x) { return x.id !== op.id; });
          state.canvasModel.edges = (state.canvasModel.edges || []).filter(function (e) { return e.fromNode !== op.id && e.toNode !== op.id; });
          summaries.push('- Deleted card (' + op.id + ')');
          applied++;
        } else if (op.op === 'add_edge' && op.fromNode && op.toNode) {
          const edge = window.ObsidianCanvasCodec
            ? window.ObsidianCanvasCodec.createEdge(op.fromNode, op.fromSide || 'bottom', op.toNode, op.toSide || 'top', op.label || '')
            : { id: 'e_' + Date.now().toString(16) + i, fromNode: op.fromNode, fromSide: op.fromSide || 'bottom', toNode: op.toNode, toSide: op.toSide || 'top', label: op.label || '' };
          state.canvasModel.edges.push(edge);
          summaries.push('+ Edge (' + op.fromNode + ' → ' + op.toNode + ')');
          applied++;
        } else if (op.op === 'remove_edge') {
          state.canvasModel.edges = (state.canvasModel.edges || []).filter(function (e) {
            if (op.id && e.id === op.id) return false;
            if (op.fromNode && op.toNode && e.fromNode === op.fromNode && e.toNode === op.toNode) return false;
            return true;
          });
          summaries.push('- Removed edge');
          applied++;
        }
      }

      if (applied > 0) {
        markDirty('AI (' + applied + ' op(s)): ' + summaries.slice(0, 3).join(', '), actorLabel || 'deepseek-r1:8b', applied);
        renderCanvas();
      }
      return { applied: applied, summaries: summaries };
    },

    saveCanvas: async function (force) {
      if (!state.currentCanvasPath) {
        const name = prompt('New .canvas filename:', 'freeplan.canvas');
        if (!name) return;
        state.currentCanvasPath = name.endsWith('.canvas') ? name : (name + '.canvas');
      }
      const payload = window.ObsidianCanvasCodec
        ? window.ObsidianCanvasCodec.serializeCanvas(state.canvasModel)
        : state.canvasModel;
      const res = await fetch('/api/obsidian/canvas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: state.currentCanvasPath,
          canvas: payload,
          expectedMtime: force ? null : state.canvasMtime
        })
      });
      if (res.status === 409) {
        state.els.conflictBanner.hidden = false;
        setSyncBadge('conflict', '🔴 Conflict (409)');
        return;
      }
      if (res.ok) {
        const data = await res.json();
        state.canvasMtime = data.mtime || null;
        state.dirty = false;
        state.els.conflictBanner.hidden = true;
        setSyncBadge('synced', '🟢 Saved');
      }
    },

    openMarkdown: async function (relPath) {
      if (!relPath) return;
      const res = await fetch('/api/obsidian/markdown?path=' + encodeURIComponent(relPath));
      if (!res.ok) return;
      const data = await res.json();
      state.currentMdPath = data.path || relPath;
      state.mdMtime = data.mtime || null;
      state.els.mdTitle.textContent = '📝 ' + state.currentMdPath;
      state.els.mdTextarea.value = data.content || '';
      state.els.mdPreview.innerHTML = renderSimpleMd(data.content || '');
      state.els.mdModal.hidden = false;
    },

    saveMarkdown: async function () {
      if (!state.currentMdPath) return;
      const res = await fetch('/api/obsidian/markdown', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: state.currentMdPath,
          content: state.els.mdTextarea.value,
          expectedMtime: state.mdMtime
        })
      });
      if (res.status === 409) {
        if (confirm('This .md file was modified in Obsidian. Overwrite it?')) {
          state.mdMtime = null;
          return this.saveMarkdown();
        }
        return;
      }
      if (res.ok) {
        const data = await res.json();
        state.mdMtime = data.mtime || null;
        setSyncBadge('synced', '🟢 .md Saved');
        renderCanvas();
      }
    },

    createMarkdown: async function (name) {
      let fileName = name || prompt('New Markdown filename:', 'new-note.md');
      if (!fileName) return;
      fileName = fileName.trim();
      if (!fileName.endsWith('.md')) fileName += '.md';
      const res = await fetch('/api/obsidian/markdown', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: fileName, content: '# ' + fileName.replace(/\.md$/i, '') + '\n\n', expectedMtime: null })
      });
      if (res.ok) {
        await this.loadVault();
        await this.openMarkdown(fileName);
      }
    },

    deleteMarkdown: async function (relPath) {
      if (!confirm('Delete ' + relPath + '?')) return;
      const res = await fetch('/api/obsidian/markdown?path=' + encodeURIComponent(relPath), { method: 'DELETE' });
      if (res.ok) {
        state.els.mdModal.hidden = true;
        state.currentMdPath = '';
        await this.loadVault();
      }
    },

    fitView: function () {
      const nodes = state.canvasModel.nodes || [];
      if (!nodes.length || !state.els.stage) {
        state.panX = 80;
        state.panY = 80;
        state.scale = 1;
        applyTransform();
        return;
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      nodes.forEach(function (n) {
        const x = Number(n.x) || 0;
        const y = Number(n.y) || 0;
        const w = Number(n.width) || 260;
        const h = Number(n.height) || 140;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x + w > maxX) maxX = x + w;
        if (y + h > maxY) maxY = y + h;
      });
      const rect = state.els.stage.getBoundingClientRect();
      const vw = Math.max(300, rect.width || window.innerWidth);
      const vh = Math.max(300, rect.height || (window.innerHeight - 120));
      const bw = Math.max(100, maxX - minX + 120);
      const bh = Math.max(100, maxY - minY + 120);
      state.scale = Math.max(0.25, Math.min(1.2, Math.min(vw / bw, vh / bh)));
      state.panX = Math.round((vw - (maxX - minX) * state.scale) / 2 - minX * state.scale);
      state.panY = Math.round((vh - (maxY - minY) * state.scale) / 2 - minY * state.scale);
      applyTransform();
    },

    getAdapter: function () {
      return {
        getItems: function () {
          const items = [];
          (state.canvasModel.nodes || []).forEach(function (n) {
            items.push({
              id: n.id,
              kind: 'node',
              type: n.type || 'text',
              title: n.type === 'file' ? (n.file || 'File') : n.type === 'group' ? (n.label || 'Group') : (n.text || '').slice(0, 60) || 'Text Card',
              detail: n.text || n.file || n.label || n.url || ''
            });
          });
          (state.canvasModel.edges || []).forEach(function (e) {
            items.push({
              id: e.id,
              kind: 'edge',
              type: 'edge',
              title: e.label || (e.fromNode + ' → ' + e.toNode),
              detail: (e.fromSide || '') + ' → ' + (e.toSide || '')
            });
          });
          (state.vaultList.markdown || []).forEach(function (m) {
            items.push({
              id: 'md:' + m.path,
              kind: 'md',
              type: 'md',
              title: m.name,
              detail: m.path
            });
          });
          return items;
        },
        panTo: function (id) {
          if (String(id).startsWith('md:')) {
            ObsidianFreeplan.openMarkdown(String(id).slice(3));
            return;
          }
          const n = (state.canvasModel.nodes || []).find(function (x) { return x.id === id; });
          if (!n || !state.els.stage) return;
          const rect = state.els.stage.getBoundingClientRect();
          state.selectedId = n.id;
          state.panX = Math.round((rect.width || 800) / 2 - ((Number(n.x) || 0) + (Number(n.width) || 260) / 2) * state.scale);
          state.panY = Math.round((rect.height || 500) / 2 - ((Number(n.y) || 0) + (Number(n.height) || 140) / 2) * state.scale);
          renderCanvas();
        },
        createItem: function (type, data) {
          if (type === 'md') return ObsidianFreeplan.createMarkdown(data && data.name);
          const cx = Math.round((200 - state.panX) / state.scale);
          const cy = Math.round((160 - state.panY) / state.scale);
          const node = window.ObsidianCanvasCodec
            ? window.ObsidianCanvasCodec.createNode(type || 'text', Object.assign({ x: cx, y: cy }, data || {}))
            : Object.assign({ id: Date.now().toString(16), type: type || 'text', x: cx, y: cy, width: 260, height: 140 }, data || {});
          state.canvasModel.nodes.push(node);
          state.selectedId = node.id;
          markDirty();
          renderCanvas();
          return node;
        },
        updateItem: function (id, patch) {
          const n = (state.canvasModel.nodes || []).find(function (x) { return x.id === id; });
          if (n) {
            if (patch.title != null) {
              if (n.type === 'group') n.label = patch.title;
              else if (n.type === 'file') n.file = patch.title;
              else n.text = patch.title;
            }
            if (patch.text != null) n.text = patch.text;
            markDirty();
            renderCanvas();
            return true;
          }
          const e = (state.canvasModel.edges || []).find(function (x) { return x.id === id; });
          if (e) {
            if (patch.title != null) e.label = patch.title;
            markDirty();
            renderEdges();
            return true;
          }
          return false;
        },
        deleteItem: function (id) {
          const targetId = id || state.selectedId;
          if (!targetId) return false;
          if (String(targetId).startsWith('md:')) {
            return ObsidianFreeplan.deleteMarkdown(String(targetId).slice(3));
          }
          const beforeN = state.canvasModel.nodes.length;
          state.canvasModel.nodes = state.canvasModel.nodes.filter(function (n) { return n.id !== targetId; });
          state.canvasModel.edges = state.canvasModel.edges.filter(function (e) {
            return e.id !== targetId && e.fromNode !== targetId && e.toNode !== targetId;
          });
          if (state.selectedId === targetId) state.selectedId = null;
          markDirty();
          renderCanvas();
          return state.canvasModel.nodes.length !== beforeN;
        },
        save: function () { ObsidianFreeplan.saveCanvas(false); },
        fitView: function () { ObsidianFreeplan.fitView(); },
        openMarkdown: function (p) { ObsidianFreeplan.openMarkdown(p); }
      };
    }
  };

  window.ObsidianFreeplan = ObsidianFreeplan;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { ObsidianFreeplan.init(); });
  } else {
    ObsidianFreeplan.init();
  }
})(window, document);
