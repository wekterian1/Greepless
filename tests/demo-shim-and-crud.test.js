'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SHIM_PATH = path.join(ROOT, 'ui', 'static-demo-shim.js');
const CRUD_PATH = path.join(ROOT, 'ui', 'unified-map-search-crud.js');

async function testStaticDemoShim() {
  const code = fs.readFileSync(SHIM_PATH, 'utf8');

  class MockResponse {
    constructor(body, init) {
      this._body = String(body || '');
      this.status = (init && init.status) || 200;
      this.ok = this.status >= 200 && this.status < 300;
      this.headers = (init && init.headers) || {};
    }
    async json() { return JSON.parse(this._body); }
    async text() { return this._body; }
  }

  const fakeState = {
    projectName: 'Greepless',
    nodes: [{ id: 'N1', title: 'Server', layer: 'core', status: 'working' }],
    edges: [{ id: 'E1', from: 'N1', to: 'N1', label: 'loop' }],
    regions: []
  };

  const mockDocument = {
    readyState: 'complete',
    querySelector: () => null,
    getElementById: () => null,
    addEventListener: () => {}
  };

  const mockWindow = {
    location: { hostname: 'wekterian1.github.io', search: '' },
    fetch: async (url) => {
      if (String(url).includes('blueprint_state.json')) {
        return new MockResponse(JSON.stringify(fakeState), { status: 200 });
      }
      return new MockResponse('Not found', { status: 404 });
    }
  };

  const sandbox = {
    window: mockWindow,
    document: mockDocument,
    URL,
    Response: MockResponse,
    Date,
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'static-demo-shim.js' });

  assert.strictEqual(mockWindow.GREEPLESS_STATIC_DEMO, true, 'Demo flag must be enabled on *.github.io');

  // 1. POST /api/drift must succeed (not blocked by write-blocker)
  const driftRes = await mockWindow.fetch('/api/drift', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state: fakeState })
  });
  const driftData = await driftRes.json();
  assert.strictEqual(driftData.ok, true, 'POST /api/drift must return ok: true');
  assert.strictEqual(driftData.drift.freshnessScore, 100, 'POST /api/drift must return freshnessScore: 100');
  assert.strictEqual(driftData.drift.synced, true, 'POST /api/drift must return synced: true');

  // 2. GET /api/blueprint must include tree and projectName
  const bpRes = await mockWindow.fetch('/api/blueprint');
  const bpData = await bpRes.json();
  assert.strictEqual(bpData.ok, true);
  assert.strictEqual(bpData.projectName, 'Greepless (Live Preview)');
  assert.ok(Array.isArray(bpData.tree) && bpData.tree.length > 0, 'GET /api/blueprint must include non-empty tree');
  assert.ok(bpData.state && Array.isArray(bpData.state.nodes), 'GET /api/blueprint must include state');

  // 3. GET /api/obsidian/config
  const obsCfg = await (await mockWindow.fetch('/api/obsidian/config')).json();
  assert.strictEqual(obsCfg.ok, true);
  assert.strictEqual(obsCfg.vaultRoot, '~/Documents/obsidian/demo-vault');

  // 4. GET /api/obsidian/list (exact schema consumed by ui/obsidian-freeplan.js)
  const obsList = await (await mockWindow.fetch('/api/obsidian/list')).json();
  assert.strictEqual(obsList.ok, true);
  assert.ok(Array.isArray(obsList.canvas) && obsList.canvas[0].path === 'architecture-plan.canvas', 'obsidian/list must expose canvas array with path');
  assert.ok(Array.isArray(obsList.markdown) && obsList.markdown[0].path === 'overview.md', 'obsidian/list must expose markdown array with path');
  assert.ok(Array.isArray(obsList.assets), 'obsidian/list must expose assets array');

  // 5. GET /api/obsidian/canvas (stable mtime to avoid false conflict banners)
  const obsCanvas1 = await (await mockWindow.fetch('/api/obsidian/canvas?path=architecture-plan.canvas')).json();
  const obsCanvas2 = await (await mockWindow.fetch('/api/obsidian/canvas?path=architecture-plan.canvas')).json();
  assert.strictEqual(obsCanvas1.ok, true);
  assert.strictEqual(obsCanvas1.path, 'architecture-plan.canvas');
  assert.ok(obsCanvas1.canvas && Array.isArray(obsCanvas1.canvas.nodes) && obsCanvas1.canvas.nodes.length > 0);
  assert.strictEqual(typeof obsCanvas1.mtime, 'number');
  assert.strictEqual(obsCanvas1.mtime, obsCanvas2.mtime, 'Canvas mtime must remain stable across polls');

  // 6. GET /api/obsidian/markdown
  const obsMd = await (await mockWindow.fetch('/api/obsidian/markdown?path=overview.md')).json();
  assert.strictEqual(obsMd.ok, true);
  assert.strictEqual(obsMd.path, 'overview.md');
  assert.ok(typeof obsMd.content === 'string' && obsMd.content.includes('Greepless'));

  // 7. GET /api/runners
  const runners = await (await mockWindow.fetch('/api/runners')).json();
  assert.strictEqual(runners.ok, true);
  assert.ok(Array.isArray(runners.apis) && Array.isArray(runners.presets));

  // 8. GET /api/security
  const sec = await (await mockWindow.fetch('/api/security')).json();
  assert.strictEqual(sec.ok, true);
  assert.strictEqual(sec.policy.allowInternet, false);
  assert.ok(Array.isArray(sec.policy.allowedDomains));

  // 9. GET /api/ui-builder
  const uiBuilder = await (await mockWindow.fetch('/api/ui-builder')).json();
  assert.strictEqual(uiBuilder.ok, true);
  assert.ok(Array.isArray(uiBuilder.components) && Array.isArray(uiBuilder.assets));

  // 10. Write operations like POST /api/blueprint must still be blocked with readOnlyDemo: true
  const writeRes = await (await mockWindow.fetch('/api/blueprint', {
    method: 'POST',
    body: JSON.stringify({ state: fakeState })
  })).json();
  assert.strictEqual(writeRes.ok, false);
  assert.strictEqual(writeRes.readOnlyDemo, true);

  console.log('  [PASS] static-demo-shim.js route & schema parity verified');
}

