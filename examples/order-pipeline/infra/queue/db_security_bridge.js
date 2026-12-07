// IC-BUS-DB-BRIDGE — Security, Sanitization & Idempotency Layer between EVENT BUS and DB_STORE
// Ensures BUS never writes directly to DB_STORE without topic allowlisting, payload sanitization, and replay protection.
"use strict";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const INJECTION_RE = /(?:<script\b|;\s*drop\s+table|\bunion\s+select\b)/i;

function deepSanitize(value, depth) {
  if ((depth || 0) > 6) throw new Error("PAYLOAD_DEPTH_EXCEEDED");
  if (value == null || typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (INJECTION_RE.test(value)) throw new Error("UNSAFE_PAYLOAD_PATTERN");
    return value.slice(0, 2000);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 100).map(function (v) { return deepSanitize(v, (depth || 0) + 1); });
  }
  if (typeof value === "object") {
    const out = {};
    Object.keys(value).forEach(function (k) {
      if (FORBIDDEN_KEYS.has(k)) throw new Error("PROTOTYPE_POLLUTION_BLOCKED");
      out[k] = deepSanitize(value[k], (depth || 0) + 1);
    });
    return out;
  }
  return undefined;
}

function createBusDbSecurityBridge(opts) {
  const o = opts || {};
  const allowedWriteTopics = new Set(Array.isArray(o.allowedWriteTopics) ? o.allowedWriteTopics : ["user.created", "order.created"]);
  const dbWriter = typeof o.dbWriter === "function" ? o.dbWriter : function () { return { ok: true }; };
  const seenIds = new Set();
  const audit = [];

  function handleBusMessage(msg) {
    if (!msg || typeof msg !== "object" || !msg.id || !msg.topic) {
      audit.push({ action: "BRIDGE_REJECTED", code: "MALFORMED_MESSAGE" });
      return { ok: false, code: "MALFORMED_MESSAGE" };
    }
    if (!allowedWriteTopics.has(msg.topic)) {
      audit.push({ action: "BRIDGE_DENIED", id: msg.id, topic: msg.topic, code: "TOPIC_WRITE_FORBIDDEN" });
      return { ok: false, code: "TOPIC_WRITE_FORBIDDEN" };
    }
    if (seenIds.has(msg.id)) {
      audit.push({ action: "BRIDGE_DEDUP", id: msg.id, topic: msg.topic, code: "DUPLICATE_REPLAY_IGNORED" });
      return { ok: false, code: "DUPLICATE_REPLAY_IGNORED" };
    }

    let cleanPayload;
    try {
      cleanPayload = deepSanitize(msg.payload, 0);
    } catch (e) {
      audit.push({ action: "BRIDGE_BLOCKED", id: msg.id, topic: msg.topic, code: e.message || "UNSAFE_PAYLOAD" });
      return { ok: false, code: e.message || "UNSAFE_PAYLOAD" };
    }

    seenIds.add(msg.id);
    const dbRes = dbWriter({
      id: msg.id,
      topic: msg.topic,
      senderId: msg.senderId,
      payload: cleanPayload,
      ts: msg.ts
    });
    audit.push({ action: "BRIDGE_COMMITTED", id: msg.id, topic: msg.topic });
    return { ok: true, code: "OK", dbResult: dbRes };
  }

  return {
    handleBusMessage: handleBusMessage,
    getAudit: function () { return audit.slice(); }
  };
}

module.exports = { createBusDbSecurityBridge, deepSanitize };
