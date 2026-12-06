(function (window, document) {
  'use strict';

  const uiState = {
    query: '',
    filter: 'all',
    editingId: null,
    selectedId: null
  };

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable;
  }

  function getMode() {
    if (window.ObsidianFreeplan && typeof window.ObsidianFreeplan.isActive === 'function' && window.ObsidianFreeplan.isActive()) {
      return 'freeplan';
    }
    return 'blueprint';
  }

  function getBlueprintAdapter() {
    if (window.BlueprintAdapter) return window.BlueprintAdapter;
    return {
      getItems: function () {
        const st = window.BP_UML_STUDIO && window.BP_UML_STUDIO.getState
          ? window.BP_UML_STUDIO.getState()
          : { nodes: [], edges: [], regions: [] };
        const items = [];
        (st.nodes || []).forEach(function (n) {
          items.push({
            id: n.id,
            kind: 'node',
            type: n.layer || 'node',
            title: n.title || n.label || n.id,
            detail: (n.layer || 'no layer') + ' · ' + (n.status || 'planned') + (n.file ? (' · ' + n.file) : ''),
            status: n.status || 'planned'
          });
        });
        (st.edges || []).forEach(function (e, idx) {
          const eid = e.id || ('edge_' + idx + '_' + e.from + '_' + e.to);
          items.push({
            id: eid,
            kind: 'edge',
            type: 'edge',
            title: e.label || (e.from + ' → ' + e.to),
            detail: e.from + ' → ' + e.to
          });
        });
        (st.regions || []).forEach(function (r) {
          items.push({
            id: r.id,
            kind: 'md',
            type: r.priority || 'P1',
            title: (r.priority ? ('[' + r.priority + '] ') : '') + (r.title || r.id),
            rawTitle: r.title || r.id,
            detail: r.comment || r.note || ''
          });
        });
        return items;
      },
      panTo: function (id) {
        const st = window.BP_UML_STUDIO && window.BP_UML_STUDIO.getState ? window.BP_UML_STUDIO.getState() : { nodes: [] };
        const node = (st.nodes || []).find(function (n) { return n.id === id; });
        if (node && node.file && /\.canvas$/i.test(node.file) && window.ObsidianFreeplan) {
          window.ObsidianFreeplan.toggleMode(true);
          window.ObsidianFreeplan.openCanvas(node.file);
          return;
        }
        const el = document.querySelector('[data-node-id="' + id + '"], [data-region-id="' + id + '"], [data-id="' + id + '"]');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
          el.click();
        }
      },
      createItem: function (type, data) {
        if (!window.BP_UML_STUDIO || !window.BP_UML_STUDIO.getState) return null;
        const st = window.BP_UML_STUDIO.getState();
        const title = (data && data.title) || prompt('New Blueprint Node name:', 'New Component');
        if (!title) return null;
        const node = {
          id: 'NODE_' + String(Date.now()).slice(-4),
          title: title.trim(),
          layer: (data && data.layer) || 'core',
          status: (data && data.status) || 'planned',
          x: 160 + Math.floor(Math.random() * 180),
          y: 140 + Math.floor(Math.random() * 180)
        };
        st.nodes = st.nodes || [];
        st.nodes.push(node);
        window.BP_UML_STUDIO.setState(st);
        return node;
      },
      updateItem: function (id, patch) {
        if (!window.BP_UML_STUDIO || !window.BP_UML_STUDIO.getState) return false;
        const st = window.BP_UML_STUDIO.getState();
        const node = (st.nodes || []).find(function (n) { return n.id === id; });
        if (node) {
          if (patch.title != null) node.title = patch.title;
          if (patch.status != null) node.status = patch.status;
          window.BP_UML_STUDIO.setState(st);
          return true;
        }
        const region = (st.regions || []).find(function (r) { return r.id === id; });
        if (region) {
          if (patch.title != null) region.title = patch.title;
          if (patch.comment != null) region.comment = patch.comment;
          else if (patch.detail != null) region.comment = patch.detail;
          window.BP_UML_STUDIO.setState(st);
          return true;
        }
        return false;
      },
      deleteItem: function (id) {
        if (!window.BP_UML_STUDIO || !window.BP_UML_STUDIO.getState) return false;
        const st = window.BP_UML_STUDIO.getState();
        st.nodes = (st.nodes || []).filter(function (n) { return n.id !== id; });
        st.edges = (st.edges || []).filter(function (e, idx) {
          const eid = e.id || ('edge_' + idx + '_' + e.from + '_' + e.to);
          return eid !== id && e.from !== id && e.to !== id;
        });
        st.regions = (st.regions || []).filter(function (r) { return r.id !== id; });
        window.BP_UML_STUDIO.setState(st);
        return true;
      },
      save: function () {
        if (window.BP_UML_STUDIO && window.BP_UML_STUDIO.persistState) {
          window.BP_UML_STUDIO.persistState(false);
        }
      },
      fitView: function () {
        const btn = document.getElementById('btnFitAll');
        if (btn) btn.click();
      }
    };
  }

  function getActiveAdapter() {
    if (getMode() === 'freeplan' && window.ObsidianFreeplan && window.ObsidianFreeplan.getAdapter) {
      return window.ObsidianFreeplan.getAdapter();
    }
    return getBlueprintAdapter();
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildDrawer() {
    if (document.getElementById('unifiedCrudDrawer')) return;

    const drawer = document.createElement('aside');
    drawer.id = 'unifiedCrudDrawer';
    drawer.className = 'ucd-drawer';
    drawer.hidden = true;
    drawer.innerHTML = [
      '<header class="ucd-header">',
      '  <span id="ucdModeBadge" class="ucd-mode-badge">📐 Blueprint UML Mode</span>',
      '  <div class="ucd-header-actions">',
      '    <button type="button" id="ucdRefreshBtn" class="bp-btn" title="Refresh List">🔄</button>',
      '    <button type="button" id="ucdCloseBtn" class="bp-btn" title="Close (Esc)">✕</button>',
      '  </div>',
      '</header>',
      '<div id="ucdQuickCreate" class="ucd-quick-create"></div>',
      '<div class="ucd-search-box">',
      '  <input type="search" id="ucdSearchInput" class="obs-input" placeholder="🔍 Search entire map (card, edge, .md, layer)..." aria-label="Search Entire Map">',
      '</div>',
      '<div id="ucdFilters" class="ucd-filters">',
      '  <button type="button" data-filter="all" class="active">All</button>',
      '  <button type="button" data-filter="node">Card / Node</button>',
      '  <button type="button" data-filter="edge">Edge</button>',
      '  <button type="button" data-filter="md">.md / Region</button>',
      '</div>',
      '<div id="ucdStats" class="ucd-stats"></div>',
      '<ul id="ucdResults" class="ucd-results"></ul>',
      '<footer class="ucd-footer">',
      '  <span>Shortcuts: <code>Ctrl+K</code> Search · <code>Ctrl+S</code> Save · <code>N</code> New · <code>F</code> Fit · <code>Esc</code> Close</span>',
      '</footer>'
    ].join('\n');

    document.body.appendChild(drawer);

    document.getElementById('ucdCloseBtn').addEventListener('click', closeDrawer);
    document.getElementById('ucdRefreshBtn').addEventListener('click', refresh);

    const searchInput = document.getElementById('ucdSearchInput');
    searchInput.addEventListener('input', function () {
      uiState.query = this.value || '';
      refresh();
    });

    document.getElementById('ucdFilters').addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      uiState.filter = btn.dataset.filter;
      this.querySelectorAll('button').forEach(function (b) { b.classList.toggle('active', b === btn); });
      refresh();
    });

    document.getElementById('ucdQuickCreate').addEventListener('click', async function (e) {
      const btn = e.target.closest('button[data-create]');
      if (!btn) return;
      const adapter = getActiveAdapter();
      const kind = btn.dataset.create;
      if (kind === 'text') {
        const txt = prompt('New text card content:', 'New Note');
        if (txt !== null) adapter.createItem('text', { text: txt });
      } else if (kind === 'group') {
        const lbl = prompt('New group name:', 'New Group');
        if (lbl !== null) adapter.createItem('group', { label: lbl });
      } else if (kind === 'md') {
        await adapter.createItem('md');
      } else if (kind === 'node') {
        adapter.createItem('node');
      }
      refresh();
    });
  }

  function renderQuickCreateBar() {
    const bar = document.getElementById('ucdQuickCreate');
    const badge = document.getElementById('ucdModeBadge');
    const mode = getMode();
    if (badge) {
      badge.textContent = mode === 'freeplan' ? '🗺️ Freeplan (Obsidian)' : '📐 Blueprint UML';
    }
    if (!bar) return;
    if (mode === 'freeplan') {
      bar.innerHTML =
        '<button type="button" class="bp-btn" data-create="text">+ Text</button>' +
        '<button type="button" class="bp-btn purple" data-create="group">+ Group</button>' +
        '<button type="button" class="bp-btn green" data-create="md">+ .md Note</button>';
    } else {
      bar.innerHTML =
        '<button type="button" class="bp-btn cyan" data-create="node">+ New Node</button>';
    }
  }

  function refresh() {
    const listEl = document.getElementById('ucdResults');
    const statsEl = document.getElementById('ucdStats');
    if (!listEl) return;

    renderQuickCreateBar();

    const adapter = getActiveAdapter();
    const allItems = (adapter && typeof adapter.getItems === 'function') ? adapter.getItems() : [];
    const q = uiState.query.trim().toLowerCase();

    const filtered = allItems.filter(function (item) {
      if (uiState.filter !== 'all' && item.kind !== uiState.filter) return false;
      if (!q) return true;
      const hay = ((item.title || '') + ' ' + (item.detail || '') + ' ' + (item.type || '') + ' ' + (item.id || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (statsEl) {
      statsEl.textContent = 'Showing ' + filtered.length + ' / ' + allItems.length + ' items';
    }

    listEl.innerHTML = '';
    if (!filtered.length) {
      const empty = document.createElement('li');
      empty.className = 'ucd-empty';
      empty.textContent = 'No matching items found.';
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach(function (item) {
      const li = document.createElement('li');
      li.className = 'ucd-item' + (uiState.selectedId === item.id ? ' ucd-selected' : '');

      if (uiState.editingId === item.id) {
        const isBpNode = getMode() === 'blueprint' && item.kind === 'node';
        const isBpRegion = getMode() === 'blueprint' && item.kind === 'md';
        li.innerHTML =
          '<div class="ucd-edit-form">' +
          '  <input type="text" class="obs-input ucd-edit-title" value="' + esc(item.rawTitle != null ? item.rawTitle : item.title) + '">' +
          (isBpNode
            ? '<select class="obs-select ucd-edit-status">' +
              '<option value="done"' + ((item.status === 'done' || item.status === 'working') ? ' selected' : '') + '>🟢 Working (Shield)</option>' +
              '<option value="partial"' + (item.status === 'partial' ? ' selected' : '') + '>🟡 Partial</option>' +
              '<option value="broken"' + (item.status === 'broken' ? ' selected' : '') + '>🔴 Broken</option>' +
              '<option value="planned"' + (item.status === 'planned' ? ' selected' : '') + '>⚪ Planned</option>' +
              '</select>'
            : '') +
          (isBpRegion
            ? '<input type="text" class="obs-input ucd-edit-comment" placeholder="Region comment..." value="' + esc(item.detail || '') + '">'
            : '') +
          '  <div class="ucd-edit-actions">' +
          '    <button type="button" class="bp-btn green ucd-save-edit">Save</button>' +
          '    <button type="button" class="bp-btn ucd-cancel-edit">Cancel</button>' +
          '  </div>' +
          '</div>';

        li.querySelector('.ucd-save-edit').addEventListener('click', function () {
          const newTitle = li.querySelector('.ucd-edit-title').value;
          const stSel = li.querySelector('.ucd-edit-status');
          const commentInput = li.querySelector('.ucd-edit-comment');
          const patch = { title: newTitle };
          if (stSel) patch.status = stSel.value;
          if (commentInput) {
            patch.comment = commentInput.value;
            patch.detail = commentInput.value;
          }
          adapter.updateItem(item.id, patch);
          uiState.editingId = null;
          refresh();
        });
        li.querySelector('.ucd-cancel-edit').addEventListener('click', function () {
          uiState.editingId = null;
          refresh();
        });
      } else {
        const icon = item.kind === 'edge' ? '🔗' : item.kind === 'md' ? '📝' : '📦';
        li.innerHTML =
          '<div class="ucd-item-main" title="Focus on map">' +
          '  <div class="ucd-item-title">' + icon + ' ' + esc(item.title) + '</div>' +
          '  <div class="ucd-item-detail">' + esc(item.detail || item.type) + '</div>' +
          '</div>' +
          '<div class="ucd-item-actions">' +
          (item.kind !== 'md' || getMode() === 'blueprint'
            ? '<button type="button" class="bp-btn ucd-btn-edit" title="Edit">✏️</button>'
            : '<button type="button" class="bp-btn cyan ucd-btn-open" title="Open Markdown">📖</button>') +
          '  <button type="button" class="bp-btn amber ucd-btn-del" title="Delete">🗑️</button>' +
          '</div>';

        li.querySelector('.ucd-item-main').addEventListener('click', function () {
          uiState.selectedId = item.id;
          adapter.panTo(item.id);
          refresh();
        });
        const editBtn = li.querySelector('.ucd-btn-edit');
        if (editBtn) {
          editBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            uiState.editingId = item.id;
            refresh();
          });
        }
        const openBtn = li.querySelector('.ucd-btn-open');
        if (openBtn) {
          openBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            adapter.panTo(item.id);
          });
        }
        li.querySelector('.ucd-btn-del').addEventListener('click', async function (e) {
          e.stopPropagation();
          if (!confirm('Delete "' + item.title + '"?')) return;
          await adapter.deleteItem(item.id);
          if (uiState.selectedId === item.id) uiState.selectedId = null;
          refresh();
        });
      }

      listEl.appendChild(li);
    });
  }

  function openDrawer() {
    buildDrawer();
    const drawer = document.getElementById('unifiedCrudDrawer');
    if (!drawer) return;
    drawer.hidden = false;
    refresh();
    const input = document.getElementById('ucdSearchInput');
    if (input) setTimeout(function () { input.focus(); }, 20);
  }

  function closeDrawer() {
    const drawer = document.getElementById('unifiedCrudDrawer');
    if (drawer) drawer.hidden = true;
    uiState.editingId = null;
  }

  function toggleDrawer() {
    buildDrawer();
    const drawer = document.getElementById('unifiedCrudDrawer');
    if (!drawer) return;
    if (drawer.hidden) openDrawer();
    else closeDrawer();
  }

  function init() {
    buildDrawer();
    const btn = document.getElementById('btnUnifiedSearch');
    if (btn) btn.addEventListener('click', toggleDrawer);

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        toggleDrawer();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        const adapter = getActiveAdapter();
        if (adapter && adapter.save) adapter.save();
        return;
      }
      if (e.key === 'Escape') {
        closeDrawer();
        const mdModal = document.getElementById('obsMdModal');
        if (mdModal) mdModal.hidden = true;
        return;
      }

      if (isTypingTarget(document.activeElement)) return;

      const adapter = getActiveAdapter();
      if (e.key === '/') {
        e.preventDefault();
        openDrawer();
      } else if (e.key === 'n' || e.key === 'N') {
        if (getMode() === 'freeplan') adapter.createItem('text', { text: 'New Note' });
        else adapter.createItem('node');
        refresh();
      } else if ((e.key === 'g' || e.key === 'G') && getMode() === 'freeplan') {
        adapter.createItem('group', { label: 'New Group' });
        refresh();
      } else if ((e.key === 'm' || e.key === 'M') && getMode() === 'freeplan') {
        adapter.createItem('md');
      } else if (e.key === 'f' || e.key === 'F') {
        if (adapter && adapter.fitView) adapter.fitView();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (uiState.selectedId && adapter && adapter.deleteItem) {
          adapter.deleteItem(uiState.selectedId);
          uiState.selectedId = null;
          refresh();
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.UnifiedMapSearchCrud = {
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    toggleDrawer: toggleDrawer,
    refresh: refresh,
    getMode: getMode,
    getActiveAdapter: getActiveAdapter
  };
})(window, document);
