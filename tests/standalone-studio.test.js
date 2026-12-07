// Automated Verification Suite for Standalone Greepless
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const http = require("http");
const vm = require("vm");
const os = require("os");

const ROOT = path.resolve(__dirname, "..");
const mermaid = require(path.join(ROOT, "engine", "mermaid-parser.js"));
const { createStudioServer } = require(path.join(ROOT, "server.js"));

function reqJson(port, method, urlPath, bodyObj) {
  return new Promise((resolve, reject) => {
    const data = bodyObj ? JSON.stringify(bodyObj) : null;
    const req = http.request({
      hostname: "127.0.0.1", port, path: urlPath, method,
      headers: data ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) } : {}
    }, (res) => {
      let raw = "";
      res.on("data", (c) => { raw += c; });
      res.on("end", () => {
        const isJson = (res.headers["content-type"] || "").includes("application/json");
        resolve({ status: res.statusCode, body: isJson ? JSON.parse(raw) : raw });
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

async function run() {
  // 1. Test Mermaid Bidirectional Parser & Exporter
  const sampleMermaid = [
    "flowchart TD",
    '  WEB["Web App"] --> API["REST API"]',
    '  API -->|SQL| DB["Postgres DB"]',
    '  API --> CACHE["Redis Cache"]'
  ].join("\n");

  const parsed = mermaid.parseMermaid(sampleMermaid);
  assert.strictEqual(parsed.direction, "TD");
  assert.strictEqual(parsed.nodes.length, 4);
  assert.strictEqual(parsed.edges.length, 3);
  assert.ok(parsed.nodes.some((n) => n.id === "DB" && n.title === "Postgres DB"));

  const exported = mermaid.exportMermaid(
    { nodes: parsed.nodes, edges: parsed.edges },
    [{ id: "R1", priority: "P0", mode: "additive", title: "Add Auth", targetNodeIds: ["API"] }],
    "LR"
  );
  assert.ok(exported.startsWith("flowchart LR"));
  assert.ok(exported.includes('API["REST API"]'));
  assert.ok(exported.includes("C1 -.-> API"));

  // 2. Test Engine in VM (Templates, Priority Sorting, Compiled Markdown, Bilingual Search)
  const ctx = { console, Math, Date, Object, Array, Number, String, Boolean, RegExp, JSON };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "config.js"), "utf8"), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "engine", "mermaid-parser.js"), "utf8"), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "engine", "blueprint-compiler.js"), "utf8"), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "engine", "blueprint-engine.js"), "utf8"), ctx);

  const md = ctx.BP_UML_STUDIO.generateCompiledMarkdown();
  assert.ok(md.includes("## 🛡️ Working System Shield"));
  assert.ok(md.includes("```mermaid"));
  assert.strictEqual(ctx.BP_UML_STUDIO.matchesBilingual("PRIMARY DATABASE", "db"), true);

  // 3. Test Standalone HTTP Server against a temporary isolated save folder
  const tmpStudio = fs.mkdtempSync(path.join(os.tmpdir(), "bp_uml_test_"));
  fs.copyFileSync(path.join(ROOT, "index.html"), path.join(tmpStudio, "index.html"));
  const inst = createStudioServer({ studioRoot: tmpStudio, projectRoot: ROOT, projectName: "TestApp" });

  await new Promise((resolve) => inst.server.listen(0, "127.0.0.1", resolve));
  const port = inst.server.address().port;

  try {
    const rHtml = await reqJson(port, "GET", "/");
    assert.strictEqual(rHtml.status, 200);
    assert.ok(rHtml.body.includes("Greepless"));

    const rMeta = await reqJson(port, "GET", "/api/meta");
    assert.strictEqual(rMeta.status, 200);
    assert.strictEqual(rMeta.body.projectName, "TestApp");

    const rGet = await reqJson(port, "GET", "/api/blueprint");
    assert.strictEqual(rGet.status, 200);
    assert.ok(Array.isArray(rGet.body.tree) && rGet.body.tree.length > 0);

    const rPut = await reqJson(port, "PUT", "/api/blueprint", {
      state: ctx.BP_UML_STUDIO.getState(),
      compiledMarkdown: md
    });
    assert.strictEqual(rPut.status, 200);
    assert.strictEqual(rPut.body.ok, true);
    assert.ok(fs.existsSync(inst.STATE_FILE));
    assert.ok(fs.existsSync(inst.COMPILED_FILE));

    const rAtt = await reqJson(port, "POST", "/api/blueprint/attachment", {
      name: "note.txt",
      text: "Hello Blueprint Attachment"
    });
    assert.strictEqual(rAtt.status, 201);
    assert.strictEqual(rAtt.body.ok, true);

    // 4. Test Custom API, Local Ollama & ComfyUI CRUD + Live Execution Proxy (against mock local servers)
    const rList = await reqJson(port, "GET", "/api/runners");
    assert.strictEqual(rList.status, 200);
    assert.ok(rList.body.apis.some((a) => a.id === "API_DEEPSEEK_R1"));
    assert.ok(rList.body.apis.some((a) => a.id === "API_OLLAMA_CODER"));
    assert.ok(rList.body.apis.some((a) => a.id === "API_COMFYUI_LOCAL"));

    const mockAiServer = http.createServer((mreq, mres) => {
      let body = "";
      mreq.on("data", (c) => { body += c; });
      mreq.on("end", () => {
        if (mreq.url === "/sample_skill.md") {
          mres.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8" });
          return mres.end("# Sample Blueprint Skill\n- Always verify consistency.\n");
        }
        mres.writeHead(200, { "Content-Type": "application/json" });
        if (mreq.url === "/api/tags") return mres.end(JSON.stringify({ models: [{ name: "qwen2.5-coder:7b" }, { name: "deepseek-r1:8b" }] }));
        if (mreq.url === "/api/generate") return mres.end(JSON.stringify({ response: "<think>Checking graph</think>console.log('hi');" }));
        if (mreq.url === "/system_stats") return mres.end(JSON.stringify({ devices: [{ name: "RTX 4060 8GB" }] }));
        if (mreq.url === "/prompt") return mres.end(JSON.stringify({ prompt_id: "mock-job-123" }));
        if (mreq.url === "/free") return mres.end(JSON.stringify({ freed: true }));
        mres.end(JSON.stringify({ ok: true }));
      });
    });
    await new Promise((resolve) => mockAiServer.listen(0, "127.0.0.1", resolve));
    const mockPort = mockAiServer.address().port;

    try {
      const addOllama = await reqJson(port, "POST", "/api/runners", {
        id: "API_TEST_OLLAMA", name: "Test R1", kind: "ollama",
        baseUrl: "http://127.0.0.1:" + mockPort, endpoint: "/api/generate", model: "deepseek-r1:8b"
      });
      assert.strictEqual(addOllama.status, 201);

      const pingO = await reqJson(port, "POST", "/api/runners/ping", { apiId: "API_TEST_OLLAMA" });
      assert.strictEqual(pingO.body.ok, true);
      assert.ok(pingO.body.models.includes("deepseek-r1:8b"));

      const runO = await reqJson(port, "POST", "/api/runners/run", { apiId: "API_TEST_OLLAMA", input: { prompt: "audit" } });
      assert.strictEqual(runO.body.ok, true);
      assert.strictEqual(runO.body.thinking, "Checking graph");
      assert.ok(runO.body.finalAnswer.includes("console.log"));

      // 5. Security Policy (safe-by-default blocks web fetch & skill download!)
      const blockedWeb = await reqJson(port, "POST", "/api/web/fetch", { url: "http://127.0.0.1:" + mockPort + "/sample_skill.md" });
      assert.strictEqual(blockedWeb.status, 403);
      const blockedSkill = await reqJson(port, "POST", "/api/skills/download", { url: "http://127.0.0.1:" + mockPort + "/sample_skill.md" });
      assert.strictEqual(blockedSkill.status, 403);

      // Explicitly allow internet + skill download + whitelist 127.0.0.1
      const updPol = await reqJson(port, "PUT", "/api/security", {
        allowInternet: true, allowSkillDownload: true, allowedDomains: ["127.0.0.1"]
      });
      assert.strictEqual(updPol.status, 200);

      const okWeb = await reqJson(port, "POST", "/api/web/fetch", { url: "http://127.0.0.1:" + mockPort + "/sample_skill.md" });
      assert.strictEqual(okWeb.status, 200);
      assert.ok(okWeb.body.content.includes("Sample Blueprint Skill"));

      const dlSkill = await reqJson(port, "POST", "/api/skills/download", { url: "http://127.0.0.1:" + mockPort + "/sample_skill.md", name: "r1_audit.md" });
      assert.strictEqual(dlSkill.status, 201);
      assert.strictEqual(dlSkill.body.skill.name, "r1_audit.md");

      const listSk = await reqJson(port, "GET", "/api/skills");
      assert.ok(listSk.body.skills.some((s) => s.name === "r1_audit.md"));

      // 6. Consistency Validator (detects broken wire + orphan + cycle)
      const valBad = await reqJson(port, "POST", "/api/blueprint/validate", {
        state: {
          nodes: [{ id: "A", title: "A" }, { id: "B", title: "B" }, { id: "ORPHAN", title: "Orphan" }],
          edges: [{ from: "A", to: "B" }, { from: "B", to: "A" }, { from: "A", to: "MISSING" }],
          regions: []
        }
      });
      assert.strictEqual(valBad.status, 200);
      assert.strictEqual(valBad.body.report.ok, false);
      assert.ok(valBad.body.report.issues.some((x) => x.includes("MISSING")));
      assert.ok(valBad.body.report.warnings.some((x) => x.includes("ORPHAN")));
      assert.ok(valBad.body.report.warnings.some((x) => x.includes("cycle")));

      // 7. Frontend & ComfyUI UI Builder CRUD (buttons, images, cards, upload, delete)
      const uiGet = await reqJson(port, "GET", "/api/ui-builder");
      assert.strictEqual(uiGet.status, 200);
      assert.ok(uiGet.body.components.some((c) => c.id === "UI_BTN_GENERATE"));

      const uiPost = await reqJson(port, "POST", "/api/ui-builder", {
        id: "UI_BTN_CUSTOM", kind: "button", name: "Custom Test Button", label: "🚀 Run",
        bgColor: "#16a34a", textColor: "#ffffff", borderColor: "#4ade80", radius: 12
      });
      assert.strictEqual(uiPost.status, 201);
      assert.strictEqual(uiPost.body.component.id, "UI_BTN_CUSTOM");

      const onePxPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";
      const uiUp = await reqJson(port, "POST", "/api/ui-builder/upload", { name: "btn_icon.png", dataUrl: onePxPng });
      assert.strictEqual(uiUp.status, 201);
      assert.ok(uiUp.body.asset.url.startsWith("/saves/ui_assets/"));

      const uiSvg = await reqJson(port, "POST", "/api/ui-builder/export-svg", {
        id: "UI_BTN_SVG_TEST", label: "Generate ComfyUI", bgColor: "#7c3aed", borderColor: "#c084fc", svgIcon: "wand", svgStyle: "neon"
      });
      assert.strictEqual(uiSvg.status, 201);
      assert.ok(uiSvg.body.asset.url.endsWith(".svg"));
      assert.ok(uiSvg.body.asset.svg.includes("<svg"));

      const uiDel = await reqJson(port, "DELETE", "/api/ui-builder/component/UI_BTN_CUSTOM");
      assert.strictEqual(uiDel.status, 200);
      assert.ok(!uiDel.body.components.some((c) => c.id === "UI_BTN_CUSTOM"));

      // 8. Project-Specific RTX 4060 Model Preset Switcher (all 7 installed models + ComfyUI)
      const presetRes = await reqJson(port, "POST", "/api/runners/apply-preset", { presetId: "comfy_frontend" });
      assert.strictEqual(presetRes.status, 200);
      assert.ok(presetRes.body.apis.length >= 7);
      const r1Cfg = presetRes.body.apis.find((a) => a.id === "API_DEEPSEEK_R1");
      assert.strictEqual(r1Cfg.options.num_ctx, 6144);
      assert.ok(r1Cfg.systemPrompt.includes("ComfyUI"));

      // 9. Interactive Folder Explorer: Per-File Notes CRUD & Safe File Preview
      const notePut = await reqJson(port, "PUT", "/api/fs/notes", { path: "engine/api-runner.js", note: "RTX 4060 model profiles" });
      assert.strictEqual(notePut.status, 200);
      const noteGet = await reqJson(port, "GET", "/api/fs/notes");
      assert.strictEqual(noteGet.body.notes["engine/api-runner.js"], "RTX 4060 model profiles");

      const prevOk = await reqJson(port, "GET", "/api/fs/preview?path=config.js");
      assert.strictEqual(prevOk.status, 200);
      assert.ok(prevOk.body.content.includes("DEFAULT_LAYERS"));

      const prevBlocked = await reqJson(port, "GET", "/api/fs/preview?path=../../windows/win.ini");
      assert.strictEqual(prevBlocked.status, 403);

      const addComfy = await reqJson(port, "POST", "/api/runners", {
        id: "API_TEST_COMFY", name: "Test ComfyUI", kind: "comfyui",
        baseUrl: "http://127.0.0.1:" + mockPort, endpoint: "/prompt"
      });
      assert.strictEqual(addComfy.status, 201);

      const pingC = await reqJson(port, "POST", "/api/runners/ping", { apiId: "API_TEST_COMFY" });
      assert.strictEqual(pingC.body.ok, true);
      assert.ok(pingC.body.detail.includes("RTX 4060"));

      const runC = await reqJson(port, "POST", "/api/runners/run", {
        apiId: "API_TEST_COMFY", input: { prompt: JSON.stringify({ "1": { class_type: "CheckpointLoaderSimple" } }) }
      });
      assert.strictEqual(runC.body.ok, true);
      assert.ok(runC.body.outputText.includes("mock-job-123"));

      const freeC = await reqJson(port, "POST", "/api/runners/run", { apiId: "API_TEST_COMFY", input: { action: "free_vram" } });
      assert.strictEqual(freeC.body.ok, true);

      const delO = await reqJson(port, "DELETE", "/api/runners/API_TEST_OLLAMA");
      assert.strictEqual(delO.status, 200);
    } finally {
      mockAiServer.close();
    }
  } finally {
    inst.server.close();
    fs.rmSync(tmpStudio, { recursive: true, force: true });
  }

  console.log("BLUEPRINT_UML_DIAGRAM_STANDALONE_PASS", {
    parsedNodes: parsed.nodes.length,
    parsedEdges: parsed.edges.length,
    serverHttpVerified: true,
    mermaidRoundTrip: true
  });
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
