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
  ".c", ".cc", ".cpp", ".cxx", ".h", ".hpp", ".hh", ".kt", ".java",
  ".go", ".rs"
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
  const maxDepth = typeof o.maxDepth === "number" ? o.maxDepth : 6;
  const maxFiles = typeof o.maxFiles === "number" ? o.maxFiles : 150;
  const ignoreDirs = o.ignoreDirs || DEFAULT_IGNORE_DIRS;
  const files = [];
  let totalFilesFound = 0;

  function walk(dir, depth) {
    if (depth > maxDepth) return;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (ent.name.startsWith(".")) continue;
      if (ent.isDirectory()) {
        if (ignoreDirs.has(ent.name)) continue;
        walk(path.join(dir, ent.name), depth + 1);
      } else {
        const ext = path.extname(ent.name).toLowerCase();
        if (!CODE_EXTS.has(ext)) continue;
        totalFilesFound++;
        if (files.length < maxFiles) {
          const full = path.join(dir, ent.name);
          const rel = toPosix(path.relative(rootDir, full));
          files.push({ full, rel, ext, name: ent.name });
        }
      }
    }
  }

  walk(rootDir, 0);
  return { files, totalFilesFound };
}

function stripComments(code, style) {
  if (!code) return "";
  if (style === "html") {
    return code.replace(/<!--[\s\S]*?-->/g, "");
  }
  const len = code.length;
  let out = "";
  let i = 0;

  if (style === "python") {
    while (i < len) {
      const ch = code[i];
      if ((ch === "'" || ch === '"') && code[i + 1] === ch && code[i + 2] === ch) {
        const q3 = ch + ch + ch;
        out += q3;
        i += 3;
        while (i < len) {
          if (code[i] === "\\" && i + 1 < len) {
            out += code[i] + code[i + 1];
            i += 2;
          } else if (code.slice(i, i + 3) === q3) {
            out += q3;
            i += 3;
            break;
          } else {
            out += code[i++];
          }
        }
      } else if (ch === "'" || ch === '"') {
        out += ch;
        i++;
        while (i < len) {
          if (code[i] === "\\" && i + 1 < len) {
            out += code[i] + code[i + 1];
            i += 2;
          } else if (code[i] === ch) {
            out += ch;
            i++;
            break;
          } else if (code[i] === "\n") {
            out += "\n";
            i++;
            break;
          } else {
            out += code[i++];
          }
        }
      } else if (ch === "#") {
        while (i < len && code[i] !== "\n") i++;
      } else {
        out += code[i++];
      }
    }
    return out;
  }

  // C-style comments: JS, TS, C, C++, Java, Kotlin (regex-literal-safe for JS/TS)
  const REGEX_PREFIX_KEYWORDS = new Set([
    "return", "case", "throw", "in", "of", "typeof", "void", "delete", "new", "else", "do", "yield", "await"
  ]);
  let canStartRegex = true;

  while (i < len) {
    const ch = code[i];
    const next = i + 1 < len ? code[i + 1] : "";
    if (ch === "'" || ch === '"' || ch === "`") {
      out += ch;
      i++;
      while (i < len) {
        if (code[i] === "\\" && i + 1 < len) {
          out += code[i] + code[i + 1];
          i += 2;
        } else if (code[i] === ch) {
          out += ch;
          i++;
          break;
        } else if (ch !== "`" && code[i] === "\n") {
          out += "\n";
          i++;
          break;
        } else {
          out += code[i++];
        }
      }
      canStartRegex = false;
    } else if (ch === "/" && next === "/") {
      i += 2;
      while (i < len && code[i] !== "\n") i++;
    } else if (ch === "/" && next === "*") {
      i += 2;
      while (i < len && !(code[i] === "*" && code[i + 1] === "/")) {
        if (code[i] === "\n") out += "\n";
        i++;
      }
      if (i < len) i += 2;
      out += " ";
    } else if (ch === "/" && canStartRegex && next !== "" && next !== "\n" && next !== "\r") {
      // JS/TS regex literal: /pattern/flags
      out += ch;
      i++;
      let inCharClass = false;
      while (i < len) {
        if (code[i] === "\\" && i + 1 < len && code[i + 1] !== "\n" && code[i + 1] !== "\r") {
          out += code[i] + code[i + 1];
          i += 2;
        } else if (code[i] === "[") {
          inCharClass = true;
          out += code[i++];
        } else if (code[i] === "]") {
          inCharClass = false;
          out += code[i++];
        } else if (!inCharClass && code[i] === "/") {
          out += code[i++];
          while (i < len && /[a-zA-Z]/.test(code[i])) {
            out += code[i++];
          }
          break;
        } else if (code[i] === "\n") {
          out += "\n";
          i++;
          break;
        } else {
          out += code[i++];
        }
      }
      canStartRegex = false;
    } else if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      i++;
      while (i < len && /[A-Za-z0-9_$]/.test(code[i])) i++;
      const word = code.slice(start, i);
      out += word;
      canStartRegex = REGEX_PREFIX_KEYWORDS.has(word);
    } else if (/[0-9]/.test(ch)) {
      out += ch;
      i++;
      canStartRegex = false;
    } else if (/\s/.test(ch)) {
      out += ch;
      i++;
    } else if ((ch === "+" && next === "+") || (ch === "-" && next === "-")) {
      out += ch + next;
      i += 2;
      canStartRegex = false;
    } else if (ch === ")" || ch === "]") {
      out += ch;
      i++;
      canStartRegex = false;
    } else {
      out += ch;
      i++;
      canStartRegex = "=(,[!:?{};&|^~+-*%<>/".indexOf(ch) !== -1;
    }
  }
  return out;
}

