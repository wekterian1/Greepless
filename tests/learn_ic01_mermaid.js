// IC-01 Interactive Mastery Test: config.js + engine/mermaid_parser.js
// Run: node BlueprintUMLDiagram/tests/learn_ic01_mermaid.js
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const mermaid = require(path.join(ROOT, "engine", "mermaid_parser.js"));

// Load config.js in a clean sandbox (just like browser global)
const ctx = { Object, Array, String, Number, Boolean };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "config.js"), "utf8"), ctx);
const cfg = ctx.BP_UML_CONFIG;

// 1. Verify config.js data contracts
assert.ok(cfg && Array.isArray(cfg.defaultLayers), "defaultLayers must be defined");
assert.strictEqual(cfg.defaultLayers.length, 6, "Expected 6 architectural layers");
assert.strictEqual(cfg.defaultPriorities[0].id, "P0", "First priority must be P0");
assert.ok(cfg.enTrAliases.db.includes("database"), "Alias search dictionary should work");
assert.ok(cfg.templates.fullstack.nodes.length >= 5, "fullstack template must contain nodes");

// 2. Verify sanitizeId edge cases
assert.strictEqual(mermaid.sanitizeId("WEB-UI"), "WEB_UI");
assert.strictEqual(mermaid.sanitizeId("___A1"), "A1");
assert.strictEqual(mermaid.sanitizeId("!!!"), "NODE_1");

// 3. Verify parseMermaid (comments ignored, direction detected, BFS x/y layout computed)
const inputMermaid = [
  "```mermaid",
  "flowchart TD",
  "  %% This comment line should be ignored",
  '  UI["User Interface"] -->|HTTP| API["REST API"]',
  '  API -->|SQL| DB["Database"]',
  "```"
].join("\n");

const parsed = mermaid.parseMermaid(inputMermaid);
assert.strictEqual(parsed.direction, "TD");
assert.strictEqual(parsed.nodes.length, 3);
assert.strictEqual(parsed.edges.length, 2);
assert.strictEqual(parsed.edges[0].label, "HTTP");

const nUi = parsed.nodes.find((n) => n.id === "UI");
const nApi = parsed.nodes.find((n) => n.id === "API");
const nDb = parsed.nodes.find((n) => n.id === "DB");
assert.strictEqual(nUi.x, 50, "Root node in column 0 (x=50)");
assert.strictEqual(nApi.x, 350, "Depth 1 node in column 1 (x=350)");
assert.strictEqual(nDb.x, 650, "Depth 2 node in column 2 (x=650)");

// 4. Verify exportMermaid + P0 region injection + Round-Trip stability
const exported = mermaid.exportMermaid(
  { nodes: parsed.nodes, edges: parsed.edges },
  [{ id: "R1", priority: "P0", mode: "fix", title: "SQL Speed", targetNodeIds: ["DB"] }],
  "LR"
);
assert.ok(exported.startsWith("flowchart LR"));
assert.ok(exported.includes('C1{{"P0 #1 FIX: SQL Speed"}}'));
assert.ok(exported.includes("C1 -.-> DB"));

const roundTrip = mermaid.parseMermaid(exported);
assert.strictEqual(roundTrip.direction, "LR");
assert.strictEqual(roundTrip.nodes.length, 4, "3 main nodes + 1 comment node (C1)");

console.log("LEARN_IC01_PASS", {
  layers: cfg.defaultLayers.length,
  templates: Object.keys(cfg.templates),
  parsedNodes: parsed.nodes.map((n) => `${n.id}@x=${n.x}`),
  roundTripNodes: roundTrip.nodes.length
});