function testUnifiedMapSearchCrud() {
  const code = fs.readFileSync(CRUD_PATH, 'utf8');

  // Ensure dead #btnFitView selector is completely removed and #btnFitAll is used
  assert.strictEqual(code.indexOf('btnFitView'), -1, 'Dead #btnFitView selector must not exist in unified-map-search-crud.js');
  assert.notStrictEqual(code.indexOf('btnFitAll'), -1, '#btnFitAll selector must be used for fitView');

  let currentState = {
    nodes: [
      { id: 'N1', title: 'Primary API', layer: 'api', status: 'working' },
      { id: 'N2', label: 'Legacy Label Node', layer: 'core', status: 'planned' }
    ],
    edges: [{ id: 'E1', from: 'N1', to: 'N2', label: 'calls' }],
    regions: [
      { id: 'R1', title: 'Auth Boundary', priority: 'P1', comment: 'Initial comment' },
      { id: 'R2', title: 'Legacy Region', priority: 'P2', note: 'Legacy note' }
    ]
  };
  let setStateCalls = 0;
  let fitAllClicked = false;

  const elementsById = {
    btnFitAll: { click: () => { fitAllClicked = true; } }
  };

  function createMockEl(tag) {
    return {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      innerHTML: '',
      children: [],
      addEventListener: () => {},
      querySelector: () => null,
      querySelectorAll: () => [],
      appendChild: function (child) {
        this.children.push(child);
        if (child && child.id) elementsById[child.id] = child;
        return child;
      }
    };
  }

  // Register drawer child buttons so buildDrawer() listeners bind cleanly
  ['ucdCloseBtn', 'ucdRefreshBtn', 'ucdSearchInput', 'ucdFilters', 'ucdQuickCreate'].forEach((id) => {
    elementsById[id] = createMockEl('DIV');
  });

  const mockDocument = {
    readyState: 'complete',
    body: createMockEl('BODY'),
    activeElement: null,
    createElement: createMockEl,
    getElementById: (id) => elementsById[id] || null,
    querySelector: () => null,
    addEventListener: () => {}
  };

  const mockWindow = {
    BP_UML_STUDIO: {
      getState: () => currentState,
      setState: (st) => {
        currentState = st;
        setStateCalls += 1;
      },
      persistState: () => {}
    }
  };

  const sandbox = {
    window: mockWindow,
    document: mockDocument,
    setTimeout,
    prompt: () => 'Prompted Node',
    confirm: () => true,
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'unified-map-search-crud.js' });

  const adapter = mockWindow.UnifiedMapSearchCrud.getActiveAdapter();
  const items = adapter.getItems();

  const itemN1 = items.find((x) => x.id === 'N1');
  const itemN2 = items.find((x) => x.id === 'N2');
  const itemR1 = items.find((x) => x.id === 'R1');
  const itemR2 = items.find((x) => x.id === 'R2');

  assert.strictEqual(itemN1.title, 'Primary API', 'Node must read node.title');
  assert.strictEqual(itemN2.title, 'Legacy Label Node', 'Node must fall back to node.label');
  assert.strictEqual(itemR1.detail, 'Initial comment', 'Region must read region.comment');
  assert.strictEqual(itemR2.detail, 'Legacy note', 'Region must fall back to region.note');

  // Update node -> must mutate node.title and call setState
  const okNode = adapter.updateItem('N1', { title: 'Renamed API', status: 'partial' });
  assert.strictEqual(okNode, true);
  assert.strictEqual(currentState.nodes[0].title, 'Renamed API');
  assert.strictEqual(currentState.nodes[0].status, 'partial');
  assert.strictEqual(setStateCalls, 1);

  // Update region -> must mutate region.title & region.comment and call setState
  const okReg = adapter.updateItem('R1', { title: 'Updated Boundary', comment: 'New review comment' });
  assert.strictEqual(okReg, true);
  assert.strictEqual(currentState.regions[0].title, 'Updated Boundary');
  assert.strictEqual(currentState.regions[0].comment, 'New review comment');
  assert.strictEqual(setStateCalls, 2);

  // Create node -> must populate node.title and call setState
  const created = adapter.createItem('node', { title: 'Gateway IC' });
  assert.strictEqual(created.title, 'Gateway IC');
  assert.strictEqual(setStateCalls, 3);

  // fitView -> must click #btnFitAll
  adapter.fitView();
  assert.strictEqual(fitAllClicked, true, 'fitView must click #btnFitAll');

  console.log('  [PASS] unified-map-search-crud.js schema & #btnFitAll verified');
}