function loadPathAliases(rootDir) {
  const aliases = [];
  for (const cfgName of ["tsconfig.json", "jsconfig.json"]) {
    const cfgPath = path.join(rootDir, cfgName);
    if (!fs.existsSync(cfgPath)) continue;
    try {
      const raw = stripComments(fs.readFileSync(cfgPath, "utf8"), "c").replace(/,\s*([}\]])/g, "$1");
      const parsed = JSON.parse(raw);
      const co = (parsed && parsed.compilerOptions) || {};
      const baseUrl = String(co.baseUrl || ".").replace(/^\.\/+/, "").replace(/\/+$/, "");
      const paths = co.paths || {};
      for (const [pattern, targets] of Object.entries(paths)) {
        if (!Array.isArray(targets) || !targets.length) continue;
        const prefix = pattern.replace(/\*$/, "");
        for (const t of targets) {
          const targetPrefix = String(t || "").replace(/^\.\/+/, "").replace(/\*$/, "");
          const joined = baseUrl && baseUrl !== "." ? path.posix.join(baseUrl, targetPrefix) : targetPrefix;
          aliases.push({ prefix, target: joined });
        }
      }
      break;
    } catch (e) {}
  }
  // Built-in fallbacks for common @/ and ~/ aliases
  aliases.push({ prefix: "@/", target: "src/" });
  aliases.push({ prefix: "@/", target: "" });
  aliases.push({ prefix: "~/", target: "src/" });
  aliases.push({ prefix: "~/", target: "" });
  return aliases;
}

