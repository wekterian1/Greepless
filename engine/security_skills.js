// BlueprintUMLDiagram — Security Policy, Guarded Web Fetch, Skill Downloader & Consistency Validator
"use strict";

const http = require("http");
const https = require("https");
const dns = require("dns");
const fs = require("fs");
const path = require("path");
const mermaidParser = require("./mermaid_parser");
const { checkArchitectureBoundaries } = require("../infra/queue/gateway_policy_guard");

function makeDefaultPolicy() {
  return {
    allowInternet: false,
    allowSkillDownload: false,
    allowedDomains: [
      "raw.githubusercontent.com",
      "github.com",
      "gist.githubusercontent.com",
      "docs.mermaidchart.com"
    ],
    maxResponseKb: 256,
    timeoutMs: 15000,
    maskSecretsInLogs: true
  };
}

function isPrivateOrLocalHost(hostname) {
  let h = String(hostname || "").replace(/^\[|\]$/g, "").toLowerCase().trim();
  if (!h) return true;
  if (h.startsWith("::ffff:")) {
    h = h.slice(7);
    if (!h) return true;
    const hexMapped = h.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMapped) {
      const hi = parseInt(hexMapped[1], 16);
      const lo = parseInt(hexMapped[2], 16);
      h = ((hi >> 8) & 255) + "." + (hi & 255) + "." + ((lo >> 8) & 255) + "." + (lo & 255);
    }
  }
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h.startsWith("127.") ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "::" ||
    h.startsWith("10.") ||
    h.startsWith("169.254.") ||
    h.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
    h.startsWith("fe80:") ||
    h.startsWith("fc00:") ||
    h.startsWith("fd00:") ||
    /^f[cd][0-9a-f]{2}:/i.test(h)
  );
}

function fetchUrlGuarded(rawUrl, policy) {
  return new Promise(function (resolve, reject) {
    if (!policy.allowInternet) {
      return reject(new Error("Security Policy: Internet access is disabled (allowInternet=false). Enable it in Security Settings."));
    }
    let parsed;
    try { parsed = new URL(rawUrl); } catch (e) { return reject(new Error("Invalid URL: " + rawUrl)); }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return reject(new Error("Only http/https protocols are allowed."));
    }
    const allowed = Array.isArray(policy.allowedDomains) ? policy.allowedDomains.map(function (d) { return String(d).toLowerCase().trim(); }).filter(Boolean) : [];
    const host = parsed.hostname.toLowerCase();
    const isWhitelisted = allowed.some(function (d) { return d === "*" || host === d || host.endsWith("." + d); });
    if (!isWhitelisted) {
      return reject(new Error("Security Policy: '" + host + "' is not in the allowed domains list (allowedDomains)!"));
    }
    // Block SSRF to private IPs unless explicitly whitelisted by exact hostname
    const explicitlyAllowedHost = allowed.includes(host);
    if (isPrivateOrLocalHost(host) && !explicitlyAllowedHost) {
      return reject(new Error("Security Policy: Access to local/private IP blocked (" + host + ")."));
    }

    const lookupHost = parsed.hostname.replace(/^\[|\]$/g, "");
    const dnsCheck = explicitlyAllowedHost
      ? Promise.resolve()
      : dns.promises.lookup(lookupHost, { all: true }).then(function (addrs) {
          const list = Array.isArray(addrs) ? addrs : [];
          for (let i = 0; i < list.length; i++) {
            if (isPrivateOrLocalHost(list[i].address)) {
              throw new Error("Security Policy: DNS resolved to local/private IP blocked (" + host + " -> " + list[i].address + ").");
            }
          }
        });

    dnsCheck.then(function () {
      const lib = parsed.protocol === "https:" ? https : http;
      const maxBytes = Math.max(8, Number(policy.maxResponseKb || 256)) * 1024;
      const req = lib.get(parsed, { timeout: Number(policy.timeoutMs || 15000), headers: { "User-Agent": "BlueprintUMLDiagram/1.0" } }, function (res) {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return reject(new Error("Redirect (HTTP " + res.statusCode + ") — use the target URL directly: " + res.headers.location));
        }
        let size = 0;
        let raw = "";
        let truncated = false;
        res.on("data", function (chunk) {
          if (size + chunk.length > maxBytes) {
            raw += chunk.slice(0, Math.max(0, maxBytes - size)).toString("utf8");
            truncated = true;
            res.destroy();
            return;
          }
          size += chunk.length;
          raw += chunk.toString("utf8");
        });
        res.on("end", function () {
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, content: raw, bytes: size, truncated: truncated, url: rawUrl });
        });
        res.on("close", function () {
          if (truncated) resolve({ ok: true, status: res.statusCode || 200, content: raw, bytes: size, truncated: true, url: rawUrl });
        });
      });
      req.on("timeout", function () { req.destroy(new Error("Request timed out.")); });
      req.on("error", function (err) { reject(err); });
    }).catch(reject);
  });
}

