"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { createOrderGatewayPipeline } = require("../examples/order-pipeline/services/order/order_gateway_client");
const { validateBlueprintState } = require("../engine/security_skills");

// Setup:
let now = 1700000000000;
const nowFn = () => { now += 100; return now; };
const committed = [];
const dbWriter = (rec) => { committed.push(rec); return { ok: true, id: rec.id }; };
const policies = {
  SVC_ORDER: { token: "svc-order-token-ic03", publishTopics: ["order.created"], subscribeTopics: [] },
  BLUE_SHIELD: { token: "blue-shield-token-ic03", publishTopics: [], subscribeTopics: ["order.created"] }
};
const pipeline = createOrderGatewayPipeline({ policies, dbWriter, nowFn });

// Run 4 assertions:
// a) Direct CLIENT -> SVC_ORDER without gateway:
   const r1 = pipeline.handleOrderRequest({ origin: "CLIENT", viaGateway: false, gatewayTokenValid: false, payload: { orderId: "ORD-001", amount: 50 } });
   assert.strictEqual(r1.ok, false);
   assert.strictEqual(r1.code, "DIRECT_CLIENT_BYPASS_BLOCKED");
   assert.strictEqual(r1.stage, "GW_POLICY");
   assert.strictEqual(committed.length, 0);
   console.log("PASS a) Direct CLIENT->SVC_ORDER blocked at GW_POLICY");

// b) Valid GATEWAY -> GW_POLICY -> SVC_ORDER -> BUS -> BLUE_SHIELD -> DB_STORE:
   const r2 = pipeline.handleOrderRequest({ origin: "CLIENT", viaGateway: true, gatewayTokenValid: true, payload: { orderId: "ORD-002", item: "Widget", amount: 120 } });
   assert.strictEqual(r2.ok, true);
   assert.strictEqual(r2.stage, "DB_COMMITTED");
   assert.strictEqual(typeof r2.messageId, "string");
   assert.deepStrictEqual(r2.trace, ["CLIENT", "GATEWAY", "GW_POLICY", "SVC_ORDER", "BUS", "BLUE_SHIELD", "DB_STORE"]);
   assert.strictEqual(committed.length, 1);
   assert.strictEqual(committed[0].payload.orderId, "ORD-002");
   console.log("PASS b) Valid order committed with 7-step trace:", r2.messageId);

// c) Unsafe payload blocked at BLUE_SHIELD:
   const r3 = pipeline.handleOrderRequest({ origin: "CLIENT", viaGateway: true, gatewayTokenValid: true, payload: { orderId: "ORD-003", note: "<script>alert(1)</script>" } });
   assert.strictEqual(r3.ok, false);
   assert.strictEqual(r3.stage, "BLUE_SHIELD");
   assert.strictEqual(r3.code, "UNSAFE_PAYLOAD_PATTERN");
   assert.strictEqual(committed.length, 1);
   console.log("PASS c) Unsafe payload blocked at BLUE_SHIELD");

// d) Live blueprint_state.json validation:
   const statePath = path.join(__dirname, "..", "saves", "blueprint", "blueprint_state.json");
   const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
   const report = validateBlueprintState(state);
   assert.strictEqual(report.ok, true);
   assert.strictEqual(report.score, 100);
   assert.strictEqual(report.issues.length, 0);
   assert.strictEqual(report.warnings.length, 0);
   console.log("PASS d) Live blueprint_state.json validated: score=" + report.score);

console.log("ALL IC-03 ORDER PIPELINE TESTS PASSED");
