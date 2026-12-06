// Lesson 00 — config.js Deterministic Integrity Validator (4 Strict Rules)
// Run: node BlueprintUMLDiagram/tests/ders00_config_kurallari.js
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const configPath = path.resolve(__dirname, "..", "config.js");
const ctx = { Object, Array, String, Number, Boolean };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.runInNewContext(fs.readFileSync(configPath, "utf8"), ctx);

const cfg = ctx.BP_UML_CONFIG;

// RULE 4: Is the public export contract complete?
assert.ok(cfg, "RULE 4 ERROR: BP_UML_CONFIG is not exported!");
["defaultLayers", "defaultPriorities", "enTrAliases", "templates"].forEach((key) => {
  assert.ok(cfg[key], `RULE 4 ERROR: BP_UML_CONFIG.${key} is missing!`);
});

// RULE 1: Are layer and priority IDs unique?
const layerIds = new Set();
cfg.defaultLayers.forEach((l) => {
  assert.ok(!layerIds.has(l.id), `RULE 1 ERROR: Duplicate layer ID -> ${l.id}`);
  layerIds.add(l.id);
});

const prioIds = new Set();
cfg.defaultPriorities.forEach((p) => {
  assert.ok(!prioIds.has(p.id), `RULE 1 ERROR: Duplicate priority ID -> ${p.id}`);
  prioIds.add(p.id);
});

// RULE 2 & RULE 3: Are all nodes and wires in every template consistent?
let totalNodes = 0;
let totalEdges = 0;

Object.keys(cfg.templates).forEach((tplName) => {
  const tpl = cfg.templates[tplName];
  const nodeIds = new Set();

  tpl.nodes.forEach((n) => {
    totalNodes++;
    // Rule 1 (Node ID uniqueness within template)
    assert.ok(!nodeIds.has(n.id), `RULE 1 ERROR (${tplName}): Duplicate node ID -> ${n.id}`);
    nodeIds.add(n.id);

    // Rule 2 (Referential integrity: node layer must exist in DEFAULT_LAYERS)
    assert.ok(
      layerIds.has(n.layer),
      `RULE 2 ERROR (${tplName}/${n.id}): layer="${n.layer}" is not defined in DEFAULT_LAYERS!`
    );
  });

  // Rule 3 (Wire integrity: both from and to must exist in nodes)
  tpl.edges.forEach((e) => {
    totalEdges++;
    assert.ok(nodeIds.has(e.from), `RULE 3 ERROR (${tplName}): Wire source node "${e.from}" does not exist!`);
    assert.ok(nodeIds.has(e.to), `RULE 3 ERROR (${tplName}): Wire target node "${e.to}" does not exist!`);
  });
});

console.log("LESSON_00_CONFIG_DETERMINISTIC_PASS", {
  layerCount: layerIds.size,
  priorityCount: prioIds.size,
  templateCount: Object.keys(cfg.templates).length,
  totalNodes: totalNodes,
  totalEdges: totalEdges
});