function filterStateByScope(state, scope) {
  const allNodes = Array.isArray(state && state.nodes) ? state.nodes : [];
  const allEdges = Array.isArray(state && state.edges) ? state.edges : [];
  const allRegions = Array.isArray(state && state.regions) ? state.regions : [];
  const mode = (scope && scope.mode) || "all";

  if (mode === "all") {
    return {
      mode: "all",
      label: "Entire Blueprint (" + allNodes.length + " nodes)",
      nodes: allNodes,
      edges: allEdges,
      regions: allRegions,
      allNodes: allNodes
    };
  }

  let scopedNodes = allNodes;
  let label = "Entire Blueprint";

  if (mode === "layers") {
    const allowedLayers = Array.isArray(scope.layers) ? scope.layers.map(String) : [];
    const layerSet = new Set(allowedLayers);
    scopedNodes = allNodes.filter(function (n) { return layerSet.has(String(n.layer || "core")); });
    label = allowedLayers.length ? ("Layers: " + allowedLayers.join(", ")) : "Layers (none selected)";
  } else if (mode === "nodes") {
    const allowedIds = Array.isArray(scope.nodeIds) ? scope.nodeIds.map(String) : [];
    const idSet = new Set(allowedIds);
    scopedNodes = allNodes.filter(function (n) { return idSet.has(String(n.id)); });
    label = allowedIds.length ? ("Selected Nodes (" + scopedNodes.length + ")") : "Selected Nodes (none)";
  } else if (mode === "tasks") {
    const taskNodeIds = new Set();
    allRegions.forEach(function (r) {
      if (r.included !== false && Array.isArray(r.targetNodeIds)) {
        r.targetNodeIds.forEach(function (id) { taskNodeIds.add(String(id)); });
      }
    });
    scopedNodes = allNodes.filter(function (n) { return taskNodeIds.has(String(n.id)); });
    label = "Priority Queue Tasks (" + scopedNodes.length + " target nodes)";
  }

  const scopedIdSet = new Set(scopedNodes.map(function (n) { return String(n.id); }));
  const scopedEdges = allEdges.filter(function (e) {
    return scopedIdSet.has(String(e.from)) || scopedIdSet.has(String(e.to));
  });
  const scopedRegions = mode === "tasks"
    ? allRegions.filter(function (r) { return r.included !== false; })
    : allRegions.filter(function (r) {
        return Array.isArray(r.targetNodeIds) && r.targetNodeIds.some(function (tid) { return scopedIdSet.has(String(tid)); });
      });

  return {
    mode: mode,
    label: label,
    nodes: scopedNodes,
    edges: scopedEdges,
    regions: scopedRegions,
    allNodes: allNodes
  };
}