function resolveLocalTarget(fromRel, rawSpec, fileSet, aliases) {
  if (!rawSpec) return null;
  const spec = rawSpec.split("?")[0].split("#")[0].trim();
  if (!spec || /^https?:\/\//i.test(spec) || spec.startsWith("//")) return null;

  const baseDir = path.posix.dirname(fromRel);
  const candidates = [];

  const pyRelMatch = /^(\.+)([A-Za-z_][A-Za-z0-9_.]*)$/.exec(spec);
  if (pyRelMatch) {
    const dots = pyRelMatch[1].length;
    const modPath = pyRelMatch[2].replace(/\./g, "/");
    const up = dots > 1 ? "../".repeat(dots - 1) : "./";
    const joined = path.posix.normalize(path.posix.join(baseDir, up + modPath));
    candidates.push(joined);
    candidates.push(joined + "/__init__.py");
  } else if (spec.startsWith(".") || spec.startsWith("/")) {
    const joined = spec.startsWith("/")
      ? spec.replace(/^\/+/, "")
      : path.posix.normalize(path.posix.join(baseDir, spec));
    candidates.push(joined);
  } else {
    // Check configured/common path aliases (@/, ~/, tsconfig paths)
    const aliasList = Array.isArray(aliases) ? aliases : [];
    for (const al of aliasList) {
      if (al.prefix && spec.startsWith(al.prefix)) {
        const rest = spec.slice(al.prefix.length);
        const mapped = path.posix.normalize(path.posix.join(al.target || "", rest)).replace(/^\.\//, "");
        candidates.push(mapped);
      }
    }
    // Support relative HTML script/link paths (e.g. "ui/grid-hub.js") or Python dotted modules
    candidates.push(path.posix.normalize(path.posix.join(baseDir, spec)));
    if (spec.includes(".") && !/\.[a-z0-9]{1,5}$/i.test(spec)) {
      const dotted = spec.replace(/\./g, "/");
      candidates.push(dotted + ".py");
      candidates.push(dotted + "/__init__.py");
    }
  }

  const exts = ["", ".js", ".ts", ".tsx", ".jsx", ".mjs", ".cjs", ".py", ".html", ".go", ".rs", "/index.js", "/index.ts", "/index.tsx", "/index.jsx", "/mod.rs"];
  for (const cand of candidates) {
    for (const ext of exts) {
      const probe = cand + ext;
      if (fileSet.has(probe)) return probe;
    }
  }
  return null;
}

function extractDependencies(fileInfo, content, fileSet, aliases) {
  const deps = [];
  const apiCalls = [];
  const apiDefs = [];
  const ext = fileInfo.ext;

  if (ext === ".html") {
    const clean = stripComments(content, "html");
    const scriptRe = /<script[^>]+src=["']([^"']+)["']/gi;
    let m;
    while ((m = scriptRe.exec(clean)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet, aliases);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "script" });
    }
  } else if (ext === ".c" || ext === ".cc" || ext === ".cpp" || ext === ".cxx" || ext === ".h" || ext === ".hpp" || ext === ".hh") {
    const clean = stripComments(content, "c");
    const incRe = /^\s*#\s*include\s*"([^"]+)"/gm;
    let m;
    while ((m = incRe.exec(clean)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet, aliases);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "include" });
    }
  } else if (ext === ".kt" || ext === ".java") {
    const clean = stripComments(content, "c");
    const jvmImpRe = /^\s*import\s+([A-Za-z0-9_.]+)/gm;
    let m;
    while ((m = jvmImpRe.exec(clean)) !== null) {
      const cls = m[1].split(".").pop();
      if (!cls || cls === "*") continue;
      for (const cand of fileSet) {
        if (cand !== fileInfo.rel && (cand.endsWith("/" + cls + ".kt") || cand.endsWith("/" + cls + ".java"))) {
          deps.push({ to: cand, label: "import" });
          break;
        }
      }
    }
  } else if (ext === ".go") {
    const clean = stripComments(content, "c");
    const pkgPaths = [];
    const singleImpRe = /^\s*import\s+(?:[A-Za-z0-9_.]+\s+)?"([^"]+)"/gm;
    const blockImpRe = /\bimport\s*\(([\s\S]*?)\)/g;
    let m;
    while ((m = singleImpRe.exec(clean)) !== null) pkgPaths.push(m[1]);
    while ((m = blockImpRe.exec(clean)) !== null) {
      const lineRe = /"([^"]+)"/g;
      let lm;
      while ((lm = lineRe.exec(m[1])) !== null) pkgPaths.push(lm[1]);
    }
    const goFiles = Array.from(fileSet).filter(f => f.endsWith(".go") && !f.endsWith("_test.go"));
    for (const pkg of pkgPaths) {
      const parts = pkg.split("/").filter(Boolean);
      if (!parts.length) continue;
      // Match longest trailing path segment against local package directories
      let matched = null;
      for (let i = 0; i < parts.length && !matched; i++) {
        const suffixDir = parts.slice(i).join("/");
        for (const gf of goFiles) {
          if (gf === fileInfo.rel) continue;
          const dir = path.posix.dirname(gf);
          if (dir === suffixDir || dir.endsWith("/" + suffixDir)) {
            matched = gf;
            break;
          }
        }
      }
      if (matched) deps.push({ to: matched, label: "import" });
    }
  } else if (ext === ".rs") {
    const clean = stripComments(content, "c");
    const baseDir = path.posix.dirname(fileInfo.rel);
    const modRe = /^\s*(?:pub(?:\([^)]*\))?\s+)?mod\s+([A-Za-z0-9_]+)\s*;/gm;
    let m;
    while ((m = modRe.exec(clean)) !== null) {
      const modName = m[1];
      const target = resolveLocalTarget(fileInfo.rel, "./" + modName, fileSet, aliases)
        || resolveLocalTarget(fileInfo.rel, "./" + modName + "/mod.rs", fileSet, aliases);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "mod" });
    }
    const useRe = /^\s*(?:pub(?:\([^)]*\))?\s+)?use\s+(crate|super|self)::([A-Za-z0-9_:]+)/gm;
    while ((m = useRe.exec(clean)) !== null) {
      const rootKind = m[1];
      const segs = m[2].split("::").filter(Boolean);
      const searchBase = rootKind === "crate" ? "src" : (rootKind === "super" ? path.posix.dirname(baseDir) : baseDir);
      // Try progressively shorter module prefixes (e.g. a/b/c -> a/b -> a)
      for (let len = segs.length; len >= 1; len--) {
        const relMod = segs.slice(0, len).join("/");
        const fullCand = searchBase && searchBase !== "." ? (searchBase + "/" + relMod) : relMod;
        const target = resolveLocalTarget(fileInfo.rel, "/" + fullCand, fileSet, aliases)
          || resolveLocalTarget(fileInfo.rel, "/" + relMod, fileSet, aliases);
        if (target && target !== fileInfo.rel) {
          deps.push({ to: target, label: "use" });
          break;
        }
      }
    }
  } else if (ext === ".py") {
    const clean = stripComments(content, "python");
    const pyFromRe = /^\s*from\s+([A-Za-z0-9_.]+)\s+import\s+([A-Za-z0-9_,\s*]+)/gm;
    const pyImpRe = /^\s*import\s+([A-Za-z0-9_.]+)/gm;
    let m;
    while ((m = pyFromRe.exec(clean)) !== null) {
      const modSpec = m[1];
      if (/^\.+$/.test(modSpec)) {
        const names = m[2].split(",").map(s => s.trim().split(/\s+/)[0]).filter(Boolean);
        for (const nm of names) {
          if (nm === "*") continue;
          const target = resolveLocalTarget(fileInfo.rel, modSpec + nm, fileSet, aliases);
          if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
        }
      } else {
        const target = resolveLocalTarget(fileInfo.rel, modSpec, fileSet, aliases);
        if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
      }
    }
    while ((m = pyImpRe.exec(clean)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet, aliases);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
    }
  } else {
    const clean = stripComments(content, "c");
    // JS / TS: require('...'), import ... from '...', import('...'), export ... from '...'
    const reqRe = /\brequire\s*\(\s*["'`]+([^"'`\r\n$]+)["'`]+\s*\)/g;
    const impRe = /\bimport\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g;
    const dynRe = /\bimport\s*\(\s*["'`]([^"'`\r\n$]+)["'`]\s*\)/g;
    const expRe = /\bexport\s+(?:type\s+)?(?:\*(?:\s+as\s+[A-Za-z0-9_$]+)?|\{[^}]*\}|[A-Za-z0-9_$]+(?:\s*,\s*\{[^}]*\})?)\s+from\s+["']([^"']+)["']/g;
    let m;
    while ((m = reqRe.exec(clean)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet, aliases);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "require" });
    }
    while ((m = impRe.exec(clean)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet, aliases);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
    }
    while ((m = dynRe.exec(clean)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet, aliases);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "import" });
    }
    while ((m = expRe.exec(clean)) !== null) {
      const target = resolveLocalTarget(fileInfo.rel, m[1], fileSet, aliases);
      if (target && target !== fileInfo.rel) deps.push({ to: target, label: "export" });
    }

    // Detect API calls: fetch('/api/...'), fetch(`${apiBase}/api/...`), fetch((apiBase || "") + "/api/...")
    const fetchDirectRe = /\bfetch\s*\(\s*["'`](?:[^"'`\r\n]{0,120}?)(\/api\/[A-Za-z0-9_\-/]+)/g;
    const fetchConcatRe = /\bfetch\s*\(\s*(?:[^;{}\r\n]{1,120}?)\+\s*["'`](?:[^"'`\r\n]{0,120}?)(\/api\/[A-Za-z0-9_\-/]+)/g;
    while ((m = fetchDirectRe.exec(clean)) !== null) apiCalls.push(m[1]);
    while ((m = fetchConcatRe.exec(clean)) !== null) apiCalls.push(m[1]);

    const isUiFile = /(^|\/)ui\//.test(toPosix(fileInfo.rel).toLowerCase());
    const hasBackendRouteMarker = /(http\.createServer|req\.method|rawUrl\s*===|app\.(get|post|put|delete)\b|router\.(get|post|put|delete)\b|createObsidianApiHandler)/.test(clean);
    if (!isUiFile && hasBackendRouteMarker) {
      const routeDefRe = /["'](\/api\/[A-Za-z0-9_\-/]+)["']/g;
      while ((m = routeDefRe.exec(clean)) !== null) apiDefs.push(m[1]);
    }
  }

  return { deps, apiCalls, apiDefs };
}

function scanCodebase(rootDir, opts) {
  const o = opts || {};
  const absRoot = path.resolve(rootDir);
  const collected = collectCodeFiles(absRoot, o);
  const files = collected.files;
  const totalFilesFound = collected.totalFilesFound;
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

  const aliases = loadPathAliases(absRoot);

  for (const f of files) {
    let content = "";
    try { content = fs.readFileSync(f.full, "utf8"); } catch (e) { continue; }
    const info = extractDependencies(f, content, fileSet, aliases);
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
    mermaidDirection: "LR",
    nodes,
    edges,
    stats: {
      filesScanned: files.length,
      totalFilesFound,
      truncated: totalFilesFound > files.length,
      nodesCount: nodes.length,
      edgesCount: edges.length,
      apiRoutesDetected: apiProviders.size
    }
  };
}

function mergeWithExistingState(existingState, scannedGraph) {
  const prev = existingState || {};
  const prevNodes = Array.isArray(prev.nodes) ? prev.nodes : [];
  const prevEdges = Array.isArray(prev.edges) ? prev.edges : [];
  const prevByFile = new Map();
  const customNodes = [];

  for (const n of prevNodes) {
    if (!n) continue;
    const f = typeof n.file === "string" ? toPosix(n.file).trim() : "";
    if (f) {
      prevByFile.set(f, n);
    } else {
      customNodes.push(n);
    }
  }

  const idRemap = new Map();
  const usedIds = new Set();

  const mergedFileNodes = scannedGraph.nodes.map(sn => {
    usedIds.add(sn.id);
    const old = prevByFile.get(toPosix(sn.file).trim());
    if (!old) return sn;
    if (old.id) idRemap.set(old.id, sn.id);
    // Non-destructively preserve user layout, Working System Shield status, styling, and metadata
    const merged = Object.assign({}, sn, {
      x: typeof old.x === "number" ? old.x : sn.x,
      y: typeof old.y === "number" ? old.y : sn.y,
      status: old.status || sn.status,
      color: old.color || sn.color,
      title: old.title || sn.title,
      summary: (old.summary && !old.summary.startsWith("Auto-scanned")) ? old.summary : sn.summary
    });
    if (old.thumbUrl !== undefined) merged.thumbUrl = old.thumbUrl;
    if (old.apiId !== undefined) merged.apiId = old.apiId;
    if (old.uiComponentId !== undefined) merged.uiComponentId = old.uiComponentId;
    return merged;
  });

  // Preserve custom non-file architecture nodes (e.g., external DB, Redis, SaaS services)
  const customIdSet = new Set();
  const preservedCustomNodes = customNodes.map(cn => {
    let cid = cn.id || "CUSTOM_NODE";
    if (usedIds.has(cid)) {
      let idx = 2;
      while (usedIds.has(cid + "_" + idx)) idx++;
      cid = cid + "_" + idx;
    }
    usedIds.add(cid);
    customIdSet.add(cid);
    if (cn.id) idRemap.set(cn.id, cid);
    return Object.assign({}, cn, { id: cid });
  });

  const mergedNodes = mergedFileNodes.concat(preservedCustomNodes);
  const allNodeIds = new Set(mergedNodes.map(n => n.id));

  // Preserve manual edges connected to preserved custom non-file nodes (deduplicated)
  const mergedEdges = scannedGraph.edges.slice();
  const edgeKeys = new Set(mergedEdges.map(e => e.from + "->" + e.to));
  for (const e of prevEdges) {
    if (!e || !e.from || !e.to) continue;
    const from = idRemap.get(e.from) || e.from;
    const to = idRemap.get(e.to) || e.to;
    if (from === to) continue;
    if (!customIdSet.has(from) && !customIdSet.has(to)) continue;
    if (!allNodeIds.has(from) || !allNodeIds.has(to)) continue;
    const key = from + "->" + to;
    if (edgeKeys.has(key)) continue;
    edgeKeys.add(key);
    mergedEdges.push(Object.assign({}, e, { from, to }));
  }

  const priorityLevels = Array.isArray(prev.priorityLevels)
    ? prev.priorityLevels
    : (Array.isArray(prev.priorities) ? prev.priorities : undefined);

  return {
    projectName: prev.projectName || scannedGraph.projectName,
    mermaidDirection: prev.mermaidDirection || prev.mermaidDir || scannedGraph.mermaidDirection || "LR",
    nodes: mergedNodes,
    edges: mergedEdges,
    regions: Array.isArray(prev.regions) ? prev.regions : [],
    priorityLevels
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
