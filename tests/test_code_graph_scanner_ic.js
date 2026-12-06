// Per-IC Self-Test for Zero-Dependency Codebase Scanner & Drift Detector (IC-SCAN)
"use strict";

const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");

const ROOT = path.resolve(__dirname, "..");
const { scanCodebase, mergeWithExistingState, detectDrift, classifyLayer } = require(path.join(ROOT, "engine", "code_graph_scanner.js"));
const { createStudioServer } = require(path.join(ROOT, "server.js"));

function getJson(port, urlPath) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: "127.0.0.1", port, path: urlPath }, (res) => {
      let raw = "";
      res.on("data", (c) => { raw += c; });
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
    }).on("error", reject);
  });
}

async function run() {
  // 1. Unit test on synthetic multi-language repo (HTML + JS require + ESM import + Python + /api/ route)
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "greepless-scan-"));
  try {
    fs.mkdirSync(path.join(tmpDir, "ui"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "api"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "core"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "data"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "tests"), { recursive: true });

    fs.writeFileSync(path.join(tmpDir, "index.html"), '<script src="ui/app.js"></script>', "utf8");
    fs.writeFileSync(path.join(tmpDir, "ui", "app.js"), 'fetch("/api/orders");\n', "utf8");
    fs.writeFileSync(path.join(tmpDir, "api", "server.js"), 'const eng = require("../core/engine");\nif (rawUrl === "/api/orders") {}\n', "utf8");
    fs.writeFileSync(path.join(tmpDir, "core", "engine.js"), 'import store from "../data/store.js";\n', "utf8");
    fs.writeFileSync(path.join(tmpDir, "data", "store.js"), "module.exports = {};\n", "utf8");
    fs.writeFileSync(path.join(tmpDir, "tests", "smoke.test.js"), 'require("../core/engine");\n', "utf8");

    const scanned = scanCodebase(tmpDir, { projectName: "DemoApp" });
    assert.strictEqual(scanned.stats.filesScanned, 6, "Should scan all 6 files");
    assert.ok(scanned.edges.length >= 5, "Should detect HTML script, fetch /api/, require, ESM import, and test edges");

    // Verify layer classification
    assert.strictEqual(classifyLayer("index.html"), "ui");
    assert.strictEqual(classifyLayer("api/server.js"), "api");
    assert.strictEqual(classifyLayer("core/engine.js"), "core");
    assert.strictEqual(classifyLayer("data/store.js"), "data");
    assert.strictEqual(classifyLayer("tests/smoke.test.js"), "infra");

    // Verify merge preserves Working System Shield ("done") status
    const existing = {
      projectName: "DemoApp",
      nodes: [
        { id: "CORE_ENGINE", title: "Shielded Core", file: "core/engine.js", status: "done" },
        { id: "DELETED_OLD", title: "Removed Module", file: "core/deleted.js", status: "done" }
      ],
      edges: []
    };
    const merged = mergeWithExistingState(existing, scanned);
    const coreNode = merged.nodes.find((n) => n.file === "core/engine.js");
    assert.strictEqual(coreNode.status, "done", "Merge must preserve Working System Shield status");

    // Verify drift detection catches missing file + unmapped files
    const drift = detectDrift(existing, scanned);
    assert.strictEqual(drift.synced, false, "Drift should be detected");
    assert.strictEqual(drift.missingFiles.length, 1, "Should flag deleted.js as missing");
    assert.strictEqual(drift.missingFiles[0].file, "core/deleted.js");
    assert.strictEqual(drift.unmappedFiles.length, 5, "Should flag 5 unmapped disk files");

    // Verify 0 drift after syncing with scanned graph
    const syncedDrift = detectDrift(merged, scanned);
    assert.strictEqual(syncedDrift.synced, true, "Merged scanned graph should have 0 drift");
    assert.strictEqual(syncedDrift.freshnessScore, 100);

    // 2. Integration test: live HTTP /api/scan-codebase and /api/drift on BlueprintUMLDiagram itself
    const inst = createStudioServer({ studioRoot: ROOT, projectRoot: ROOT, projectName: "Greepless" });
    await new Promise((resolve) => inst.server.listen(0, "127.0.0.1", resolve));
    const port = inst.server.address().port;
    try {
      const rScan = await getJson(port, "/api/scan-codebase");
      assert.strictEqual(rScan.status, 200);
      assert.strictEqual(rScan.body.ok, true);
      assert.ok(rScan.body.stats.filesScanned >= 20, "Self-scan should find 20+ real source files");
      assert.ok(rScan.body.stats.edgesCount >= 15, "Self-scan should find 15+ real dependency edges");

      const rDrift = await getJson(port, "/api/drift");
      assert.strictEqual(rDrift.status, 200);
      assert.strictEqual(rDrift.body.ok, true);
      assert.strictEqual(typeof rDrift.body.drift.freshnessScore, "number");

      // 3. Test live POST /api/project-root switching to our synthetic repo without restarting server
      const postJson = (urlPath, payload) => new Promise((resolve, reject) => {
        const data = JSON.stringify(payload);
        const req = http.request({
          hostname: "127.0.0.1", port, path: urlPath, method: "POST",
          headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) }
        }, (res) => {
          let raw = "";
          res.on("data", (c) => { raw += c; });
          res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
        });
        req.on("error", reject);
        req.write(data);
        req.end();
      });

      const rBad = await postJson("/api/project-root", { rootPath: path.join(tmpDir, "does-not-exist-xyz") });
      assert.strictEqual(rBad.status, 400, "Nonexistent directory must return 400");

      const rSwitch = await postJson("/api/project-root", { rootPath: tmpDir });
      assert.strictEqual(rSwitch.status, 200);
      assert.strictEqual(rSwitch.body.ok, true);
      assert.strictEqual(rSwitch.body.stats.filesScanned, 6, "Switched project must scan the new folder live");

      console.log("CODE_GRAPH_SCANNER_IC_PASS", {
        syntheticFiles: scanned.stats.filesScanned,
        syntheticEdges: scanned.edges.length,
        selfScanFiles: rScan.body.stats.filesScanned,
        selfScanEdges: rScan.body.stats.edgesCount,
        selfScanApiRoutes: rScan.body.stats.apiRoutesDetected,
        liveProjectSwitchVerified: true
      });
    } finally {
      inst.server.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error("CODE_GRAPH_SCANNER_IC_FAIL", err);
  process.exit(1);
});
