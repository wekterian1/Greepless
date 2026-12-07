#!/usr/bin/env node
// Deterministic Unit Test Suite for Canvas Live Flow Runner & Quick Task Injector
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");

function createDomStub() {
  const els = {};
  function makeEl(id) {
    const classes = new Set();
    const listeners = {};
    return {
      id,
      hidden: true,
      value: id === "lfTaskPrio" ? "P0" : "",
      textContent: "",
      innerHTML: "",
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        toggle: (c, force) => (force === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (force ? classes.add(c) : classes.delete(c))),
        contains: (c) => classes.has(c)
      },
      addEventListener: (ev, fn) => { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
      click: () => { (listeners.click || []).forEach((fn) => fn()); },
      focus: () => {},
      getAttribute: () => null
    };
  }
  [
    "stLiveFlowBar", "stBtnLiveFlow", "lfPlayPauseBtn", "lfStepBtn",
    "lfStopBtn", "lfAddTaskToggle", "lfTaskForm", "lfSaveTaskBtn",
    "lfTaskTitle", "lfTaskPrio", "lfStatusText", "lfTaskTarget"
  ].forEach((id) => { els[id] = makeEl(id); });

  return {
    els,
    document: {
      readyState: "complete",
      getElementById: (id) => els[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    }
  };
}

function run() {
  const stub = createDomStub();
  let state = {
    nodes: [
      { id: "UI", x: 100, y: 100 },
      { id: "API", x: 350, y: 100 },
      { id: "DB", x: 600, y: 100 },
      { id: "ORPHAN", x: 100, y: 350 }
    ],
    edges: [
      { id: "E1", from: "UI", to: "API" },
      { id: "E2", from: "API", to: "DB" },
      { id: "E3", from: "DB", to: "API" } // intentional cycle to verify cycle-safety
    ],
    regions: []
  };

  let setStateCalls = 0;
  const ctx = {
    console,
    Math,
    Date,
    Object,
    Array,
    Number,
    String,
    Boolean,
    JSON,
    setInterval: () => 1,
    clearInterval: () => {},
    document: stub.document,
    BP_UML_STUDIO: {
      getState: () => state,
      setState: (next) => { state = next; setStateCalls++; },
      getSelectedIds: () => []
    }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "ui", "canvas-live-flow.js"), "utf8"), ctx);
  const lf = ctx.GreeplessLiveFlow;
  assert.ok(lf && typeof lf.buildExecutionOrder === "function", "GreeplessLiveFlow API must be exposed");

  // 1. Topological / BFS order handles DAG + cycles + disconnected nodes without infinite loop
  const order = lf.buildExecutionOrder(state, null);
  assert.strictEqual(order.length, 4, "Must visit every node exactly once");
  assert.strictEqual(order[0].nodeId, "UI", "Entry root node UI must execute first");
  assert.strictEqual(order[1].nodeId, "API", "API must follow UI");
  assert.strictEqual(order[2].nodeId, "DB", "DB must follow API");
  assert.strictEqual(order[3].nodeId, "ORPHAN", "Disconnected node must still be walked");

  // 2. Custom startId starts execution from the chosen node
  const customOrder = lf.buildExecutionOrder(state, "API");
  assert.strictEqual(customOrder[0].nodeId, "API", "Custom startId must execute first");
  assert.strictEqual(customOrder[1].nodeId, "DB", "DB must follow API");

  // 3. Stepping advances current node & injects a P0 task onto the active node
  lf.open(false);
  lf.step(); // Step 1 -> UI
  lf.step(); // Step 2 -> API
  assert.ok(stub.els.lfStatusText.textContent.includes("Step 2/4"), "Status must show Step 2/4");
  assert.strictEqual(stub.els.lfTaskTarget.textContent, "API", "Task target must track active node API");

  stub.els.lfTaskPrio.value = "P1";
  stub.els.lfTaskTitle.value = "Add circuit breaker to API";
  stub.els.lfSaveTaskBtn.click();

  assert.strictEqual(setStateCalls, 1, "Adding task must persist via BP_UML_STUDIO.setState");
  assert.strictEqual(state.regions.length, 1, "Task must be appended to state.regions");
  assert.strictEqual(state.regions[0].priority, "P1");
  assert.strictEqual(state.regions[0].title, "Add circuit breaker to API");
  assert.deepStrictEqual(Array.from(state.regions[0].targetNodeIds), ["API"]);

  lf.stop(true);
  assert.strictEqual(stub.els.stLiveFlowBar.hidden, true, "stop(true) must hide Live Flow bar");

  console.log("CANVAS_LIVE_FLOW_TEST_PASS", {
    visitedOrder: order.map((s) => s.nodeId),
    taskCreatedOn: state.regions[0].targetNodeIds[0],
    taskPriority: state.regions[0].priority
  });
}

run();
