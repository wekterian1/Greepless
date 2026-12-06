"use strict";

const { assertGatewayRoute } = require("../../infra/queue/gateway_policy_guard");
const { createSecureEventBus } = require("../../infra/queue/event_bus");
const { createBusDbSecurityBridge } = require("../../infra/queue/db_security_bridge");

function createOrderGatewayPipeline({ policies, dbWriter, nowFn } = {}) {
  let effectivePolicies = { ...policies || {} };
  if (!effectivePolicies.SVC_ORDER) {
    effectivePolicies.SVC_ORDER = { token: "svc-order-token", publishTopics: ["order.created"], subscribeTopics: [] };
  }

  let subscriberId;
  if (effectivePolicies.BLUE_SHIELD) {
    subscriberId = "BLUE_SHIELD";
  } else if (effectivePolicies.DB_STORE) {
    subscriberId = "DB_STORE";
  } else {
    effectivePolicies.BLUE_SHIELD = { token: "blue-shield-token", publishTopics: [], subscribeTopics: ["order.created"] };
    subscriberId = "BLUE_SHIELD";
  }

  const bus = createSecureEventBus({ policies: effectivePolicies, nowFn });
  const bridge = createBusDbSecurityBridge({ allowedWriteTopics: ["order.created"], dbWriter });
  let lastBridgeResult = null;

  bus.subscribe(subscriberId, effectivePolicies[subscriberId].token, "order.created", (msg) => {
    lastBridgeResult = bridge.handleBusMessage(msg);
  });

  function handleOrderRequest(req) {
    const r = req || {};
    const auth = assertGatewayRoute({ origin: r.origin, target: "SVC_ORDER", viaGateway: r.viaGateway, gatewayTokenValid: r.gatewayTokenValid });
    if (!auth.ok) return { ok: false, stage: "GW_POLICY", code: auth.code, error: auth.error };

    lastBridgeResult = null;
    const pubRes = bus.publish({ topic: "order.created", senderId: "SVC_ORDER", payload: r.payload }, effectivePolicies.SVC_ORDER.token);
    if (!pubRes.ok) return { ok: false, stage: "BUS", code: pubRes.code, error: pubRes.error };

    if (!lastBridgeResult || !lastBridgeResult.ok) {
      return { ok: false, stage: "BLUE_SHIELD", code: (lastBridgeResult && lastBridgeResult.code) || "BRIDGE_REJECTED", error: (lastBridgeResult && lastBridgeResult.code) || "BRIDGE_REJECTED", messageId: pubRes.message && pubRes.message.id };
    }

    return { ok: true, stage: "DB_COMMITTED", messageId: pubRes.message.id, trace: ["CLIENT", "GATEWAY", "GW_POLICY", "SVC_ORDER", "BUS", "BLUE_SHIELD", "DB_STORE"] };
  }

  return { handleOrderRequest, bus, bridge };
}

module.exports = { createOrderGatewayPipeline };
