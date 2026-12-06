// engine/code_graph_scanner.js — Zero-Dependency Static Codebase Dependency Scanner & Drift Detector (IC-SCAN)
"use strict";

const fs = require("fs");
const path = require("path");

const DEFAULT_IGNORE_DIRS = new Set([
  "node_modules", ".git", ".next", "dist", "build", ".venv", "__pycache__",
  "coverage", ".cache", ".turbo", ".idea", ".vscode", "saves", "assets", "docs"
]);

const CODE_EXTS = new Set([
  ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".py", ".html",
  ".c", ".cc", ".cpp", ".cxx", ".h", ".hpp", ".hh", ".kt", ".java"
]);

const LAYER_ORDER = { ui: 0, api: 1, middleware: 2, core: 3, data: 4, infra: 5 };
const LAYER_COLORS = {
  ui: "#3B82F6",
  api: "#0EA5E9",
  middleware: "#8B5CF6",
  core: "#10B981",
  data: "#F59E0B",
  infra: "#22C55E"
};

function toPosix(p) {
  return String(p || "").replace(/\\/g, "/");
}

function makeNodeId(relPath) {
  const clean = toPosix(relPath)
    .replace(/\.[^.]+$/, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
  return clean || "FILE_NODE";
}

function classifyLayer(relPath) {
  const p = toPosix(relPath).toLowerCase();
  const base = path.basename(p);
  if (/(^|\/)(test|tests|__tests__|spec|ci|deploy|docker|infra|scripts)(\/|$)|\.(test|spec)\.[a-z]+$/.test(p)) return "infra";
  if (/(^|\/)(middleware|guard|auth|acl|policy|validator|cache|queue)(\/|$)|guard|policy|middleware|validator/.test(p)) return "middleware";
  if (/(^|\/)(data|db|store|storage|model|models|schema|repo|vault|cache)(\/|$)|store|vault|db_|codec/.test(p)) return "data";
  if (/(^|\/)(api|routes|router|controllers|gateway|server)(\/|$)|server\.js$|api\.js$|gateway/.test(p)) return "api";
  if (/(^|\/)(ui|views|pages|components|frontend|public|web)(\/|$)|\.html$|_ui\.js$/.test(p)) return "ui";
  if (base === "index.html") return "ui";
  return "core";
}

function collectCodeFiles(rootDir, opts) {
  const o = opts || {};
  const maxDepth = typeof o.maxDepth === "number" ? o.maxDepth : 5;
  const maxFiles = typeof o.maxFiles === "number" ? o.maxFiles : 80;
  const ignoreDirs = o.ignoreDirs || DEFAULT_IGNORE_DIRS;
  const files = [];

  function walk(dir, depth) {
    if (depth > maxDepth || files.length >= maxFiles) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (files.length >= maxFiles) break;
      if (ent.name.startsWith(".")) continue;
      if (ent.isDirectory()) {
        if (ignoreDirs.has(ent.name)) continue;
        walk(path.join(dir, ent.name), depth + 1);
      } else {
        const ext = path.extname(ent.name).toLowerCase();
        if (!CODE_EXTS.has(ext)) continue;
        const full = path.join(dir, ent.name);
        const rel = toPosix(path.relative(rootDir, full));
        files.push({ full, rel, ext, name: ent.name });
      }
    }
  }

  walk(rootDir, 0);
  return files;
}

