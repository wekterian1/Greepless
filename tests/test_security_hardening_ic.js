// Per-IC Self-Test for IC-01: Security Hardening & Per-Project State Persistence
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const os = require("os");

const ROOT = path.resolve(__dirname, "..");
const { createStudioServer } = require(path.join(ROOT, "server.js"));
const { createApiRunnerStore, isLocalhostUrl: isLocalRunnerUrl } = require(path.join(ROOT, "engine", "api_runner.js"));
const { createObsidianVisionCache, isLocalhostUrl: isLocalVisionUrl } = require(path.join(ROOT, "engine", "obsidian-vision.js"));
const { createObsidianVaultStore } = require(path.join(ROOT, "engine", "obsidian-vault-store.js"));
const { createSecuritySkillsStore, isPrivateOrLocalHost } = require(path.join(ROOT, "engine", "security_skills.js"));
const { runCanvasAiChat, isLocalhostUrl: isLocalAiChatUrl } = require(path.join(ROOT, "engine", "obsidian-ai-chat.js"));

function reqHttp(port, method, urlPath, bodyObj) {
  return new Promise((resolve, reject) => {
    const data = bodyObj != null ? JSON.stringify(bodyObj) : null;
    const req = http.request({
      hostname: "127.0.0.1",
      port,
      path: urlPath,
      method,
      headers: data ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) } : {}
    }, (res) => {
      let raw = "";
      res.on("data", (c) => { raw += c; });
      res.on("end", () => {
        let json = null;
        try { json = JSON.parse(raw); } catch (e) {}
        resolve({ status: res.statusCode, headers: res.headers, text: raw, json });
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

async function assertRejects(fn, pattern, label) {
  let threw = false;
  try {
    await fn();
  } catch (err) {
    threw = true;
    if (pattern) {
      assert.ok(pattern.test(String(err && err.message || err)), label + " error mismatch: " + (err && err.message));
    }
  }
  assert.ok(threw, "Expected rejection for: " + label);
}

async function run() {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "ic01_sec_hardening_"));
  try {
    // 1. SSRF Localhost Guard Unit & Rejection Tests (api_runner.js + obsidian-vision.js)
    assert.strictEqual(isLocalRunnerUrl("http://127.0.0.1:11434"), true);
    assert.strictEqual(isLocalRunnerUrl("http://localhost:11434"), true);
    assert.strictEqual(isLocalRunnerUrl("http://[::1]:11434"), true);
    assert.strictEqual(isLocalRunnerUrl("https://127.0.0.1:8443/api"), true);
    assert.strictEqual(isLocalRunnerUrl("http://169.254.169.254/latest/meta-data/"), false);
    assert.strictEqual(isLocalRunnerUrl("http://example.com/api"), false);
    assert.strictEqual(isLocalRunnerUrl("http://127.0.0.1.evil.com"), false);
    assert.strictEqual(isLocalRunnerUrl("file:///etc/passwd"), false);

    assert.strictEqual(isLocalVisionUrl("http://127.0.0.1:11434"), true);
    assert.strictEqual(isLocalVisionUrl("http://localhost:11434"), true);
    assert.strictEqual(isLocalVisionUrl("http://[::1]:11434"), true);
    assert.strictEqual(isLocalVisionUrl("http://169.254.169.254/latest/meta-data/"), false);
    assert.strictEqual(isLocalVisionUrl("http://example.com/api"), false);

    // obsidian-ai-chat.js localhost allowlist (accepts http://[::1]:11434, rejects http://169.254.169.254)
    assert.strictEqual(isLocalAiChatUrl("http://127.0.0.1:11434"), true);
    assert.strictEqual(isLocalAiChatUrl("http://localhost:11434"), true);
    assert.strictEqual(isLocalAiChatUrl("http://[::1]:11434"), true);
    assert.strictEqual(isLocalAiChatUrl("http://169.254.169.254/latest/meta-data/"), false);
    assert.strictEqual(isLocalAiChatUrl("http://example.com:11434"), false);
    await assertRejects(
      () => runCanvasAiChat({ prompt: "hello", ollamaUrl: "http://169.254.169.254/latest/meta-data/" }),
      /SSRF|localhost/i,
      "obsidian-ai-chat.runCanvasAiChat(169.254.169.254)"
    );

    const apiStore = createApiRunnerStore(path.join(tmpBase, "api_saves"));
    for (const badUrl of ["http://169.254.169.254/latest/meta-data/", "http://example.com/api"]) {
      await assertRejects(
        () => apiStore.pingApi({ kind: "ollama", baseUrl: badUrl, model: "qwen2.5-coder:7b" }),
        /SSRF|localhost/i,
        "api_runner.pingApi(" + badUrl + ")"
      );
      await assertRejects(
        () => apiStore.runApi({ kind: "ollama", baseUrl: badUrl, model: "qwen2.5-coder:7b" }, { prompt: "hi" }),
        /SSRF|localhost/i,
        "api_runner.runApi(" + badUrl + ")"
      );
      await assertRejects(
        () => apiStore.runApi({ kind: "custom_http", baseUrl: badUrl, endpoint: "/" }, { prompt: "hi" }),
        /SSRF|localhost/i,
        "api_runner.runApi custom_http(" + badUrl + ")"
      );
      await assertRejects(
        () => apiStore.unloadOllamaModel(badUrl, "qwen2.5-coder:7b"),
        /SSRF|localhost/i,
        "api_runner.unloadOllamaModel(" + badUrl + ")"
      );
    }

    // obsidian-vision.js SSRF rejection
    const vaultDir = path.join(tmpBase, "vault");
    fs.mkdirSync(vaultDir, { recursive: true });
    const pixelBuf = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
    fs.writeFileSync(path.join(vaultDir, "img.png"), pixelBuf);
    const vaultStore = createObsidianVaultStore(path.join(tmpBase, "obsidian_cfg.json"), vaultDir);
    vaultStore.setVaultRoot(vaultDir);
    const visionCache = createObsidianVisionCache(path.join(tmpBase, "vision_cache.json"));

    for (const badUrl of ["http://169.254.169.254/latest/meta-data/", "http://example.com/api"]) {
      await assertRejects(
        () => visionCache.scanImages(vaultStore, ["img.png"], { ollamaUrl: badUrl }),
        /SSRF|localhost/i,
        "obsidian-vision.scanImages(" + badUrl + ")"
      );
    }

    // 2. Obsidian Vault .tmp Leak Fix on 409 Conflict
    const firstWrite = vaultStore.writeFileAtomic("conflict.md", "initial", null);
    assert.strictEqual(firstWrite.conflict, false);
    const conflictRes = vaultStore.writeFileAtomic("conflict.md", "stale update", firstWrite.mtime - 5000);
    assert.strictEqual(conflictRes.conflict, true);
    const hashConflictRes = vaultStore.writeFileAtomic("conflict.md", "wrong hash update", null, "0000000000000000000000000000000000000000000000000000000000000000");
    assert.strictEqual(hashConflictRes.conflict, true);
    assert.strictEqual(hashConflictRes.status, 409);
    assert.strictEqual(hashConflictRes.currentHash, firstWrite.hash);
    const hashMatchRes = vaultStore.writeFileAtomic("conflict.md", "updated via hash", null, firstWrite.hash);
    assert.strictEqual(hashMatchRes.conflict, false);
    const vaultFilesAfterConflict = fs.readdirSync(vaultDir);
    const tmpFiles = vaultFilesAfterConflict.filter((f) => f.endsWith(".tmp"));
    assert.strictEqual(tmpFiles.length, 0, "Zero .tmp files should remain after conflict, found: " + tmpFiles.join(", "));

    // 3. Sibling-Directory Traversal (+ path.sep) & Static nosniff Tests
    const projA = path.join(tmpBase, "proj");
    const projASibling = path.join(tmpBase, "proj-secret");
    const projB = path.join(tmpBase, "proj_beta");
    const studioDir = path.join(tmpBase, "studio");
    const studioSibling = path.join(tmpBase, "studio-secret");
    fs.mkdirSync(projA, { recursive: true });
    fs.mkdirSync(projASibling, { recursive: true });
    fs.mkdirSync(projB, { recursive: true });
    fs.mkdirSync(studioDir, { recursive: true });
    fs.mkdirSync(studioSibling, { recursive: true });

    fs.writeFileSync(path.join(projA, "ok.txt"), "safe project file", "utf8");
    fs.writeFileSync(path.join(projASibling, "secret.txt"), "TOP_SECRET_SIBLING", "utf8");
    fs.writeFileSync(path.join(projB, "beta.txt"), "beta project file", "utf8");
    fs.writeFileSync(path.join(studioDir, "index.html"), "<!doctype html><title>Studio</title>", "utf8");
    fs.writeFileSync(path.join(studioSibling, "leak.txt"), "STUDIO_SIBLING_SECRET", "utf8");

    const inst1 = createStudioServer({ studioRoot: studioDir, projectRoot: projA, projectName: "ProjA" });
    await new Promise((r) => inst1.server.listen(0, "127.0.0.1", r));
    const port1 = inst1.server.address().port;

    try {
      // Allowed file inside projA
      const okPrev = await reqHttp(port1, "GET", "/api/fs/preview?path=ok.txt");
      assert.strictEqual(okPrev.status, 200);
      assert.strictEqual(okPrev.json.content, "safe project file");

      // Sibling-prefix traversal attack: ../proj-secret/secret.txt
      const sibPrev = await reqHttp(port1, "GET", "/api/fs/preview?path=" + encodeURIComponent("../proj-secret/secret.txt"));
      assert.strictEqual(sibPrev.status, 403, "Sibling directory traversal on /api/fs/preview must return 403");

      // Static file serving nosniff header + sibling traversal block
      const staticOk = await reqHttp(port1, "GET", "/index.html");
      assert.strictEqual(staticOk.status, 200);
      assert.strictEqual(staticOk.headers["x-content-type-options"], "nosniff");

      const staticSib = await reqHttp(port1, "GET", "/../studio-secret/leak.txt");
      assert.strictEqual(staticSib.status, 403, "Sibling directory traversal on static serving must return 403");

      // 4. Per-Project State Persistence & Fallback to blueprint_state.json
      // Seed legacy blueprint_state.json first and verify fallback works before per-project file exists
      fs.mkdirSync(inst1.SAVE_DIR, { recursive: true });
      fs.writeFileSync(inst1.LEGACY_STATE_FILE, JSON.stringify({ nodes: [{ id: "LEGACY" }], edges: [] }), "utf8");

      const bpLegacy = await reqHttp(port1, "GET", "/api/blueprint");
      assert.strictEqual(bpLegacy.status, 200);
      assert.strictEqual(bpLegacy.json.state.nodes[0].id, "LEGACY");

      // Save per-project state for ProjA
      const saveA = await reqHttp(port1, "PUT", "/api/blueprint", {
        state: { nodes: [{ id: "NODE_A" }], edges: [] }
      });
      assert.strictEqual(saveA.status, 200);
      assert.ok(/^saves\/blueprint\/project_state_[0-9a-f]{8}\.json$/.test(saveA.json.savedState));
      assert.ok(fs.existsSync(inst1.STATE_FILE));

      // Switch to ProjB via POST /api/project-root (from loopback) -> persists last_project.json
      const switchB = await reqHttp(port1, "POST", "/api/project-root", { rootPath: projB, projectName: "ProjB" });
      assert.strictEqual(switchB.status, 200);
      assert.strictEqual(switchB.json.projectRoot, path.resolve(projB));
      assert.ok(fs.existsSync(inst1.LAST_PROJECT_FILE));
      const lastProjJson = JSON.parse(fs.readFileSync(inst1.LAST_PROJECT_FILE, "utf8"));
      assert.strictEqual(lastProjJson.projectRoot, path.resolve(projB));
      assert.strictEqual(lastProjJson.projectName, "ProjB");

      // Save separate state for ProjB
      const saveB = await reqHttp(port1, "PUT", "/api/blueprint", {
        state: { nodes: [{ id: "NODE_B" }], edges: [] }
      });
      assert.strictEqual(saveB.status, 200);
      assert.notStrictEqual(saveA.json.savedState, saveB.json.savedState);

      // Switch back to ProjA -> reads NODE_A (isolated from ProjB)
      const switchBackA = await reqHttp(port1, "POST", "/api/project-root", { rootPath: projA, projectName: "ProjA" });
      assert.strictEqual(switchBackA.status, 200);
      const bpA = await reqHttp(port1, "GET", "/api/blueprint");
      assert.strictEqual(bpA.json.state.nodes[0].id, "NODE_A");

      // Switch to ProjB one more time so last_project.json points to ProjB for restart test
      await reqHttp(port1, "POST", "/api/project-root", { rootPath: projB, projectName: "ProjB" });

      // 4b. POST /api/drift returns HTTP 200
      const driftRes = await reqHttp(port1, "POST", "/api/drift", { state: { nodes: [], edges: [] } });
      assert.strictEqual(driftRes.status, 200, "POST /api/drift must return HTTP 200");
      assert.strictEqual(driftRes.json.ok, true);
      assert.ok(driftRes.json.drift && typeof driftRes.json.drift.freshnessScore === "number");

      // 5. LAN Root-Switch, Config & Asset Upload Protection (non-loopback remoteAddress -> 403)
      const lanChecks = [
        { method: "POST", url: "/api/project-root" },
        { method: "POST", url: "/api/pick-folder" },
        { method: "PUT", url: "/api/security" },
        { method: "POST", url: "/api/obsidian/config" },
        { method: "POST", url: "/api/obsidian/asset", expectErrorMatch: /asset/i }
      ];
      for (const ep of lanChecks) {
        const fakeRes = {
          statusCode: null,
          headers: null,
          body: "",
          writeHead(st, h) { this.statusCode = st; this.headers = h; },
          end(b) { this.body = b || ""; }
        };
        const fakeReq = {
          method: ep.method,
          url: ep.url,
          socket: { remoteAddress: "192.168.1.42" },
          on() {}
        };
        inst1.server.emit("request", fakeReq, fakeRes);
        assert.strictEqual(fakeRes.statusCode, 403, "Non-loopback LAN client must get 403 on " + ep.method + " " + ep.url);
        if (ep.expectErrorMatch) {
          assert.ok(ep.expectErrorMatch.test(fakeRes.body), "403 error body for " + ep.url + " must match " + ep.expectErrorMatch + ", got: " + fakeRes.body);
        }
      }
    } finally {
      await new Promise((r) => inst1.server.close(r));
    }

    // 6. Startup restoration from last_project.json when projectRoot is NOT explicitly passed
    const inst2 = createStudioServer({ studioRoot: studioDir });
    await new Promise((r) => inst2.server.listen(0, "127.0.0.1", r));
    const port2 = inst2.server.address().port;
    try {
      const meta2 = await reqHttp(port2, "GET", "/api/meta");
      assert.strictEqual(meta2.status, 200);
      assert.strictEqual(meta2.json.projectRoot, path.resolve(projB));
      assert.strictEqual(meta2.json.projectName, "ProjB");
      const bp2 = await reqHttp(port2, "GET", "/api/blueprint");
      assert.strictEqual(bp2.json.state.nodes[0].id, "NODE_B");
    } finally {
      await new Promise((r) => inst2.server.close(r));
    }

    // 7. security_skills.js deleteSkill safe check & expanded private/local SSRF blocking
    const secStore = createSecuritySkillsStore(path.join(tmpBase, "sec_saves", "blueprint"));
    secStore.saveSkill("ok_skill.md", "# Safe");
    const afterDel = secStore.deleteSkill("ok_skill.md");
    assert.strictEqual(afterDel.some((s) => s.name === "ok_skill.md"), false);

    assert.strictEqual(isPrivateOrLocalHost("169.254.169.254"), true);
    assert.strictEqual(isPrivateOrLocalHost("0.0.0.0"), true);
    assert.strictEqual(isPrivateOrLocalHost("::1"), true);
    assert.strictEqual(isPrivateOrLocalHost("[::1]"), true);
    assert.strictEqual(isPrivateOrLocalHost("[fe80::1]"), true);
    assert.strictEqual(isPrivateOrLocalHost("fc00::1"), true);
    assert.strictEqual(isPrivateOrLocalHost("fd00::1"), true);
    assert.strictEqual(isPrivateOrLocalHost("::ffff:127.0.0.1"), true);
    assert.strictEqual(isPrivateOrLocalHost("[::ffff:127.0.0.1]"), true);
    assert.strictEqual(isPrivateOrLocalHost("::ffff:169.254.169.254"), true);
    assert.strictEqual(isPrivateOrLocalHost("::ffff:10.0.0.1"), true);
    assert.strictEqual(isPrivateOrLocalHost("::ffff:192.168.1.5"), true);
    assert.strictEqual(isPrivateOrLocalHost("::ffff:0.0.0.0"), true);
    assert.strictEqual(isPrivateOrLocalHost("github.com"), false);

    // Verify new-file parent-dir realpath check works cleanly for nested new paths inside vault
    const nestedNew = vaultStore.writeFileAtomic("nested_new_dir/new_note.md", "# New Note", null);
    assert.strictEqual(nestedNew.conflict, false);

    // 8. Scoped blueprint validation (goal + layers/nodes/tasks scope without false cross-boundary broken-wire errors)
    const scopedSample = {
      nodes: [
        { id: "UI_APP", title: "UI", layer: "ui", status: "done" },
        { id: "API_GW", title: "API Gateway", layer: "api", status: "partial" },
        { id: "DB_MAIN", title: "Database", layer: "data", status: "done" },
        { id: "ORPHAN_CORE", title: "Orphan", layer: "core", status: "planned" }
      ],
      edges: [
        { from: "UI_APP", to: "API_GW" },
        { from: "API_GW", to: "DB_MAIN" }
      ],
      regions: [
        { id: "R1", title: "Fix API", priority: "P0", included: true, targetNodeIds: ["API_GW"] }
      ]
    };
    const layerRep = secStore.validateBlueprintState(scopedSample, {
      goal: "Verify API layer wiring",
      scope: { mode: "layers", layers: ["api"] }
    });
    assert.strictEqual(layerRep.ok, true, "Cross-layer wires into scoped API layer must not be flagged as broken");
    assert.strictEqual(layerRep.goal, "Verify API layer wiring");
    assert.strictEqual(layerRep.scope.matchedNodes, 1);
    assert.strictEqual(layerRep.scope.totalNodes, 4);
    assert.strictEqual(layerRep.warnings.length, 0, "Orphan node outside selected layer must not appear in scoped warnings");

    const taskRep = secStore.validateBlueprintState(scopedSample, {
      goal: "Audit P0 task targets",
      scope: { mode: "tasks" }
    });
    assert.strictEqual(taskRep.ok, true);
    assert.strictEqual(taskRep.scope.matchedNodes, 1);
    assert.strictEqual(taskRep.stats.nodes, 1);
    assert.ok(fs.existsSync(path.join(vaultDir, "nested_new_dir", "new_note.md")));

    secStore.savePolicy({ allowInternet: true, allowedDomains: ["*"] });
    for (const blockedUrl of ["http://169.254.169.254/latest/meta-data/", "http://0.0.0.0:8080/", "http://[::1]:11434/"]) {
      await assertRejects(
        () => secStore.fetchWeb(blockedUrl),
        /local\/private IP blocked/i,
        "security_skills.fetchWeb(" + blockedUrl + ")"
      );
    }

    console.log("IC01_SECURITY_HARDENING_PASS", {
      ssrfGuardVerified: true,
      siblingTraversalBlocked: true,
      staticNosniffVerified: true,
      vaultTmpLeakCount: 0,
      expectedHashConflictVerified: true,
      perProjectStateIsolated: true,
      lastProjectRestored: true,
      lanRootSwitchBlocked: true,
      lanSecurityAndObsidianConfigBlocked: true,
      driftPostVerified: true
    });
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error("IC01_SECURITY_HARDENING_FAIL", err);
  process.exit(1);
});
