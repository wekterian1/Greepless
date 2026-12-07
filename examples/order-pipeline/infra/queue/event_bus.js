// IC-BUS-CORE — Modular, Secure & Deterministic Event Bus / Queue
// Composes IC-BUS-VALIDATOR + IC-BUS-ACL via dependency injection (zero shared global state).
"use strict";

const { validateEnvelope } = require("./validator");
const { createAclGuard } = require("./acl_guard");

function createSecureEventBus(opts) {
  const o = opts || {};
  const validator = o.validator || { validateEnvelope: validateEnvelope };
  const acl = o.acl || createAclGuard(o.policies || {});
  const nowFn = typeof o.nowFn === "function" ? o.nowFn : function () { return Date.now(); };
  const maxPayloadBytes = Number(o.maxPayloadBytes || 16384);
  const maxPerWindow = Number(o.maxPerWindow || 60);
  const windowMs = Number(o.windowMs || 60000);

  let seq = 0;
  const subscribers = {}; // { topic: [ { serviceId, handler } ] }
  const auditLog = [];
  const deadLetterQueue = [];
  const rateBuckets = {}; // { senderId: [timestamps] }

  function recordAudit(event) {
    auditLog.push(Object.assign({ ts: nowFn() }, event));
    if (auditLog.length > 500) auditLog.shift();
  }

  function checkRateLimit(senderId) {
    const now = nowFn();
    const bucket = (rateBuckets[senderId] || []).filter(function (t) { return (now - t) < windowMs; });
    if (bucket.length >= maxPerWindow) {
      rateBuckets[senderId] = bucket;
      return false;
    }
    bucket.push(now);
    rateBuckets[senderId] = bucket;
    return true;
  }

  function subscribe(serviceId, token, topic, handler) {
    if (typeof handler !== "function") {
      return { ok: false, code: "INVALID_HANDLER", error: "Handler must be a function." };
    }
    const auth = acl.authorizeSubscribe(serviceId, token, topic);
    if (!auth.ok) {
      recordAudit({ action: "SUBSCRIBE_DENIED", serviceId: serviceId, topic: topic, code: auth.code });
      return auth;
    }
    subscribers[topic] = subscribers[topic] || [];
    subscribers[topic].push({ serviceId: serviceId, handler: handler });
    recordAudit({ action: "SUBSCRIBED", serviceId: serviceId, topic: topic });
    return { ok: true, code: "OK" };
  }

  function publish(envelope, token) {
    const v = validator.validateEnvelope(envelope, { maxPayloadBytes: maxPayloadBytes });
    if (!v.ok) {
      recordAudit({ action: "PUBLISH_REJECTED", code: v.code, senderId: envelope && envelope.senderId });
      return v;
    }
    const msg = v.sanitized;
    const auth = acl.authorizePublish(msg.senderId, token, msg.topic);
    if (!auth.ok) {
      recordAudit({ action: "PUBLISH_DENIED", senderId: msg.senderId, topic: msg.topic, code: auth.code });
      return auth;
    }
    if (!checkRateLimit(msg.senderId)) {
      recordAudit({ action: "RATE_LIMITED", senderId: msg.senderId, topic: msg.topic });
      return { ok: false, code: "RATE_LIMITED", error: "Service exceeded rate limit: " + msg.senderId };
    }

    seq += 1;
    const record = {
      id: "msg-" + String(seq).padStart(4, "0"),
      topic: msg.topic,
      senderId: msg.senderId,
      payload: msg.payload,
      ts: nowFn()
    };

    const subs = subscribers[msg.topic] || [];
    let delivered = 0;
    let failed = 0;
    subs.forEach(function (sub) {
      try {
        sub.handler(record);
        delivered++;
      } catch (err) {
        failed++;
        deadLetterQueue.push({ message: record, consumer: sub.serviceId, error: err && err.message ? err.message : String(err), ts: nowFn() });
      }
    });

    recordAudit({ action: "PUBLISHED", id: record.id, senderId: msg.senderId, topic: msg.topic, delivered: delivered, failed: failed });
    return { ok: true, code: "OK", message: record, delivered: delivered, failed: failed };
  }

  return {
    subscribe: subscribe,
    publish: publish,
    getAuditLog: function () { return auditLog.slice(); },
    getDeadLetterQueue: function () { return deadLetterQueue.slice(); },
    getStats: function () {
      return {
        totalPublished: seq,
        topics: Object.keys(subscribers),
        dlqCount: deadLetterQueue.length,
        auditCount: auditLog.length
      };
    }
  };
}

module.exports = { createSecureEventBus };