function testShortcutsStatusFiltersAndDualModeSearch() {
  const code = fs.readFileSync(CRUD_PATH, 'utf8');

  let freeplanActive = false;
  let toggleModeCalls = [];
  let freeplanCreates = 0;
  let freeplanFits = 0;
  let freeplanDeletes = [];
  let freeplanPanTos = [];
  let bpCreates = 0;
  let bpFits = 0;
  let bpDeletes = [];
  let bpPanTos = [];

  const bpNodes = [
    { id: 'N_WORK', title: 'Legacy Working Service', layer: 'api', status: 'working' },
    { id: 'N_DONE', title: 'Done Auth Service', layer: 'core', status: 'done' },
    { id: 'N_PART', title: 'Partial Sync Worker', layer: 'core', status: 'partial' },
    { id: 'N_BROK', title: 'Broken Legacy Bridge', layer: 'io', status: 'broken' },
    { id: 'N_PLAN', title: 'Planned Search Engine', layer: 'ui', status: 'planned' }
  ];
  const bpEdges = [
    { id: 'E_1', from: 'N_WORK', to: 'N_DONE', label: 'authenticates' }
  ];
  const bpRegions = [
    { id: 'R_1', title: 'Security Zone', priority: 'P1', comment: 'Audit boundary' }
  ];

  const fpItems = [
    { id: 'FP_CARD_1', kind: 'node', type: 'text', title: 'Freeplan Architecture Note', detail: 'shared-keyword roadmap' },
    { id: 'FP_MD_1', kind: 'md', type: 'md', title: 'overview.md', detail: 'Freeplan markdown doc' }
  ];

  const listeners = { keydown: [] };
  const elementsById = {
    btnFitAll: { click: () => { bpFits += 1; } }
  };

  function createMockEl(tag) {
    const subEls = {};
    let htmlVal = '';
    return {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      get innerHTML() { return htmlVal; },
      set innerHTML(v) {
        htmlVal = String(v || '');
        if (htmlVal === '') this.children = [];
      },
      textContent: '',
      value: '',
      children: [],
      classList: { toggle: () => {} },
      dataset: {},
      focus: () => {},
      _handlers: {},
      addEventListener: function (evt, fn) {
        this._handlers[evt] = fn;
      },
      click: function () {
        if (this._handlers.click) this._handlers.click({ stopPropagation: () => {} });
      },
      querySelector: function (sel) {
        if (!subEls[sel]) subEls[sel] = createMockEl('SPAN');
        return subEls[sel];
      },
      querySelectorAll: () => [],
      appendChild: function (child) {
        this.children.push(child);
        if (child && child.id) elementsById[child.id] = child;
        return child;
      }
    };
  }

  ['ucdCloseBtn', 'ucdRefreshBtn', 'ucdScopeToggle', 'ucdSearchInput', 'ucdFilters', 'ucdStatusFilters', 'ucdQuickCreate', 'ucdModeBadge', 'ucdStats', 'ucdResults'].forEach((id) => {
    elementsById[id] = createMockEl('DIV');
  });

  const mockDocument = {
    readyState: 'complete',
    body: createMockEl('BODY'),
    activeElement: null,
    createElement: createMockEl,
    getElementById: (id) => elementsById[id] || null,
    querySelector: () => null,
    addEventListener: (evt, fn) => {
      if (listeners[evt]) listeners[evt].push(fn);
    }
  };

  let prevNodeCount = bpNodes.length;
  let currentState = {
    nodes: bpNodes.slice(),
    edges: bpEdges.slice(),
    regions: bpRegions.slice()
  };

  const mockWindow = {
    BP_UML_STUDIO: {
      getState: () => currentState,
      setState: (st) => {
        if (st.nodes.length > prevNodeCount) bpCreates += 1;
        if (st.nodes.length < prevNodeCount) bpDeletes.push('deleted');
        prevNodeCount = st.nodes.length;
        currentState = st;
      },
      persistState: () => {}
    },
    ObsidianFreeplan: {
      isActive: () => freeplanActive,
      toggleMode: (val) => {
        freeplanActive = typeof val === 'boolean' ? val : !freeplanActive;
        toggleModeCalls.push(freeplanActive);
      },
      getAdapter: () => ({
        getItems: () => fpItems.slice(),
        createItem: () => { freeplanCreates += 1; },
        fitView: () => { freeplanFits += 1; },
        deleteItem: (id) => { freeplanDeletes.push(id); },
        panTo: (id) => { freeplanPanTos.push(id); },
        updateItem: () => true,
        save: () => {}
      })
    }
  };

  const sandbox = {
    window: mockWindow,
    document: mockDocument,
    setTimeout: () => {},
    prompt: () => 'Shortcut Created Node',
    confirm: () => true,
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'unified-map-search-crud.js' });

  const api = mockWindow.UnifiedMapSearchCrud;
  assert.strictEqual(listeners.keydown.length, 1, 'keydown listener must be registered');
  const fireKey = (key, extra) => {
    const evt = Object.assign({
      key,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      preventDefault: () => {}
    }, extra || {});
    listeners.keydown.forEach((fn) => fn(evt));
  };

  // --- 1. Zero Shortcut Collisions on Main Canvas when Drawer is Closed ---
  assert.strictEqual(api.getMode(), 'blueprint');
  assert.strictEqual(api.getUiState().open, false, 'Drawer must start closed');

  fireKey('n');
  fireKey('N');
  fireKey('f');
  fireKey('F');
  fireKey('Delete');
  fireKey('Backspace');

  assert.strictEqual(bpCreates, 0, 'N must NOT create a Blueprint node when drawer is closed on Main Canvas');
  assert.strictEqual(bpFits, 0, 'F must NOT trigger fitView when drawer is closed on Main Canvas');
  assert.strictEqual(bpDeletes.length, 0, 'Delete/Backspace must NOT delete when drawer is closed on Main Canvas');

  // When drawer IS open on Main Canvas, N and F should work
  api.openDrawer();
  assert.strictEqual(api.getUiState().open, true);
  fireKey('n');
  fireKey('f');
  assert.strictEqual(bpCreates, 1, 'N must create a node when drawer is open');
  assert.strictEqual(bpFits, 1, 'F must trigger fitView when drawer is open');
  api.closeDrawer();
  assert.strictEqual(api.getUiState().open, false);

  // In Freeplan mode (even with drawer closed), N and F should work
  freeplanActive = true;
  fireKey('n');
  fireKey('f');
  assert.strictEqual(freeplanCreates, 1, 'N must work in Freeplan mode even when drawer is closed');
  assert.strictEqual(freeplanFits, 1, 'F must work in Freeplan mode even when drawer is closed');
  freeplanActive = false;

  // --- 2. Status Filter Chips (Working/Done, Partial, Broken, Planned) ---
  api.setStatusFilter('done');
  const doneItems = api.getFilteredItems();
  const doneIds = Array.from(doneItems, (i) => i.id).sort();
  assert.deepStrictEqual(doneIds, ['N_DONE', 'N_WORK'], 'Working filter must match both done and legacy working statuses');

  api.setStatusFilter('partial');
  assert.deepStrictEqual(Array.from(api.getFilteredItems(), (i) => i.id), ['N_PART'], 'Partial filter must match only partial nodes');

  api.setStatusFilter('broken');
  assert.deepStrictEqual(Array.from(api.getFilteredItems(), (i) => i.id), ['N_BROK'], 'Broken filter must match only broken nodes');

  api.setStatusFilter('planned');
  const plannedIds = Array.from(api.getFilteredItems(), (i) => i.id);
  assert.ok(plannedIds.includes('N_PLAN'), 'Planned filter must include planned nodes');
  assert.ok(!plannedIds.includes('N_DONE') && !plannedIds.includes('N_BROK') && !plannedIds.includes('N_PART'), 'Planned filter must exclude non-planned statuses');

  api.setStatusFilter('all');

  // --- 3. Dual-Mode Global Search (All Maps vs Active Map) ---
  assert.strictEqual(api.getUiState().searchScope, 'all', 'Default search scope must be All Maps');
  const allDual = api.getFilteredItems();
  assert.ok(allDual.some((i) => i._source === 'blueprint' && i.id === 'N_DONE'), 'All Maps must include Blueprint items tagged with _source: blueprint');
  assert.ok(allDual.some((i) => i._source === 'freeplan' && i.id === 'FP_CARD_1'), 'All Maps must include Freeplan items tagged with _source: freeplan');
  assert.ok(allDual.some((i) => i._source === 'freeplan' && i.id === 'FP_MD_1'), 'All Maps must include Freeplan markdown items');

  // Query across both maps
  api.setQuery('Freeplan');
  const fpQueryHits = api.getFilteredItems();
  assert.strictEqual(fpQueryHits.length, 2, 'Cross-map query must find Freeplan items while on Blueprint Canvas');
  assert.ok(fpQueryHits.every((i) => i._source === 'freeplan'));

  // Active Map scope must restrict to Blueprint only when on Blueprint Canvas
  api.setQuery('');
  api.setSearchScope('active');
  const activeBpOnly = api.getFilteredItems();
  assert.ok(activeBpOnly.every((i) => i._source === 'blueprint'), 'Active Map scope on Main Canvas must return only Blueprint items');
  assert.ok(!activeBpOnly.some((i) => i.id === 'FP_CARD_1'), 'Active Map scope on Main Canvas must exclude Freeplan items');

  // Restore All Maps scope & verify clicking a Freeplan item switches mode and pans to it
  api.setSearchScope('all');
  api.setQuery('FP_CARD_1');
  const renderedItems = elementsById.ucdResults.children;
  assert.strictEqual(renderedItems.length, 1, 'Rendered list must contain the matching Freeplan item');
  renderedItems[0].querySelector('.ucd-item-main').click();
  assert.strictEqual(freeplanActive, true, 'Clicking a Freeplan item while on Blueprint Canvas must switch to Freeplan mode');
  assert.deepStrictEqual(freeplanPanTos, ['FP_CARD_1'], 'Clicking a Freeplan item must panTo that item');

  console.log('  [PASS] unified-map-search-crud.js shortcuts, status filters & dual-mode search verified');
}

(async () => {
  try {
    console.log('Running IC-03 Self-Tests (Static Demo Shim & Unified Search/CRUD)...');
    await testStaticDemoShim();
    testUnifiedMapSearchCrud();
    testShortcutsStatusFiltersAndDualModeSearch();
    console.log('IC-03 PASS: All static-demo-shim and unified-map-search-crud assertions passed.');
  } catch (err) {
    console.error('IC-03 FAIL:', err);
    process.exit(1);
  }
})();
