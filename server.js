// Greepless — Standalone Zero-Dependency Node.js Server
// Usage:
//   node server.js
//   node server.js --port 4173 --root ../my-other-project
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { createApiRunnerStore } = require("./engine/api-runner");
const { createSecuritySkillsStore } = require("./engine/security-skills");
const { createObsidianVaultStore } = require('./engine/obsidian-vault-store');
const { createObsidianApiHandler } = require('./engine/obsidian-api');
const { createUiBuilderStore } = require("./engine/ui-builder-store");
const { scanCodebase, mergeWithExistingState, detectDrift } = require("./engine/code-graph-scanner");

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--port" && argv[i + 1]) out.port = Number(argv[++i]);
    else if (argv[i] === "--root" && argv[i + 1]) out.root = path.resolve(argv[++i]);
    else if (argv[i] === "--name" && argv[i + 1]) out.name = String(argv[++i]);
    else if (argv[i] === "--host" && argv[i + 1]) out.host = String(argv[++i]);
    else if (argv[i] === "--lan") out.host = "0.0.0.0";
  }
  return out;
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

const IGNORE_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", ".venv", "__pycache__"]);

function createStudioServer(opts) {
  const o = opts || {};
  const STUDIO_ROOT = o.studioRoot || __dirname;
  const SAVE_DIR = path.join(STUDIO_ROOT, "saves", "blueprint");
  const ATTACH_DIR = path.join(SAVE_DIR, "attachments");
  const LEGACY_STATE_FILE = path.join(SAVE_DIR, "blueprint_state.json");
  const LAST_PROJECT_FILE = path.join(SAVE_DIR, "last_project.json");
  const COMPILED_FILE = path.join(SAVE_DIR, "compiled_blueprint.md");
  const FILE_NOTES_FILE = path.join(SAVE_DIR, "file_notes.json");
  const defaultProjectRoot = STUDIO_ROOT;
  let PROJECT_ROOT = o.projectRoot || process.env.BLUEPRINT_PROJECT_ROOT || defaultProjectRoot;
  let PROJECT_NAME = o.projectName || process.env.BLUEPRINT_PROJECT_NAME || path.basename(PROJECT_ROOT);
  if (!o.projectRoot && !process.env.BLUEPRINT_PROJECT_ROOT) {
    try {
      if (fs.existsSync(LAST_PROJECT_FILE)) {
        const savedProj = JSON.parse(fs.readFileSync(LAST_PROJECT_FILE, "utf8"));
        if (savedProj && typeof savedProj.projectRoot === "string" && savedProj.projectRoot.trim()) {
          const restoredRoot = path.resolve(savedProj.projectRoot.trim());
          if (fs.existsSync(restoredRoot) && fs.statSync(restoredRoot).isDirectory()) {
            PROJECT_ROOT = restoredRoot;
            if (!o.projectName && !process.env.BLUEPRINT_PROJECT_NAME) {
              PROJECT_NAME = (savedProj.projectName && String(savedProj.projectName).trim()) || path.basename(restoredRoot);
            }
          }
        }
      }
    } catch (e) {}
  }

  function getProjectStateFile(projectRoot) {
    const normalized = path.resolve(projectRoot || defaultProjectRoot);
    const hash8 = crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 8);
    return path.join(SAVE_DIR, "project_state_" + hash8 + ".json");
  }

  function readProjectState() {
    const perProjectFile = getProjectStateFile(PROJECT_ROOT);
    if (fs.existsSync(perProjectFile)) {
      return readJsonSafe(perProjectFile, null);
    }
    return readJsonSafe(LEGACY_STATE_FILE, null);
  }

  function isLoopbackRequest(req) {
    const addr = String(
      (req && req.socket && req.socket.remoteAddress) ||
      (req && req.connection && req.connection.remoteAddress) ||
      ""
    ).trim();
    return addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1";
  }
  const apiStore = createApiRunnerStore(SAVE_DIR);
  const secStore = createSecuritySkillsStore(SAVE_DIR);
  const uiStore = createUiBuilderStore(SAVE_DIR);
  const defaultObsidianVault = process.env.OBSIDIAN_VAULT_ROOT || path.join(os.homedir(), "Documents", "obsidian");
  const obsidianStore = createObsidianVaultStore(path.join(SAVE_DIR, "obsidian_config.json"), defaultObsidianVault);
  const obsidianApi = createObsidianApiHandler(obsidianStore, sendJson, readBody, isLoopbackRequest, SAVE_DIR);

  function ensureDirs() {
    fs.mkdirSync(ATTACH_DIR, { recursive: true });
  }

  function writeJsonAtomic(filePath, obj) {
    ensureDirs();
    const tmp = filePath + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  }

  function readJsonSafe(filePath, fallback) {
    try {
      if (fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, "utf8"));
    } catch (e) {}
    return fallback;
  }

  function scanTree(dir, relBase, depth) {
    if ((depth || 0) > 4) return [];
    const out = [];
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
    entries.sort(function (a, b) {
      if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const ent of entries) {
      if (ent.name.startsWith(".") || ent.name.endsWith(".tmp")) continue;
      if (ent.isDirectory() && IGNORE_DIRS.has(ent.name)) continue;
      const rel = relBase ? (relBase + "/" + ent.name) : ent.name;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        out.push({ name: ent.name, path: rel, type: "dir", children: scanTree(full, rel, (depth || 0) + 1) });
      } else {
        out.push({ name: ent.name, path: rel, type: "file" });
      }
    }
    return out;
  }

  function scanDocs(dir, relBase, depth, acc) {
    if ((depth || 0) > 4) return acc;
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return acc; }
    for (const ent of entries) {
      if (ent.name.startsWith(".") || ent.name.endsWith(".tmp")) continue;
      if (ent.isDirectory() && IGNORE_DIRS.has(ent.name)) continue;
      const rel = relBase ? (relBase + "/" + ent.name) : ent.name;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        scanDocs(full, rel, (depth || 0) + 1, acc);
      } else if (/\.(md|mmd|txt)$/i.test(ent.name)) {
        let size = 0;
        try { size = fs.statSync(full).size; } catch (e) {}
        acc.push({ name: ent.name, path: rel, size: size });
      }
    }
    return acc;
  }

  function sendJson(res, status, obj) {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(JSON.stringify(obj));
  }

  function readBody(req, cb, maxBytes) {
    const limit = maxBytes || 4194304;
    let raw = "";
    let size = 0;
    req.on("data", function (chunk) {
      size += chunk.length;
      if (size > limit) { req.destroy(); return; }
      raw += chunk.toString("utf8");
    });
    req.on("end", function () {
      try { cb(null, raw ? JSON.parse(raw) : {}); }
      catch (e) { cb(e); }
    });
  }

  const server = http.createServer(function (req, res) {
    const rawUrl = (req.url || "/").split("?")[0];

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Allow": "GET, POST, PUT, DELETE, OPTIONS"
      });
      return res.end();
    }

    if (obsidianApi(req, res)) return;

    if (rawUrl === "/api/meta" && req.method === "GET") {
      return sendJson(res, 200, {
        ok: true,
        projectName: PROJECT_NAME,
        projectRoot: PROJECT_ROOT,
        compiledRelPath: "Greepless/saves/blueprint/compiled_blueprint.md"
      });
    }

    if (rawUrl === "/api/project-root" && req.method === "POST") {
      if (!isLoopbackRequest(req)) {
        return sendJson(res, 403, { ok: false, error: "Forbidden: Changing project root is restricted to localhost clients." });
      }
      return readBody(req, function (err, body) {
        if (err || !body || !body.rootPath) return sendJson(res, 400, { ok: false, error: "rootPath is required." });
        const resolved = path.resolve(String(body.rootPath).trim());
        try {
          if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
            return sendJson(res, 400, { ok: false, error: "Directory not found: " + resolved });
          }
        } catch (e) {
          return sendJson(res, 400, { ok: false, error: "Cannot access directory: " + resolved });
        }
        PROJECT_ROOT = resolved;
        PROJECT_NAME = (body.projectName && String(body.projectName).trim()) || path.basename(resolved);
        writeJsonAtomic(LAST_PROJECT_FILE, { projectRoot: PROJECT_ROOT, projectName: PROJECT_NAME });
        const scanned = scanCodebase(PROJECT_ROOT, { projectName: PROJECT_NAME });
        const tree = scanTree(PROJECT_ROOT, "", 0);
        return sendJson(res, 200, {
          ok: true,
          projectRoot: PROJECT_ROOT,
          projectName: PROJECT_NAME,
          graph: scanned,
          stats: scanned.stats,
          drift: { synced: true, driftCount: 0, freshnessScore: 100, missingFiles: [], unmappedFiles: [], missingEdges: [] },
          tree: tree
        });
      });
    }

    if (rawUrl === "/api/fs/dirs" && req.method === "GET") {
      if (!isLoopbackRequest(req)) {
        return sendJson(res, 403, { ok: false, error: "Forbidden: Directory browsing is restricted to localhost clients." });
      }
      const qs = (req.url || "").split("?")[1] || "";
      const pm = qs.match(/(?:^|&)path=([^&]+)/);
      const reqPath = pm ? decodeURIComponent(pm[1]).trim() : "";
      if (reqPath.includes("\0")) {
        return sendJson(res, 400, { ok: false, error: "Invalid path." });
      }
      const targetDir = path.resolve(reqPath || PROJECT_ROOT || os.homedir());
      try {
        if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
          return sendJson(res, 400, { ok: false, error: "Directory not found: " + targetDir });
        }
        const entries = fs.readdirSync(targetDir, { withFileTypes: true });
        const dirs = [];
        for (const ent of entries) {
          if (ent.name.startsWith(".") || IGNORE_DIRS.has(ent.name)) continue;
          if (ent.isDirectory()) {
            dirs.push({ name: ent.name, path: path.join(targetDir, ent.name) });
          }
        }
        dirs.sort(function (a, b) { return a.name.localeCompare(b.name); });
        const parentDir = path.dirname(targetDir);
        return sendJson(res, 200, {
          ok: true,
          current: targetDir,
          parent: parentDir !== targetDir ? parentDir : null,
          dirs: dirs.slice(0, 120)
        });
      } catch (e) {
        return sendJson(res, 400, { ok: false, error: "Cannot read directory: " + e.message });
      }
    }

    if (rawUrl === "/api/pick-folder" && req.method === "POST") {
      if (!isLoopbackRequest(req)) {
        return sendJson(res, 403, { ok: false, error: "Forbidden: Folder picker is restricted to localhost clients." });
      }
      if (process.platform !== "win32") {
        return sendJson(res, 200, { ok: false, unsupported: true, error: "Paste a folder path directly on this OS." });
      }
      const psScript = [
        "Add-Type -AssemblyName System.Windows.Forms;",
        "$dlg = New-Object System.Windows.Forms.FolderBrowserDialog;",
        "$dlg.Description = 'Select Project Folder to Scan in Greepless';",
        "$dlg.UseDescriptionForTitle = $true;",
        "if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.SelectedPath }"
      ].join(" ");
      const child = spawn("powershell.exe", ["-NoProfile", "-STA", "-Command", psScript], { windowsHide: false, shell: false });
      let out = "";
      let replied = false;
      function replyOnce(status, payload) {
        if (replied) return;
        replied = true;
        sendJson(res, status, payload);
      }
      child.stdout.on("data", function (d) { out += d.toString("utf8"); });
      child.on("error", function () { replyOnce(200, { ok: false, error: "Could not open folder picker." }); });
      child.on("close", function () {
        const picked = out.trim();
        if (!picked) return replyOnce(200, { ok: false, cancelled: true });
        return replyOnce(200, { ok: true, path: picked });
      });
      return;
    }

    if (rawUrl === "/api/scan-codebase" && (req.method === "GET" || req.method === "POST")) {
      const scanned = scanCodebase(PROJECT_ROOT, { projectName: PROJECT_NAME });
      const current = readProjectState();
      const merged = mergeWithExistingState(current, scanned);
      const drift = detectDrift(current, scanned);
      return sendJson(res, 200, { ok: true, graph: merged, rawScan: scanned, stats: scanned.stats, drift: drift });
    }

    if (rawUrl === "/api/drift" && req.method === "GET") {
      const scanned = scanCodebase(PROJECT_ROOT, { projectName: PROJECT_NAME });
      const current = readProjectState();
      const drift = detectDrift(current, scanned);
      return sendJson(res, 200, { ok: true, drift: drift, stats: scanned.stats });
    }

    if (rawUrl === "/api/drift" && req.method === "POST") {
      return readBody(req, function (err, body) {
        const scanned = scanCodebase(PROJECT_ROOT, { projectName: PROJECT_NAME });
        const targetState = (body && body.state) ? body.state : readProjectState();
        const drift = detectDrift(targetState, scanned);
        return sendJson(res, 200, { ok: true, drift: drift, stats: scanned.stats });
      });
    }

    if (rawUrl === "/api/runners" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, apis: apiStore.loadApis(), presets: apiStore.PROJECT_PRESETS });
    }
    if (rawUrl === "/api/runners/apply-preset" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body || !body.presetId) return sendJson(res, 400, { ok: false, error: "presetId is required." });
        const applied = apiStore.applyProjectPreset(body.presetId);
        return sendJson(res, 200, { ok: true, preset: applied.preset, apis: applied.apis });
      });
    }
    if (rawUrl === "/api/runners" && (req.method === "POST" || req.method === "PUT")) {
      return readBody(req, function (err, body) {
        if (err || !body || typeof body !== "object") return sendJson(res, 400, { ok: false, error: "Invalid API JSON." });
        const saved = apiStore.upsertApi(body);
        return sendJson(res, 201, { ok: true, api: saved, apis: apiStore.loadApis() });
      });
    }
    if (rawUrl.startsWith("/api/runners/") && req.method === "DELETE") {
      const id = decodeURIComponent(rawUrl.slice("/api/runners/".length));
      const apis = apiStore.deleteApi(id);
      return sendJson(res, 200, { ok: true, apis: apis });
    }
    if (rawUrl === "/api/runners/ping" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body) return sendJson(res, 400, { ok: false, error: "Invalid request." });
        let cfg = body.api || apiStore.loadApis().find(function (x) { return x.id === body.apiId; });
        if (!cfg) return sendJson(res, 404, { ok: false, error: "API not found." });
        if (body.api && !isLoopbackRequest(req)) cfg = Object.assign({}, cfg, { allowRemote: false });
        apiStore.pingApi(cfg)
          .then(function (r) { sendJson(res, 200, Object.assign({ ok: r.ok }, r)); })
          .catch(function (e) { sendJson(res, 502, { ok: false, error: e.message || String(e) }); });
      });
    }
    if (rawUrl === "/api/runners/run" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body) return sendJson(res, 400, { ok: false, error: "Invalid request." });
        let cfg = body.api || apiStore.loadApis().find(function (x) { return x.id === body.apiId; });
        if (!cfg) return sendJson(res, 404, { ok: false, error: "API not found." });
        if (body.api && !isLoopbackRequest(req)) cfg = Object.assign({}, cfg, { allowRemote: false });
        apiStore.runApi(cfg, body.input || body)
          .then(function (r) { sendJson(res, 200, Object.assign({ ok: r.ok }, r)); })
          .catch(function (e) { sendJson(res, 502, { ok: false, error: e.message || String(e) }); });
      }, 6291456);
    }
    if (rawUrl === "/api/runners/unload-ollama" && req.method === "POST") {
      return readBody(req, function (err, body) {
        apiStore.unloadOllamaModel((body && body.baseUrl) || "http://127.0.0.1:11434", (body && body.model) || "qwen2.5-coder:7b")
          .then(function (r) { sendJson(res, 200, Object.assign({ ok: r.ok }, r)); })
          .catch(function (e) { sendJson(res, 502, { ok: false, error: e.message || String(e) }); });
      });
    }

    // Security Policy, Guarded Web Fetch, Skill Downloader & Consistency Validator APIs
    if (rawUrl === "/api/security" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, policy: secStore.loadPolicy() });
    }
    if (rawUrl === "/api/security" && (req.method === "PUT" || req.method === "POST")) {
      if (!isLoopbackRequest(req)) {
        return sendJson(res, 403, { ok: false, error: "Forbidden: Changing security policy is restricted to localhost clients." });
      }
      return readBody(req, function (err, body) {
        if (err || !body) return sendJson(res, 400, { ok: false, error: "Invalid security policy." });
        return sendJson(res, 200, { ok: true, policy: secStore.savePolicy(body) });
      });
    }
    if (rawUrl === "/api/web/fetch" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body || !body.url) return sendJson(res, 400, { ok: false, error: "url is required." });
        secStore.fetchWeb(body.url)
          .then(function (r) { sendJson(res, 200, Object.assign({ ok: r.ok }, r)); })
          .catch(function (e) { sendJson(res, 403, { ok: false, error: e.message || String(e) }); });
      });
    }
    if (rawUrl === "/api/skills" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, skills: secStore.listSkills() });
    }
    if (rawUrl === "/api/skills" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body || !body.name) return sendJson(res, 400, { ok: false, error: "Skill name is required." });
        const saved = secStore.saveSkill(body.name, body.content || "");
        return sendJson(res, 201, { ok: true, skill: saved, skills: secStore.listSkills() });
      });
    }
    if (rawUrl === "/api/skills/download" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body || !body.url) return sendJson(res, 400, { ok: false, error: "url is required." });
        secStore.downloadSkill(body.url, body.name)
          .then(function (saved) { sendJson(res, 201, { ok: true, skill: saved, skills: secStore.listSkills() }); })
          .catch(function (e) { sendJson(res, 403, { ok: false, error: e.message || String(e) }); });
      });
    }
    if (rawUrl.startsWith("/api/skills/") && req.method === "DELETE") {
      const sName = decodeURIComponent(rawUrl.slice("/api/skills/".length));
      try {
        return sendJson(res, 200, { ok: true, skills: secStore.deleteSkill(sName) });
      } catch (e) {
        return sendJson(res, 403, { ok: false, error: e.message });
      }
    }
    if (rawUrl === "/api/blueprint/validate" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body) return sendJson(res, 400, { ok: false, error: "Invalid Blueprint JSON." });
        const report = secStore.validateBlueprintState(body.state || body, {
          scope: body.scope || null,
          goal: body.goal || ""
        });
        return sendJson(res, 200, { ok: true, report: report });
      });
    }

    // Frontend UI Builder & ComfyUI Visual Assets CRUD API
    if (rawUrl === "/api/ui-builder" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, components: uiStore.loadComponents(), assets: uiStore.listAssets() });
    }
    if (rawUrl === "/api/ui-builder" && (req.method === "POST" || req.method === "PUT")) {
      return readBody(req, function (err, body) {
        if (err || !body || typeof body !== "object") return sendJson(res, 400, { ok: false, error: "Invalid UI component." });
        const saved = uiStore.upsertComponent(body);
        return sendJson(res, 201, { ok: true, component: saved, components: uiStore.loadComponents() });
      });
    }
    if (rawUrl.startsWith("/api/ui-builder/component/") && req.method === "DELETE") {
      const cid = decodeURIComponent(rawUrl.slice("/api/ui-builder/component/".length));
      return sendJson(res, 200, { ok: true, components: uiStore.deleteComponent(cid) });
    }
    if (rawUrl === "/api/ui-builder/export-svg" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body || typeof body !== "object") return sendJson(res, 400, { ok: false, error: "Invalid SVG request." });
        const fname = body.name || ((body.id || "btn_" + Date.now()).toLowerCase() + ".svg");
        const saved = uiStore.saveSvgAsset(fname, body.svg || body);
        return sendJson(res, 201, { ok: true, asset: saved, assets: uiStore.listAssets() });
      });
    }
    if (rawUrl === "/api/ui-builder/upload" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body || !body.name || !body.dataUrl) return sendJson(res, 400, { ok: false, error: "name and dataUrl are required." });
        try {
          const asset = uiStore.saveAsset(body.name, body.dataUrl);
          return sendJson(res, 201, { ok: true, asset: asset, assets: uiStore.listAssets() });
        } catch (e) {
          return sendJson(res, 400, { ok: false, error: e.message });
        }
      }, 6291456);
    }
    if (rawUrl.startsWith("/api/ui-builder/asset/") && req.method === "DELETE") {
      const aname = decodeURIComponent(rawUrl.slice("/api/ui-builder/asset/".length));
      try {
        return sendJson(res, 200, { ok: true, assets: uiStore.deleteAsset(aname) });
      } catch (e) {
        return sendJson(res, 403, { ok: false, error: e.message });
      }
    }

    // Interactive Folder Explorer: Per-File/Folder Notes CRUD & Safe File Preview
    if (rawUrl === "/api/fs/notes" && req.method === "GET") {
      ensureDirs();
      return sendJson(res, 200, { ok: true, notes: readJsonSafe(FILE_NOTES_FILE, {}) });
    }
    if (rawUrl === "/api/fs/notes" && (req.method === "PUT" || req.method === "POST")) {
      return readBody(req, function (err, body) {
        if (err || !body || typeof body !== "object") return sendJson(res, 400, { ok: false, error: "Invalid note data." });
        ensureDirs();
        const notes = readJsonSafe(FILE_NOTES_FILE, {});
        if (typeof body.path === "string") {
          const k = body.path.replace(/^\/+/, "");
          if (String(body.note || "").trim()) notes[k] = String(body.note).slice(0, 2000);
          else delete notes[k];
        } else if (body.notes && typeof body.notes === "object") {
          Object.assign(notes, body.notes);
        }
        writeJsonAtomic(FILE_NOTES_FILE, notes);
        return sendJson(res, 200, { ok: true, notes: notes });
      });
    }
    if (rawUrl === "/api/docs" && req.method === "GET") {
      const docs = scanDocs(PROJECT_ROOT, "", 0, []);
      docs.sort(function (a, b) {
        const aInBp = a.path.startsWith("Greepless/") ? 1 : 0;
        const bInBp = b.path.startsWith("Greepless/") ? 1 : 0;
        if (aInBp !== bInBp) return aInBp - bInBp;
        return a.path.localeCompare(b.path);
      });
      return sendJson(res, 200, { ok: true, projectName: PROJECT_NAME, docs: docs });
    }
    if (rawUrl === "/api/fs/preview" && req.method === "GET") {
      const qs = (req.url || "").split("?")[1] || "";
      const pm = qs.match(/(?:^|&)path=([^&]+)/);
      const reqRel = pm ? decodeURIComponent(pm[1]).replace(/^\/+/, "") : "";
      if (reqRel.includes("\0")) {
        return sendJson(res, 403, { ok: false, error: "Forbidden" });
      }
      const rootAbs = path.resolve(PROJECT_ROOT);
      const safeFull = path.resolve(rootAbs, reqRel);
      if (safeFull !== rootAbs && !safeFull.startsWith(rootAbs + path.sep)) {
        return sendJson(res, 403, { ok: false, error: "Forbidden" });
      }
      if (!fs.existsSync(safeFull) || !fs.statSync(safeFull).isFile()) {
        return sendJson(res, 404, { ok: false, error: "File not found." });
      }
      try {
        const realRoot = fs.realpathSync(rootAbs);
        const realTarget = fs.realpathSync(safeFull);
        if (realTarget !== realRoot && !realTarget.startsWith(realRoot + path.sep)) {
          return sendJson(res, 403, { ok: false, error: "Forbidden" });
        }
      } catch (e) {
        return sendJson(res, 403, { ok: false, error: "Forbidden" });
      }
      const st = fs.statSync(safeFull);
      const ext = path.extname(safeFull).toLowerCase();
      const isImg = [".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif"].includes(ext);
      if (isImg) {
        const mime = MIME[ext] || "image/png";
        const b64 = fs.readFileSync(safeFull).toString("base64");
        return sendJson(res, 200, { ok: true, path: reqRel, size: st.size, isImage: true, dataUrl: "data:" + mime + ";base64," + b64 });
      }
      const rawBuf = fs.readFileSync(safeFull);
      const MAX_PREVIEW = 131072;
      const text = rawBuf.slice(0, MAX_PREVIEW).toString("utf8");
      return sendJson(res, 200, { ok: true, path: reqRel, size: st.size, isImage: false, truncated: rawBuf.length > MAX_PREVIEW, content: text });
    }

    if (rawUrl === "/api/blueprint" && req.method === "GET") {
      ensureDirs();
      const state = readProjectState();
      const tree = scanTree(PROJECT_ROOT, "", 0);
      return sendJson(res, 200, {
        ok: true,
        projectName: PROJECT_NAME,
        compiledRelPath: "Greepless/saves/blueprint/compiled_blueprint.md",
        state: state,
        tree: tree
      });
    }

    if (rawUrl === "/api/blueprint" && (req.method === "PUT" || req.method === "POST")) {
      return readBody(req, function (err, body) {
        if (err || !body || typeof body !== "object") {
          return sendJson(res, 400, { ok: false, error: "Invalid Blueprint JSON." });
        }
        ensureDirs();
        const stateObj = body.state || body;
        stateObj.updatedAt = new Date().toISOString();
        const stateFile = getProjectStateFile(PROJECT_ROOT);
        writeJsonAtomic(stateFile, stateObj);
        if (typeof body.compiledMarkdown === "string" && body.compiledMarkdown.trim()) {
          fs.writeFileSync(COMPILED_FILE, body.compiledMarkdown, "utf8");
        }
        return sendJson(res, 200, {
          ok: true,
          savedState: "saves/blueprint/" + path.basename(stateFile),
          savedCompiled: "saves/blueprint/compiled_blueprint.md",
          updatedAt: stateObj.updatedAt
        });
      }, 4194304);
    }

    if (rawUrl === "/api/blueprint/attachment" && req.method === "POST") {
      return readBody(req, function (err, body) {
        if (err || !body || !body.name) {
          return sendJson(res, 400, { ok: false, error: "File name is required." });
        }
        ensureDirs();
        const orig = path.basename(String(body.name)).replace(/[^a-zA-Z0-9._-]/g, "_");
        const safeName = Date.now() + "_" + (orig || "file.txt").slice(-60);
        const dest = path.join(ATTACH_DIR, safeName);
        let isImage = false;
        let size = 0;
        if (typeof body.dataUrl === "string" && body.dataUrl.indexOf("base64,") !== -1) {
          const b64 = body.dataUrl.split("base64,")[1];
          const buf = Buffer.from(b64, "base64");
          fs.writeFileSync(dest, buf);
          size = buf.length;
          isImage = /^data:image\//i.test(body.dataUrl);
        } else if (typeof body.text === "string") {
          fs.writeFileSync(dest, body.text, "utf8");
          size = Buffer.byteLength(body.text, "utf8");
        } else {
          return sendJson(res, 400, { ok: false, error: "dataUrl or text content is required." });
        }
        const relPath = "saves/blueprint/attachments/" + safeName;
        return sendJson(res, 201, {
          ok: true,
          attachment: {
            name: orig,
            savedName: safeName,
            relPath: relPath,
            url: "/" + relPath,
            isImage: isImage,
            size: size
          }
        });
      }, 6291456);
    }

    // Static file serving inside STUDIO_ROOT
    let relPath = rawUrl === "/" ? "/index.html" : rawUrl;
    try { relPath = decodeURIComponent(relPath); } catch (e) {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" });
      return res.end("Bad Request");
    }
    const studioAbs = path.resolve(STUDIO_ROOT);
    const targetPath = path.resolve(studioAbs, "." + relPath);
    if (targetPath !== studioAbs && !targetPath.startsWith(studioAbs + path.sep)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" });
      return res.end("Forbidden");
    }
    fs.stat(targetPath, function (err, stat) {
      if (err || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" });
        return res.end("Not Found");
      }
      try {
        const realStudio = fs.realpathSync(studioAbs);
        const realTarget = fs.realpathSync(targetPath);
        if (realTarget !== realStudio && !realTarget.startsWith(realStudio + path.sep)) {
          res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" });
          return res.end("Forbidden");
        }
      } catch (e) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" });
        return res.end("Forbidden");
      }
      const ext = path.extname(targetPath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff"
      });
      fs.createReadStream(targetPath).pipe(res);
    });
  });

  return {
    server,
    SAVE_DIR,
    get STATE_FILE() { return getProjectStateFile(PROJECT_ROOT); },
    LEGACY_STATE_FILE,
    LAST_PROJECT_FILE,
    COMPILED_FILE,
    ATTACH_DIR,
    getProjectStateFile
  };
}

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  const PORT = args.port || Number(process.env.PORT) || 4173;
  const HOST = args.host || process.env.HOST || "127.0.0.1";
  const inst = createStudioServer({ projectRoot: args.root, projectName: args.name });
  inst.server.listen(PORT, HOST, function () {
    console.log("==========================================================");
    console.log("  🗺️ Greepless — Standalone UML & Mermaid Studio");
    console.log("==========================================================");
    console.log("  Web UI      : http://" + (HOST === "0.0.0.0" ? "localhost" : HOST) + ":" + PORT + "/");
    console.log("  Save Dir    : " + inst.SAVE_DIR);
    if (HOST === "0.0.0.0") {
      const ifaces = os.networkInterfaces();
      Object.keys(ifaces).forEach(function (k) {
        (ifaces[k] || []).forEach(function (net) {
          if (net.family === "IPv4" && !net.internal) {
            console.log("  LAN Address : http://" + net.address + ":" + PORT + "/");
          }
        });
      });
    } else {
      console.log("  Security    : Localhost only (127.0.0.1) · Add --lan for LAN access");
    }
    console.log("==========================================================");
  });
}

module.exports = { createStudioServer };