function validateBlueprintState(state, options) {
  const issues = [];
  const warnings = [];
  const opts = (options && typeof options === "object") ? options : {};
  const goal = String(opts.goal || "").trim();
  const scoped = filterStateByScope(state, opts.scope);
  const nodes = scoped.nodes;
  const edges = scoped.edges;
  const regions = scoped.regions;
  const allNodes = scoped.allNodes;
  const allEdges = Array.isArray(state && state.edges) ? state.edges : [];

  const allIdCount = {};
  allNodes.forEach(function (n) { allIdCount[n.id] = (allIdCount[n.id] || 0) + 1; });

  const idCount = {};
  nodes.forEach(function (n) { idCount[n.id] = (idCount[n.id] || 0) + 1; });
  Object.keys(idCount).forEach(function (id) {
    if (idCount[id] > 1) issues.push("Duplicate Node ID: " + id + " (" + idCount[id] + " times)");
  });

  if (scoped.mode !== "all" && nodes.length === 0) {
    warnings.push("Selected scope matched 0 nodes — widen your scope or pick at least one layer/node.");
  }

  const degree = {};
  nodes.forEach(function (n) { degree[n.id] = 0; });
  edges.forEach(function (e, i) {
    if (!allIdCount[e.from] || !allIdCount[e.to]) {
      issues.push("Broken Wire #" + (i + 1) + ": " + e.from + " → " + e.to + " (missing node)");
    } else {
      if (degree[e.from] !== undefined) degree[e.from]++;
      if (degree[e.to] !== undefined) degree[e.to]++;
    }
  });

  if (nodes.length > 1) {
    nodes.forEach(function (n) {
      if (degree[n.id] === 0) warnings.push("Disconnected (orphan) node: " + n.id + " (" + (n.title || "") + ")");
    });
  }

  // Cycle detection (DFS) within scoped subgraph
  const adj = {};
  nodes.forEach(function (n) { adj[n.id] = []; });
  edges.forEach(function (e) { if (adj[e.from] && idCount[e.to]) adj[e.from].push(e.to); });
  const color = {};
  let hasCycle = false;
  function dfs(u) {
    color[u] = 1;
    (adj[u] || []).forEach(function (v) {
      if (color[v] === 1) hasCycle = true;
      else if (!color[v]) dfs(v);
    });
    color[u] = 2;
  }
  nodes.forEach(function (n) { if (!color[n.id]) dfs(n.id); });
  if (hasCycle) warnings.push("Circular dependency (cycle) detected — check flow direction.");

  // Check scoped regions referencing missing nodes (against full graph)
  regions.forEach(function (r) {
    (r.targetNodeIds || []).forEach(function (tid) {
      if (!allIdCount[tid]) issues.push("Task region '" + (r.title || r.id) + "' targets a non-existent node: " + tid);
    });
  });

  // Architectural boundary security checks (scoped)
  const scopedInternalEdges = edges.filter(function (e) { return idCount[e.from] && idCount[e.to]; });
  const scopedState = {
    nodes: nodes,
    edges: scopedInternalEdges,
    regions: regions,
    mermaidDirection: (state && state.mermaidDirection) || "LR"
  };
  checkArchitectureBoundaries(scopedState).forEach(function (v) { issues.push(v); });

  // Verify Mermaid export -> parse round-trip for the scoped subgraph
  if (nodes.length > 0) {
    const mm = mermaidParser.exportMermaid(scopedState, regions, scopedState.mermaidDirection);
    const parsed = mermaidParser.parseMermaid(mm);
    if (parsed.nodes.length < nodes.length) {
      issues.push("Mermaid round-trip mismatch: parsed " + parsed.nodes.length + " of " + nodes.length + " nodes.");
    }
  }

  return {
    ok: issues.length === 0,
    score: Math.max(0, 100 - issues.length * 20 - warnings.length * 5),
    goal: goal || null,
    scope: {
      mode: scoped.mode,
      label: scoped.label,
      matchedNodes: nodes.length,
      totalNodes: allNodes.length,
      matchedEdges: edges.length,
      totalEdges: allEdges.length
    },
    stats: {
      nodes: nodes.length,
      edges: edges.length,
      regions: regions.length,
      shieldLocked: nodes.filter(function (n) { return n.status === "done"; }).length
    },
    issues: issues,
    warnings: warnings
  };
}

