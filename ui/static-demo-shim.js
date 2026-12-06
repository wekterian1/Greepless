/* ui/static-demo-shim.js — Read-Only Interactive Demo Shim for GitHub Pages (*.github.io / ?demo=1) */
(function (window, document) {
  'use strict';

  const isGitHubPages = /\.github\.io$/i.test(window.location.hostname || '');
  const isDemoQuery = (window.location.search || '').indexOf('demo=1') !== -1;
  if (!isGitHubPages && !isDemoQuery) return;

  window.GREEPLESS_STATIC_DEMO = true;

  const DEMO_CANVAS = {
    nodes: [
      { id: 'n_ui', type: 'text', x: 40, y: 60, width: 250, height: 112, color: '5', text: '## Web Frontend\nInteractive canvas & 12-module Grid Hub' },
      { id: 'n_api', type: 'text', x: 360, y: 60, width: 250, height: 112, color: '4', text: '## Node.js API Router\nZero-dependency local HTTP server (127.0.0.1)' },
      { id: 'n_ai', type: 'text', x: 360, y: 230, width: 250, height: 112, color: '6', text: '## Local Ollama AI\nPlan (Vision) & Build (JSON Schema Ops)' },
      { id: 'n_md', type: 'file', x: 40, y: 230, width: 250, height: 112, color: '3', file: 'overview.md' }
    ],
    edges: [
      { id: 'e1', fromNode: 'n_ui', fromSide: 'right', toNode: 'n_api', toSide: 'left', label: 'REST JSON' },
      { id: 'e2', fromNode: 'n_api', fromSide: 'bottom', toNode: 'n_ai', toSide: 'top', label: 'Local Prompt' },
      { id: 'e3', fromNode: 'n_md', fromSide: 'right', toNode: 'n_ai', toSide: 'left', label: 'Context' }
    ]
  };

  const DEMO_MD = [
    '# Greepless Architecture Plan (Interactive Demo)',
    '',
    'You are viewing **Greepless** in read-only GitHub Pages preview mode.',
    '',
    '- Explore the **12-Module Grid Hub**, **Main Canvas**, **I/O Filter (`[I]`)**, **Floating Windows (`[O]`)**, and **Global Search (`Ctrl+K`)**.',
    '- Switch between **7 Latin-script UI languages** from the top bar.',
    '- To save changes to disk or run local Ollama AI, clone the repo and launch `node server.js`.'
  ].join('\n');

  const DEMO_TREE = [
    {
      name: 'Greepless', path: 'Greepless', type: 'dir', children: [
        { name: 'server.js', path: 'server.js', type: 'file' },
        { name: 'index.html', path: 'index.html', type: 'file' },
        { name: 'config.js', path: 'config.js', type: 'file' },
        { name: 'README.md', path: 'README.md', type: 'file' },
        { name: 'engine', path: 'engine', type: 'dir', children: [
          { name: 'blueprint_engine.js', path: 'engine/blueprint_engine.js', type: 'file' },
          { name: 'mermaid_parser.js', path: 'engine/mermaid_parser.js', type: 'file' },
          { name: 'obsidian-canvas-codec.js', path: 'engine/obsidian-canvas-codec.js', type: 'file' }
        ]},
        { name: 'ui', path: 'ui', type: 'dir', children: [
          { name: 'grid-hub.js', path: 'ui/grid-hub.js', type: 'file' },
          { name: 'obsidian-freeplan.js', path: 'ui/obsidian-freeplan.js', type: 'file' },
          { name: 'i18n.js', path: 'ui/i18n.js', type: 'file' }
        ]}
      ]
    }
  ];

  const origFetch = window.fetch.bind(window);
  const DEMO_MTIME = Date.now();
  let cachedState = null;

  function jsonRes(obj, status) {
    return new Response(JSON.stringify(obj), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  async function loadStaticState() {
    if (cachedState) return cachedState;
    try {
      const r = await origFetch('saves/blueprint/blueprint_state.json');
      if (r.ok) {
        cachedState = await r.json();
        return cachedState;
      }
    } catch (e) {}
    return { projectName: 'Greepless', nodes: [], edges: [], regions: [] };
  }

  window.fetch = async function (input, init) {
    const rawUrl = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    const method = ((init && init.method) || 'GET').toUpperCase();
    const apiIdx = rawUrl.indexOf('/api/');
    if (apiIdx === -1) return origFetch(input, init);

    const apiUrl = new URL(rawUrl.slice(apiIdx), 'http://demo.local');
    const p = apiUrl.pathname;

    // Allow read-only POST /api/drift before write-blocker so Code Sync works on GitHub Pages
    if (p === '/api/drift' && (method === 'GET' || method === 'POST')) {
      const st = await loadStaticState();
      return jsonRes({
        ok: true,
        drift: { synced: true, driftCount: 0, freshnessScore: 100, missingFiles: [], unmappedFiles: [], missingEdges: [] },
        stats: {
          filesScanned: (st.nodes || []).length,
          nodesCount: (st.nodes || []).length,
          edgesCount: (st.edges || []).length,
          apiRoutesDetected: 2
        },
        readOnlyDemo: true
      });
    }
    if (p === '/api/blueprint/validate' && method === 'POST') {
      const st = await loadStaticState();
      let reqBody = {};
      try { reqBody = opts && opts.body ? JSON.parse(opts.body) : {}; } catch (_) {}
      const scope = reqBody.scope || { mode: 'all' };
      const goal = String(reqBody.goal || '').trim();
      const allNodes = (reqBody.state && Array.isArray(reqBody.state.nodes)) ? reqBody.state.nodes : (st.nodes || []);
      const allEdges = (reqBody.state && Array.isArray(reqBody.state.edges)) ? reqBody.state.edges : (st.edges || []);
      const allRegions = (reqBody.state && Array.isArray(reqBody.state.regions)) ? reqBody.state.regions : (st.regions || []);
      let nodes = allNodes;
      let scopeLabel = 'Entire Blueprint (' + allNodes.length + ' nodes)';
      if (scope.mode === 'layers' && Array.isArray(scope.layers)) {
        const set = new Set(scope.layers.map(String));
        nodes = allNodes.filter(function (n) { return set.has(String(n.layer || 'core')); });
        scopeLabel = 'Layers: ' + scope.layers.join(', ');
      } else if (scope.mode === 'nodes' && Array.isArray(scope.nodeIds)) {
        const set = new Set(scope.nodeIds.map(String));
        nodes = allNodes.filter(function (n) { return set.has(String(n.id)); });
        scopeLabel = 'Selected Nodes (' + nodes.length + ')';
      } else if (scope.mode === 'tasks') {
        const set = new Set();
        allRegions.forEach(function (r) { (r.targetNodeIds || []).forEach(function (id) { set.add(String(id)); }); });
        nodes = allNodes.filter(function (n) { return set.has(String(n.id)); });
        scopeLabel = 'Priority Queue Tasks (' + nodes.length + ' target nodes)';
      }
      const idSet = new Set(nodes.map(function (n) { return String(n.id); }));
      const edges = scope.mode === 'all' ? allEdges : allEdges.filter(function (e) { return idSet.has(String(e.from)) || idSet.has(String(e.to)); });
      const shieldLocked = nodes.filter(function (n) { return n.status === 'done'; }).length;
      const warnings = (scope.mode !== 'all' && nodes.length === 0) ? ['Selected scope matched 0 nodes.'] : [];
      return jsonRes({
        ok: true,
        report: {
          ok: true,
          score: warnings.length ? 95 : 100,
          goal: goal || null,
          scope: { mode: scope.mode || 'all', label: scopeLabel, matchedNodes: nodes.length, totalNodes: allNodes.length, matchedEdges: edges.length, totalEdges: allEdges.length },
          issues: [],
          warnings: warnings,
          stats: { nodes: nodes.length, edges: edges.length, shieldLocked: shieldLocked }
        },
        readOnlyDemo: true
      });
    }

    // Read-only guard for write operations
    if (method !== 'GET' && p !== '/api/obsidian/ai-chat') {
      return jsonRes({
        ok: false,
        readOnlyDemo: true,
        error: 'Read-only preview mode (GitHub Pages). Run `node server.js` locally to save changes to disk.'
      }, 200);
    }

    if (p === '/api/meta') {
      return jsonRes({ ok: true, projectName: 'Greepless (Live Preview)', projectRoot: '~/Greepless', readOnlyDemo: true });
    }
    if (p === '/api/scan-codebase') {
      const st = await loadStaticState();
      return jsonRes({
        ok: true,
        graph: st,
        stats: { filesScanned: (st.nodes || []).length, nodesCount: (st.nodes || []).length, edgesCount: (st.edges || []).length, apiRoutesDetected: 2 },
        drift: { synced: true, driftCount: 0, freshnessScore: 100, missingFiles: [], unmappedFiles: [], missingEdges: [] },
        readOnlyDemo: true
      });
    }
    if (p === '/api/blueprint') {
      const st = await loadStaticState();
      return jsonRes({
        ok: true,
        projectName: 'Greepless (Live Preview)',
        compiledRelPath: 'BlueprintUMLDiagram/saves/blueprint/compiled_blueprint.md',
        state: st,
        tree: DEMO_TREE,
        readOnlyDemo: true
      });
    }
    if (p === '/api/fs/tree') {
      return jsonRes({ ok: true, root: '~/Greepless', tree: DEMO_TREE, notes: {} });
    }
    if (p === '/api/docs') {
      return jsonRes({
        ok: true,
        docs: [
          { name: 'README.md', path: 'README.md', size: 10200 },
          { name: 'README.tr.md', path: 'docs/README.tr.md', size: 9500 },
          { name: 'README.es.md', path: 'docs/README.es.md', size: 9600 },
          { name: 'README.de.md', path: 'docs/README.de.md', size: 9700 },
          { name: 'README.fr.md', path: 'docs/README.fr.md', size: 9800 }
        ]
      });
    }
    if (p === '/api/fs/preview') {
      const target = apiUrl.searchParams.get('path') || 'README.md';
      try {
        const r = await origFetch(target);
        if (r.ok) {
          const text = await r.text();
          return jsonRes({ ok: true, path: target, content: text, size: text.length, truncated: false });
        }
      } catch (e) {}
      return jsonRes({ ok: true, path: target, content: DEMO_MD, size: DEMO_MD.length, truncated: false });
    }
    if (p === '/api/obsidian/config') {
      return jsonRes({
        ok: true,
        vaultRoot: '~/Documents/obsidian/demo-vault',
        exists: true
      });
    }
    if (p === '/api/obsidian/list') {
      return jsonRes({
        ok: true,
        vaultRoot: '~/Documents/obsidian/demo-vault',
        canvas: [{ path: 'architecture-plan.canvas', name: 'architecture-plan.canvas', mtime: DEMO_MTIME, size: JSON.stringify(DEMO_CANVAS).length }],
        markdown: [{ path: 'overview.md', name: 'overview.md', mtime: DEMO_MTIME, size: DEMO_MD.length }],
        assets: []
      });
    }
    if (p === '/api/obsidian/canvas') {
      const fp = apiUrl.searchParams.get('path') || 'architecture-plan.canvas';
      return jsonRes({
        ok: true,
        path: fp,
        canvas: DEMO_CANVAS,
        mtime: DEMO_MTIME,
        hash: 'demo-static-sha256'
      });
    }
    if (p === '/api/obsidian/markdown') {
      const fp = apiUrl.searchParams.get('path') || 'overview.md';
      return jsonRes({
        ok: true,
        path: fp,
        content: DEMO_MD,
        mtime: DEMO_MTIME,
        hash: 'demo-md-sha256'
      });
    }
    if (p === '/api/obsidian/vision-cache') {
      return jsonRes({ ok: true, summaries: {} });
    }
    if (p === '/api/obsidian/ai-chat') {
      return jsonRes({
        ok: true,
        mode: 'plan',
        model: 'demo-preview',
        reply: 'Interactive preview mode on GitHub Pages does not connect to a local Ollama server. Clone the repo and run `node server.js` locally to chat with Ollama or Antigravity CLI.'
      });
    }
    if (p === '/api/runners') {
      return jsonRes({ ok: true, apis: [], presets: [] });
    }
    if (p === '/api/security') {
      return jsonRes({
        ok: true,
        policy: {
          allowInternet: false,
          allowSkillDownload: false,
          allowedDomains: ['raw.githubusercontent.com', 'github.com', 'gist.githubusercontent.com', 'docs.mermaidchart.com'],
          maxResponseKb: 256,
          timeoutMs: 15000,
          maskSecretsInLogs: true
        }
      });
    }
    if (p === '/api/skills') {
      return jsonRes({ ok: true, skills: [] });
    }
    if (p === '/api/ui-builder') {
      return jsonRes({ ok: true, components: [], assets: [] });
    }

    return jsonRes({ ok: true, readOnlyDemo: true });
  };

  function mountDemoBadge() {
    const rightBar = document.querySelector('#stitchAppHeader .st-header-right');
    if (!rightBar || document.getElementById('stDemoBadge')) return;
    const badge = document.createElement('span');
    badge.id = 'stDemoBadge';
    badge.textContent = 'LIVE DEMO · READ-ONLY';
    badge.title = 'Interactive UI Preview on GitHub Pages — Run node server.js locally to save edits';
    badge.style.cssText = 'padding:4px 9px;border-radius:999px;font-family:"Spline Sans Mono",monospace;font-size:10.5px;font-weight:700;background:rgba(56,189,248,0.14);color:#38BDF8;border:1px solid rgba(56,189,248,0.45);white-space:nowrap;';
    rightBar.insertBefore(badge, rightBar.firstChild);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountDemoBadge);
  else mountDemoBadge();
})(window, document);
