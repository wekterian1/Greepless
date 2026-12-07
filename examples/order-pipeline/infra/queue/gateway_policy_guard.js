// IC-GW-ENFORCER — Runtime & Blueprint Boundary Guard (Blocks Direct CLIENT -> SVC_* & Direct BUS -> DB_* Bypasses)
"use strict";

const { checkArchitectureBoundaries } = require("../../../../engine/architecture_guard");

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

module.exports = { assertGatewayRoute, checkArchitectureBoundaries };
