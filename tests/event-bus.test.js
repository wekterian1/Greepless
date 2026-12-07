// P2 Deterministic Per-IC Test Suite for Secure Modular Event Bus (infra/queue/)
// Zero randomness, fixed injectable clock — produces identical output on every single run!
"use strict";

const assert = require("assert");
const { validateEnvelope } = require("../examples/order-pipeline/infra/queue/validator");
const { createAclGuard } = require("../examples/order-pipeline/infra/queue/acl_guard");
const { createSecureEventBus } = require("../examples/order-pipeline/infra/queue/event_bus");
const { createBusDbSecurityBridge } = require("../examples/order-pipeline/infra/queue/db_security_bridge");
const { assertGatewayRoute, checkArchitectureBoundaries } = require("../examples/order-pipeline/infra/queue/gateway_policy_guard");

function runDeterministicSuite() {
  // === IC-1: Independent Validator Tests ===
  const vOk = validateEnvelope({ topic: "user.created", senderId: "SVC_USER", payload: { userId: 42 } });
  assert.strictEqual(vOk.ok, true);
  assert.strictEqual(vOk.sanitized.topic, "user.created");

  const vBadTopic = validateEnvelope({ topic: "BAD TOPIC!", senderId: "SVC_USER", payload: {} });
  assert.strictEqual(vBadTopic.ok, false);
  assert.strictEqual(vBadTopic.code, "INVALID_TOPIC");

  const vTooBig = validateEnvelope({ topic: "user.created", senderId: "SVC_USER", payload: { blob: "x".repeat(300) } }, { maxPayloadBytes: 128 });
  assert.strictEqual(vTooBig.ok, false);
  assert.strictEqual(vTooBig.code, "PAYLOAD_TOO_LARGE");

  // === IC-2: Independent ACL Guard Tests ===
  const policies = {
    SVC_USER:  { token: "tok-user-001",  publishTopics: ["user.*"],  subscribeTopics: [] },
    SVC_ORDER: { token: "tok-order-002", publishTopics: ["order.*"], subscribeTopics: ["user.created"] },
    DB_STORE:  { token: "tok-db-003",    publishTopics: [],          subscribeTopics: ["*"] }
  };
  const acl = createAclGuard(policies);

  assert.strictEqual(acl.authorizePublish("SVC_USER", "tok-user-001", "user.created").ok, true);
  assert.strictEqual(acl.authorizePublish("SVC_USER", "wrong-tok", "user.created").code, "INVALID_TOKEN");
  assert.strictEqual(acl.authorizePublish("ROGUE_SVC", "tok-user-001", "user.created").code, "UNAUTHORIZED_SERVICE");
  assert.strictEqual(acl.authorizePublish("SVC_USER", "tok-user-001", "order.paid").code, "FORBIDDEN_TOPIC");
  assert.strictEqual(acl.authorizeSubscribe("DB_STORE", "tok-db-003", "order.paid").ok, true);

  // === IC-3: Integrated Secure Event Bus Tests (Deterministic Clock + Rate Limit + DLQ) ===
  let fakeTime = 1700000000000;
  const bus = createSecureEventBus({
    policies: policies,
    nowFn: () => fakeTime,
    maxPerWindow: 2,
    windowMs: 10000
  });

  const received = [];
  assert.strictEqual(bus.subscribe("DB_STORE", "tok-db-003", "user.created", (m) => received.push(m)).ok, true);
  assert.strictEqual(bus.subscribe("SVC_ORDER", "tok-order-002", "user.created", () => { throw new Error("Simulated consumer crash"); }).ok, true);
  assert.strictEqual(bus.subscribe("ROGUE_SVC", "bad", "user.created", () => {}).code, "UNAUTHORIZED_SERVICE");

  const p1 = bus.publish({ topic: "user.created", senderId: "SVC_USER", payload: { id: 1 } }, "tok-user-001");
  assert.strictEqual(p1.ok, true);
  assert.strictEqual(p1.message.id, "msg-0001");
  assert.strictEqual(p1.message.ts, 1700000000000);
  assert.strictEqual(p1.delivered, 1);
  assert.strictEqual(p1.failed, 1);
  assert.strictEqual(received.length, 1);
  assert.strictEqual(bus.getDeadLetterQueue().length, 1);

  // Unauthorized publish rejected & audited
  const pDenied = bus.publish({ topic: "user.created", senderId: "SVC_USER", payload: { id: 2 } }, "bad-token");
  assert.strictEqual(pDenied.ok, false);
  assert.strictEqual(pDenied.code, "INVALID_TOKEN");

  // Rate limit triggers deterministically on 3rd publish within same 10s window
  fakeTime += 1000;
  assert.strictEqual(bus.publish({ topic: "user.created", senderId: "SVC_USER", payload: { id: 2 } }, "tok-user-001").ok, true);
  const pRate = bus.publish({ topic: "user.created", senderId: "SVC_USER", payload: { id: 3 } }, "tok-user-001");
  assert.strictEqual(pRate.ok, false);
  assert.strictEqual(pRate.code, "RATE_LIMITED");

  // Advance deterministic clock past window -> succeeds cleanly!
  fakeTime += 11000;
  const pAfter = bus.publish({ topic: "user.created", senderId: "SVC_USER", payload: { id: 3 } }, "tok-user-001");
  assert.strictEqual(pAfter.ok, true);
  assert.strictEqual(pAfter.message.id, "msg-0003");

  // === IC-4: BUS -> DB Security Bridge Tests ===
  const committed = [];
  const bridge = createBusDbSecurityBridge({
    allowedWriteTopics: ["user.created"],
    dbWriter: (rec) => { committed.push(rec); return { ok: true }; }
  });
  assert.strictEqual(bridge.handleBusMessage(p1.message).ok, true);
  // Idempotency replay block
  assert.strictEqual(bridge.handleBusMessage(p1.message).code, "DUPLICATE_REPLAY_IGNORED");
  // Forbidden topic block
  assert.strictEqual(bridge.handleBusMessage({ id: "msg-9001", topic: "admin.wipe", senderId: "SVC_USER", payload: {} }).code, "TOPIC_WRITE_FORBIDDEN");
  // Injection block
  assert.strictEqual(bridge.handleBusMessage({ id: "msg-9002", topic: "user.created", senderId: "SVC_USER", payload: { name: "<script>alert(1)</script>" } }).code, "UNSAFE_PAYLOAD_PATTERN");
  assert.strictEqual(committed.length, 1);

  // === IC-5: Direct CLIENT -> SVC_* & Direct BUS -> DB_* Boundary Guard Tests ===
  assert.strictEqual(assertGatewayRoute({ origin: "CLIENT", target: "SVC_USER", viaGateway: false }).code, "DIRECT_CLIENT_BYPASS_BLOCKED");
  assert.strictEqual(assertGatewayRoute({ origin: "CLIENT", target: "SVC_ORDER", viaGateway: false }).code, "DIRECT_CLIENT_BYPASS_BLOCKED");
  assert.strictEqual(assertGatewayRoute({ origin: "CLIENT", target: "SVC_USER", viaGateway: true, gatewayTokenValid: true }).ok, true);
  assert.strictEqual(assertGatewayRoute({ origin: "BUS", target: "DB_STORE", viaSecurityBridge: false }).code, "DIRECT_BUS_DB_BLOCKED");
  assert.strictEqual(assertGatewayRoute({ origin: "BUS", target: "DB_STORE", viaSecurityBridge: true }).ok, true);

  const violations = checkArchitectureBoundaries({
    edges: [{ from: "CLIENT", to: "SVC_USER" }, { from: "BUS", to: "DB_STORE" }]
  });
  assert.strictEqual(violations.length, 2);

  return {
    totalPublished: bus.getStats().totalPublished,
    dlqCount: bus.getStats().dlqCount,
    auditCount: bus.getStats().auditCount,
    bridgeCommitted: committed.length,
    boundaryViolationsCaught: violations.length,
    lastMsgId: pAfter.message.id
  };
}

// Determinism proof: run twice and assert deepStrictEqual!
const run1 = runDeterministicSuite();
const run2 = runDeterministicSuite();
assert.deepStrictEqual(run1, run2);

console.log("EVENT_BUS_IC_DETERMINISTIC_PASS", run1);
