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
    fs.mkdirSync(path.join(tmpDir, "pypkg", "sub"), { recursive: true });

    fs.writeFileSync(path.join(tmpDir, "index.html"), '<script src="ui/app.js"></script>\n<!-- <script src="data/store.js"></script> -->\n', "utf8");
    fs.writeFileSync(
      path.join(tmpDir, "ui", "app.js"),
      [
        '// const fake = require("../data/store.js");',
        '/* import ghost from "../core/engine.js"; */',
        'fetch((apiBase || "") + "/api/orders");',
        'fetch(`${apiBase}/api/health`);'
      ].join("\n") + "\n",
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "api", "server.js"),
      'const eng = require("../core/engine");\nif (rawUrl === "/api/orders" || rawUrl === "/api/health") {}\n',
      "utf8"
    );
    fs.writeFileSync(path.join(tmpDir, "core", "engine.js"), 'import store from "../data/store.js";\n', "utf8");
    fs.writeFileSync(path.join(tmpDir, "data", "store.js"), "module.exports = {};\n", "utf8");
    fs.writeFileSync(path.join(tmpDir, "tests", "smoke.test.js"), 'require("../core/engine");\n', "utf8");
    fs.writeFileSync(
      path.join(tmpDir, "pypkg", "helper.py"),
      "# from .ghost import nope\ndef run():\n    return 1\n",
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "pypkg", "main.py"),
      "from .helper import run\n# from .sub.worker import unused\n",
      "utf8"
    );
    fs.writeFileSync(
      path.join(tmpDir, "pypkg", "sub", "worker.py"),
      "from ..helper import run\n",
      "utf8"
    );

    const scanned = scanCodebase(tmpDir, { projectName: "DemoApp" });
    assert.strictEqual(scanned.stats.filesScanned, 9, "Should scan all 9 files");
    assert.strictEqual(scanned.stats.totalFilesFound, 9, "Should report totalFilesFound === 9");
    assert.strictEqual(scanned.stats.truncated, false, "Should not be truncated under default maxFiles");
    assert.strictEqual(scanned.mermaidDirection, "LR", "scanCodebase must output mermaidDirection");
    assert.strictEqual(scanned.mermaidDir, undefined, "scanCodebase must not output legacy mermaidDir");
    assert.ok(scanned.edges.length >= 7, "Should detect HTML script, concatenated/template fetch /api/, require, ESM import, Python relative imports, and test edges");

    // Verify commented-out imports are ignored
    const uiAppNode = scanned.nodes.find((n) => n.file === "ui/app.js");
    const apiServerNode = scanned.nodes.find((n) => n.file === "api/server.js");
    const coreEngineNode = scanned.nodes.find((n) => n.file === "core/engine.js");
    const dataStoreNode = scanned.nodes.find((n) => n.file === "data/store.js");
    assert.ok(
      scanned.edges.some((e) => e.from === uiAppNode.id && e.to === apiServerNode.id),
      "Concatenated fetch((apiBase || \"\") + \"/api/orders\") must wire ui/app.js -> api/server.js"
    );
    assert.ok(
      !scanned.edges.some((e) => e.from === uiAppNode.id && e.to === dataStoreNode.id),
      "Commented-out // require in ui/app.js must NOT be wired"
    );
    assert.ok(
      !scanned.edges.some((e) => e.from === uiAppNode.id && e.to === coreEngineNode.id),
      "Commented-out /* import */ in ui/app.js must NOT be wired"
    );

    // Verify Python relative imports (from .helper import run & from ..helper import run) and ignored # comment
    const pyMainNode = scanned.nodes.find((n) => n.file === "pypkg/main.py");
    const pyHelperNode = scanned.nodes.find((n) => n.file === "pypkg/helper.py");
    const pyWorkerNode = scanned.nodes.find((n) => n.file === "pypkg/sub/worker.py");
    assert.ok(
      scanned.edges.some((e) => e.from === pyMainNode.id && e.to === pyHelperNode.id),
      "Python relative import `from .helper import run` must be wired"
    );
    assert.ok(
      scanned.edges.some((e) => e.from === pyWorkerNode.id && e.to === pyHelperNode.id),
      "Python parent relative import `from ..helper import run` must be wired"
    );
    assert.ok(
      !scanned.edges.some((e) => e.from === pyMainNode.id && e.to === pyWorkerNode.id),
      "Commented-out Python `# from .sub.worker import unused` must NOT be wired"
    );

    // Verify truncation reporting when maxFiles is exceeded
    const truncatedScan = scanCodebase(tmpDir, { projectName: "DemoApp", maxFiles: 2 });
    assert.strictEqual(truncatedScan.stats.filesScanned, 2, "Should cap filesScanned at maxFiles=2");
    assert.strictEqual(truncatedScan.stats.totalFilesFound, 9, "Should still report totalFilesFound=9");
    assert.strictEqual(truncatedScan.stats.truncated, true, "Should report truncated=true when maxFiles is exceeded");

    // Verify layer classification
    assert.strictEqual(classifyLayer("index.html"), "ui");
    assert.strictEqual(classifyLayer("api/server.js"), "api");
    assert.strictEqual(classifyLayer("core/engine.js"), "core");
    assert.strictEqual(classifyLayer("data/store.js"), "data");
    assert.strictEqual(classifyLayer("tests/smoke.test.js"), "infra");

    // Verify non-destructive merge: schema, (x, y), status, color, title, summary, metadata, custom non-file nodes & manual edges
    const existing = {
      projectName: "DemoApp",
      mermaidDirection: "TB",
      priorityLevels: [{ id: "P0", label: "CRITICAL", color: "#EF4444" }],
      nodes: [
        {
          id: "OLD_CORE_ID",
          title: "Shielded Core",
          file: "core/engine.js",
          status: "done",
          x: 420,
          y: 275,
          color: "#FF00AA",
          summary: "Custom architect summary",
          thumbUrl: "assets/core.png",
          apiId: "API_CORE_1",
          uiComponentId: "UI_CORE_1"
        },
        { id: "DELETED_OLD", title: "Removed Module", file: "core/deleted.js", status: "done" },
        { id: "REDIS_EXT", title: "External Redis", layer: "data", status: "done", x: 910, y: 120, color: "#DC2626", file: "", summary: "Manual infra box" }
      ],
      edges: [
        { id: "MAN_E1", from: "OLD_CORE_ID", to: "REDIS_EXT", label: "cache" },
        { id: "MAN_E2_DUP", from: "OLD_CORE_ID", to: "REDIS_EXT", label: "cache-dup" }
      ]
    };
    const merged = mergeWithExistingState(existing, scanned);
    assert.strictEqual(merged.mermaidDirection, "TB", "Merge must preserve mermaidDirection");
    assert.strictEqual(merged.mermaidDir, undefined, "Merge must not emit legacy mermaidDir");
    assert.ok(Array.isArray(merged.priorityLevels) && merged.priorityLevels.length === 1, "Merge must output priorityLevels");
    assert.strictEqual(merged.priorities, undefined, "Merge must not emit legacy priorities");

    const coreNode = merged.nodes.find((n) => n.file === "core/engine.js");
    assert.strictEqual(coreNode.status, "done", "Merge must preserve Working System Shield status");
    assert.strictEqual(coreNode.x, 420, "Merge must preserve user x coordinate");
    assert.strictEqual(coreNode.y, 275, "Merge must preserve user y coordinate");
    assert.strictEqual(coreNode.color, "#FF00AA", "Merge must preserve user color");
    assert.strictEqual(coreNode.title, "Shielded Core", "Merge must preserve user title");
    assert.strictEqual(coreNode.summary, "Custom architect summary", "Merge must preserve user summary");
    assert.strictEqual(coreNode.thumbUrl, "assets/core.png", "Merge must preserve thumbUrl");
    assert.strictEqual(coreNode.apiId, "API_CORE_1", "Merge must preserve apiId");
    assert.strictEqual(coreNode.uiComponentId, "UI_CORE_1", "Merge must preserve uiComponentId");

    const redisNode = merged.nodes.find((n) => n.id === "REDIS_EXT");
    assert.ok(redisNode, "Merge must preserve custom non-file architecture nodes");
    assert.strictEqual(redisNode.x, 910, "Custom non-file node position must be preserved");
    const redisEdges = merged.edges.filter((e) => e.to === "REDIS_EXT");
    assert.strictEqual(redisEdges.length, 1, "Merge must preserve and deduplicate manual edges to custom non-file nodes");
    assert.strictEqual(redisEdges[0].from, coreNode.id, "Manual edge endpoint must remap to scanned file node ID");

    // Verify legacy prev.priorities + prev.mermaidDir fallback migration
    const legacyMerged = mergeWithExistingState(
      { mermaidDir: "TD", priorities: [{ id: "P1", label: "HIGH", color: "#F97316" }], nodes: [], edges: [] },
      scanned
    );
    assert.strictEqual(legacyMerged.mermaidDirection, "TD", "Legacy mermaidDir must migrate to mermaidDirection");
    assert.strictEqual(legacyMerged.priorityLevels.length, 1, "Legacy priorities must migrate to priorityLevels");

    // Verify drift detection catches missing file + unmapped files
    const drift = detectDrift(existing, scanned);
    assert.strictEqual(drift.synced, false, "Drift should be detected");
    assert.strictEqual(drift.missingFiles.length, 1, "Should flag deleted.js as missing");
    assert.strictEqual(drift.missingFiles[0].file, "core/deleted.js");
    assert.strictEqual(drift.unmappedFiles.length, 8, "Should flag 8 unmapped disk files");

    // Verify 0 drift after syncing with scanned graph (even with preserved custom non-file node!)
    const syncedDrift = detectDrift(merged, scanned);
    assert.strictEqual(syncedDrift.synced, true, "Merged scanned graph should have 0 drift");
    assert.strictEqual(syncedDrift.freshnessScore, 100);

    // 1b. Unit test for v2.1 features: regex-literal-safe stripComments & ES re-exports (`export ... from`)
    const tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), "greepless-scan-v21-"));
    try {
      fs.writeFileSync(path.join(tmpDir2, "helper.js"), "export function helper() { return 1; }\n", "utf8");
      fs.writeFileSync(path.join(tmpDir2, "star.js"), "export const STAR = 42;\n", "utf8");
      fs.writeFileSync(path.join(tmpDir2, "target.js"), "module.exports = { ok: true };\n", "utf8");
      fs.writeFileSync(
        path.join(tmpDir2, "barrel.js"),
        [
          'export { helper } from "./helper.js";',
          'export * from "./star.js";',
          'const re = /https?:\\/\\//i; require("./target");'
        ].join("\n") + "\n",
        "utf8"
      );

      const scanV21 = scanCodebase(tmpDir2, { projectName: "V21Checks" });
      const barrelNode = scanV21.nodes.find((n) => n.file === "barrel.js");
      const helperNode = scanV21.nodes.find((n) => n.file === "helper.js");
      const starNode = scanV21.nodes.find((n) => n.file === "star.js");
      const targetNode = scanV21.nodes.find((n) => n.file === "target.js");
      assert.ok(barrelNode && helperNode && starNode && targetNode, "All v2.1 synthetic nodes must exist");

      const reExportHelperEdge = scanV21.edges.find((e) => e.from === barrelNode.id && e.to === helperNode.id);
      assert.ok(reExportHelperEdge, 'export { helper } from "./helper.js" must create a dependency edge');
      assert.strictEqual(reExportHelperEdge.label, "export", 'Re-export edge must be labeled "export"');

      const reExportStarEdge = scanV21.edges.find((e) => e.from === barrelNode.id && e.to === starNode.id);
      assert.ok(reExportStarEdge, 'export * from "./star.js" must create a dependency edge');
      assert.strictEqual(reExportStarEdge.label, "export", 'Star re-export edge must be labeled "export"');

      const regexNextRequireEdge = scanV21.edges.find((e) => e.from === barrelNode.id && e.to === targetNode.id);
      assert.ok(regexNextRequireEdge, 'Regex literal /https?:\\/\\//i must NOT eat subsequent require("./target")');
      assert.strictEqual(regexNextRequireEdge.label, "require", 'Subsequent require() edge must be labeled "require"');
    } finally {
      fs.rmSync(tmpDir2, { recursive: true, force: true });
    }

    // 1c. SCANNER-V2 test: @/ & tsconfig path aliases, backtick dynamic import, Go & Rust imports
    const tmpDir3 = fs.mkdtempSync(path.join(os.tmpdir(), "greepless-scan-v2-"));
    try {
      fs.mkdirSync(path.join(tmpDir3, "src", "utils"), { recursive: true });
      fs.mkdirSync(path.join(tmpDir3, "cmd", "app"), { recursive: true });
      fs.mkdirSync(path.join(tmpDir3, "internal", "store"), { recursive: true });
      fs.mkdirSync(path.join(tmpDir3, "rs_app", "src", "net"), { recursive: true });

      fs.writeFileSync(path.join(tmpDir3, "tsconfig.json"), JSON.stringify({
        compilerOptions: { baseUrl: ".", paths: { "@utils/*": ["src/utils/*"] } }
      }));
      fs.writeFileSync(path.join(tmpDir3, "src", "utils", "fmt.ts"), "export const fmt = (x: string) => x;\n");
      fs.writeFileSync(path.join(tmpDir3, "src", "lazy.ts"), "export default function lazy() {}\n");
      fs.writeFileSync(path.join(tmpDir3, "src", "entry.ts"), [
        'import { fmt } from "@utils/fmt";',
        'const loader = () => import(`@/lazy`);',
        'export { fmt, loader };'
      ].join("\n"));

      fs.writeFileSync(path.join(tmpDir3, "internal", "store", "repo.go"), 'package store\nfunc Open() {}\n');
      fs.writeFileSync(path.join(tmpDir3, "cmd", "app", "main.go"), [
        'package main',
        'import (',
        '  "fmt"',
        '  "github.com/acme/proj/internal/store"',
        ')',
        'func main() { fmt.Println(store.Open) }'
      ].join("\n"));

      fs.writeFileSync(path.join(tmpDir3, "rs_app", "src", "net", "mod.rs"), "pub fn connect() {}\n");
      fs.writeFileSync(path.join(tmpDir3, "rs_app", "src", "main.rs"), [
        "mod net;",
        "use crate::net::connect;",
        "fn main() { connect(); }"
      ].join("\n"));

      const scanV2 = scanCodebase(tmpDir3, { projectName: "ScannerV2Polyglot" });
      const byFile3 = new Map(scanV2.nodes.map((n) => [n.file, n]));
      assert.ok(byFile3.has("src/entry.ts"), "TS entry must be scanned");
      assert.ok(byFile3.has("cmd/app/main.go"), "Go main.go must be scanned");
      assert.ok(byFile3.has("internal/store/repo.go"), "Go repo.go must be scanned");
      assert.ok(byFile3.has("rs_app/src/main.rs"), "Rust main.rs must be scanned");
      assert.ok(byFile3.has("rs_app/src/net/mod.rs"), "Rust net/mod.rs must be scanned");

      const hasEdge3 = (fromFile, toFile) => scanV2.edges.some(
        (e) => e.from === byFile3.get(fromFile).id && e.to === byFile3.get(toFile).id
      );
      assert.ok(hasEdge3("src/entry.ts", "src/utils/fmt.ts"), "tsconfig @utils/* alias must resolve");
      assert.ok(hasEdge3("src/entry.ts", "src/lazy.ts"), "backtick dynamic import(@/lazy) must resolve");
      assert.ok(hasEdge3("cmd/app/main.go", "internal/store/repo.go"), "Go grouped import must resolve to local package");
      assert.ok(hasEdge3("rs_app/src/main.rs", "rs_app/src/net/mod.rs"), "Rust mod net; must resolve to net/mod.rs");
    } finally {
      fs.rmSync(tmpDir3, { recursive: true, force: true });
    }

    // 2. Integration test: live HTTP /api/scan-codebase and /api/drift on Greepless itself (isolated studioRoot)
    const tmpStudio = fs.mkdtempSync(path.join(os.tmpdir(), "greepless-scan-studio-"));
    fs.mkdirSync(path.join(tmpStudio, "saves", "blueprint"), { recursive: true });
    const realLastProj = path.join(ROOT, "saves", "blueprint", "last_project.json");
    const lastProjBefore = fs.existsSync(realLastProj) ? fs.readFileSync(realLastProj, "utf8") : null;
    const inst = createStudioServer({ studioRoot: tmpStudio, projectRoot: ROOT, projectName: "Greepless" });
    await new Promise((resolve) => inst.server.listen(0, "127.0.0.1", resolve));
    const port = inst.server.address().port;
    try {
      const rScan = await getJson(port, "/api/scan-codebase");
      assert.strictEqual(rScan.status, 200);
      assert.strictEqual(rScan.body.ok, true);
      assert.ok(rScan.body.stats.filesScanned >= 20, "Self-scan should find 20+ real source files");
      assert.ok(rScan.body.stats.edgesCount >= 15, "Self-scan should find 15+ real dependency edges");
      assert.strictEqual(typeof rScan.body.stats.truncated, "boolean", "Self-scan stats must include truncated boolean");
      assert.strictEqual(typeof rScan.body.stats.totalFilesFound, "number", "Self-scan stats must include totalFilesFound");

      // Verify strict backend API route provider heuristic on self-scan:
      // /api/blueprint edges must target server.js, NEVER ui/static-demo-shim.js
      const selfScan = scanCodebase(ROOT, { projectName: "Greepless" });
      const serverNode = selfScan.nodes.find((n) => n.file === "server.js");
      const shimNode = selfScan.nodes.find((n) => n.file === "ui/static-demo-shim.js");
      assert.ok(serverNode, "Self-scan must include server.js");
      const bpEdges = selfScan.edges.filter((e) => e.label === "/api/blueprint");
      assert.ok(bpEdges.length > 0, "Self-scan must detect at least one /api/blueprint edge");
      for (const e of bpEdges) {
        assert.strictEqual(e.to, serverNode.id, "/api/blueprint edge must target server.js");
        if (shimNode) {
          assert.notStrictEqual(e.to, shimNode.id, "ui/static-demo-shim.js must NOT be classified as /api/blueprint provider");
        }
      }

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
      assert.strictEqual(rSwitch.body.stats.filesScanned, 9, "Switched project must scan the new folder live");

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
      fs.rmSync(tmpStudio, { recursive: true, force: true });
      const lastProjAfter = fs.existsSync(realLastProj) ? fs.readFileSync(realLastProj, "utf8") : null;
      assert.strictEqual(lastProjAfter, lastProjBefore, "Isolated scan test must NOT modify ROOT/saves/blueprint/last_project.json");
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error("CODE_GRAPH_SCANNER_IC_FAIL", err);
  process.exit(1);
});
