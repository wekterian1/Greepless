// IC-BUS-ACL — Standalone Service Authentication & Topic Authorization Guard
// PIN_IN:  policyMap { [serviceId]: { token, publishTopics[], subscribeTopics[] } }
// PIN_OUT: authorizePublish(senderId, token, topic) / authorizeSubscribe(serviceId, token, topic)
"use strict";

const crypto = require("crypto");

function safeTokenEqual(a, b) {
  const ba = Buffer.from(String(a || ""), "utf8");
  const bb = Buffer.from(String(b || ""), "utf8");
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function topicAllowed(allowedList, topic) {
  if (!Array.isArray(allowedList)) return false;
  return allowedList.some(function (rule) {
    if (rule === "*" || rule === topic) return true;
    if (rule.endsWith(".*")) {
      const prefix = rule.slice(0, -1);
      return topic.startsWith(prefix);
    }
    return false;
  });
}

function createAclGuard(policyMap) {
  const policies = Object.assign({}, policyMap || {});

  function verifyService(serviceId, token) {
    const entry = policies[serviceId];
    if (!entry) return { ok: false, code: "UNAUTHORIZED_SERVICE", error: "Unregistered service: " + serviceId };
    if (!safeTokenEqual(entry.token, token)) {
      return { ok: false, code: "INVALID_TOKEN", error: "Invalid service token: " + serviceId };
    }
    return { ok: true, code: "OK", entry: entry };
  }

  function authorizePublish(senderId, token, topic) {
    const v = verifyService(senderId, token);
    if (!v.ok) return v;
    if (!topicAllowed(v.entry.publishTopics, topic)) {
      return { ok: false, code: "FORBIDDEN_TOPIC", error: "Service '" + senderId + "' is not authorized to publish to topic '" + topic + "'." };
    }
    return { ok: true, code: "OK" };
  }

  function authorizeSubscribe(serviceId, token, topic) {
    const v = verifyService(serviceId, token);
    if (!v.ok) return v;
    if (!topicAllowed(v.entry.subscribeTopics, topic)) {
      return { ok: false, code: "FORBIDDEN_TOPIC", error: "Service '" + serviceId + "' is not authorized to subscribe to topic '" + topic + "'." };
    }
    return { ok: true, code: "OK" };
  }

  return { authorizePublish, authorizeSubscribe, verifyService };
}

module.exports = { createAclGuard, safeTokenEqual, topicAllowed };
