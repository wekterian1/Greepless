(function (window, document) {
  'use strict';

  const uiState = {
    open: false,
    query: '',
    filter: 'all',
    statusFilter: 'all',
    searchScope: 'all',
    editingId: null,
    selectedId: null,
    selectedSource: null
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

  function getFreeplanAdapter() {
    if (window.ObsidianFreeplan && typeof window.ObsidianFreeplan.getAdapter === 'function') {
      return window.ObsidianFreeplan.getAdapter();
    }
    return null;
  }

  function getAdapterForSource(source) {
    if (source === 'freeplan') {
      const fp = getFreeplanAdapter();
      if (fp) return fp;
    }
    return getBlueprintAdapter();
  }

  function getActiveAdapter() {
    if (getMode() === 'freeplan') {
      const fp = getFreeplanAdapter();
      if (fp) return fp;
    }
    return getBlueprintAdapter();
  }

  function normalizeStatus(status) {
    const s = String(status || '').toLowerCase();
    if (s === 'working' || s === 'done') return 'done';
    return s;
  }

  function tagItems(items, source) {
    return (Array.isArray(items) ? items : []).map(function (item) {
      return Object.assign({}, item, { _source: source });
    });
  }

  function getScopedItems() {
    const mode = getMode();
    if (uiState.searchScope === 'active') {
      const adapter = getActiveAdapter();
      const raw = (adapter && typeof adapter.getItems === 'function') ? adapter.getItems() : [];
      return tagItems(raw, mode);
    }
    const bpAdapter = getBlueprintAdapter();
    const bpItems = (bpAdapter && typeof bpAdapter.getItems === 'function')
      ? tagItems(bpAdapter.getItems(), 'blueprint')
      : [];
    const fpAdapter = getFreeplanAdapter();
    const fpItems = (fpAdapter && typeof fpAdapter.getItems === 'function')
      ? tagItems(fpAdapter.getItems(), 'freeplan')
      : [];
    return bpItems.concat(fpItems);
  }

  function getFilteredItems(allItems) {
    const sourceItems = Array.isArray(allItems) ? allItems : getScopedItems();
    const q = uiState.query.trim().toLowerCase();
    return sourceItems.filter(function (item) {
      if (uiState.filter !== 'all' && item.kind !== uiState.filter) return false;
      if (uiState.statusFilter !== 'all') {
        if (normalizeStatus(item.status) !== uiState.statusFilter) return false;
      }
      if (!q) return true;
      const sourceLabel = item._source === 'freeplan' ? 'freeplan' : 'canvas blueprint';
      const hay = ((item.title || '') + ' ' + (item.detail || '') + ' ' + (item.type || '') + ' ' + (item.id || '') + ' ' + (item.status || '') + ' ' + sourceLabel).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }

  function setStatusFilter(status) {
    const allowed = { all: true, done: true, partial: true, broken: true, planned: true };
    const normalized = status === 'working' ? 'done' : String(status || 'all').toLowerCase();
    uiState.statusFilter = allowed[normalized] ? normalized : 'all';
    const bar = document.getElementById('ucdStatusFilters');
    if (bar && typeof bar.querySelectorAll === 'function') {
      bar.querySelectorAll('button[data-status]').forEach(function (b) {
        if (b.classList) b.classList.toggle('active', b.dataset && b.dataset.status === uiState.statusFilter);
      });
    }
    refresh();
  }

  function setSearchScope(scope) {
    uiState.searchScope = scope === 'active' ? 'active' : 'all';
    refresh();
  }

  function setQuery(query) {
    uiState.query = String(query == null ? '' : query);
    const input = document.getElementById('ucdSearchInput');
    if (input) input.value = uiState.query;
    refresh();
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
      '    <button type="button" id="ucdScopeToggle" class="bp-btn" title="Toggle Search Scope (All Maps vs Active Map)">🌐 All Maps</button>',
      '    <button type="button" id="ucdRefreshBtn" class="bp-btn" title="Refresh List">🔄</button>',
      '    <button type="button" id="ucdCloseBtn" class="bp-btn" title="Close (Esc)">✕</button>',
      '  </div>',
      '</header>',
      '<div id="ucdQuickCreate" class="ucd-quick-create"></div>',
      '<div class="ucd-search-box">',
      '  <input type="search" id="ucdSearchInput" class="obs-input" placeholder="🔍 Search Canvas + Freeplan (card, edge, .md, layer)..." aria-label="Search Entire Map">',
      '</div>',
      '<div id="ucdFilters" class="ucd-filters">',
      '  <button type="button" data-filter="all" class="active">All</button>',
      '  <button type="button" data-filter="node">Card / Node</button>',
      '  <button type="button" data-filter="edge">Edge</button>',
      '  <button type="button" data-filter="md">.md / Region</button>',
      '</div>',
      '<div id="ucdStatusFilters" class="ucd-filters ucd-status-filters">',
      '  <button type="button" data-status="all" class="active">All Status</button>',
      '  <button type="button" data-status="done">🟢 Working</button>',
      '  <button type="button" data-status="partial">🟡 Partial</button>',
      '  <button type="button" data-status="broken">🔴 Broken</button>',
      '  <button type="button" data-status="planned">⚪ Planned</button>',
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

    const scopeBtn = document.getElementById('ucdScopeToggle');
    if (scopeBtn) {
      scopeBtn.addEventListener('click', function () {
        setSearchScope(uiState.searchScope === 'all' ? 'active' : 'all');
      });
    }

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

    const statusFiltersEl = document.getElementById('ucdStatusFilters');
    if (statusFiltersEl) {
      statusFiltersEl.addEventListener('click', function (e) {
        const btn = e.target.closest('button[data-status]');
        if (!btn) return;
        setStatusFilter(btn.dataset.status);
      });
    }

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
    const scopeBtn = document.getElementById('ucdScopeToggle');
    const statusBar = document.getElementById('ucdStatusFilters');
    const mode = getMode();
    if (badge) {
      badge.textContent = mode === 'freeplan' ? '🗺️ Freeplan (Obsidian)' : '📐 Blueprint UML';
    }
    if (scopeBtn) {
      scopeBtn.textContent = uiState.searchScope === 'all' ? '🌐 All Maps' : '📍 Active Map';
      scopeBtn.title = uiState.searchScope === 'all'
        ? 'Searching Both: Canvas + Freeplan (click for Active Map only)'
        : 'Searching Active Map only (click for Both: Canvas + Freeplan)';
    }
    if (statusBar) {
      statusBar.hidden = (mode === 'freeplan' && uiState.searchScope === 'active');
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

    const allItems = getScopedItems();
    const filtered = getFilteredItems(allItems);

    if (statsEl) {
      const scopeLabel = uiState.searchScope === 'all' ? ' (All Maps)' : ' (Active Map)';
      statsEl.textContent = 'Showing ' + filtered.length + ' / ' + allItems.length + ' items' + scopeLabel;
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
      const itemSource = item._source || getMode();
      const itemAdapter = getAdapterForSource(itemSource);
      const li = document.createElement('li');
      li.className = 'ucd-item' + (uiState.selectedId === item.id && (!uiState.selectedSource || uiState.selectedSource === itemSource) ? ' ucd-selected' : '');

      if (uiState.editingId === item.id && (!uiState.selectedSource || uiState.selectedSource === itemSource)) {
        const isBpNode = itemSource === 'blueprint' && item.kind === 'node';
        const isBpRegion = itemSource === 'blueprint' && item.kind === 'md';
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
          itemAdapter.updateItem(item.id, patch);
          uiState.editingId = null;
          refresh();
        });
        li.querySelector('.ucd-cancel-edit').addEventListener('click', function () {
          uiState.editingId = null;
          refresh();
        });
      } else {
        const icon = item.kind === 'edge' ? '🔗' : item.kind === 'md' ? '📝' : '📦';
        const sourceTag = uiState.searchScope === 'all'
          ? (itemSource === 'freeplan' ? '[Freeplan] ' : '[Canvas] ')
          : '';
        li.innerHTML =
          '<div class="ucd-item-main" title="Focus on map">' +
          '  <div class="ucd-item-title">' + icon + ' ' + esc(item.title) + '</div>' +
          '  <div class="ucd-item-detail">' + esc(sourceTag + (item.detail || item.type || '')) + '</div>' +
          '</div>' +
          '<div class="ucd-item-actions">' +
          (item.kind !== 'md' || itemSource === 'blueprint'
            ? '<button type="button" class="bp-btn ucd-btn-edit" title="Edit">✏️</button>'
            : '<button type="button" class="bp-btn cyan ucd-btn-open" title="Open Markdown">📖</button>') +
          '  <button type="button" class="bp-btn amber ucd-btn-del" title="Delete">🗑️</button>' +
          '</div>';

        li.querySelector('.ucd-item-main').addEventListener('click', function () {
          uiState.selectedId = item.id;
          uiState.selectedSource = itemSource;
          if (itemSource !== getMode() && window.ObsidianFreeplan && typeof window.ObsidianFreeplan.toggleMode === 'function') {
            window.ObsidianFreeplan.toggleMode(itemSource === 'freeplan');
          }
          if (itemAdapter && typeof itemAdapter.panTo === 'function') {
            itemAdapter.panTo(item.id);
          }
          refresh();
        });
        const editBtn = li.querySelector('.ucd-btn-edit');
        if (editBtn) {
          editBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            uiState.editingId = item.id;
            uiState.selectedSource = itemSource;
            refresh();
          });
        }
        const openBtn = li.querySelector('.ucd-btn-open');
        if (openBtn) {
          openBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (itemSource !== getMode() && window.ObsidianFreeplan && typeof window.ObsidianFreeplan.toggleMode === 'function') {
              window.ObsidianFreeplan.toggleMode(itemSource === 'freeplan');
            }
            if (itemAdapter && typeof itemAdapter.panTo === 'function') {
              itemAdapter.panTo(item.id);
            }
          });
        }
        li.querySelector('.ucd-btn-del').addEventListener('click', async function (e) {
          e.stopPropagation();
          if (!confirm('Delete "' + item.title + '"?')) return;
          await itemAdapter.deleteItem(item.id);
          if (uiState.selectedId === item.id) {
            uiState.selectedId = null;
            uiState.selectedSource = null;
          }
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
    uiState.open = true;
    drawer.hidden = false;
    refresh();
    const input = document.getElementById('ucdSearchInput');
    if (input) setTimeout(function () { input.focus(); }, 20);
  }

  function closeDrawer() {
    const drawer = document.getElementById('unifiedCrudDrawer');
    uiState.open = false;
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
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const mode = getMode();
      const allowSingleKeyShortcuts = mode === 'freeplan' || uiState.open === true;
      const adapter = getActiveAdapter();

      if (e.key === '/') {
        e.preventDefault();
        openDrawer();
      } else if ((e.key === 'n' || e.key === 'N') && allowSingleKeyShortcuts) {
        if (mode === 'freeplan') adapter.createItem('text', { text: 'New Note' });
        else adapter.createItem('node');
        refresh();
      } else if ((e.key === 'g' || e.key === 'G') && mode === 'freeplan') {
        adapter.createItem('group', { label: 'New Group' });
        refresh();
      } else if ((e.key === 'm' || e.key === 'M') && mode === 'freeplan') {
        adapter.createItem('md');
      } else if ((e.key === 'f' || e.key === 'F') && allowSingleKeyShortcuts) {
        if (adapter && adapter.fitView) adapter.fitView();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && allowSingleKeyShortcuts) {
        const delAdapter = getAdapterForSource(uiState.selectedSource || mode);
        if (uiState.selectedId && delAdapter && delAdapter.deleteItem) {
          delAdapter.deleteItem(uiState.selectedId);
          uiState.selectedId = null;
          uiState.selectedSource = null;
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
    getActiveAdapter: getActiveAdapter,
    getScopedItems: getScopedItems,
    getFilteredItems: getFilteredItems,
    setStatusFilter: setStatusFilter,
    setSearchScope: setSearchScope,
    setQuery: setQuery,
    getUiState: function () { return Object.assign({}, uiState); }
  };
})(window, document);