function resolveLocalTarget(fromRel, rawSpec, fileSet) {
  if (!rawSpec) return null;
  const spec = rawSpec.split("?")[0].split("#")[0].trim();
  if (!spec || /^https?:\/\//i.test(spec) || spec.startsWith("//")) return null;

  const baseDir = path.posix.dirname(fromRel);
  const candidates = [];

  if (spec.startsWith(".") || spec.startsWith("/")) {
    const joined = spec.startsWith("/")
      ? spec.replace(/^\/+/, "")
      : path.posix.normalize(path.posix.join(baseDir, spec));
    candidates.push(joined);
  } else {
    // Support relative HTML script/link paths (e.g. "ui/grid-hub.js") or Python dotted modules
    candidates.push(path.posix.normalize(path.posix.join(baseDir, spec)));
    if (spec.includes(".") && !/\.[a-z0-9]{1,5}$/i.test(spec)) {
      candidates.push(spec.replace(/\./g, "/") + ".py");
    }
  }

  const exts = ["", ".js", ".ts", ".tsx", ".jsx", ".mjs", ".cjs", ".py", ".html", "/index.js", "/index.ts"];
  for (const cand of candidates) {
    for (const ext of exts) {
      const probe = cand + ext;
      if (fileSet.has(probe)) return probe;
    }
  }
  return null;
}

function extractDependencies(fileInfo, content, fileSet) {
  const deps = [];
  const apiCalls = [];
  const apiDefs = [];
  const ext = fileInfo.ext;

  if (ext === ".html") {
    const scriptRe = /<script[^>]+src=["']([^"']+)["']/gi;
    let m;
    while ((m = scriptRe.exec(content)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "script" });
    }
  } else if (ext === ".c" || ext === ".cc" || ext === ".cpp" || ext === ".cxx" || ext === ".h" || ext === ".hpp" || ext === ".hh") {
    const incRe = /^\s*#\s*include\s*"([^"]+)"/gm;
    let m;
    while ((m = incRe.exec(content)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "include" });
    }
  } else if (ext === ".kt" || ext === ".java") {
    const jvmImpRe = /^\s*import\s+([A-Za-z0-9_.]+)/gm;
    let m;
    while ((m = jvmImpRe.exec(content)) !== null) {
      const cls = m[1].split(".").pop();
      if (!cls || cls === "*") continue;
      for (const cand of fileSet) {
        if (cand !== fileInfo.rel && (cand.endsWith("/" + cls + ".kt") || cand.endsWith("/" + cls + ".java"))) {
          deps.push({ to: cand, label: "import" });
          break;
        }
      }
    }
  } else if (ext === ".py") {
    const pyFromRe = /^\s*from\s+([A-Za-z0-9_.]+)\s+import\b/gm;
    const pyImpRe = /^\s*import\s+([A-Za-z0-9_.]+)/gm;
    let m;
    while ((m = pyFromRe.exec(content)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
    }
    while ((m = pyImpRe.exec(content)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
    }
  } else {
    // JS / TS: require('...'), import ... from '...', import('...')
    const reqRe = /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g;
    const impRe = /\bimport\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g;
    const dynRe = /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
    let m;
    while ((m = reqRe.exec(content)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "require" });
    }
    while ((m = impRe.exec(content)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
    }
    while ((m = dynRe.exec(content)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
    }

    // Detect API calls (fetch('/api/...')) and API route definitions ('/api/...')
    const fetchApiRe = /fetch\s*\(\s*["'`](\/api\/[A-Za-z0-9_\-/]+)/g;
    while ((m = fetchApiRe.exec(content)) !== null) apiCalls.push(m[1]);

    if (/(rawUrl|pathname|app\.(get|post|put|delete)|router\.)/.test(content)) {
      const routeDefRe = /["'](\/api\/[A-Za-z0-9_\-/]+)["']/g;
      while ((m = routeDefRe.exec(content)) !== null) apiDefs.push(m[1]);
    }
  }

  return { deps, apiCalls, apiDefs };
}

function scanCodebase(rootDir, opts) {
  const o = opts || {};
  const absRoot = path.resolve(rootDir);
  const files = collectCodeFiles(absRoot, o);
  const fileSet = new Set(files.map(f => f.rel));

  const idByRel = new Map();
  const usedIds = new Set();
  for (const f of files) {
    let id = makeNodeId(f.rel);
    let n = 2;
    while (usedIds.has(id)) { id = makeNodeId(f.rel) + "_" + (n++); }
    usedIds.add(id);
    idByRel.set(f.rel, id);
  }

  const rawDeps = [];
  const apiProviders = new Map(); // route -> relPath
  const apiConsumers = [];        // { fromRel, route }

  for (const f of files) {
    let content = "";
    try { content = fs.readFileSync(f.full, "utf8"); } catch (e) { continue; }
    const info = extractDependencies(f, content, fileSet);
    for (const d of info.deps) rawDeps.push({ fromRel: f.rel, toRel: d.to, label: d.label });
    for (const r of info.apiDefs) {
      if (!apiProviders.has(r)) apiProviders.set(r, f.rel);
    }
    for (const r of info.apiCalls) apiConsumers.push({ fromRel: f.rel, route: r });
  }

  // Wire API call edges to route provider files
  for (const c of apiConsumers) {
    const provider = apiProviders.get(c.route);
    if (provider && provider !== c.fromRel) {
      rawDeps.push({ fromRel: c.fromRel, toRel: provider, label: c.route });
    }
  }

  // Deduplicate edges
  const edgeMap = new Map();
  const edges = [];
  let eIdx = 1;
  for (const d of rawDeps) {
    const fromId = idByRel.get(d.fromRel);
    const toId = idByRel.get(d.toRel);
    if (!fromId || !toId || fromId === toId) continue;
    const key = fromId + "->" + toId;
    if (edgeMap.has(key)) continue;
    edgeMap.set(key, true);
    edges.push({ id: "SCAN_E" + (eIdx++), from: fromId, to: toId, label: d.label });
  }

  // Layered left-to-right grid layout
  const byLayer = { ui: [], api: [], middleware: [], core: [], data: [], infra: [] };
  for (const f of files) {
    const layer = classifyLayer(f.rel);
    byLayer[layer].push(f);
  }

  const nodes = [];
  const colWidth = 300;
  const rowHeight = 155;
  for (const layer of Object.keys(LAYER_ORDER)) {
    const col = LAYER_ORDER[layer];
    const group = byLayer[layer] || [];
    group.forEach((f, rowIdx) => {
      nodes.push({
        id: idByRel.get(f.rel),
        title: f.name,
        layer: layer,
        status: "planned",
        x: 60 + col * colWidth,
        y: 60 + rowIdx * rowHeight,
        color: LAYER_COLORS[layer] || "#38BDF8",
        file: f.rel,
        summary: "Auto-scanned from " + f.rel
      });
    });
  }

  return {
    projectName: o.projectName || path.basename(absRoot),
    mermaidDir: "LR",
    nodes,
    edges,
    stats: {
      filesScanned: files.length,
      nodesCount: nodes.length,
      edgesCount: edges.length,
      apiRoutesDetected: apiProviders.size
    }
  };
}

function mergeWithExistingState(existingState, scannedGraph) {
  const prev = existingState || {};
  const prevNodes = Array.isArray(prev.nodes) ? prev.nodes : [];
  const prevByFile = new Map();
  for (const n of prevNodes) {
    if (n && n.file) prevByFile.set(toPosix(n.file), n);
  }

  const mergedNodes = scannedGraph.nodes.map(sn => {
    const old = prevByFile.get(toPosix(sn.file));
    if (!old) return sn;
    // Preserve user's Working System Shield status, custom title, and summary!
    return Object.assign({}, sn, {
      status: old.status || sn.status,
      title: old.title || sn.title,
      summary: (old.summary && !old.summary.startsWith("Auto-scanned")) ? old.summary : sn.summary
    });
  });

  return {
    projectName: prev.projectName || scannedGraph.projectName,
    mermaidDir: prev.mermaidDir || "LR",
    nodes: mergedNodes,
    edges: scannedGraph.edges,
    regions: Array.isArray(prev.regions) ? prev.regions : [],
    priorities: Array.isArray(prev.priorities) ? prev.priorities : undefined
  };
}

function detectDrift(existingState, scannedGraph) {
  const prev = existingState || {};
  const prevNodes = Array.isArray(prev.nodes) ? prev.nodes : [];
  const prevEdges = Array.isArray(prev.edges) ? prev.edges : [];

  const scannedFiles = new Set(scannedGraph.nodes.map(n => toPosix(n.file)));
  const mappedFiles = new Set();
  const missingFiles = [];

  for (const n of prevNodes) {
    const f = toPosix(n.file || "").trim();
    if (!f) continue;
    mappedFiles.add(f);
    if (!scannedFiles.has(f)) {
      missingFiles.push({ nodeId: n.id, title: n.title, file: f });
    }
  }

  const unmappedFiles = [];
  for (const sn of scannedGraph.nodes) {
    const f = toPosix(sn.file);
    if (!mappedFiles.has(f)) unmappedFiles.push({ file: f, layer: sn.layer });
  }

  // Compare file-to-file dependency edges
  const fileByPrevId = new Map(prevNodes.map(n => [n.id, toPosix(n.file || "")]));
  const fileByScanId = new Map(scannedGraph.nodes.map(n => [n.id, toPosix(n.file || "")]));

  const prevEdgeKeys = new Set();
  for (const e of prevEdges) {
    const a = fileByPrevId.get(e.from);
    const b = fileByPrevId.get(e.to);
    if (a && b) prevEdgeKeys.add(a + "->" + b);
  }

  const missingEdges = [];
  for (const e of scannedGraph.edges) {
    const a = fileByScanId.get(e.from);
    const b = fileByScanId.get(e.to);
    if (a && b && mappedFiles.has(a) && mappedFiles.has(b) && !prevEdgeKeys.has(a + "->" + b)) {
      missingEdges.push({ from: a, to: b, label: e.label });
    }
  }

  const totalChecked = Math.max(1, prevNodes.filter(n => n.file).length + scannedGraph.nodes.length);
  const driftItems = missingFiles.length + unmappedFiles.length + missingEdges.length;
  const freshnessScore = Math.max(0, Math.round(100 - (driftItems / totalChecked) * 100));

  return {
    synced: driftItems === 0,
    driftCount: driftItems,
    freshnessScore,
    missingFiles,
    unmappedFiles,
    missingEdges
  };
}

module.exports = {
  scanCodebase,
  mergeWithExistingState,
  detectDrift,
  classifyLayer
};
