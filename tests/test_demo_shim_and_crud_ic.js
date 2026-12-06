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

(async () => {
  try {
    console.log('Running IC-03 Self-Tests (Static Demo Shim & Unified Search/CRUD)...');
    await testStaticDemoShim();
    testUnifiedMapSearchCrud();
    console.log('IC-03 PASS: All static-demo-shim and unified-map-search-crud assertions passed.');
  } catch (err) {
    console.error('IC-03 FAIL:', err);
    process.exit(1);
  }
})();
