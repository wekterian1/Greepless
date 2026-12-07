// IC-BUS-VALIDATOR — Standalone Deterministic Message Schema & Input Validator
// PIN_IN:  (envelope, opts)
// PIN_OUT: { ok: boolean, code: string, error?: string, sanitized?: object }
"use strict";

const TOPIC_RE = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const SENDER_RE = /^[A-Z0-9_]{2,48}$/;

function validateEnvelope(envelope, opts) {
  const o = opts || {};
  const maxBytes = Number(o.maxPayloadBytes || 16384);

  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
    return { ok: false, code: "INVALID_ENVELOPE", error: "Message must be a valid object." };
  }

  const topic = String(envelope.topic || "").trim();
  if (!TOPIC_RE.test(topic)) {
    return { ok: false, code: "INVALID_TOPIC", error: "Invalid topic name: " + topic };
  }

  const senderId = String(envelope.senderId || "").trim();
  if (!SENDER_RE.test(senderId)) {
    return { ok: false, code: "INVALID_SENDER", error: "Invalid senderId: " + senderId };
  }

  if (envelope.payload == null || typeof envelope.payload !== "object" || Array.isArray(envelope.payload)) {
    return { ok: false, code: "INVALID_PAYLOAD", error: "Payload must be a valid JSON object." };
  }

  let serialized;
  try {
    serialized = JSON.stringify(envelope.payload);
  } catch (e) {
    return { ok: false, code: "UNSERIALIZABLE_PAYLOAD", error: "Failed to serialize payload." };
  }

  if (Buffer.byteLength(serialized, "utf8") > maxBytes) {
    return { ok: false, code: "PAYLOAD_TOO_LARGE", error: "Payload exceeded maximum size (" + maxBytes + " bytes)." };
  }

  return {
    ok: true,
    code: "OK",
    sanitized: {
      topic: topic,
      senderId: senderId,
      payload: JSON.parse(serialized)
    }
  };
}

module.exports = { validateEnvelope };
