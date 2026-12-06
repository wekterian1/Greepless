// IC-GW-ENFORCER — Runtime & Blueprint Boundary Guard (Blocks Direct CLIENT -> SVC_* & Direct BUS -> DB_* Bypasses)
"use strict";

function assertGatewayRoute(reqMeta) {
  const m = reqMeta || {};
  const origin = String(m.origin || "").toUpperCase();
  const target = String(m.target || "").toUpperCase();
  const viaGateway = Boolean(m.viaGateway && m.gatewayTokenValid);

  if (origin === "CLIENT" && /^SVC_/.test(target) && !viaGateway) {
    return {
      ok: false,
      code: "DIRECT_CLIENT_BYPASS_BLOCKED",
      error: "WEB / MOBILE CLIENT cannot connect directly to service " + target + "; all traffic must pass through API GATEWAY."
    };
  }
  if (origin === "BUS" && /^DB_/.test(target) && !m.viaSecurityBridge) {
    return {
      ok: false,
      code: "DIRECT_BUS_DB_BLOCKED",
      error: "EVENT BUS cannot write directly to database " + target + "; traffic must pass through the DB security middleware."
    };
  }
  return { ok: true, code: "OK" };
}

function checkArchitectureBoundaries(state) {
  const violations = [];
  const edges = Array.isArray(state && state.edges) ? state.edges : [];
  edges.forEach(function (e) {
    const from = String(e.from || "").toUpperCase();
    const to = String(e.to || "").toUpperCase();
    if (from === "CLIENT" && /^SVC_/.test(to)) {
      violations.push("Direct CLIENT → " + to + " connection is forbidden: all client traffic must pass through GATEWAY.");
    }
    if (from === "BUS" && /^DB_/.test(to)) {
      violations.push("Direct BUS → " + to + " connection is insecure: insert a DB Security Bridge (BUS_SEC_BRIDGE) between them.");
    }
  });
  return violations;
}

module.exports = { assertGatewayRoute, checkArchitectureBoundaries };
