#!/usr/bin/env node
// Zero-dependency deterministic test runner for Greepless
"use strict";

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

const SUITES = [
  "tests/security-hardening.test.js",
  "tests/offline-icons-and-readme.test.js",
  "tests/code-graph-scanner.test.js",
  "tests/demo-shim-and-crud.test.js",
  "tests/standalone-studio.test.js",
  "tests/order-pipeline.test.js",
  "tests/event-bus.test.js",
  "tests/obsidian-freeplan.test.js",
  "tests/obsidian-ai-history.test.js",
  "tests/doc-reader.test.js",
  "tests/mermaid-parser.test.js",
  "tests/config-schema.test.js",
  "tests/mobile-responsiveness.test.js",
  "tests/canvas-live-flow.test.js"
];

function collectJsFiles(dir, acc) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === ".git" || ent.name === "node_modules" || ent.name === "saves") continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) collectJsFiles(full, acc);
    else if (ent.name.endsWith(".js")) acc.push(full);
  }
  return acc;
}

function runNode(args, label) {
  const t0 = Date.now();
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 60000
  });
  const ms = Date.now() - t0;
  const ok = res.status === 0 && !res.error;
  if (!ok) {
    console.error(`[FAIL] ${label} (${ms}ms, exit=${res.status})`);
    if (res.stdout) console.error(res.stdout.trim());
    if (res.stderr) console.error(res.stderr.trim());
    if (res.error) console.error(res.error);
  } else {
    console.log(`[PASS] ${label} (${ms}ms)`);
  }
  return ok;
}

function main() {
  const start = Date.now();
  let passed = 0;
  let failed = 0;

  // 1. Syntax check all JS source files
  const jsFiles = collectJsFiles(ROOT, []);
  let syntaxFailed = 0;
  for (const f of jsFiles) {
    const r = spawnSync(process.execPath, ["--check", f], { cwd: ROOT, encoding: "utf8" });
    if (r.status !== 0) {
      console.error(`[FAIL] syntax: ${path.relative(ROOT, f)}\n${r.stderr}`);
      syntaxFailed++;
    }
  }
  if (syntaxFailed > 0) {
    failed += syntaxFailed;
  } else {
    console.log(`[PASS] syntax check (${jsFiles.length} JS files)`);
    passed++;
  }

  // 2. Run all deterministic unit & integration suites
  for (const rel of SUITES) {
    if (runNode([path.join(ROOT, rel)], rel)) passed++;
    else failed++;
  }

  // 3. Run built-in engine selfTest() contracts
  const selfTests = [
    ["engine/obsidian-vault-store.js", "require('./engine/obsidian-vault-store').selfTest()"],
    ["engine/obsidian-canvas-codec.js", "require('./engine/obsidian-canvas-codec').selfTest()"]
  ];
  for (const [label, code] of selfTests) {
    if (runNode(["-e", code], `${label} selfTest()`)) passed++;
    else failed++;
  }

  const totalMs = Date.now() - start;
  console.log(`\nSummary: ${passed} passed, ${failed} failed (${totalMs}ms, Node ${process.version}, ${process.platform})`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