function createSecuritySkillsStore(saveDir) {
  const POLICY_FILE = path.join(saveDir, "security_policy.json");
  const SKILLS_DIR = path.join(saveDir, "..", "skills");

  function ensureDirs() {
    fs.mkdirSync(saveDir, { recursive: true });
    fs.mkdirSync(SKILLS_DIR, { recursive: true });
  }

  function loadPolicy() {
    try {
      if (fs.existsSync(POLICY_FILE)) {
        return Object.assign(makeDefaultPolicy(), JSON.parse(fs.readFileSync(POLICY_FILE, "utf8")));
      }
    } catch (e) {}
    return makeDefaultPolicy();
  }

  function savePolicy(patch) {
    ensureDirs();
    const cur = loadPolicy();
    const next = {
      allowInternet: Boolean(patch.allowInternet != null ? patch.allowInternet : cur.allowInternet),
      allowSkillDownload: Boolean(patch.allowSkillDownload != null ? patch.allowSkillDownload : cur.allowSkillDownload),
      allowedDomains: Array.isArray(patch.allowedDomains)
        ? patch.allowedDomains.map(function (x) { return String(x).trim(); }).filter(Boolean)
        : cur.allowedDomains,
      maxResponseKb: Math.max(8, Math.min(2048, Number(patch.maxResponseKb || cur.maxResponseKb || 256))),
      timeoutMs: Math.max(2000, Math.min(60000, Number(patch.timeoutMs || cur.timeoutMs || 15000))),
      maskSecretsInLogs: patch.maskSecretsInLogs != null ? Boolean(patch.maskSecretsInLogs) : cur.maskSecretsInLogs
    };
    const tmp = POLICY_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), "utf8");
    fs.renameSync(tmp, POLICY_FILE);
    return next;
  }

  function listSkills() {
    ensureDirs();
    const files = fs.readdirSync(SKILLS_DIR).filter(function (f) { return f.endsWith(".md"); });
    return files.map(function (f) {
      const full = path.join(SKILLS_DIR, f);
      const st = fs.statSync(full);
      const content = fs.readFileSync(full, "utf8");
      return { name: f, relPath: "saves/skills/" + f, size: st.size, preview: content.slice(0, 220), content: content };
    });
  }

  function saveSkill(name, content) {
    ensureDirs();
    let safe = path.basename(String(name || "custom_skill.md")).replace(/[^a-zA-Z0-9._-]/g, "_");
    if (!safe.endsWith(".md")) safe += ".md";
    const full = path.join(SKILLS_DIR, safe);
    fs.writeFileSync(full, String(content || ""), "utf8");
    return { name: safe, relPath: "saves/skills/" + safe, size: Buffer.byteLength(String(content || ""), "utf8") };
  }

  function deleteSkill(name) {
    ensureDirs();
    const skillsAbs = path.resolve(SKILLS_DIR);
    const safe = path.basename(String(name || ""));
    const full = path.resolve(skillsAbs, safe);
    if (full !== skillsAbs && !full.startsWith(skillsAbs + path.sep)) throw new Error("Forbidden");
    if (fs.existsSync(full) && fs.statSync(full).isFile()) fs.unlinkSync(full);
    return listSkills();
  }

  async function downloadSkill(rawUrl, customName) {
    const policy = loadPolicy();
    if (!policy.allowSkillDownload) {
      throw new Error("Security Policy: Skill download is disabled (allowSkillDownload=false). Enable it in Security Settings.");
    }
    const res = await fetchUrlGuarded(rawUrl, policy);
    if (!res.ok) throw new Error("Failed to download skill (HTTP " + res.status + ").");
    const urlName = path.basename(new URL(rawUrl).pathname) || "downloaded_skill.md";
    const saved = saveSkill(customName || urlName, res.content);
    return Object.assign(saved, { sourceUrl: rawUrl, truncated: res.truncated });
  }

  return {
    loadPolicy, savePolicy,
    listSkills, saveSkill, deleteSkill, downloadSkill,
    fetchWeb: function (url) { return fetchUrlGuarded(url, loadPolicy()); },
    validateBlueprintState,
    POLICY_FILE, SKILLS_DIR
  };
}

module.exports = { createSecuritySkillsStore, validateBlueprintState, filterStateByScope, makeDefaultPolicy, isPrivateOrLocalHost };
